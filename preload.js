const { contextBridge, ipcRenderer } = require('electron');
const call = ch => (...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld('api', {
  state: call('state'), open: call('open'), copy: call('copy'), testNgrok: call('ngrok-test'),
  findFfmpeg: call('ffmpeg-find'), pickFfmpeg: call('ffmpeg-pick'), installFfmpeg: call('ffmpeg-install'),
  openTerminal: call('open-terminal'), finish: call('finish'),
  onLog: cb => ipcRenderer.on('install-log', (_, l) => cb(l)),
});
