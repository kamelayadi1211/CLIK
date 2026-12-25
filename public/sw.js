/* Clik — service worker : l'application s'ouvre tout de suite, même avec un réseau lent */
const VERSION = '2026.12.25-1';
const CACHE = 'clik-shell-' + VERSION;
const SHELL = ['/', '/boot.js', '/app.css', '/app.js', '/i18n-en.js', '/studio.js', '/favicon.png', '/logo-dark-192.png', '/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/ws') return;
  // réseau d'abord (3 s max) : la nouvelle version arrive dès l'ouverture ; sinon la copie du téléphone
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r, { cache: 'no-store' }).then(res => { if (res.ok) c.put(r, res.clone()); return res; });
    if (!hit) return net.catch(() => Response.error());
    return Promise.race([net, new Promise(ok => setTimeout(() => ok(hit), 3000))]).catch(() => hit);
  }));
});

/* notifications push */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil((async () => {
    // si l'app est ouverte et visible, pas de notification en plus
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (cs.some(c => c.visibilityState === 'visible')) return;
    await self.registration.showNotification(d.title || 'Clik', { body: d.body || '', icon: d.icon || '/icon-192.png', badge: '/icon-192.png', tag: d.tag, renotify: !!d.tag, data: { url: d.url || '/' }, requireInteraction: !!d.requireInteraction });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = cs[0];
    if (c) { await c.focus(); return; }
    await self.clients.openWindow(e.notification.data?.url || '/');
  })());
});
