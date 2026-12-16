// Clik pour PC : une fenêtre qui ouvre le vrai site (toujours à jour, rien à réinstaller).
const { app, BrowserWindow, shell, session, Menu } = require('electron');
const URL = 'https://clik.kmm-f73.workers.dev/';
if (!app.requestSingleInstanceLock()) app.quit();
let win;
function create() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 420, minHeight: 600,
    backgroundColor: '#d9e1ec', title: 'Clik', icon: __dirname + '/icon.png', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true }
  });
  // micro + caméra pour les appels
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['media', 'notifications', 'fullscreen', 'clipboard-sanitized-write'].includes(perm)));
  win.loadURL(URL).catch(() => {});
  win.webContents.on('did-fail-load', () => setTimeout(() => win && win.loadURL(URL).catch(() => {}), 3000));
  win.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith(URL)) shell.openExternal(url); return { action: url.startsWith(URL) ? 'allow' : 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(URL)) { e.preventDefault(); shell.openExternal(url); } });
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
