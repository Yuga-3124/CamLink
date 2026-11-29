const express = require('express'), http = require('http'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { spawn } = require('child_process');
const QRCode = require('qrcode');
const { TsMux } = require('./tsmux');
const fs = require('fs'), os = require('os'), path = require('path');

const PORT = +process.env.PORT || 3000;
const KEY = crypto.randomBytes(6).toString('hex');      // ngrok公開URLの無断利用を防ぐ簡易キー
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
if (process.env.TURN_URL) ICE.push({ urls: process.env.TURN_URL, username: process.env.TURN_USER, credential: process.env.TURN_PASS });
const REC_DIR = process.env.REC_DIR || path.join(os.homedir(), 'Videos', 'CamLink');

let ffmpegPath = null, publicUrl = null, qr = null, ngrokError = null, server, hooks = {};
const clients = { sender: null, receiver: null };
// ngrok経由のリクエストは x-forwarded-for が付く → ローカル(受信ウィンドウ)だけ許可
const isLocal = req => !req.headers['x-forwarded-for'] && /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress);

const app = express();
app.use(express.static(__dirname + '/public'));
app.get('/api/info', (req, res) => isLocal(req)
  ? res.json({ key: KEY, ffmpeg: !!ffmpegPath, recDir: REC_DIR, ngrokError, url: publicUrl && `${publicUrl}/sender.html?k=${KEY}`, qr })
  : res.sendStatus(403));
app.post('/api/open-setup', (req, res) => { if (!isLocal(req)) return res.sendStatus(403); hooks.openSetup?.(); res.sendStatus(204); });
app.get('/api/ice', (req, res) => req.query.k === KEY ? res.json({ iceServers: ICE }) : res.sendStatus(403));

// ---- 直保存: 受信側から届いた「デコード前の符号化データ(Annex B)」を、フレームごとの時刻つきでTS化して保存 ----
// ffmpegがあれば -c copy で再エンコード無しのmp4(可変fps=届いた間隔どおり。欠けた間は前のフレームが続く)、無ければ.tsのまま保存
function onRec(ws, req) {
  if (new URL(req.url, 'http://x').searchParams.get('k') !== KEY) return ws.close(1008);
  let out, mux;
  ws.on('message', (d, isBin) => {
    if (isBin) return mux && out?.write(mux.frame(d.readDoubleBE(0), d.subarray(8)));
    const { codec } = JSON.parse(d.toString());
    const t = new Date(), p = n => String(n).padStart(2, '0');
    fs.mkdirSync(REC_DIR, { recursive: true });
    const base = path.join(REC_DIR, `camlink-${t.getFullYear()}${p(t.getMonth() + 1)}${p(t.getDate())}-${p(t.getHours())}${p(t.getMinutes())}${p(t.getSeconds())}`);
    mux = new TsMux(codec);
    let file;
    if (ffmpegPath) {
      file = base + '.mp4';
      const proc = spawn(ffmpegPath, ['-hide_banner', '-loglevel', 'warning', '-f', 'mpegts', '-i', 'pipe:0', '-c', 'copy',
        ...(codec === 'h265' ? ['-tag:v', 'hvc1'] : []), '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-y', file], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
      proc.on('error', () => {}); proc.stdin.on('error', () => {}); out = proc.stdin;
    } else { file = base + '.ts'; out = fs.createWriteStream(file); }
    console.log('REC ->', file);
    ws.send(JSON.stringify({ file }));
  });
  ws.on('close', () => out?.end());
}

function start(h = {}) {
  hooks = h; server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true }), recWss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, sock, head) => {
    const p = new URL(req.url, 'http://x').pathname;
    if (p === '/ws') wss.handleUpgrade(req, sock, head, ws => wss.emit('connection', ws, req));
    else if (p === '/rec' && isLocal(req)) recWss.handleUpgrade(req, sock, head, ws => onRec(ws, req));   // 保存用はローカル限定
    else sock.destroy();
  });
  wss.on('connection', (ws, req) => {
    const q = new URL(req.url, 'http://x').searchParams;
    if (q.get('k') !== KEY) return ws.close(1008);
    const role = q.get('role') === 'sender' ? 'sender' : 'receiver', other = role === 'sender' ? 'receiver' : 'sender';
    clients[role]?.close(); clients[role] = ws;
    // 相手が揃ったら sender に「offerを作れ」と通知
    const peer = JSON.stringify({ type: 'peer' });
    if (role === 'receiver') clients.sender?.send(peer); else if (clients.receiver) ws.send(peer);
    ws.on('message', d => clients[other]?.readyState === 1 && clients[other].send(d.toString()));
    ws.on('close', () => { if (clients[role] === ws) clients[role] = null; });
  });
  return new Promise(r => server.listen(PORT, r));
}

// ngrok公式SDK(バイナリ不要)。トークンだけで公開URLを作る
async function connectNgrok(token) {
  const ngrok = require('@ngrok/ngrok');
  try { await ngrok.kill(); } catch {}
  publicUrl = qr = null; ngrokError = null;
  try {
    const l = await ngrok.forward({ addr: PORT, authtoken: token });
    publicUrl = l.url();
    qr = await QRCode.toDataURL(`${publicUrl}/sender.html?k=${KEY}`, { margin: 1, width: 300 });
    console.log('Sender URL:', `${publicUrl}/sender.html?k=${KEY}`);
    return publicUrl;
  } catch (e) { ngrokError = (String(e?.message || e).split('\n').find(l => l.trim()) || '').slice(0, 160); throw e; }
}
function stop() { try { require('@ngrok/ngrok').kill(); } catch {} try { server?.close(); } catch {} server = null; }
module.exports = { start, stop, PORT, REC_DIR, connectNgrok, setFfmpeg: p => { ffmpegPath = p; }, getPublicUrl: () => publicUrl, getNgrokError: () => ngrokError };
