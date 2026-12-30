const { contextBridge, ipcRenderer } = require('electron');
const saved = ipcRenderer.sendSync('whale-storage');
try { for (const [key, value] of Object.entries(saved)) if (localStorage.getItem(key) == null) localStorage.setItem(key, value); } catch {}
let trustedClickAt = 0;
let trustedContextMenuAt = 0;
let trustedMiddleAt = 0;
for (const eventName of ['click', 'auxclick', 'contextmenu']) document.addEventListener(eventName, event => {
  const acceptedButton = eventName === 'contextmenu' ? event.button === 2 : event.button === 0 || event.button === 1;
  if (!event.isTrusted || !acceptedButton) return;
  if (eventName === 'contextmenu') trustedContextMenuAt = Date.now();
  if (eventName === 'auxclick' && event.button === 1) trustedMiddleAt = Date.now();
  trustedClickAt = Date.now(); ipcRenderer.send('whale-user-gesture');
}, true);
contextBridge.exposeInMainWorld('whaleDesktop', {
  platform: process.platform,
  supportsWindowShape: process.platform === 'win32' || process.platform === 'linux',
  ready: () => ipcRenderer.send('whale-ready'),
  keyboardFocus: value => ipcRenderer.send('whale-keyboard-focus', !!value),
  interactive: value => ipcRenderer.send('whale-interactive', !!value),
  shape: rects => ipcRenderer.send('whale-shape', rects),
  onCursor: callback => ipcRenderer.on('whale-cursor', (_event, point) => callback(point)),
  save: values => ipcRenderer.send('whale-save-storage', values),
  command: command => ipcRenderer.invoke('whale-command', command),
  getHotkeys: () => ipcRenderer.invoke('whale-hotkey-get'),
  saveHotkeys: config => ipcRenderer.invoke('whale-hotkey-save', config),
  openExternal: value => {
    const contextMenuGesture = Date.now() - trustedContextMenuAt <= 1000;
    const middleGesture = Date.now() - trustedMiddleAt <= 1000;
    if (!trustedClickAt || Date.now() - trustedClickAt > 1000 || (!navigator.userActivation.isActive && !contextMenuGesture && !middleGesture) || typeof value !== 'string') return Promise.resolve(false);
    trustedClickAt = 0;
    trustedContextMenuAt = 0;
    trustedMiddleAt = 0;
    return ipcRenderer.invoke('whale-open-external', value);
  },
  testMode: process.argv.includes('--whale-render-test'),
});
ipcRenderer.on('whale-settings', () => window.dispatchEvent(new Event('whale-open-settings')));
ipcRenderer.on('whale-command', (_event, command) => {
  const events = {
    balance: 'whale-refresh',
    usage: 'whale-open-usage',
    settings: 'whale-open-settings',
    'reset-position': 'whale-reset-position',
  };
  if (events[command]) window.dispatchEvent(new Event(events[command]));
});

ipcRenderer.on('whale-desktop-mode', (_event, mode) => window.dispatchEvent(new CustomEvent('whale-desktop-mode', { detail: mode })));
ipcRenderer.on('whale-desktop-mode-changing', () => window.dispatchEvent(new Event('whale-mode-changing')));
ipcRenderer.on('whale-shape-request', () => window.dispatchEvent(new Event('whale-shape-request')));
ipcRenderer.on('whale-input-reset', () => window.dispatchEvent(new Event('whale-input-reset')));
