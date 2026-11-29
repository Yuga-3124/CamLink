// Electronに依存しない補助関数(FFmpeg検出/インストール実行、ngrokトークン処理)
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn, spawnSync } = require('child_process');
const isWin = process.platform === 'win32', isMac = process.platform === 'darwin';
const exe = isWin ? 'ffmpeg.exe' : 'ffmpeg';

// ---- FFmpeg 検出 ----
// macOSはFinder起動だとPATHが /usr/bin:/bin:... だけでHomebrewが見えない。Windowsはwinget直後のPATHが古い。→ 既知の場所も探す
function candidateDirs() {
  const env = process.env, home = os.homedir(), d = [];
  (env.PATH || env.Path || '').split(path.delimiter).filter(Boolean).forEach(x => d.push(x));
  if (isMac) d.push('/opt/homebrew/bin', '/usr/local/bin', '/opt/local/bin', path.join(home, 'bin'));
  if (isWin) {
    const la = env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), pf = env.ProgramFiles || 'C:\\Program Files', pd = env.ProgramData || 'C:\\ProgramData';
    d.push(path.join(la, 'Microsoft', 'WinGet', 'Links'), 'C:\\ffmpeg\\bin', path.join(pf, 'ffmpeg', 'bin'), path.join(pd, 'chocolatey', 'bin'), path.join(home, 'scoop', 'shims'));
    try {   // winget の実体: Packages\Gyan.FFmpeg_*\ffmpeg-*\bin
      const pk = path.join(la, 'Microsoft', 'WinGet', 'Packages');
      for (const n of fs.readdirSync(pk)) if (n.startsWith('Gyan.FFmpeg')) {
        const base = path.join(pk, n); d.push(base, path.join(base, 'bin'));
        for (const m of fs.readdirSync(base)) d.push(path.join(base, m, 'bin'));
      }
    } catch {}
  }
  return [...new Set(d)];
}
function ffmpegVersion(p) {
  try { const r = spawnSync(p, ['-version'], { encoding: 'utf8', timeout: 8000, windowsHide: true }); if (r.status !== 0) return null; return (/ffmpeg version (\S+)/.exec(r.stdout || '') || [])[1] || '?'; }
  catch { return null; }
}
function findFfmpeg(saved) {
  const list = []; if (saved) list.push(saved);
  for (const dir of candidateDirs()) list.push(path.join(dir, exe));
  for (const p of list) if (fs.existsSync(p)) { const v = ffmpegVersion(p); if (v) return { path: p, version: v }; }
  return null;
}

// ---- インストーラ(winget / Homebrew) ----
const brewPath = () => ['/opt/homebrew/bin/brew', '/usr/local/bin/brew'].find(p => fs.existsSync(p)) || null;
const hasWinget = () => { if (!isWin) return false; try { return spawnSync('winget', ['--version'], { timeout: 8000, windowsHide: true }).status === 0; } catch { return false; } };
function runInstall(kind, onLog) {
  return new Promise(resolve => {
    let cmd, args, env;
    if (kind === 'winget') { cmd = 'winget'; args = ['install', '--id=Gyan.FFmpeg', '-e', '--accept-source-agreements', '--accept-package-agreements']; }
    else {
      cmd = brewPath(); if (!cmd) { onLog('Homebrewが見つかりません'); return resolve(-1); }
      args = ['install', 'ffmpeg']; env = { ...process.env, PATH: ['/opt/homebrew/bin', '/usr/local/bin', process.env.PATH].filter(Boolean).join(':'), HOMEBREW_NO_ENV_HINTS: '1' };
    }
    onLog(`> ${path.basename(cmd)} ${args.join(' ')}`);
    let p; try { p = spawn(cmd, args, { env, windowsHide: true }); } catch (e) { onLog(String(e)); return resolve(-1); }
    const feed = d => String(d).replace(/\r/g, '\n').split('\n').map(s => s.trim()).filter(s => s && !/^[-\\|/]+$/.test(s) && !/[█▒]/.test(s)).forEach(onLog);
    p.stdout.on('data', feed); p.stderr.on('data', feed);
    p.on('error', e => { onLog('起動できません: ' + e.message); resolve(-1); });
    p.on('close', c => resolve(c));
  });
}

// ---- ngrok トークン ----
// 「ngrok config add-authtoken XXXX」ごと貼られても、引用符付きでも、トークンだけ取り出す
const cleanToken = s => String(s || '').trim().split(/\s+/).pop().replace(/^["'`]+|["'`]+$/g, '');
const looksLikeToken = t => /^[A-Za-z0-9_]{20,}$/.test(t);
function explainNgrokError(e) {
  const raw = String(e?.message || e), first = raw.split('\n').find(l => l.trim()) || raw;
  if (/ERR_NGROK_10[5-7]|authtoken|authentication failed|invalid.*token/i.test(raw)) return { kind: 'token', msg: 'トークンが正しくないようです。ngrokの「Your Authtoken」ページからコピーし直してください(「API Keys」のものではありません)。', raw: first };
  if (/ERR_NGROK_108|simultaneous|already online/i.test(raw)) return { kind: 'limit', msg: '同じngrokアカウントで同時に接続できる数の上限です。他のPCやターミナルで動いているngrokを止めてから、もう一度試してください。', raw: first };
  if (/tcp connection|dns|network|timed? ?out|ENOTFOUND|ECONN|unreachable/i.test(raw)) return { kind: 'network', msg: 'ngrokのサーバーに接続できません。インターネット接続を確認してください(会社や学校のネットワークでは、ファイアウォールで止められていることがあります)。', raw: first };
  return { kind: 'other', msg: '接続に失敗しました。下のエラー内容を確認してください。', raw: first };
}
module.exports = { findFfmpeg, ffmpegVersion, candidateDirs, brewPath, hasWinget, runInstall, cleanToken, looksLikeToken, explainNgrokError };
