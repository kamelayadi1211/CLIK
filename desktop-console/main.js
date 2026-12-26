const { app, BrowserWindow, session, Menu, shell } = require('electron');
const BASE = 'https://clik.kmm-f73.workers.dev/';
const URL_CONSOLE = BASE + 'console.html';
if (!app.requestSingleInstanceLock()) app.quit();
let win;
function create() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1000, height: 640, minWidth: 520, minHeight: 360,
    backgroundColor: '#0c0c0c', title: 'Clik Console', icon: __dirname + '/icon.png', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, devTools: false }
  });
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(false));
  const load = () => win && win.loadURL(URL_CONSOLE).catch(() => {});
  load();
  win.webContents.on('did-fail-load', () => setTimeout(load, 3000));
  win.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith(BASE)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(BASE)) { e.preventDefault(); shell.openExternal(url); } });
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
