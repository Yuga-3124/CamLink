// 最小限のMPEG-TSマルチプレクサ: H.264/H.265(Annex B)のフレームを「フレームごとの時刻(90kHz)」付きで格納する
// これをffmpegに渡して -c copy でmp4化すると、実際の到着間隔どおり(可変fps)の動画になる
const crc32 = b => { let c = 0xffffffff; for (const x of b) { c = (c ^ (x << 24)) >>> 0; for (let i = 0; i < 8; i++) c = ((c & 0x80000000) ? ((c << 1) ^ 0x04c11db7) : (c << 1)) >>> 0; } return c >>> 0; };
const PMT_PID = 0x1000, VID_PID = 0x100;
const withCrc = body => { const c = Buffer.alloc(4); c.writeUInt32BE(crc32(body)); return Buffer.concat([body, c]); };

class TsMux {
  constructor(codec) { this.type = codec === 'h265' ? 0x24 : 0x1b; this.cc = {}; this.n = 0; this.p0 = null; this.last = -1; }
  _cc(pid) { const v = this.cc[pid] ?? 0; this.cc[pid] = (v + 1) & 15; return v; }
  _psi() {
    const pat = withCrc(Buffer.from([0x00, 0xb0, 0x0d, 0x00, 0x01, 0xc1, 0x00, 0x00, 0x00, 0x01, 0xe0 | (PMT_PID >> 8), PMT_PID & 255]));
    const pmt = withCrc(Buffer.from([0x02, 0xb0, 0x12, 0x00, 0x01, 0xc1, 0x00, 0x00, 0xe0 | (VID_PID >> 8), VID_PID & 255, 0xf0, 0x00,
      this.type, 0xe0 | (VID_PID >> 8), VID_PID & 255, 0xf0, 0x00]));
    return Buffer.concat([[0, pat], [PMT_PID, pmt]].map(([pid, sec]) => {
      const p = Buffer.alloc(188, 0xff); p[0] = 0x47; p[1] = 0x40 | (pid >> 8); p[2] = pid & 255; p[3] = 0x10 | this._cc(pid); p[4] = 0; sec.copy(p, 5); return p;
    }));
  }
  _stamp(buf, off, marker, v) {
    const a = Math.floor(v / 2 ** 30) & 7, b = Math.floor(v / 2 ** 15) & 0x7fff, c = Math.floor(v) % 2 ** 15;
    buf[off] = (marker << 4) | (a << 1) | 1; buf[off + 1] = b >> 7; buf[off + 2] = ((b & 0x7f) << 1) | 1; buf[off + 3] = c >> 7; buf[off + 4] = ((c & 0x7f) << 1) | 1;
  }
  _packets(pid, pes, pcr) {
    const out = []; let off = 0, first = true;
    while (off < pes.length) {
      const rem = pes.length - off, withPcr = first && pcr != null, cap = 184 - (withPcr ? 8 : 0), take = Math.min(rem, cap);
      const afTotal = 184 - take, p = Buffer.alloc(188, 0xff);
      p[0] = 0x47; p[1] = (first ? 0x40 : 0) | (pid >> 8); p[2] = pid & 255; p[3] = (afTotal ? 0x30 : 0x10) | this._cc(pid);
      if (afTotal) {
        p[4] = afTotal - 1;
        if (afTotal > 1) {
          p[5] = withPcr ? 0x10 : 0x00;
          if (withPcr) { const base = Math.floor(pcr); p[6] = Math.floor(base / 2 ** 25) & 255; p[7] = Math.floor(base / 2 ** 17) & 255; p[8] = Math.floor(base / 2 ** 9) & 255; p[9] = Math.floor(base / 2) & 255; p[10] = ((base & 1) << 7) | 0x7e; p[11] = 0; }
        }
      }
      pes.copy(p, 4 + afTotal, off, off + take); off += take; first = false; out.push(p);
    }
    return out;
  }
  frame(pts, data) {
    if (this.p0 === null) this.p0 = pts;
    let t = Math.round(pts - this.p0) + 90000; if (t <= this.last) t = this.last + 1; this.last = t;   // 単調増加を保証
    const hdr = Buffer.alloc(19); hdr.set([0, 0, 1, 0xe0, 0, 0, 0x80, 0xc0, 10]); this._stamp(hdr, 9, 3, t); this._stamp(hdr, 14, 1, t);   // PTS=DTS
    const parts = []; if (this.n++ % 30 === 0) parts.push(this._psi());
    parts.push(...this._packets(VID_PID, Buffer.concat([hdr, data]), t - 4500));
    return Buffer.concat(parts);
  }
}
module.exports = { TsMux };
