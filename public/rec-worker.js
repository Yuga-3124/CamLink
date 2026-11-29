// 受信側のエンコード済みフレームを「デコーダに渡す前」に横取りするWorker (RTCRtpScriptTransform)
// mode: 'view'=デコードして表示のみ / 'both'=表示+直保存 / 'rec'=直保存のみ(デコーダに渡さない=デコードしない)
let mode = 'view', T, ws, started = false, bad = false, cfg = {}, codecs = {};
let frames = 0, bytes = 0, seen = 0, keys = 0, lastTry = 0, pending = [];

// 保存用WebSocketが開く前に来たデータ(特に最初のキーフレーム)は捨てずに溜めて、開いたら順に送る
const out = d => { if (ws?.readyState === 1) ws.send(d); else if (ws && pending.length < 900) pending.push(d); };
function open() {
  if (ws || Date.now() - lastTry < 1000) return;
  lastTry = Date.now(); started = false; pending = [];
  ws = new WebSocket(cfg.wsUrl); ws.binaryType = 'arraybuffer';
  ws.onopen = () => { for (const d of pending) ws.send(d); pending = []; };
  ws.onmessage = e => postMessage(JSON.parse(e.data));
  ws.onerror = () => postMessage({ err: '保存サーバに接続できません' });
  ws.onclose = () => { ws = null; started = false; pending = []; };
}
function close() { if (ws) { ws.onclose = null; ws.close(); } ws = null; started = false; pending = []; lastTry = 0; bad = false; useRtp = null; lastRtp = null; wrap = 0; }
let useRtp = null, lastRtp = null, wrap = 0;
// フレームの時刻(90kHz): RTPタイムスタンプ(送信側の撮影時刻に近い)。取れなければ到着時刻
function ptsOf(frame) {
  const rtp = frame.getMetadata?.().rtpTimestamp ?? frame.timestamp;
  if (useRtp === null) useRtp = typeof rtp === 'number' && isFinite(rtp);
  if (!useRtp) return Math.round(performance.now() * 90);
  if (lastRtp !== null && rtp < lastRtp - 2 ** 31) wrap += 2 ** 32;   // 32bit巻き戻り
  lastRtp = rtp; return rtp + wrap;
}
const kf = () => { try { T?.sendKeyFrameRequest?.().catch(() => {}); } catch {} };

// Annex B 先頭のNALヘッダでコーデック判定(H.264: SPS=7 / H.265: VPS=32)
function sniff(buf) {
  const u = new Uint8Array(buf, 0, Math.min(buf.byteLength, 256));
  for (let i = 0; i < u.length - 4; i++) if (u[i] === 0 && u[i + 1] === 0 && u[i + 2] === 1) {
    const b = u[i + 3]; if (b & 0x80) continue;
    if ((b & 0x1f) === 7) return 'h264';
    if (((b >> 1) & 0x3f) === 32) return 'h265';
  }
  return null;
}
function record(frame) {
  if (!ws || bad) return;
  if (!started) {                       // 最初のキーフレームから書き始める(SPS/PPS入り)
    if (frame.type !== 'key') return;
    let codec = sniff(frame.data);
    if (!codec) { const m = codecs[frame.getMetadata?.().payloadType] || ''; codec = /h265|hevc/i.test(m) ? 'h265' : /h264/i.test(m) ? 'h264' : null; }
    if (!codec) { bad = true; return postMessage({ err: '直保存はH.264/H.265のみ対応です(今のコーデックは非対応)' }); }
    out(JSON.stringify({ codec, fps: cfg.fps })); started = true;
  }
  const buf = new Uint8Array(8 + frame.data.byteLength);
  new DataView(buf.buffer).setFloat64(0, ptsOf(frame)); buf.set(new Uint8Array(frame.data), 8);
  out(buf.buffer); frames++; bytes += frame.data.byteLength;
}

function pipe(readable, writable) {
  readable.pipeThrough(new TransformStream({
    transform(frame, ctrl) {
      seen++; if (frame.type === 'key') keys++;
      if (mode !== 'view') { open(); record(frame); }
      if (mode !== 'rec') ctrl.enqueue(frame);   // 'rec'は流さない → デコーダは動かない
    }
  })).pipeTo(writable).catch(() => {});
}
// 新API(RTCRtpScriptTransform)と旧API(createEncodedStreams)の両対応
onrtctransform = e => { T = e.transformer; pipe(T.readable, T.writable); };
onmessage = e => {
  const m = e.data;
  if (m.readable) pipe(m.readable, m.writable);   // 旧API: メインスレッドから受け取ったストリーム
  if (m.cfg) cfg = m.cfg;
  if (m.codecs) codecs = m.codecs;
  if (m.reset) close();                          // 接続し直し → 別ファイルにする
  if (m.mode) { mode = m.mode; if (mode === 'view') close(); kf(); }
};
setInterval(() => {
  if (mode !== 'view') postMessage({ frames, bytes, seen, keys, started, bad, state: ws ? (ws.readyState === 1 ? 'WS接続' : 'WS接続中') : 'WSなし' });
  frames = bytes = seen = keys = 0;
}, 1000);
