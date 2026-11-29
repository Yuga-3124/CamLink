// 設定の保存(userData/config.json)。ngrokトークンはOSの暗号化(Keychain / DPAPI)で保存
const { app, safeStorage } = require('electron');
const fs = require('fs'), path = require('path');
const file = () => path.join(app.getPath('userData'), 'config.json');
const load = () => { try { return JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { return {}; } };
const update = patch => { const c = { ...load(), ...patch }; fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), JSON.stringify(c, null, 2), { mode: 0o600 }); return c; };
const setToken = t => update(safeStorage.isEncryptionAvailable() ? { token: safeStorage.encryptString(t).toString('base64'), enc: true } : { token: t, enc: false });
const getToken = () => { const c = load(); if (!c.token) return ''; try { return c.enc ? safeStorage.decryptString(Buffer.from(c.token, 'base64')) : c.token; } catch { return ''; } };
module.exports = { load, update, setToken, getToken };
