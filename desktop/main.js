// Clik pour PC : une fenêtre qui ouvre le vrai site (toujours à jour, rien à réinstaller).
const { app, BrowserWindow, shell, session, Menu, dialog, net } = require('electron');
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

/* ---- mises à jour ---- */
const REL = 'https://api.github.com/repos/kamelayadi1211/CLIK/releases/tags/pc';
const get = u => new Promise(res => { try { const r = net.request(u); let d = ''; r.on('response', x => { x.on('data', c => d += c); x.on('end', () => res(x.statusCode === 200 ? d : null)); }); r.on('error', () => res(null)); r.end(); } catch { res(null); } });
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
let siteVer = null, askedSite = false, askedApp = '';
async function checkUpdates() {
  if (!win) return;
  // 1) le site (Clik lui-même) : on compare la version du service worker
  const sw = await get(URL + 'sw.js?' + Date.now());
  const v = sw && (sw.match(/VERSION\s*=\s*'([^']+)'/) || [])[1];
  if (v) {
    if (!siteVer) siteVer = v;
    else if (v !== siteVer && !askedSite) {
      askedSite = true;
      const r = await dialog.showMessageBox(win, { type: 'info', title: 'Clik', message: 'Mise à jour disponible', detail: 'Une nouvelle version de Clik est prête.', buttons: ['Mettre à jour', 'Plus tard'], defaultId: 0, cancelId: 1 });
      if (r.response === 0) { await session.defaultSession.clearCache(); siteVer = v; askedSite = false; win.webContents.reloadIgnoringCache(); } else setTimeout(() => (askedSite = false), 30 * 60 * 1000);
    }
  }
  // 2) l'application PC (Clik.exe)
  const rel = await get(REL);
  if (rel) {
    try {
      const j = JSON.parse(rel), m = String(j.name || '').match(/(\d+\.\d+\.\d+)/);
      if (m && newer(m[1], app.getVersion()) && askedApp !== m[1]) {
        askedApp = m[1];
        const r = await dialog.showMessageBox(win, { type: 'info', title: 'Clik', message: 'Nouvelle application PC disponible', detail: 'Version ' + m[1] + ' (tu as la ' + app.getVersion() + '). Télécharge le nouveau Clik.exe.', buttons: ['Télécharger', 'Plus tard'], defaultId: 0, cancelId: 1 });
        if (r.response === 0) shell.openExternal('https://github.com/kamelayadi1211/CLIK/releases/tag/pc');
      }
    } catch {}
  }
}
app.whenReady().then(() => { setTimeout(checkUpdates, 8000); setInterval(checkUpdates, 5 * 60 * 1000); });
