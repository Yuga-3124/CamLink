const { app, BrowserWindow, ipcMain, shell, dialog, clipboard, Menu } = require('electron');
const path = require('path');
// H.265 受信 / HW デコードを許可(Chromium 側が未対応なら無視されH.264にフォールバック)
app.commandLine.appendSwitch('enable-features', 'WebRtcAllowH265Receive,PlatformHEVCDecoderSupport');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
const server = require('./server'), tools = require('./tools'), cfg = require('./config');
const isMac = process.platform === 'darwin';
// セットアップ画面から開けるURLは、ここに載せたものだけ
const ALLOW = new Set(['https://dashboard.ngrok.com/signup', 'https://dashboard.ngrok.com/login', 'https://dashboard.ngrok.com/get-started/your-authtoken',
  'https://ngrok.com/docs/pricing-limits/free-plan-limits/', 'https://www.gyan.dev/ffmpeg/builds/', 'https://ffmpeg.org/download.html', 'https://brew.sh/']);
let setupWin = null, recvWin = null, ff = null;

function refreshFfmpeg() {
  const c = cfg.load(); ff = tools.findFfmpeg(c.ffmpegPath);
  if (ff && ff.path !== c.ffmpegPath) cfg.update({ ffmpegPath: ff.path });
  server.setFfmpeg(ff?.path || null); return ff;
}
function openReceiver() {
  if (recvWin) return recvWin.focus();
  recvWin = new BrowserWindow({ width: 1280, height: 720, backgroundColor: '#000', autoHideMenuBar: true, title: 'CamLink Receiver' });
  recvWin.loadURL(`http://localhost:${server.PORT}/receiver.html`);
  recvWin.on('closed', () => { recvWin = null; });
}
function openSetup() {
  if (setupWin) return setupWin.focus();
  setupWin = new BrowserWindow({ width: 880, height: 720, minWidth: 720, minHeight: 560, autoHideMenuBar: true, title: 'CamLink セットアップ',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  setupWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  setupWin.webContents.on('will-navigate', e => e.preventDefault());
  setupWin.loadFile(path.join(__dirname, 'ui', 'setup.html'));
  setupWin.on('closed', () => { setupWin = null; });
}

ipcMain.handle('state', () => ({ platform: process.platform, arch: process.arch, hasToken: !!cfg.getToken(), ngrokUrl: server.getPublicUrl(), ngrokError: server.getNgrokError(),
  ffmpeg: ff, winget: tools.hasWinget(), brew: tools.brewPath(), recDir: server.REC_DIR }));
ipcMain.handle('open', (_, url) => { if (ALLOW.has(url)) shell.openExternal(url); });
ipcMain.handle('copy', (_, t) => clipboard.writeText(String(t)));
ipcMain.handle('open-terminal', () => { if (isMac) shell.openPath('/System/Applications/Utilities/Terminal.app'); });
ipcMain.handle('ngrok-test', async (_, raw) => {
  const token = tools.cleanToken(raw);
  if (!tools.looksLikeToken(token)) return { ok: false, kind: 'format', msg: 'トークンの形式が違うようです。英数字とアンダースコア(_)だけの、長い文字列をコピーしてください。' };
  try { const url = await server.connectNgrok(token); cfg.setToken(token); return { ok: true, url }; }
  catch (e) { return { ok: false, ...tools.explainNgrokError(e) }; }
});
ipcMain.handle('ffmpeg-find', () => refreshFfmpeg());
ipcMain.handle('ffmpeg-pick', async () => {
  const r = await dialog.showOpenDialog(setupWin, { title: 'FFmpegの実行ファイルを選択', properties: ['openFile'], filters: process.platform === 'win32' ? [{ name: 'ffmpeg.exe', extensions: ['exe'] }] : [] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
  const v = tools.ffmpegVersion(r.filePaths[0]);
  if (!v) return { ok: false, msg: 'このファイルはFFmpegとして実行できませんでした。bin フォルダの中の ffmpeg(.exe) を選んでください。' };
  ff = { path: r.filePaths[0], version: v }; cfg.update({ ffmpegPath: ff.path }); server.setFfmpeg(ff.path); return { ok: true, ff };
});
ipcMain.handle('ffmpeg-install', async (e, kind) => { const code = await tools.runInstall(kind, l => e.sender.send('install-log', l)); refreshFfmpeg(); return { code, ff }; });
ipcMain.handle('finish', () => { cfg.update({ setupDone: true }); openReceiver(); setupWin?.close(); });

app.whenReady().then(async () => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(isMac ? [{ role: 'appMenu' }] : []), { role: 'editMenu' }, { role: 'viewMenu' },
    { label: 'ヘルプ', submenu: [{ label: 'セットアップを開く', click: openSetup }] }]));
  await server.start({ openSetup });
  refreshFfmpeg();
  const token = cfg.getToken() || process.env.NGROK_AUTHTOKEN || '';
  if (token) server.connectNgrok(token).catch(() => {});   // 背景で接続(失敗は受信画面に表示)
  if (token && cfg.load().setupDone) openReceiver(); else openSetup();
});
// ウィンドウを閉じた / Ctrl+C / ターミナルを閉じた / クラッシュ のどれでもngrokを止める(SDK内蔵なので別プロセスは残らない)
app.on('window-all-closed', () => app.quit());
app.on('before-quit', server.stop);
['SIGINT', 'SIGTERM', 'SIGHUP'].forEach(s => process.on(s, () => { server.stop(); app.quit(); }));
process.on('uncaughtException', e => { console.error(e); server.stop(); process.exit(1); });
process.on('exit', server.stop);
