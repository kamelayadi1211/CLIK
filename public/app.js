/* Clik — client */
(() => {
const $ = id => document.getElementById(id);
const PALETTE = ['#2438ff', '#0b0b0f', '#ff3b30', '#14a660', '#ff8a00', '#7a5cff', '#00a3c4', '#d6337a'];
const REACTIONS = ['❤️', '😂', '😮', '😢', '👍', '🔥'];
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
const LANG = store.get('clik-lang') || ((navigator.language || 'fr').slice(0, 2) === 'en' ? 'en' : 'fr');
const LOC = LANG === 'en' ? 'en-GB' : 'fr-FR';
document.documentElement.lang = LANG;
const EN = LANG === 'en';
const ACCENTS = [['#2438ff', '#4a5bff', EN ? 'Blue' : 'Bleu'], ['#7c4dff', '#9b7bff', EN ? 'Purple' : 'Violet'], ['#ff2d87', '#ff5aa3', EN ? 'Pink' : 'Rose'], ['#ff7a1a', '#ff9a4d', 'Orange'], ['#12b76a', '#34d08a', EN ? 'Green' : 'Vert'], ['#0aa5c0', '#2cc4de', EN ? 'Teal' : 'Turquoise']];
function applyAccent() {
  const id = Number(store.get('clik-accent')) || 0, a = ACCENTS[id] || ACCENTS[0];
  const dark = false;
  if (id === 0) document.documentElement.style.removeProperty('--blue'); else document.documentElement.style.setProperty('--blue', dark ? a[1] : a[0]);
}
applyAccent();
matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change', applyAccent);
const CHAT_THEMES = EN ? [['', 'None'], ['sunset', 'Sunset'], ['ocean', 'Ocean'], ['mint', 'Mint'], ['grape', 'Grape'], ['night', 'Night'], ['candy', 'Candy'], ['paper', 'Paper']]
  : [['', 'Aucun'], ['sunset', 'Coucher de soleil'], ['ocean', 'Océan'], ['mint', 'Menthe'], ['grape', 'Raisin'], ['night', 'Nuit'], ['candy', 'Bonbon'], ['paper', 'Papier']];
const prefs = new Map();   // id de la personne -> { theme, pinned }
const pinnedChat = id => !!prefs.get(id)?.pinned;


/* ---------- petits outils ---------- */
const quality = () => { try { return localStorage.getItem('clik-quality') === 'max' ? 'max' : 'normal'; } catch { return 'normal'; } };
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  if (tag === 'img') el.decoding = 'async';
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const ICONS = {
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  video: '<path d="m16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 11"/><rect x="2" y="6" width="14" height="12" rx="3"/>',
  back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>',
  photo: '<rect width="18" height="18" x="3" y="3" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
  msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  group: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  block: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  flag: '<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 14v3M14 20h3M20 20h0"/>',
  bellx: '<path d="M6 8a6 6 0 0 1 9.5-4.9M18 8c0 4 1 6 2 7.5M3 17s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0M3 3l18 18"/>',
  more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="3"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  gear: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  vol: '<path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  volx: '<path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  comment: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
  send: '<path d="m22 2-7 20-4-9-9-4zM22 2 11 13"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  sparkle: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  chart: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  flip: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  userplus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  edit: '<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.7 8.97a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  reply: '<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  pin: '<path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  palette: '<circle cx="13.5" cy="6.5" r=".6"/><circle cx="17.5" cy="10.5" r=".6"/><circle cx="8.5" cy="7.5" r=".6"/><circle cx="6.5" cy="12.5" r=".6"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.17-.84-.44-1.13-.27-.29-.43-.68-.43-1.12a1.64 1.64 0 0 1 1.67-1.67H16c3.05 0 5.5-2.45 5.5-5.5C21.5 6 17.5 2 12 2z"/>',
};
const FILLED = {
  play: '<path d="M7 4v16l13-8z"/>',
  pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z"/>',
  dots: '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>',
};
function ic(name, size = 20) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  if (FILLED[name]) { s.setAttribute('fill', 'currentColor'); s.innerHTML = FILLED[name]; }
  else {
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.75');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.innerHTML = ICONS[name];
  }
  return s; // contenu fixe, jamais de données utilisateur
}
const colorFor = u => { let n = 0; for (const ch of u) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[n % PALETTE.length]; };
const initials = name => name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
const mu = id => '/api/media/' + id;
function avatar(user, size = 46, withStatus = true) {
  const el = h('div', { class: 'av' + (user.v ? ' vf vf-' + user.v : '') + (withStatus && online.has(user.id) ? ' online' : ''), style: `--s:${size}px;background:${colorFor(user.username)}`, 'data-uid': user.id });
  el.append(initials(user.name));
  if (user.avatar) el.append(h('img', { src: mu(user.avatar), alt: '', onerror: e => e.target.remove() }));
  if (withStatus) el.append(h('span', { class: 'on' }));
  return el;
}
const fmtTime = ts => new Date(ts).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' });
function fmtShort(ts) {
  const d = new Date(ts), t = new Date();
  if (d.toDateString() === t.toDateString()) return fmtTime(ts);
  const y = new Date(t); y.setDate(t.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Hier';
  if (t - d < 6 * 864e5) return d.toLocaleDateString(LOC, { weekday: 'short' });
  return d.toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
}
function fmtDay(ts) {
  const d = new Date(ts), t = new Date();
  if (d.toDateString() === t.toDateString()) return 'Aujourd’hui';
  const y = new Date(t); y.setDate(t.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Hier';
  return d.toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' });
}
const fmtDur = s => s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`;
const fmtClock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const parse = m => { try { return JSON.parse(m.body) || {}; } catch { return {}; } };
function callText(m, mine) {
  const c = parse(m);
  const kind = c.kind === 'video' ? 'vidéo' : 'audio';
  if (c.status === 'done') return { text: `Appel ${kind} · ${fmtDur(c.dur)}`, missed: false, kind: c.kind };
  if (c.status === 'declined') return { text: `Appel ${kind} refusé`, missed: !mine, kind: c.kind };
  if (c.status === 'cancelled') return { text: mine ? `Appel ${kind} annulé` : `Appel ${kind} manqué`, missed: !mine, kind: c.kind };
  return { text: mine ? `Appel ${kind} sans réponse` : `Appel ${kind} manqué`, missed: !mine, kind: c.kind };
}
const gcache = new Map(); // réponses GET gardées 20 s : un 2e clic est instantané
const CACHEABLE = /^\/api\/(suggestions|reels|stories|saves)(\?|$)/;
async function api(path, body) {
  const get = body === undefined;
  if (get && CACHEABLE.test(path)) {
    const c = gcache.get(path);
    if (c && Date.now() - c.t < 20000) return c.p;
    const p = rawApi(path); gcache.set(path, { t: Date.now(), p });
    p.catch(() => gcache.delete(path));
    return p;
  }
  if (!get) gcache.clear();
  return rawApi(path, body);
}
async function rawApi(path, body) {
  const res = await fetch(path, body !== undefined ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Erreur réseau.'), data, { status: res.status });
  return data;
}
/* on charge en arrière-plan ce que tu vas probablement ouvrir */
function warmUp() {
  const go = () => {
    ['/api/suggestions', '/api/reels', '/api/saves'].forEach(p => api(p).catch(() => {}));
    if (me) fetchProfile(me.username).catch(() => {});
    [...convos.keys()].filter(id => !threads.has(id)).slice(0, 8).forEach(id =>
      rawApi('/api/messages/' + id).then(d => {
        if (threads.has(id)) return;
        threads.set(id, d.messages); hasMore.set(id, d.more); iBlocked.set(id, d.blocked);
        store.set('clik-t' + id, JSON.stringify(d.messages.slice(-40)));
      }).catch(() => {}));
  };
  (window.requestIdleCallback || (f => setTimeout(f, 600)))(go);
}
let toastT;
/* vibrations (Android navigateur : navigator.vibrate ; apps iPhone/Android : plugin Haptics) */
function buzz(kind) {
  try {
    if (store.get('clik-haptic') === 'off') return;
    const H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
    if (H) {
      if (kind === 'tap') H.impact({ style: 'LIGHT' });
      else if (kind === 'like') H.impact({ style: 'MEDIUM' });
      else if (kind === 'msg') H.notification({ type: 'SUCCESS' });
      else if (kind === 'ring') H.vibrate({ duration: 600 });
      return;
    }
    if (!navigator.vibrate) return;
    navigator.vibrate({ tap: 8, like: [12, 40, 18], msg: [20, 50, 20], ring: [500, 250, 500] }[kind] || 8);
  } catch {}
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('button, .row, .tabbar [data-tab], [role=button], .st, .pview-open')) buzz('tap'); }, true);
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3000);
}

/* ---------- état ---------- */
let me = null, socket = null;
let tab = 'messages';
let chatId = null;          // discussion ouverte
let profileFrom = null;     // 'chat' si le profil a été ouvert depuis une discussion
let discoverUser = null;    // profil ouvert dans « Découvrir »
let selId = null;           // message dont la barre d'actions est ouverte
const online = new Set();
const convos = new Map();   // id -> { user, last, unread }
let mutedSet = new Set(), streaks = {};
const VB_SVG = '<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 1.8l2.5 2.1 3.2-.4 1.1 3 2.8 1.7-1 3.1 1 3.1-2.8 1.7-1.1 3-3.2-.4L12 22.2l-2.5-2.1-3.2.4-1.1-3-2.8-1.7 1-3.1-1-3.1 2.8-1.7 1.1-3 3.2.4z" fill="currentColor"/><path d="m8.2 12.2 2.6 2.6 5-5.2" stroke="#fff" fill="none" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function vb(u) { if (!u || !u.v) return null; const e = h('span', { class: 'vb vb-' + u.v, title: EN ? 'Verified account' : 'Compte vérifié', 'aria-label': EN ? 'Verified' : 'Vérifié' }); e.innerHTML = VB_SVG; return e; }
function streakEl(id) { const s = streaks[id]; return s ? h('span', { class: 'streak' + (s.risk ? ' risk' : ''), title: (EN ? 'Streak: ' : 'Série : ') + s.n + (EN ? ' days' : ' jours') + (s.risk ? (EN ? ' — write today to keep it!' : ' — écris aujourd’hui pour la garder !') : ''), text: '🔥' + s.n }) : null; }
async function loadStreaks() { try { streaks = (await api('/api/streaks?tz=' + new Date().getTimezoneOffset())).streaks || {}; renderList(); if (chatId) renderPeerStatus(); } catch {} }
const threads = new Map();  // id -> [messages]
const hasMore = new Map();
const iBlocked = new Map(); // id -> true si je l'ai bloqué
const app = () => $('app');

/* ================= AUTH ================= */
let mode = 'login';     // login | signup | forgot | reset
let resetFor = '';
const TEXTS = {
  login:  ['Content de te revoir.', 'Connecte-toi pour retrouver tes discussions.', 'Se connecter'],
  signup: ['Rejoins la bande.', 'Ça prend dix secondes.', 'Créer mon compte'],
  forgot: ['Mot de passe oublié', 'Écris ton pseudo ou ton e-mail, on t’envoie un code.', 'Envoyer le code'],
  reset:  ['Nouveau mot de passe', 'Entre le code reçu par e-mail et choisis un nouveau mot de passe.', 'Changer le mot de passe']
};
function swapAnim(from, to) {
  const dir = (to === 'signup' || (to === 'forgot' || to === 'reset') && from !== 'signup') ? 'swap-r' : 'swap-l';
  const form = $('auth-form'), box = form.closest('.auth-box') || form.parentElement;
  [form, box].forEach(e => e.classList.remove('swap-r', 'swap-l'));
  [...form.children].forEach((el, i) => el.style.setProperty('--i', i));
  box.querySelector('.auth-title')?.style.setProperty('--i', 0); box.querySelector('.auth-sub')?.style.setProperty('--i', 1);
  void form.offsetWidth;
  [form, box].forEach(e => e.classList.add(dir));
  clearTimeout(swapAnim.t); swapAnim.t = setTimeout(() => [form, box].forEach(e => e.classList.remove('swap-r', 'swap-l')), 1000);
}
function setMode(m) {
  const prevMode = mode; mode = m;
  const t = TEXTS[m], sign = m === 'signup', forgot = m === 'forgot', reset = m === 'reset', log = m === 'login';
  $('auth-title').textContent = t[0]; $('auth-sub').textContent = t[1];
  $('auth-tabs').dataset.mode = m === 'signup' ? 'signup' : 'login';
  $('auth-tabs').hidden = forgot || reset;
  $('tab-login').setAttribute('aria-selected', !sign);
  $('tab-signup').setAttribute('aria-selected', sign);
  $('f-name').hidden = !sign;
  $('f-extra').hidden = !sign;
  $('f-user').hidden = reset;
  $('user-label').textContent = forgot ? 'Pseudo ou e-mail' : 'Pseudo';
  $('in-username').placeholder = forgot ? 'ton_pseudo ou toi@mail.com' : 'ton_pseudo';
  $('f-code').hidden = !reset;
  $('f-pass').hidden = forgot;
  $('pass-label').textContent = reset ? 'Nouveau mot de passe' : 'Mot de passe';
  $('pw-hint').hidden = !(sign || reset);
  $('forgot-link').hidden = !log;
  $('auth-back').hidden = !(forgot || reset);
  $('auth-switch').hidden = forgot || reset; $('auth-switch').textContent = sign ? 'Déjà un compte ? Connecte-toi' : 'Pas de compte ? Inscris-toi';
  $('auth-submit').firstElementChild.textContent = t[2];
  $('auth-error').hidden = true; $('auth-info').hidden = true;
  document.querySelectorAll('.auth-form input').forEach(i => i.removeAttribute('aria-invalid'));
  if (prevMode !== m && !$('auth').hidden) swapAnim(prevMode, m);
  (sign ? $('in-name') : reset ? $('in-code') : $('in-username')).focus();
}
document.querySelectorAll('#auth-tabs button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
$('auth-switch').onclick = () => setMode(mode === 'signup' ? 'login' : 'signup');
$('forgot-link').onclick = () => setMode('forgot');
$('auth-back').onclick = () => setMode('login');
$('pw-toggle').onclick = () => {
  const i = $('in-password'), show = i.classList.contains('pw-mask');
  i.classList.toggle('pw-mask', !show);
  $('pw-toggle').textContent = show ? 'Cacher' : 'Voir';
};
$('in-birth').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); const y = Number(e.target.value); $('f-parental').hidden = !(e.target.value.length === 4 && new Date().getFullYear() - y < 16); });
$('in-code').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); });
$('auth-form').onsubmit = async e => {
  e.preventDefault();
  const btn = $('auth-submit'), err = $('auth-error');
  if (btn.getAttribute('aria-busy') === 'true') return;
  document.querySelectorAll('.auth-form input').forEach(i => i.removeAttribute('aria-invalid'));
  err.hidden = true; $('auth-info').hidden = true; btn.setAttribute('aria-busy', 'true');
  try {
    if (mode === 'forgot') {
      const ident = $('in-username').value.trim();
      const r = await api('/api/password/forgot', { identifier: ident, lang: EN ? 'en' : 'fr' });
      resetFor = ident;
      setMode('reset');
      $('auth-info').textContent = r.hint ? `Code envoyé à ${r.hint}. Pense à regarder tes spams.` : 'Si ce compte a un e-mail confirmé, un code vient d’être envoyé.';
      $('auth-info').hidden = false;
      if (r.debugCode) { $('in-code').value = r.debugCode; }
    } else if (mode === 'reset') {
      const { user } = await api('/api/password/reset', { identifier: resetFor, code: $('in-code').value, password: $('in-password').value }).then(async () => api('/api/me').then(d => ({ user: { ...d.user, bio: d.bio, email: d.email } })));
      enter(user);
    } else {
      const body = { username: $('in-username').value.trim().replace(/^@/, ''), password: $('in-password').value };
      if (mode === 'signup') Object.assign(body, { name: $('in-name').value, birthYear: Number($('in-birth').value), parental: $('in-parental').checked, consent: $('in-consent').checked, website: $('in-website').value });
      const { user } = await api(mode === 'signup' ? '/api/signup' : '/api/login', body);
      enter(user, null, mode === 'signup');
    }
  } catch (ex) {
    err.textContent = ex.message; err.hidden = false; $('auth-info').hidden = true;
    const f = ex.field ? ($('in-' + ex.field)) : null;       // birth, consent, parental, password…
    if (f) { f.setAttribute('aria-invalid', 'true'); f.focus(); }
    const form = $('auth-form'); form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
  } finally { btn.removeAttribute('aria-busy'); }
};

/* ================= ENTRÉE ================= */
const wipeLocal = () => { try { Object.keys(localStorage).filter(k => k === 'clik-boot' || k.startsWith('clik-t') || k === 'clik-stories').forEach(k => localStorage.removeItem(k)); } catch {} };
let snapT;
function saveSnap() {
  clearTimeout(snapT);
  snapT = setTimeout(() => { if (me && consent() !== 'essential') store.set('clik-boot', JSON.stringify({ user: me, cv: { conversations: [...convos.values()] } })); }, 600);
}
async function boot() {
  let snap = null; try { snap = JSON.parse(store.get('clik-boot') || 'null'); } catch {}
  if (snap && snap.user && snap.cv) {
    // l'app s'ouvre tout de suite avec ce que le téléphone connaît, puis se met à jour
    try { await enter(snap.user, snap.cv); } catch {}
    const sp = $('splash'); sp.classList.add('out'); setTimeout(() => sp.remove(), 300);
    const first = await window.__me;
    if (first === undefined) return;                       // réseau/serveur en panne : on reste connecté avec ce qu'on a
    if (!first) { wipeLocal(); location.reload(); return; } // 401 : session vraiment expirée
    window.__admin = !!first.admin;
    me = { ...me, ...first.user, bio: first.bio, email: first.email, pendingEmail: first.pendingEmail, private: first.private, status: first.status };
    refreshMeIcon(); setActBadge(first.activity || 0);
    const cv = await window.__cv; if (cv) { await loadConvos(cv); renderList(); }
    saveSnap();
    return;
  }
  try {
    const first = await window.__me;
    if (first === undefined) { const sn = (() => { try { return JSON.parse(store.get('clik-boot') || 'null'); } catch { return null; } })(); if (sn && sn.user) { await enter(sn.user, sn.cv); const sp0 = $('splash'); sp0.classList.add('out'); setTimeout(() => sp0.remove(), 300); return; } }
    if (!first) throw 0;
    window.__admin = !!first.admin;
    await enter({ ...first.user, bio: first.bio, email: first.email, pendingEmail: first.pendingEmail, private: first.private, status: first.status, activity: first.activity }, await window.__cv);
  } catch { $('auth').hidden = false; setMode('login'); }
  const sp = $('splash'); sp.classList.add('out'); setTimeout(() => sp.remove(), 300);
}
async function enter(user, pre, fresh) {
  me = user;
  $('auth').hidden = true; app().hidden = false;
  if (user.private === undefined) api('/api/me').then(d => { window.__admin = !!d.admin; Object.assign(me, { hideSeen: d.hideSeen, private: d.private, email: d.email, pendingEmail: d.pendingEmail, status: d.status }); setActBadge(d.activity || 0); }).catch(() => {});
  refreshMeIcon();
  connect();
  api('/api/chat-prefs').then(d => { prefs.clear(); Object.entries(d.prefs).forEach(([k, v]) => prefs.set(Number(k), v)); renderList(); if (chatId) applyChatTheme(); }).catch(() => {});
  refreshPush();
  try { await loadConvos(pre); } catch {}
  loadGroups();
  warmUp(); loadStreaks();
  setTab('messages');
  if (matchMedia('(min-width:821px)').matches && convos.size) openChat([...convos.values()][0].user.id);
  setActBadge(user.activity || 0);
  checkAnnouncement(); openPendingProfile();
  if (fresh) setTimeout(() => emailModal(true), 700);
  if (!store.get('clik-onboarded')) setTimeout(() => { if (!document.querySelector('.pg')) permissionsPage(true); }, fresh ? 1500 : 900);
}
function refreshMeIcon() { $('tab-me-ico').replaceChildren(avatar(me, 26, false)); }
const isDesktop = () => matchMedia('(min-width:821px)').matches;

/* ================= NAVIGATION ================= */
function showPane(name) {
  ['empty', 'chat', 'profile', 'settings', 'reels'].forEach(n => { $('pane-' + n).hidden = n !== name; });
  if (name !== 'reels') pauseReels();
  const detail = (name === 'chat' || name === 'profile') && (tab === 'messages' || tab === 'discover');
  app().dataset.view = detail ? 'detail' : 'list';
}
document.querySelectorAll('#tabbar button').forEach(b => b.onclick = () => setTab(b.dataset.tab));

let prevTab = null;
function setTab(t) {
  const was = tab; prevTab = was;
  tab = t;
  app().dataset.tab = t;
  try { requestAnimationFrame(() => window.__syncTheme && window.__syncTheme()); setTimeout(() => window.__syncTheme && window.__syncTheme(), 120); } catch {}
  document.querySelectorAll('#tabbar button').forEach(b => b.setAttribute('aria-current', String(b.dataset.tab === (t === 'settings' ? 'me' : t))));
  $('search').value = ''; selId = null;
  if (t !== 'messages') $('stories').hidden = true;
  if (t === 'messages') {
    loadStories();
    $('side-title').textContent = 'Messages'; $('search').placeholder = 'Chercher une discussion';
    renderList();
    if (chatId && isDesktop()) showPane('chat');
    else { $('empty-text').textContent = 'Choisis une discussion pour commencer.'; showPane('empty'); app().dataset.view = 'list'; }
  } else if (t === 'discover') {
    $('side-title').textContent = 'Découvrir'; $('search').placeholder = 'Chercher un pseudo ou un nom';
    renderDiscover('');
    if (discoverUser && isDesktop()) openProfile(discoverUser);
    else { $('empty-text').textContent = 'Cherche quelqu’un pour voir son profil.'; showPane('empty'); app().dataset.view = 'list'; }
  } else if (t === 'reels') {
    showPane('reels'); renderReels();
  } else if (t === 'me') {
    const pp = $('pane-profile');
    pp.classList.toggle('back-in', was === 'settings');
    if (was === 'settings') pp.addEventListener('animationend', () => pp.classList.remove('back-in'), { once: true });
    openProfile(me.username);
  } else if (t === 'settings') {
    renderSettings(); showPane('settings');
  }
}

/* ================= TEMPS RÉEL ================= */
function createSocket() {
  const handlers = {}, acks = new Map(), queue = [];
  let ws, seq = 0, retry = 0, pingT;
  function open() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => {
      retry = 0; queue.splice(0).forEach(s => ws.send(s));
      if (document.hidden) ws.send(JSON.stringify({ t: 'vis', d: { v: false } }));
      clearInterval(pingT); pingT = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000);
    };
    ws.onmessage = e => {
      if (e.data === 'pong') return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'ack') { const f = acks.get(m.id); acks.delete(m.id); f && f(m.d); }
      else (handlers[m.t] || []).forEach(f => f(m.d));
    };
    ws.onclose = () => { clearInterval(pingT); setTimeout(open, Math.min(10000, 500 * 2 ** retry++)); };
  }
  open();
  return {
    on(t, f) { (handlers[t] ||= []).push(f); },
    emit(t, d, ack) {
      const m = { t, d };
      if (ack) { m.id = ++seq; acks.set(m.id, ack); }
      const s = JSON.stringify(m);
      ws.readyState === 1 ? ws.send(s) : queue.push(s);
    },
  };
}
function connect() {
  socket = createSocket();
  socket.on('presence:list', ids => { online.clear(); ids.forEach(id => online.add(id)); refreshPresence(); });
  socket.on('presence', ({ id, online: on }) => { on ? online.add(id) : online.delete(id); refreshPresence(); });
  socket.on('msg:new', onMessage);
  socket.on('msg:read', ({ by }) => {
    (threads.get(by) || []).forEach(m => { if (m.sender === me.id) m.read = 1; });
    if (chatId === by) renderReceipt();
  });
  socket.on('msg:deleted', ({ id }) => {
    for (const [pid, list] of threads) {
      const m = list.find(x => x.id === id); if (!m) continue;
      m.deleted = 1; m.body = ''; m.react = null;
      if (convos.get(pid)?.last?.id === id) convos.get(pid).last = { ...convos.get(pid).last, deleted: 1, body: '' };
      if (chatId === pid) renderThread(true);
    }
    for (const c of convos.values()) if (c.last?.id === id) { c.last = { ...c.last, deleted: 1, body: '' }; }
    if (tab === 'messages') renderList();
  });
  socket.on('msg:opened', ({ id }) => {
    for (const [pid, list] of threads) { const m = list.find(x => x.id === id); if (!m) continue; m.body = JSON.stringify({ once: 2 }); if (chatId === pid) renderThread(true); }
  });
  socket.on('msg:edited', ({ id, body }) => {
    for (const [pid, list] of threads) {
      const m = list.find(x => x.id === id); if (!m) continue;
      m.body = body; m.edited = 1;
      if (convos.get(pid)?.last?.id === id) convos.get(pid).last = { ...convos.get(pid).last, body };
      if (chatId === pid) renderThread(true);
    }
    if (tab === 'messages') renderList();
  });
  socket.on('gmsg:new', onGroupMsg);
  socket.on('gmsg:deleted', ({ id, group_id }) => {
    if (gOpen && gOpen.gid === group_id) { const m = gOpen.msgs.find(x => x.id === id); if (m) { m.deleted = 1; m.body = ''; paintGroup(false); } }
    const g = groups.get(group_id); if (g?.last?.id === id) { g.last.deleted = 1; g.last.body = ''; if (tab === 'messages') renderList(); }
  });
  socket.on('gmsg:react', ({ id, group_id, react }) => { if (gOpen?.gid === group_id) { const m = gOpen.msgs.find(x => x.id === id); if (m) { m.react = react; paintGroup(false); } } });
  socket.on('gmsg:poll', ({ id, group_id, votes }) => { if (gOpen?.gid === group_id) { const m = gOpen.msgs.find(x => x.id === id); if (m) { m.votes = votes; paintGroup(false); } } });
  socket.on('group:update', async ({ id, removed }) => {
    if (removed) { if (gOpen?.gid === id) { closeGroupPage(); toast(EN ? 'You’re no longer in this group.' : 'Tu n’es plus dans ce groupe.'); } groups.delete(id); if (tab === 'messages') renderList(); return; }
    await loadGroups();
    if (gOpen?.gid === id) { try { const d = await api('/api/groups/' + id); gOpen.group = d.group; gOpen.members = d.members; gOpen.msgs = d.messages; gOpen.page.page.querySelector('h2').textContent = d.group.name; paintGroup(false); } catch {} }
  });
  socket.on('msg:poll', ({ id, votes }) => {
    for (const [pid, list] of threads) { const m = list.find(x => x.id === id); if (!m) continue; m.votes = votes; if (chatId === pid) renderThread(true); }
  });
  socket.on('msg:react', ({ id, react }) => {
    for (const [pid, list] of threads) {
      const m = list.find(x => x.id === id); if (!m) continue;
      m.react = react;
      if (chatId === pid) renderThread(true);
    }
  });
  socket.on('follow', ({ from }) => {
    bumpAct();
    toast(`@${from.username} s’est abonné à toi`);
    if (tab === 'me') openProfile(me.username);
  });
  socket.on('typing', ({ from }) => showTyping(from));
  socket.on('post:like', ({ from }) => { bumpAct(); toast(`❤️ @${from.username} a aimé ta publication`); notify(from, 'a aimé ta publication'); });
  socket.on('reel:like', ({ from }) => { bumpAct(); toast(`❤️ @${from.username} a aimé ton reel`); notify(from, 'a aimé ton reel'); });
  socket.on('comment', ({ from, kind, text }) => { bumpAct(); toast(`💬 @${from.username} a commenté ${kind === 'reel' ? 'ton reel' : 'ta publication'}`); notify(from, 'a commenté : ' + text); });
  socket.on('follow:request', ({ from }) => { bumpAct(); toast(`@${from.username} veut s’abonner à ton compte`); notify(from, 'veut s’abonner à ton compte'); if (tab === 'settings') renderSettings(); });
  socket.on('follow:accepted', ({ from }) => { bumpAct(); toast(`@${from.username} a accepté ta demande`); profCache.delete(from.username); });
  socket.on('story:like', ({ from }) => { bumpAct(); toast(`❤️ @${from.username} a aimé ta story`); notify(from, 'a aimé ta story'); });
  socket.on('mention', ({ from, where }) => (bumpAct(), toast(`@${from.username} t’a cité dans ${where === 'story' ? 'une story' : 'une publication'}`)));
  socket.on('call:incoming', onIncoming);
  socket.on('call:accepted', onAccepted);
  socket.on('call:taken', ({ callId }) => { if (call && call.id === callId && call.state === 'ringing-in') closeCall(); });
  socket.on('call:ended', onEnded);
  socket.on('rtc:signal', onSignal);
}
function refreshPresence() {
  document.querySelectorAll('.av[data-uid]').forEach(el => el.classList.toggle('online', online.has(+el.dataset.uid)));
  if (chatId) renderPeerStatus();
}

/* ================= LISTE DES DISCUSSIONS ================= */
async function loadConvos(pre) {
  const { conversations, muted } = pre || await api('/api/conversations');
  mutedSet = new Set(muted || []);
  convos.clear();
  conversations.forEach(c => convos.set(c.user.id, c));
}

const sortedConvos = () => [...convos.values()].sort((a, b) => (pinnedChat(b.user.id) - pinnedChat(a.user.id)) || ((b.last?.id || 0) - (a.last?.id || 0)));
function updateBadges() {
  const n = [...convos.values()].reduce((s, c) => s + (c.unread || 0), 0) + [...groups.values()].reduce((s, g) => s + (g.muted ? 0 : g.unread || 0), 0);
  document.title = n ? `(${n}) Clik` : 'Clik';
  const b = $('tab-badge'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
}
function previewOf(c) {
  const m = c.last; if (!m) return 'Nouvelle discussion';
  const mine = m.sender === me.id;
  if (m.deleted) return 'Message supprimé';
  if (m.kind === 'call') return callText(m, mine).text;
  const pre = mine ? 'Toi : ' : '';
  if (m.kind === 'image') return pre + 'Photo';
  if (m.kind === 'poll') return pre + '📊 ' + (parse(m).q || (EN ? 'Poll' : 'Sondage'));
  if (m.kind === 'voice') return pre + 'Message vocal · ' + fmtClock(parse(m).dur || 0);
  return pre + m.body;
}
function renderList() {
  if (tab !== 'messages') return;
  const q = $('search').value.trim().toLowerCase().replace(/^@/, '');
  $('side-label').textContent = EN ? 'Chats' : 'Discussions';
  const dms = sortedConvos().filter(c => !q || (c.user.name + ' ' + c.user.username).toLowerCase().includes(q)).map(c => ({ t: 'dm', c, pin: pinnedChat(c.user.id), ts: c.last?.created || 0 }));
  const gs = [...groups.values()].filter(g => !q || g.name.toLowerCase().includes(q)).map(g => ({ t: 'g', g, pin: false, ts: g.last?.created || 0 }));
  const items = [...dms, ...gs].sort((a, b) => (b.pin - a.pin) || (b.ts - a.ts));
  const list = $('list');
  if (!items.length) {
    list.replaceChildren(h('div', { class: 'hint-box' },
      h('p', { text: q ? 'Aucune discussion avec ce nom.' : 'Aucune discussion pour l’instant.' }),
      h('button', { class: 'btn-small primary', text: 'Trouver quelqu’un', onclick: () => setTab('discover') })));
  } else {
    list.replaceChildren(...items.map(it => it.t === 'g' ? groupRow(it.g) : (c => h('button', { class: 'row', 'aria-current': String(chatId === c.user.id), onclick: () => openChat(c.user.id) },
      avatar(c.user),
      h('div', { class: 'row-main' },
        h('div', { class: 'row-top' }, h('span', { class: 'row-name' }, c.user.name, vb(c.user), streakEl(c.user.id)), pinnedChat(c.user.id) ? h('span', { class: 'row-pin', 'aria-label': 'Épinglée' }, ic('pin', 13)) : null, c.last ? h('span', { class: 'row-time', text: fmtShort(c.last.created) }) : null),
        h('div', { class: 'row-sub' + (c.unread ? ' strong' : ''), text: previewOf(c) })),
      c.unread ? h('span', { class: 'badge', text: c.unread > 99 ? '99+' : c.unread }) : null))(it.c)));
  }
  updateBadges(); saveSnap();
}

/* ================= DÉCOUVRIR ================= */
let searchSeq = 0, searchT;
async function renderDiscover(q) {
  const list = $('list'), seq = ++searchSeq;
  q = q.trim().replace(/^@/, '');
  $('side-label').textContent = q ? 'Résultats' : 'Suggestions';
  try {
    const { users } = await api(q ? '/api/users?q=' + encodeURIComponent(q) : '/api/suggestions');
    if (seq !== searchSeq || tab !== 'discover') return;
    list.replaceChildren(...(users.length ? users.map(u => personRow(u)) : [h('p', { class: 'hint-box', text: q ? `Personne avec « ${q} ».` : 'Personne à suggérer pour l’instant. Invite tes amis sur Clik !' })]));
  } catch (ex) { if (seq === searchSeq) list.replaceChildren(h('p', { class: 'hint-box', text: ex.message })); }
}
function personRow(u, onClick) {
  return h('div', { class: 'prow click', role: 'button', tabindex: '0', onpointerdown: () => prefetchProfile(u.username), onclick: () => (onClick ? onClick(u) : (discoverUser = u.username, openProfile(u.username, null, u))),
    onkeydown: e => { if (e.key === 'Enter') e.currentTarget.click(); } },
    avatar(u), h('div', { class: 'row-main' }, h('div', { class: 'row-name' }, u.name, vb(u)), h('div', { class: 'row-sub', text: '@' + u.username + (u.mutual ? (EN ? ' · ' + u.mutual + ' mutual' : ' · ' + u.mutual + ' en commun') : '') })));
}
$('search').addEventListener('input', e => {
  if (tab === 'messages') return renderList();
  if (tab === 'discover') { clearTimeout(searchT); searchT = setTimeout(() => renderDiscover(e.target.value), 200); }
});

/* ================= DISCUSSION ================= */
async function openChat(id, hint) {
  if (tab !== 'messages') { tab = 'messages'; app().dataset.tab = 'messages'; document.querySelectorAll('#tabbar button').forEach(b => b.setAttribute('aria-current', String(b.dataset.tab === 'messages'))); $('side-title').textContent = 'Messages'; $('search').placeholder = 'Chercher une discussion'; $('search').value = ''; }
  chatId = id; selId = null; setReply(null);
  const c = convos.get(id);
  const user = c?.user || hint;
  showPane('chat');
  if (user) renderPeer(user);
  $('msgs').replaceChildren();
  $('composer').hidden = false; $('recorder').hidden = true; $('blocked-note').hidden = true;
  renderList();
  if (!threads.has(id)) { try { const c0 = JSON.parse(store.get('clik-t' + id) || 'null'); if (c0) { threads.set(id, c0); hasMore.set(id, true); } } catch {} }
  if (threads.has(id)) renderThread();
  try {
    const data = await api('/api/messages/' + id);
    if (chatId !== id) return;
    threads.set(id, data.messages); hasMore.set(id, data.more);
    store.set('clik-t' + id, JSON.stringify(data.messages.slice(-40)));
    iBlocked.set(id, data.blocked);
    if (!convos.has(id)) convos.set(id, { user: data.user, last: null, unread: 0 });
    convos.get(id).unread = 0; convos.get(id).user = data.user;
    renderPeer(data.user); renderThread(); renderList(); applyBlockedUI();
  } catch (ex) { toast(ex.message); }
  if (isDesktop()) $('text').focus();
}
$('back').onclick = () => { chatId = null; stopRec(false); renderList(); $('empty-text').textContent = 'Choisis une discussion pour commencer.'; showPane('empty'); app().dataset.view = 'list'; };
$('peer').onclick = () => { const u = convos.get(chatId)?.user; if (u) openProfile(u.username, 'chat', u); };

function applyBlockedUI() {
  const b = !!iBlocked.get(chatId);
  $('composer').hidden = b; $('blocked-note').hidden = !b;
  $('call-audio').disabled = b; $('call-video').disabled = b;
}
$('unblock-inline').onclick = async () => {
  try { await api('/api/unblock', { id: chatId }); iBlocked.set(chatId, false); applyBlockedUI(); toast('Débloqué'); } catch (ex) { toast(ex.message); }
};

function renderPeer(user) {
  $('peer').replaceChildren(avatar(user, 40), h('div', {}, h('b', {}, user.name, vb(user), streakEl(user.id)), h('span', { class: 'mono', id: 'peer-status' })));
  renderPeerStatus();
}
function seenText(ts) {
  const d = new Date(ts), t = fmtTime(ts), today = new Date().toDateString() === d.toDateString(), yest = new Date(Date.now() - 864e5).toDateString() === d.toDateString();
  if (today) return EN ? 'last seen today at ' + t : 'vu aujourd’hui à ' + t;
  if (yest) return EN ? 'last seen yesterday at ' + t : 'vu hier à ' + t;
  return (EN ? 'last seen ' : 'vu le ') + d.toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
}
function renderPeerStatus() {
  const s = $('peer-status'); if (!s) return;
  const user = convos.get(chatId)?.user; if (!user) return;
  const on = online.has(chatId);
  s.textContent = on ? (EN ? '● online' : '● en ligne') : user.seen ? seenText(user.seen) : '@' + user.username;
  s.classList.toggle('live', on);
}

/* messages */
function voiceBars(seed, n = 28) {
  let x = 0; for (const ch of String(seed)) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return Array.from({ length: n }, () => { x = (x * 1664525 + 1013904223) >>> 0; return 5 + (x >>> 24) / 255 * 22; });
}
let curAudio = null;
function setVoiceUI(a) {
  if (!a?.ui) return;
  const { btn, bars, dur, total } = a.ui;
  btn.replaceChildren(ic(a.paused ? 'play' : 'pause', 15));
  const p = a.duration ? a.currentTime / a.duration : 0;
  bars.forEach((b, i) => b.classList.toggle('on', i / bars.length < p));
  dur.textContent = fmtClock(a.paused && a.currentTime === 0 ? total : Math.max(0, (a.duration || total) - a.currentTime));
}
function playVoice(m, ui) {
  const b = parse(m);
  if (curAudio && curAudio.mid === m.id) { curAudio.ui = ui; curAudio.paused ? curAudio.play().catch(() => {}) : curAudio.pause(); return; }
  if (curAudio) { curAudio.pause(); curAudio.currentTime = 0; setVoiceUI(curAudio); }
  const a = new Audio(mu(b.id)); a.mid = m.id; a.ui = ui; curAudio = a;
  a.ontimeupdate = a.onplay = a.onpause = () => setVoiceUI(a);
  a.onended = () => { a.currentTime = 0; setVoiceUI(a); };
  a.play().catch(() => toast('Lecture impossible.'));
}

function reactChips(m) {
  let r = {}; try { r = JSON.parse(m.react || '{}'); } catch {}
  const counts = {}; Object.values(r).forEach(e => { counts[e] = (counts[e] || 0) + 1; });
  const entries = Object.entries(counts);
  if (!entries.length) return null;
  return h('div', { class: 'reacts' }, entries.map(([e, n]) => h('button', { class: 'chip', title: 'Réagir', onclick: () => react(m, e) }, n > 1 ? `${e} ${n}` : e)));
}
async function react(m, emoji) {
  selId = null;
  try { await api('/api/messages/react', { id: m.id, emoji }); } catch (ex) { toast(ex.message); }
}
function editMsg(m) {
  const ta = h('textarea', { maxlength: 2000, rows: 4, style: 'width:100%' }); ta.value = m.body;
  const save = async () => { const v = ta.value.trim(); if (!v || v === m.body) return closeModal(); try { await api('/api/messages/edit', { id: m.id, text: v }); closeModal(); } catch (ex) { toast(ex.message); } };
  openModal(h('h3', { text: EN ? 'Edit message' : 'Modifier le message' }), ta,
    h('div', { class: 'modal-actions', style: 'margin-top:12px' }, h('button', { class: 'btn-small', text: EN ? 'Cancel' : 'Annuler', onclick: closeModal }), h('button', { class: 'btn-small primary', text: EN ? 'Save' : 'Enregistrer', onclick: save })));
  setTimeout(() => ta.focus(), 50);
}
async function unsend(m) {
  selId = null;
  try { await api('/api/messages/delete', { id: m.id }); } catch (ex) { toast(ex.message); }
}

let replyTo = null;   // { id, text, who }
function setReply(m) {
  const bar = $('reply-bar');
  if (!m) { replyTo = null; bar.hidden = true; bar.replaceChildren(); return; }
  const mine = m.sender === me.id, name = mine ? 'toi' : (convos.get(chatId)?.user.name || '');
  const t = m.kind === 'text' ? m.body : m.kind === 'image' ? '📷 Photo' : '🎤 Message vocal';
  replyTo = { id: m.id, text: t, who: name };
  bar.hidden = false;
  bar.replaceChildren(h('div', { class: 'rb-body' }, h('b', { text: 'Répondre à ' + name }), h('span', { text: t.slice(0, 90) })),
    h('button', { class: 'icon-btn', 'aria-label': 'Annuler la réponse', onclick: () => setReply(null) }, ic('close', 18)));
  text.focus();
}
const takeRef = () => { const r = replyTo; setReply(null); return r ? { k: 'msg', id: r.id } : undefined; };
function quoteNode(m, mine) {
  let r; try { r = m.ref ? JSON.parse(m.ref) : null; } catch {}
  if (!r) return null;
  const peer = convos.get(chatId)?.user;
  if (r.k === 'story') {
    const toMe = !mine;
    const thumbEl = r.media ? h('img', { src: mu(r.media), alt: '', onerror: e => e.target.remove() }) : null;
    return h('div', { class: 'quote story ' + (mine ? 'me' : 'them') }, thumbEl, h('span', { text: toMe ? 'A répondu à ta story' : 'Tu as répondu à sa story' }));
  }
  const who = r.from === me.id ? 'Toi' : (peer?.name || '');
  return h('button', { class: 'quote ' + (mine ? 'me' : 'them'), onclick: () => { const el = $('msgs').querySelector(`[data-id="${r.id}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200); } } },
    h('b', { text: who }), h('span', { text: r.text }));
}
function rowNode(m, prev) {
  const mine = m.sender === me.id;
  const gap = prev && prev.kind !== 'call' && prev.sender !== m.sender;
  const hasReact = !!reactChips(m);
  const row = h('div', { class: `mrow ${mine ? 'me' : 'them'}${gap ? ' gap' : ''}${hasReact ? ' has-react' : ''}${selId === m.id ? ' sel' : ''}`, 'data-id': m.id });
  let bubble;
  const side = mine ? 'me' : 'them';
  if (m.deleted) bubble = h('div', { class: `bubble deleted ${side}`, text: 'Message supprimé' });
  else if (m.kind === 'image' && parse(m).once) {
    const b = parse(m), done = b.once === 2;
    bubble = h('button', { class: `bubble once ${side}${done ? ' done' : ''}`, disabled: done || mine, onclick: () => openOnce(m) },
      ic('eye', 18), h('span', { text: done ? (mine ? (EN ? 'Opened' : 'Ouverte') : (EN ? 'Opened' : 'Ouverte')) : mine ? (EN ? 'View-once photo' : 'Photo à vue unique') : (EN ? 'Tap to view once' : 'Touche pour voir (1 fois)') }));
  } else if (m.kind === 'image') {
    const b = parse(m), src = m.local || mu(b.id);
    bubble = h('div', { class: `bubble image ${side}${m.pending ? ' pending-img' : ''}` },
      h('button', { 'aria-label': 'Agrandir la photo', onclick: () => openLightbox(src) },
        h('img', { src, alt: 'Photo', loading: 'lazy', width: b.w || null, height: b.h || null })));
  } else if (m.kind === 'poll') {
    const b = parse(m), v = (() => { try { return JSON.parse(m.votes || '{}'); } catch { return {}; } })(), total = Object.keys(v).length, mineV = v[me.id];
    bubble = h('div', { class: `bubble poll ${side}` }, h('b', { class: 'poll-q', text: '📊 ' + (b.q || '') }),
      ...(b.o || []).map((o, i) => { const n = Object.values(v).filter(x => x === i).length, pct = total ? Math.round(n / total * 100) : 0;
        return h('button', { class: 'poll-opt' + (mineV === i ? ' on' : ''), onclick: async () => { try { await api('/api/poll/vote', { id: m.id, opt: i }); } catch (ex) { toast(ex.message); } } },
          h('i', { style: `width:${pct}%` }), h('span', { text: o }), h('em', { text: total ? n + '' : '' })); }),
      h('small', { class: 'poll-n', text: total ? total + (EN ? (total === 1 ? ' vote' : ' votes') : (total === 1 ? ' vote' : ' votes')) : (EN ? 'Tap to vote' : 'Touche pour voter') }));
  } else if (m.kind === 'voice') {
    const b = parse(m), bars = voiceBars(b.id || m.id).map(v => h('i', { style: `height:${v}px` }));
    const btn = h('button', { class: 'vplay', 'aria-label': 'Écouter' });
    const dur = h('span', { class: 'vdur', text: fmtClock(b.dur || 0) });
    const ui = { btn, bars, dur, total: b.dur || 0 };
    btn.append(ic('play', 15));
    btn.onclick = () => { if (!m.pending) playVoice(m, ui); };
    if (curAudio?.mid === m.id) { curAudio.ui = ui; setVoiceUI(curAudio); }
    bubble = h('div', { class: `bubble voice ${side}` }, h('div', { class: 'voice' }, btn, h('div', { class: 'vbars' }, bars), dur));
  } else {
    bubble = h('div', { class: `bubble ${side}${m.pending ? ' pending' : ''}`, title: fmtTime(m.created) }, m.body, m.edited ? h('small', { class: 'edited', text: EN ? ' · edited' : ' · modifié' }) : null);
  }
  const q = m.deleted ? null : quoteNode(m, mine);
  const line = h('div', { class: 'mline' }, bubble);
  if (!m.deleted && !m.pending) {
    line.append(h('button', { class: 'more', 'aria-label': 'Actions', onclick: e => { e.stopPropagation(); selId = selId === m.id ? null : m.id; renderThread(true); } }, ic('dots', 16)));
    row.ondblclick = () => { buzz('like'); react(m, '❤️'); };
  }
  if (q) row.append(q);
  row.append(line);
  if (m.tr) row.append(h('div', { class: 'tr-note', text: '🌐 ' + m.tr }));
  if (selId === m.id && !m.deleted) {
    let mineReact; try { mineReact = JSON.parse(m.react || '{}')[me.id]; } catch {}
    const tools = h('div', { class: 'tools' }, REACTIONS.map(e => h('button', { class: mineReact === e ? 'on' : '', 'aria-label': 'Réagir ' + e, onclick: () => react(m, e) }, e)));
    tools.append(h('span', { class: 'sep' }), h('button', { 'aria-label': 'Répondre', title: 'Répondre', onclick: () => { selId = null; renderThread(true); setReply(m); } }, ic('reply', 18)));
    if (m.kind !== 'poll' && !(m.kind === 'image' && parse(m).once)) tools.append(h('span', { class: 'sep' }), h('button', { 'aria-label': EN ? 'Star' : 'Favori', title: EN ? 'Star' : 'Favori', onclick: () => { selId = null; renderThread(true); toggleStar(m); } }, ic('star', 18)));
    if (m.kind === 'text') tools.append(h('span', { class: 'sep' }), h('button', { 'aria-label': EN ? 'Translate' : 'Traduire', title: EN ? 'Translate' : 'Traduire', onclick: () => { selId = null; renderThread(true); translateMsg(m); } }, ic('globe', 18)));
    if (mine && m.kind === 'text') tools.append(h('span', { class: 'sep' }), h('button', { 'aria-label': EN ? 'Edit' : 'Modifier', title: EN ? 'Edit' : 'Modifier', onclick: () => { selId = null; renderThread(true); editMsg(m); } }, ic('edit', 18)));
    if (mine) tools.append(h('span', { class: 'sep' }), h('button', { class: 'del', 'aria-label': 'Supprimer pour tous', title: 'Supprimer pour tous', onclick: () => unsend(m) }, ic('trash', 18)));
    row.append(tools);
  }
  const chips = reactChips(m); if (chips) row.append(chips);
  return row;
}
function messageNodes(m, prev) {
  const nodes = [];
  if (!prev || new Date(prev.created).toDateString() !== new Date(m.created).toDateString()) nodes.push(h('div', { class: 'day', text: fmtDay(m.created) }));
  const mine = m.sender === me.id;
  if (m.kind === 'call') {
    const c = callText(m, mine);
    nodes.push(h('div', { class: 'callmsg' + (c.missed ? ' missed' : '') }, ic(c.kind === 'video' ? 'video' : 'phone', 15), h('span', { text: c.text }), h('time', { text: fmtTime(m.created) })));
    return nodes;
  }
  nodes.push(rowNode(m, prev));
  return nodes;
}
const splitTheme = t => { const [n, c] = String(t || '').split('~'); return { name: n || '', bub: c || '' }; };
async function openOnce(m) {
  try {
    const r = await api('/api/messages/open', { id: m.id }); const b = JSON.parse(r.body);
    m.body = JSON.stringify({ once: 2 }); renderThread(true);
    openLightbox(mu(b.id));
    const done = () => { $('lb-close').removeEventListener('click', done); $('lightbox').removeEventListener('click', done); api('/api/messages/open-done', { id: m.id }).catch(() => {}); };
    $('lb-close').addEventListener('click', done); $('lightbox').addEventListener('click', done);
  } catch (ex) { toast(ex.message); if (/déjà/.test(ex.message)) { m.body = JSON.stringify({ once: 2 }); renderThread(true); } }
}
function applyChatTheme() {
  const { name, bub } = splitTheme(prefs.get(chatId)?.theme), box = $('msgs');
  box.dataset.theme = name;
  if (bub) { box.dataset.bub = '1'; box.style.setProperty('--bub', '#' + bub); } else { delete box.dataset.bub; box.style.removeProperty('--bub'); }
}
const BUBBLES = ['', 'ff3b8d', 'ff7a29', 'f2b600', '1fbf75', '16b5c7', '3a5bff', '8a4dff', '222222'];
let starred = new Set(), starsLoaded = false;
const loadStars = () => api('/api/stars').then(d => { starred = new Set(d.ids); starsLoaded = true; }).catch(() => {});
async function toggleStar(m) {
  const on = !starred.has(m.id);
  try { await api('/api/stars', { id: m.id, on }); on ? starred.add(m.id) : starred.delete(m.id); toast(on ? (EN ? 'Starred' : 'Ajouté aux favoris') : (EN ? 'Removed from starred' : 'Retiré des favoris')); }
  catch (ex) { toast(ex.message); }
}
async function translateMsg(m) {
  if (m.tr) { m.tr = null; return renderThread(true); }
  if (!store.get('clik-tr-ok') && !await confirmModal(EN ? 'Translate this message?' : 'Traduire ce message ?', EN ? 'The text of this message will be sent to a free translation service (MyMemory).' : 'Le texte de ce message sera envoyé à un service de traduction gratuit (MyMemory).', EN ? 'Translate' : 'Traduire')) return;
  store.set('clik-tr-ok', '1');
  try {
    const target = EN ? 'en' : 'fr';
    const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(m.body.slice(0, 450)) + '&langpair=Autodetect|' + target);
    const d = await r.json(); const t = d?.responseData?.translatedText;
    if (!t) throw 0;
    m.tr = t; renderThread(true);
  } catch { toast(EN ? 'Translation unavailable right now.' : 'Traduction indisponible pour le moment.'); }
}
function searchChat() {
  const id = chatId; if (!id) return;
  const input = h('input', { class: 'input', type: 'search', placeholder: EN ? 'Search in this chat…' : 'Chercher dans cette discussion…', style: 'width:100%' });
  const out = h('div', { class: 'sr-list' });
  const pg = openPage(EN ? 'Search' : 'Recherche', {});
  pg.body.append(input, out);
  let t;
  input.oninput = () => { clearTimeout(t); t = setTimeout(async () => {
    const q = input.value.trim(); out.replaceChildren(); if (q.length < 2) return;
    try {
      const { results } = await api('/api/search/messages?peer=' + id + '&q=' + encodeURIComponent(q));
      if (!results.length) return out.append(h('p', { class: 'muted', style: 'padding:16px', text: EN ? 'No results.' : 'Aucun résultat.' }));
      results.forEach(r => out.append(h('button', { class: 's-row link', onclick: async () => {
        pg.close();
        for (let i = 0; i < 12 && !document.querySelector(`#msgs [data-id="${r.id}"]`) && hasMore.get(id); i++) await loadOlder();
        const el = document.querySelector(`#msgs [data-id="${r.id}"]`);
        if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
      } }, h('div', { class: 'grow' }, h('div', { text: r.body.slice(0, 120) }), h('small', { class: 'muted', text: (r.sender === me.id ? (EN ? 'You' : 'Toi') : (convos.get(id)?.user.name || '')) + ' · ' + fmtShort(r.created) })))));
    } catch (ex) { toast(ex.message); }
  }, 250); };
  setTimeout(() => input.focus(), 350);
}
async function starredPage() {
  const pg = openPage(EN ? 'Starred messages' : 'Messages favoris', {});
  try {
    const { stars } = await api('/api/stars');
    if (!stars.length) return pg.body.append(h('p', { class: 'muted', style: 'padding:24px;text-align:center', text: EN ? 'Tap a message, then the star, to keep it here.' : 'Touche un message puis l’étoile pour le garder ici.' }));
    stars.forEach(r => pg.body.append(h('button', { class: 's-row link', onclick: () => { pg.close(); setTimeout(() => openChat(r.user.id), 320); } },
      avatar(r.user, 40), h('div', { class: 'grow' }, h('b', { text: r.user.name }), h('div', { text: r.kind === 'text' ? r.body : r.kind === 'image' ? '📷 Photo' : '🎤 ' + (EN ? 'Voice message' : 'Message vocal') }), h('small', { class: 'muted', text: fmtShort(r.created) })),
      h('span', { class: 'star-x', 'aria-label': 'Retirer', onclick: async e => { e.stopPropagation(); try { await api('/api/stars', { id: r.id, on: false }); starred.delete(r.id); e.target.closest('.s-row').remove(); } catch (ex) { toast(ex.message); } } }, '★'))));
  } catch (ex) { toast(ex.message); }
}
$('chat-more').append(ic('dots', 20));
$('chat-more').onclick = () => {
  const id = chatId; if (!id) return;
  const setPref = async patch => {
    try { const r = await api('/api/chat-prefs', { peer: id, ...patch }); prefs.set(id, { theme: r.theme, pinned: r.pinned }); applyChatTheme(); renderList(); return true; }
    catch (ex) { toast(ex.message); return false; }
  };
  const cur = { ...(prefs.get(id) || { theme: '', pinned: false }) };
  const sw = CHAT_THEMES.map(([v, l]) => h('button', { class: 'cth' + (splitTheme(cur.theme).name === v ? ' on' : ''), 'data-theme': v, 'aria-label': l, title: l, onclick: async e => {
    const keep = splitTheme(cur.theme).bub, nv = v + (keep ? '~' + keep : '');
    if (await setPref({ theme: nv })) { cur.theme = nv; sw.forEach(b => b.classList.toggle('on', b.dataset.theme === v)); }
  } }));
  const bw = BUBBLES.map(c => h('button', { class: 'cth bub' + (splitTheme(cur.theme).bub === c ? ' on' : ''), 'data-c': c, style: c ? 'background:#' + c : '', 'aria-label': c || 'défaut', onclick: async () => {
    const nv = splitTheme(cur.theme).name + (c ? '~' + c : '');
    if (await setPref({ theme: nv })) { cur.theme = nv; bw.forEach(b => b.classList.toggle('on', b.dataset.c === c)); }
  } }));
  openModal(h('h3', { text: 'Cette discussion' }),
    h('button', { class: 's-row link', onclick: () => { closeModal(); searchChat(); } }, ic('search', 20), h('div', { class: 'grow', text: EN ? 'Search in this chat' : 'Chercher dans la discussion' })),
    h('button', { class: 's-row link', onclick: async () => { const want = !pinnedChat(id); if (await setPref({ pinned: want })) { toast(want ? 'Discussion épinglée' : 'Discussion détachée'); closeModal(); } } },
      ic('pin', 20), h('div', { class: 'grow', text: pinnedChat(id) ? 'Détacher du haut de la liste' : 'Épingler en haut de la liste' })),
    h('div', { class: 's-label', style: 'margin:16px 0 8px', text: 'Fond de la discussion' }),
    h('div', { class: 'cth-grid' }, sw),
    h('div', { class: 's-label', style: 'margin:16px 0 8px', text: EN ? 'My bubble colour' : 'Couleur de mes bulles' }),
    h('div', { class: 'cth-grid' }, bw),
    h('div', { class: 'modal-actions', style: 'margin-top:14px' }, h('button', { class: 'btn-small', text: 'Fermer', onclick: closeModal })));
};
function renderThread(keep) {
  applyChatTheme();
  const list = threads.get(chatId) || [];
  const box = $('msgs'), top = box.scrollTop;
  const frag = [];
  if (hasMore.get(chatId)) frag.push(h('button', { class: 'btn-small older', text: 'Messages précédents', onclick: loadOlder }));
  list.forEach((m, i) => frag.push(...messageNodes(m, list[i - 1])));
  box.replaceChildren(...frag);
  renderReceipt();
  box.scrollTop = keep ? top : box.scrollHeight;
}
async function loadOlder() {
  const list = threads.get(chatId); if (!list?.length) return;
  const first = list.find(m => typeof m.id === 'number'); if (!first) return;
  try {
    const data = await api(`/api/messages/${chatId}?before=${first.id}`);
    list.unshift(...data.messages); hasMore.set(chatId, data.more);
    const box = $('msgs'), prevH = box.scrollHeight;
    renderThread(true); box.scrollTop = box.scrollHeight - prevH;
  } catch (ex) { toast(ex.message); }
}
function renderReceipt() {
  const box = $('msgs');
  box.querySelectorAll('.meta').forEach(n => n.remove());
  const list = threads.get(chatId) || [];
  const last = list[list.length - 1];
  if (!last || last.kind === 'call' || last.deleted) return;
  const mine = last.sender === me.id;
  const txt = fmtTime(last.created) + (mine ? (last.pending ? ' · envoi…' : last.read ? ' · Lu' : ' · Envoyé') : '');
  const meta = h('div', { class: 'meta ' + (mine ? 'me' : 'them'), text: txt });
  const typing = box.querySelector('.typing');
  typing ? box.insertBefore(meta, typing) : box.append(meta);
}
function appendMessage(m) {
  const list = threads.get(chatId) || [];
  const box = $('msgs');
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 200;
  box.querySelector('.typing')?.remove();
  messageNodes(m, list[list.length - 2]).forEach(n => box.append(n));
  renderReceipt();
  if (nearBottom || m.sender === me.id) box.scrollTop = box.scrollHeight;
}

let streakT;
function onMessage(m) {
  clearTimeout(streakT); if (m.kind !== 'call') streakT = setTimeout(loadStreaks, 2500);
  const mine = m.sender === me.id;
  const pid = mine ? m.recipient : m.sender;
  const other = mine ? m.to : m.from;
  const clean = { id: m.id, sender: m.sender, recipient: m.recipient, kind: m.kind, body: m.body, created: m.created, read: m.read, deleted: m.deleted || 0, react: m.react || null, ref: m.ref || null, votes: m.votes || null, edited: m.edited || 0 };
  if (!convos.has(pid)) convos.set(pid, { user: other, last: null, unread: 0 });
  const c = convos.get(pid);
  c.last = clean; if (other) c.user = other;
  if (threads.has(pid)) {
    const list = threads.get(pid);
    const pi = mine && m.kind !== 'call' ? list.findIndex(x => x.pending && x.kind === m.kind && (m.kind !== 'text' || x.body === m.body)) : -1;
    if (pi >= 0) {
      clean.local = list[pi].local; list[pi] = clean;
      if (chatId === pid) renderThread(true);
    } else if (!list.some(x => x.id === m.id)) {
      list.push(clean);
      if (chatId === pid) appendMessage(clean);
    }
  }
  if (chatId === pid && !document.hidden) { if (!mine) socket.emit('msg:read', { from: pid }); }
  else if (!mine) {
    c.unread = (c.unread || 0) + 1;
    if (m.kind !== 'call' && !mutedSet.has(pid)) { ping(); notify(other, previewOf({ last: clean })); }
  }
  if (tab === 'messages') renderList(); else updateBadges();
}
document.addEventListener('visibilitychange', () => {
  try { socket?.emit('vis', { v: !document.hidden }); } catch {}
  if (!document.hidden && chatId && convos.get(chatId)?.unread) { convos.get(chatId).unread = 0; socket.emit('msg:read', { from: chatId }); renderList(); }
});
function notify(user, body) {
  if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { new Notification(user?.name || 'Clik', { body, icon: '/icon-192.png' }); } catch {}
}

/* envoi de texte */
const text = $('text');
function syncComposer() {
  const has = !!text.value.trim();
  $('send').hidden = !has; $('mic').hidden = has;
}
text.addEventListener('input', () => {
  syncComposer();
  const n = Date.now();
  if (chatId && n - (text._t || 0) > 2000) { text._t = n; socket.emit('typing', { to: chatId }); }
});
function addPending(m) {
  const to = m.recipient;
  (threads.get(to) || threads.set(to, []).get(to)).push(m);
  if (chatId === to) appendMessage(m);
}
function dropPending(m, why) {
  const list = threads.get(m.recipient); const i = list ? list.indexOf(m) : -1;
  if (i >= 0) list.splice(i, 1);
  if (chatId === m.recipient) renderThread(true);
  if (why) toast(why);
}
$('composer').onsubmit = e => {
  e.preventDefault();
  const body = text.value.trim();
  if (!body || !chatId) return;
  const m = { id: 'tmp' + Date.now(), sender: me.id, recipient: chatId, kind: 'text', body, created: Date.now(), read: 0, pending: true };
  addPending(m);
  text.value = ''; syncComposer();
  socket.emit('msg:send', { to: m.recipient, body, ref: takeRef() }, res => { if (res?.error) dropPending(m, res.error); });
};

/* indicateur « écrit… » */
const typingTimers = new Map();
function showTyping(from) {
  if (chatId !== from) return;
  const box = $('msgs');
  if (!box.querySelector('.typing')) {
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 200;
    box.append(h('div', { class: 'typing' }, h('i'), h('i'), h('i')));
    if (nearBottom) box.scrollTop = box.scrollHeight;
  }
  clearTimeout(typingTimers.get(from));
  typingTimers.set(from, setTimeout(() => box.querySelector('.typing')?.remove(), 3500));
}

/* ================= PHOTOS ================= */
async function processImage(file, { max = 1600, square = 0, q = .85 } = {}) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  let sw = bmp.width, sh = bmp.height, sx = 0, sy = 0, w, hh;
  if (square) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; w = hh = Math.min(square, s); }
  else { const k = Math.min(1, max / Math.max(sw, sh)); w = Math.round(sw * k); hh = Math.round(sh * k); }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hh);
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, hh);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', q));
  if (!blob) throw new Error('image');
  return { blob, w, h: hh };
}
// qualité maximale : la photo part telle quelle, sans aucune perte. Normale : réduite et allégée.
const IMG_OK = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
async function imageSize(file) { try { const b = await createImageBitmap(file); const r = { w: b.width, h: b.height }; b.close?.(); return r; } catch { return { w: 0, h: 0 }; } }
async function prepareImage(file, { max = 1600 } = {}) {
  const hq = quality() === 'max';
  if (IMG_OK.includes(file.type) && file.size <= 55e6 && (hq || (file.type === 'image/gif' && file.size <= 8e6))) { const d = await imageSize(file); return { blob: file, w: d.w, h: d.h }; }
  return processImage(file, hq ? { max: 4096, q: .97 } : { max, q: .82 });
}
function xhrSend(url, body, type, onP) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open('POST', url); x.setRequestHeader('Content-Type', type);
    if (onP) x.upload.onprogress = e => e.lengthComputable && onP(e.loaded / e.total);
    x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch {} x.status >= 200 && x.status < 300 ? res(d) : rej(Object.assign(new Error(d.error || 'Envoi impossible.'), { status: x.status })); };
    x.onerror = () => rej(new Error('Réseau indisponible.'));
    x.send(body);
  });
}
// petits fichiers : un seul envoi. Gros fichiers : par blocs de 8 Mo (et on réessaie si le réseau coupe).
async function uploadMedia(blob, onP) {
  const type = (blob.type || '').split(';')[0];
  if (blob.size <= 8e6) return xhrSend('/api/media', blob, type, onP);
  const st = await api('/api/media/start', { mime: type, size: blob.size });
  let sent = 0;
  for (let k = 0; k * st.part < blob.size; k++) {
    const piece = blob.slice(k * st.part, (k + 1) * st.part);
    for (let tries = 0; ; tries++) {
      try { await xhrSend(`/api/media/part?id=${st.id}&k=${k}`, piece, 'application/octet-stream', f => onP && onP((sent + f * piece.size) / blob.size)); break; }
      catch (ex) { if (tries >= 3 || (ex.status && ex.status < 500)) throw ex; await new Promise(r => setTimeout(r, 800 * (tries + 1))); }
    }
    sent += piece.size; onP && onP(sent / blob.size);
  }
  return api('/api/media/finish', { id: st.id });
}
// Android (app .apk) : grille de photos récentes sous la zone de message, sans ouvrir la galerie
const GAL = () => { try { return window.Capacitor?.getPlatform?.() === 'android' ? window.Capacitor.Plugins?.Gallery : null; } catch { return null; } };
let galEl = null;
function closeGallery() { galEl?.remove(); galEl = null; $('attach').classList.remove('on'); }
async function openGallery() {
  const G = GAL(); if (!G) return $('photo-input').click();
  if (galEl) return closeGallery();
  const sel = [], grid = h('div', { class: 'gal-grid' }), bar = h('button', { class: 'gal-send', hidden: true });
  const cam = h('button', { class: 'gal-btn', type: 'button', onclick: () => { $('photo-input').setAttribute('capture', 'environment'); $('photo-input').click(); setTimeout(() => $('photo-input').removeAttribute('capture'), 800); } }, ic('camera', 20), h('span', { text: EN ? 'Camera' : 'Photo' }));
  const all = h('button', { class: 'gal-btn', type: 'button', onclick: () => $('photo-input').click() }, ic('photo', 20), h('span', { text: EN ? 'All' : 'Tout' }));
  galEl = h('div', { class: 'gal-sheet' }, h('div', { class: 'gal-top' }, h('b', { text: EN ? 'Recent' : 'Récents' }), h('span', { class: 'grow' }), cam, all, h('button', { class: 'gal-btn', type: 'button', 'aria-label': 'Fermer', onclick: closeGallery }, ic('close', 20))), grid, bar);
  $('composer').after(galEl); $('attach').classList.add('on');
  const paintBar = () => { bar.hidden = !sel.length; bar.textContent = (EN ? 'Send ' : 'Envoyer ') + (sel.length > 1 ? sel.length + (EN ? ' photos' : ' photos') : (EN ? 'photo' : 'la photo')); grid.querySelectorAll('.gal-t').forEach(t => { const i = sel.indexOf(t.dataset.id); t.classList.toggle('on', i >= 0); t.querySelector('i').textContent = i >= 0 ? i + 1 : ''; }); };
  let offset = 0, busy = false, done = false;
  const more = async () => {
    if (busy || done) return; busy = true;
    try {
      const r = await G.list({ limit: 24, offset });
      offset += 24; if (r.items.length < 24) done = true;
      r.items.forEach(it => grid.append(h('button', { class: 'gal-t', type: 'button', 'data-id': it.id, onclick: () => { const i = sel.indexOf(it.id); if (i >= 0) sel.splice(i, 1); else if (sel.length < 10) sel.push(it.id); paintBar(); } }, h('img', { src: it.thumb, alt: '' }), h('i'))));
    } catch (ex) {
      done = true;
      if (!grid.children.length) grid.replaceWith(h('div', { class: 'gal-deny' }, h('p', { text: EN ? 'Allow access to your photos to see them here.' : 'Autorise l’accès à tes photos pour les voir ici.' }), h('button', { class: 'btn-small primary', type: 'button', text: EN ? 'Choose from gallery' : 'Ouvrir la galerie', onclick: () => $('photo-input').click() })));
    }
    busy = false;
  };
  grid.addEventListener('scroll', () => { if (grid.scrollTop + grid.clientHeight > grid.scrollHeight - 200) more(); });
  bar.onclick = async () => {
    const ids = sel.slice(); closeGallery();
    for (const id of ids) {
      try { const r = await G.read({ id }); const bin = atob(r.data), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); await sendPhoto(new File([u8], 'photo.jpg', { type: 'image/jpeg' })); }
      catch { toast(EN ? 'Could not read this photo.' : 'Impossible de lire cette photo.'); }
    }
  };
  more();
}
$('attach').onclick = () => (GAL() ? openGallery() : $('photo-input').click());
$('tools-btn').onclick = e => { e.stopPropagation(); const pop = $('tools-pop'); pop.hidden = !pop.hidden; $('tools-btn').setAttribute('aria-expanded', String(!pop.hidden)); $('tools-btn').classList.toggle('on', !pop.hidden); };
document.addEventListener('click', e => { const pop = $('tools-pop'); if (pop && !pop.hidden && !e.target.closest('#tools-pop, #tools-btn')) { pop.hidden = true; $('tools-btn').classList.remove('on'); } });
$('tools-pop').addEventListener('click', e => { if (e.target.closest('button')) setTimeout(() => { $('tools-pop').hidden = true; $('tools-btn').classList.remove('on'); }, 0); });
// maintenir le bouton envoyer = choisir la date et l'heure d'envoi (message programmé)
(function () {
  const send = $('send'); let timer = 0, fired = false;
  const start = e => { if (e.button) return; fired = false; clearTimeout(timer); timer = setTimeout(() => { if (!$('text').value.trim()) return; fired = true; try { navigator.vibrate && navigator.vibrate(15); } catch {} $('sched-btn').onclick(); }, 450); };
  const stop = () => clearTimeout(timer);
  send.addEventListener('pointerdown', start); ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => send.addEventListener(t, stop));
  send.addEventListener('click', e => { if (fired) { e.preventDefault(); e.stopImmediatePropagation(); fired = false; } }, true);
  send.addEventListener('contextmenu', e => e.preventDefault());
  send.title = EN ? 'Hold to schedule' : 'Maintiens pour programmer';
})();
$('poll-btn').onclick = () => {
  if (!chatId) return;
  const q = h('input', { maxlength: 120, placeholder: EN ? 'Question' : 'Question' });
  const opts = [0, 1, 2, 3].map(i => h('input', { maxlength: 60, placeholder: (EN ? 'Option ' : 'Choix ') + (i + 1) }));
  const send = () => {
    const o = opts.map(x => x.value.trim()).filter(Boolean);
    if (!q.value.trim() || o.length < 2) return toast(EN ? 'Add a question and at least 2 options.' : 'Ajoute une question et au moins 2 choix.');
    socket.emit('msg:send', { to: chatId, kind: 'poll', body: JSON.stringify({ q: q.value.trim(), o }) }, res => { if (res?.error) toast(res.error); });
    closeModal();
  };
  openModal(h('h3', { text: EN ? 'New poll' : 'Nouveau sondage' }), h('div', { class: 'poll-form' }, q, ...opts),
    h('div', { class: 'modal-actions', style: 'margin-top:12px' }, h('button', { class: 'btn-small', text: EN ? 'Cancel' : 'Annuler', onclick: closeModal }), h('button', { class: 'btn-small primary', text: EN ? 'Send' : 'Envoyer', onclick: send })));
  setTimeout(() => q.focus(), 50);
};
$('photo-input').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (f && chatId) sendPhoto(f);
};
$('sched-btn').onclick = async () => {
  if (!chatId) return; const to = chatId;
  const text = $('text').value.trim();
  const dt = h('input', { type: 'datetime-local', class: 'input', style: 'width:100%' });
  const d0 = new Date(Date.now() + 3600e3); d0.setMinutes(d0.getMinutes() - d0.getTimezoneOffset()); dt.value = d0.toISOString().slice(0, 16);
  const list = h('div', { class: 'sched-list' });
  const paint = async () => { try { const { items } = await api('/api/scheduled'); list.replaceChildren(...items.map(x => h('div', { class: 's-row' }, h('div', { class: 'grow' }, h('b', { text: x.name }), h('div', { text: x.body.slice(0, 80) }), h('small', { class: 'muted', text: new Date(x.send_at).toLocaleString() })), h('button', { class: 'btn-small', text: EN ? 'Cancel' : 'Annuler', onclick: async () => { await api('/api/scheduled/cancel', { id: x.id }); paint(); } })))); } catch {} };
  const msgInput = h('textarea', { class: 'input', rows: 3, maxlength: 2000, placeholder: EN ? 'Message to send later' : 'Message à envoyer plus tard', style: 'width:100%;margin-bottom:8px' }); msgInput.value = text;
  openModal(h('h3', { text: EN ? 'Schedule a message' : 'Programmer un message' }), msgInput, dt, list,
    h('div', { class: 'modal-actions', style: 'margin-top:12px' }, h('button', { class: 'btn-small', text: EN ? 'Close' : 'Fermer', onclick: closeModal }),
      h('button', { class: 'btn-small primary', text: EN ? 'Schedule' : 'Programmer', onclick: async () => {
        const at = new Date(dt.value).getTime(); if (!msgInput.value.trim()) return toast(EN ? 'Write a message.' : 'Écris un message.');
        try { await api('/api/scheduled', { to, body: msgInput.value, at }); $('text').value = ''; toast(EN ? 'Scheduled ✓' : 'Message programmé ✓'); closeModal(); } catch (ex) { toast(ex.message); } } })));
  paint();
};
let onceNext = false;
$('once-btn').onclick = () => { onceNext = !onceNext; $('once-btn').classList.toggle('on', onceNext); toast(onceNext ? (EN ? 'Next photo: view once' : 'Prochaine photo : vue unique') : (EN ? 'View-once off' : 'Vue unique désactivée')); };
async function sendPhoto(file) {
  const to = chatId, once = onceNext; onceNext = false; $('once-btn').classList.remove('on');
  let p; try { p = await prepareImage(file); } catch { return toast('Photo illisible. Essaie une image JPEG ou PNG.'); }
  const m = { id: 'tmp' + Date.now(), sender: me.id, recipient: to, kind: 'image', body: JSON.stringify({ id: '', w: p.w, h: p.h }), created: Date.now(), read: 0, pending: true, local: URL.createObjectURL(p.blob) };
  addPending(m);
  try {
    const { id } = await uploadMedia(p.blob);
    socket.emit('msg:send', { to, kind: 'image', once, body: JSON.stringify({ id, w: p.w, h: p.h }), ref: takeRef() }, res => { if (res?.error) dropPending(m, res.error); });
  } catch (ex) { dropPending(m, ex.message); }
}

/* visionneuse */
/* #hashtags et @mentions cliquables */
function rich(text) {
  const out = []; let last = 0;
  for (const m of String(text).matchAll(/(^|[^\w])([#@])([\p{L}\p{N}_]{2,30})/gu)) {
    const at = m.index + m[1].length;
    if (at > last) out.push(text.slice(last, at));
    const tag = m[2] === '#', name = m[3];
    out.push(h('button', { type: 'button', class: 'rich-link', text: m[2] + name, onclick: e => { e.stopPropagation(); tag ? openTag(name) : openProfile(name.toLowerCase(), 'search'); } }));
    last = at + 1 + name.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
async function openTag(name) {
  if (pv) closePost();
  const pg = openPage('#' + name.toLowerCase());
  pg.body.replaceChildren(h('p', { class: 'cm-empty', text: EN ? 'Loading…' : 'Chargement…' }));
  try {
    const d = await api('/api/tag?t=' + encodeURIComponent(name));
    const rows = [...d.posts.map(x => ({ ...x, k: 'post' })), ...d.reels.map(x => ({ ...x, k: 'reel' }))].sort((a, b) => b.created - a.created);
    pg.body.replaceChildren(...(rows.length ? rows.map(x => h('button', { class: 'tag-row', onclick: () => { pg.close(); openProfile(x.username, 'search', x.user); } },
      h('div', { class: 'tag-thumb' }, x.media ? h('img', { src: mu(String(x.media).split(',')[0]), alt: '', loading: 'lazy', onerror: e => e.target.remove() }) : null, x.k === 'reel' ? h('span', { class: 'tag-k', text: '▶' }) : null),
      h('div', { class: 'tag-main' }, h('b', { text: '@' + x.username }), h('span', { text: (x.caption || '').slice(0, 140) })))) : [h('p', { class: 'cm-empty', text: EN ? 'Nothing here yet.' : 'Rien ici pour le moment.' })]));
  } catch (ex) { pg.body.replaceChildren(h('p', { class: 'cm-empty', text: ex.message })); }
}
function openLightbox(src, caption) {
  $('lb-img').src = src; $('lb-cap').replaceChildren(...(caption ? [caption] : []));
  $('lightbox').hidden = false;
}
function closeLightbox() { $('lightbox').hidden = true; $('lb-img').removeAttribute('src'); }
$('lb-close').onclick = closeLightbox;
$('lightbox').addEventListener('click', e => { if (e.target === $('lightbox')) closeLightbox(); });

/* ================= VOCAUX ================= */
let rec = null;
$('mic').onclick = startRec;
$('rec-cancel').onclick = () => stopRec(false);
$('rec-send').onclick = () => stopRec(true);
async function startRec() {
  if (!chatId || rec) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Ce navigateur ne gère pas les vocaux.');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, sampleRate: 48000, echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
  catch { return toast('Autorise le micro pour envoyer un vocal.'); }
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
  const mr = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 128000 });
  const chunks = [];
  mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec = { mr, stream, chunks, to: chatId, start: Date.now(), send: false };
  // petites barres animées selon le volume
  const bars = $('rec-bars'); bars.replaceChildren();
  try {
    const a = audio(); const src = a.createMediaStreamSource(stream); const an = a.createAnalyser(); an.fftSize = 256; src.connect(an);
    const buf = new Uint8Array(an.frequencyBinCount);
    rec.meter = setInterval(() => {
      an.getByteTimeDomainData(buf); let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
      bars.append(h('i', { style: `height:${4 + Math.min(1, peak / 60) * 26}px` }));
      while (bars.children.length > Math.floor(bars.clientWidth / 6) + 2) bars.firstChild.remove();
    }, 90);
  } catch {}
  rec.timer = setInterval(() => {
    const s = (Date.now() - rec.start) / 1000;
    $('rec-time').textContent = fmtClock(s);
    if (s >= 120) stopRec(true);
  }, 250);
  mr.onstop = () => finishRec(rec);
  mr.start();
  $('composer').hidden = true; $('recorder').hidden = false; $('rec-time').textContent = '0:00';
}
function stopRec(send) {
  if (!rec) return;
  rec.send = send;
  clearInterval(rec.timer); clearInterval(rec.meter);
  $('recorder').hidden = true; $('composer').hidden = !!iBlocked.get(chatId);
  if (rec.mr.state !== 'inactive') rec.mr.stop(); else finishRec(rec);
}
async function finishRec(r) {
  r.stream.getTracks().forEach(t => t.stop());
  if (rec === r) rec = null;
  const dur = Math.round((Date.now() - r.start) / 1000);
  if (!r.send) return;
  if (dur < 1 || !r.chunks.length) return toast('Vocal trop court.');
  const blob = new Blob(r.chunks, { type: (r.mr.mimeType || 'audio/webm').split(';')[0] });
  const m = { id: 'tmp' + Date.now(), sender: me.id, recipient: r.to, kind: 'voice', body: JSON.stringify({ id: '', dur }), created: Date.now(), read: 0, pending: true };
  addPending(m);
  try {
    const { id } = await uploadMedia(blob);
    socket.emit('msg:send', { to: r.to, kind: 'voice', body: JSON.stringify({ id, dur }), ref: takeRef() }, res => { if (res?.error) dropPending(m, res.error); });
  } catch (ex) { dropPending(m, ex.message); }
}

/* ================= FENÊTRES ================= */
function openModal(...nodes) {
  $('modal-card').replaceChildren(...nodes);
  $('modal').hidden = false;
  $('modal-card').querySelector('input,textarea,button')?.focus();
}
function closeModal() { $('modal').hidden = true; $('modal-card').replaceChildren(); }
$('modal').addEventListener('mousedown', e => { if (e.target === $('modal')) closeModal(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('lightbox').hidden) closeLightbox(); else if (!$('modal').hidden) closeModal();
});
function confirmModal(title, msg, label, danger) {
  return new Promise(res => {
    const done = v => { closeModal(); res(v); };
    openModal(h('h3', { text: title }), h('p', { text: msg, style: 'margin:0 0 18px;color:var(--ink-2)' }),
      h('div', { class: 'modal-actions' },
        h('button', { class: 'btn-small', text: 'Annuler', onclick: () => done(false) }),
        h('button', { class: 'btn-small ' + (danger ? 'danger' : 'primary'), style: danger ? 'border-color:var(--red)' : '', text: label, onclick: () => done(true) })));
  });
}

/* ================= E-MAIL DE RÉCUPÉRATION ================= */
function emailModal(fresh) {
  if (me.email) return;
  const status = h('p', { class: 'form-error', hidden: true });
  const email = h('input', { type: 'text', name: 'clik-mail-x', placeholder: 'toi@mail.com', autocomplete: 'off', inputmode: 'email', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', value: me.pendingEmail || '' });
  const code = h('input', { type: 'text', name: 'clik-code-x', class: 'otp', placeholder: '123456', inputmode: 'numeric', autocomplete: 'off', autocorrect: 'off', maxlength: '6' });
  code.oninput = () => { code.value = code.value.replace(/\D/g, '').slice(0, 6); };
  const fail = m => { status.textContent = m; status.hidden = false; };
  const go = h('button', { class: 'btn-small primary', text: 'Envoyer le code' });
  const later = h('button', { class: 'btn-small', text: fresh ? 'Plus tard' : 'Annuler', onclick: closeModal });
  const step1 = h('div', { class: 'em-box' },
    h('i', { class: 'em-ic' }, ic('shield', 30)),
    h('h3', { text: 'Protège ton compte' }),
    h('p', { class: 'm-text', text: 'Avec ton e-mail, tu peux retrouver ton compte et changer ton mot de passe si tu l’oublies. On t’envoie un code pour vérifier que c’est bien toi.' }),
    h('label', { class: 'field' }, h('span', { text: 'Adresse e-mail' }), email), status,
    go, later);
  const go2 = h('button', { class: 'btn-small primary', text: 'Vérifier' });
  const step2 = (sentTo, note) => h('div', { class: 'em-box' },
    h('i', { class: 'em-ic' }, ic('mail', 30)),
    h('h3', { text: 'Entre le code' }),
    h('p', { class: 'm-text', text: `On a envoyé un code à ${sentTo}. Il est valable 10 minutes.` }),
    note ? h('p', { class: 'm-text', style: 'color:var(--blue)', text: note }) : null,
    h('label', { class: 'field' }, h('span', { text: 'Code à 6 chiffres' }), code), status,
    go2, h('button', { class: 'btn-small', text: 'Changer d’e-mail', onclick: () => { status.hidden = true; openModal(step1); } }));
  go.onclick = async () => {
    status.hidden = true; go.disabled = true;
    try {
      const v = email.value.trim();
      const r = await api('/api/email/request', { email: v, lang: EN ? 'en' : 'fr' });
      me.pendingEmail = v;
      openModal(step2(v, r.debugCode ? 'Mode test, code : ' + r.debugCode : ''));
    } catch (ex) { fail(ex.message); } finally { go.disabled = false; }
  };
  go2.onclick = async () => {
    status.hidden = true; go2.disabled = true;
    try {
      const r = await api('/api/email/verify', { code: code.value });
      me.email = r.email; me.pendingEmail = null;
      closeModal(); toast('E-mail confirmé ✓');
      if (tab === 'settings') renderSettings(); else if (tab === 'me') openProfile(me.username, null);
    } catch (ex) { fail(ex.message); } finally { go2.disabled = false; }
  };
  email.onkeydown = e => { if (e.key === 'Enter') go.click(); };
  code.onkeydown = e => { if (e.key === 'Enter') go2.click(); };
  openModal(step1);
}

/* ================= PROFIL ================= */
const profCache = new Map(), profInflight = new Map();
let profNow = null;
function fetchProfile(username) {
  if (profInflight.has(username)) return profInflight.get(username);
  const p = api('/api/profile/' + encodeURIComponent(username)).then(d => { profCache.set(username, d); return d; }).finally(() => profInflight.delete(username));
  profInflight.set(username, p); return p;
}
const prefetchProfile = username => { if (!profCache.has(username)) fetchProfile(username).catch(() => {}); };
function refreshProfile(username) { profCache.delete(username); openProfile(username, profileFrom); }
function profileSkeleton(hint, username, isSelf) {
  const pane = $('pane-profile');
  const av = hint && hint.name ? avatar(hint, 96, false) : h('div', { class: 'av sk', style: '--s:96px' });
  pane.replaceChildren(profileBar(isSelf ? 'Profil' : '@' + username, isSelf),
    h('div', { class: 'p-wrap loading' },
      h('div', { class: 'p-hero' }, av, h('div', { style: 'min-width:0;flex:1' },
        hint && hint.name ? h('h1', { class: 'p-name', text: hint.name }) : h('h1', { class: 'p-name sk', text: 'Chargement', style: 'width:60%' }),
        h('div', { class: 'p-user' }, h('span', { class: 'mono', text: '@' + username })))),
      h('div', { class: 'counts' }, [0, 1, 2].map(() => h('div', {}, h('b', { class: 'sk', text: '00' }), h('span', { class: 'sk', text: 'Abonnés' })))),
      h('div', { class: 'p-actions' }, h('div', { class: 'btn-small grow sk', style: 'height:40px' })),
      h('div', { class: 'p-sec' }, h('span', { text: 'Publications' })),
      h('div', { class: 'sk-posts' }, [0, 1, 2, 3, 4, 5].map(() => h('i', { class: 'sk' })))));
}
async function openProfile(username, from, hint) {
  profileFrom = from || null; profNow = username;
  showPane('profile');
  const isSelf = username === me.username;
  const cached = profCache.get(username);
  if (cached) renderProfile(cached.profile, cached.posts);
  else profileSkeleton(hint || (isSelf ? me : convos.get(hint?.id)?.user), username, isSelf);
  try {
    const d = await fetchProfile(username);
    if (profNow !== username || $('pane-profile').hidden) return;
    if (d.profile.isMe) { me = { ...me, name: d.profile.name, bio: d.profile.bio, avatar: d.profile.avatar }; refreshMeIcon(); }
    if (!cached || JSON.stringify(cached) !== JSON.stringify(d)) renderProfile(d.profile, d.posts);
  } catch (ex) {
    if (profNow === username && !cached) $('pane-profile').replaceChildren(profileBar('Profil'), h('div', { class: 'p-wrap' }, h('p', { class: 'hint-box', text: ex.message })));
  }
}
function profileBar(title, isSelf) {
  return h('div', { class: 'p-bar' },
    h('button', { class: 'icon-btn back', 'aria-label': 'Retour', onclick: profileBack }, ic('back', 22)),
    h('h2', { text: title }),
    isSelf ? h('button', { class: 'icon-btn gear', 'aria-label': 'Réglages', title: 'Réglages', onclick: () => setTab('settings') }, ic('gear', 22)) : null);
}
function profileBack() {
  if (profileFrom === 'chat' && chatId) { showPane('chat'); return; }
  if (profileFrom === 'reels') { showPane('reels'); resumeReels(); return; }
  $('empty-text').textContent = tab === 'discover' ? 'Cherche quelqu’un pour voir son profil.' : 'Choisis une discussion pour commencer.';
  showPane('empty'); app().dataset.view = 'list';
}
function renderProfile(p, posts) {
  const pane = $('pane-profile');
  const rel = [];
  if (!p.isMe && p.isFollowing && p.followsYou) rel.push(h('span', { class: 'pill blue', text: EN ? 'Friends' : 'Amis' }));
  else if (!p.isMe && p.followsYou) rel.push(h('span', { class: 'pill', text: 'Te suit' }));
  if (p.private) rel.push(h('span', { class: 'pill', text: '🔒 Privé' }));
  const statBtn = (n, label, fn) => h(fn ? 'button' : 'div', fn ? { class: 'pf-stat', onclick: fn } : { class: 'pf-stat' }, h('b', { text: n }), h('span', { text: label }));
  const top = h('div', { class: 'pf-top' }, avatar(p, 80, !p.isMe),
    h('div', { class: 'pf-stats' },
      statBtn(p.posts, EN ? (p.posts === 1 ? 'Post' : 'Posts') : (p.posts > 1 ? 'Publications' : 'Publication')),
      statBtn(p.followers, EN ? (p.followers === 1 ? 'Follower' : 'Followers') : (p.followers > 1 ? 'Abonnés' : 'Abonné'), () => showFollows(p, 'followers')),
      statBtn(p.following, 'Abonnements', () => showFollows(p, 'following'))));
  const ident = h('div', { class: 'pf-id' },
    h('h1', { class: 'pf-name' }, p.name, vb(p)),
    h('div', { class: 'pf-user' }, h('span', { text: '@' + p.username }), ...rel),
    p.bio ? h('p', { class: 'pf-bio', text: p.bio }) : (p.isMe ? h('p', { class: 'pf-bio muted', text: 'Ajoute une bio pour te présenter.' }) : null),
    p.link ? h('a', { class: 'pf-link', href: p.link, target: '_blank', rel: 'noopener noreferrer nofollow ugc' }, ic('link', 14), h('span', { text: p.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') })) : null,
    statusChip(p));
  const actions = h('div', { class: 'pf-actions' });
  if (p.isMe) {
    actions.append(h('button', { class: 'btn-small primary grow', text: 'Modifier le profil', onclick: () => editProfile(p) }),
      h('button', { class: 'btn-small grow', text: 'Nouvelle publication', onclick: () => openStudio('post') }),
      h('button', { class: 'icon-btn', 'aria-label': 'QR code', title: 'QR code', onclick: () => qrModal(p) }, ic('qr')));
  } else if (p.blocked) {
    actions.append(h('button', { class: 'btn-small primary grow', text: 'Débloquer', onclick: async () => { await api('/api/unblock', { id: p.id }); iBlocked.set(p.id, false); toast('Débloqué'); refreshProfile(p.username); } }));
  } else {
    actions.append(
      h('button', { class: 'btn-small grow ' + ((p.isFollowing || p.requested) ? '' : 'blue'), text: p.isFollowing ? 'Abonné' : p.requested ? 'Demande envoyée' : (p.followsYou ? 'Suivre en retour' : 'Suivre'), onclick: () => toggleFollow(p) }),
      h('button', { class: 'btn-small grow primary', text: 'Message', onclick: () => openChat(p.id, p) }),
      h('button', { class: 'icon-btn', 'aria-label': EN ? 'More' : 'Plus', title: EN ? 'More' : 'Plus', onclick: () => profileMenu(p) }, ic('more')));
  }
  const grid = p.locked ? h('div', { class: 'p-locked' }, h('b', { text: 'Ce compte est privé' }), h('span', { text: 'Abonne-toi pour voir ses publications.' })) : posts.length
    ? h('div', { class: 'posts' }, posts.map((po, i) => h('button', { 'aria-label': 'Ouvrir la publication', onclick: () => openPost(p, posts, i) }, thumb(po), po.pinned ? h('span', { class: 'pin-badge' }, ic('pin', 13)) : null)))
    : h('div', { class: 'posts-empty', text: p.isMe ? 'Pas encore de publication. Partage ta première photo.' : 'Aucune publication.' });
  pane.replaceChildren(profileBar(p.isMe ? 'Profil' : '@' + p.username, p.isMe),
    h('div', { class: 'p-wrap pf' }, top, ident, actions,
      (p.isMe && !me.email && !store.get('clik-hide-secure')) ? h('div', { class: 'pf-secure-wrap' }, h('button', { class: 'pf-secure', onclick: () => emailModal(false) },
        h('i', {}, ic('shield', 22)), h('div', {}, h('b', { text: 'Protège ton compte' }), h('span', { text: 'Ajoute ton e-mail pour retrouver ton accès.' })), h('em', { text: 'Ajouter' })),
        h('button', { class: 'pf-x', 'aria-label': EN ? 'Dismiss' : 'Masquer', onclick: e => { store.set('clik-hide-secure', '1'); e.currentTarget.parentNode.remove(); } }, ic('close', 16))) : null,
      p.blocked ? h('p', { class: 'p-note', text: 'Tu as bloqué cette personne. Elle ne peut plus t’écrire ni t’appeler.' }) : null,
      p.isMe ? tabsWithSaved(grid, posts, p) : h('div', { class: 'pf-tabs' }, h('span', { 'aria-label': 'Publications' }, ic('grid', 22))), grid));
}
let statusAudio = null;
function statusChip(p) {
  const st = p.status;
  if (!st && !p.isMe) return null;
  const chip = h('button', { class: 'p-status' + (st ? '' : ' empty') });
  if (!st) chip.append(ic('plus', 15), h('span', { text: 'Ajouter un statut' }));
  else {
    chip.append(h('span', { class: 'ps-text', text: st.text || (st.music ? st.music.title : '') }));
    if (st.music) chip.append(h('span', { class: 'ps-music' }, ic('vol', 14), h('span', { text: st.music.title + (st.music.artist ? ' · ' + st.music.artist : '') })));
  }
  chip.onclick = () => {
    if (p.isMe) return statusModal(p, st);
    if (st?.music?.url) {
      if (statusAudio && !statusAudio.paused) { statusAudio.pause(); statusAudio = null; return; }
      statusAudio = new Audio(st.music.url); statusAudio.volume = .8; statusAudio.play().catch(() => {});
    }
  };
  return chip;
}
function statusModal(p, st, then) {
  let music = st?.music || null, prev = null;
  const text = h('input', { value: st?.text || '', maxlength: 60, placeholder: 'À quoi tu penses ?' });
  const presets = h('div', { class: 'st-presets' }, ...[['🔴 Occupé', '🔴 Busy'], ['✈️ En voyage', '✈️ Traveling'], ['💼 Au travail', '💼 Working'], ['📚 J’étudie', '📚 Studying'], ['🎧 Chill', '🎧 Chilling'], ['😴 Dors', '😴 Sleeping']].map(([fr, en]) => h('button', { type: 'button', class: 'rp-opt', text: EN ? en : fr, onclick: () => { text.value = EN ? en : fr; text.focus(); } })));
  const chosen = h('div', { class: 'st-chosen' });
  const paintChosen = () => chosen.replaceChildren(...(music ? [h('span', { class: 'pill blue', text: '♪ ' + music.title }), h('button', { class: 'btn-small', text: 'Retirer', onclick: () => { music = null; paintChosen(); } })] : []));
  paintChosen();
  const q = h('input', { placeholder: 'Chercher une chanson', type: 'search', enterkeyhint: 'search' });
  const res = h('div', { class: 'modal-list' });
  let t;
  q.oninput = () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      const term = q.value.trim(); if (!term) return res.replaceChildren();
      res.replaceChildren(h('p', { class: 'hint-box', text: 'Recherche…' }));
      try {
        const r = await api('/api/music?q=' + encodeURIComponent(term));
        res.replaceChildren(...(r.results.length ? r.results.filter(x => x.previewUrl).map(x => h('button', { class: 's-row link', onclick: () => { music = { title: x.trackName, artist: x.artistName, url: x.previewUrl, art: x.artworkUrl100 || x.artworkUrl60 || '' }; paintChosen(); res.replaceChildren(); q.value = ''; if (prev) prev.pause(); } },
          (x.artworkUrl100 || x.artworkUrl60) ? h('img', { src: x.artworkUrl100 || x.artworkUrl60, alt: '', style: 'width:40px;height:40px;border-radius:8px;object-fit:cover', referrerpolicy: 'no-referrer' }) : h('span', { style: 'width:40px;height:40px;border-radius:8px;background:var(--hover);display:grid;place-items:center' }, ic('mic', 16)), h('div', { class: 'grow' }, h('b', { text: x.trackName }), h('small', { text: x.artistName })))) : [h('p', { class: 'hint-box', text: 'Rien trouvé.' })]));
      } catch { res.replaceChildren(h('p', { class: 'hint-box', text: 'Recherche indisponible pour l’instant.' })); }
    }, 350);
  };
  const save = h('button', { class: 'btn-small primary', text: 'Publier' });
  save.onclick = async () => {
    save.disabled = true;
    try {
      const r = await api('/api/status', { text: text.value, music });
      me.status = r.status; profCache.delete(me.username); closeModal(); then ? then() : openProfile(me.username); toast(r.status ? 'Statut publié pour 24 h' : 'Statut retiré');
    } catch (ex) { toast(ex.message); save.disabled = false; }
  };
  openModal(h('h3', { text: 'Ton statut' }), h('p', { class: 'm-text', text: 'Un mot, une humeur, une chanson. Il disparaît au bout de 24 h.' }),
    field('Texte', text), presets, chosen, field('Ajouter une chanson', q), res,
    h('div', { class: 'modal-actions' }, h('button', { class: 'btn-small', text: 'Annuler', onclick: closeModal }), st ? h('button', { class: 'btn-small', text: 'Retirer', onclick: async () => { try { await api('/api/status', { text: '' }); me.status = null; profCache.delete(me.username); closeModal(); then ? then() : openProfile(me.username); toast('Statut retiré'); } catch (ex) { toast(ex.message); } } }) : null, save));
}
// ===== Instantanés (comme Instagram Instants) : photo sans retouche, vue une seule fois par tes mutuels ou amis proches =====
let instUnseen = [];
async function loadInstants() {
  const fab = $('inst-fab'); if (!fab) return;
  try { const r = await api('/api/instants?_=' + Date.now()); instUnseen = r.items || []; instMine = r.mine || []; } catch { return; }
  paintFab();
}
let instMine = [];
function paintFab() {
  const fab = $('inst-fab'); if (!fab) return;
  const n = instUnseen.length;
  fab.classList.toggle('has', n > 0);
  const first = instUnseen[0]?.user;
  fab.replaceChildren(h('span', { class: 'if-stack' }, h('i'), h('i'), h('i', {}, first ? avatar(first, 38, false) : ic('camera', 20))), ...(n ? [h('b', { class: 'if-n', text: n > 9 ? '9+' : String(n) })] : []));
}
function openInstants() {
  const pg = openPage(EN ? 'Instants' : 'Instantanés', {});
  pg.body.classList.add('in-body');
  const cap = h('input', { class: 'in-cap', maxlength: 100, placeholder: EN ? 'Add a caption…' : 'Ajoute une légende…' });
  const prev = h('div', { class: 'in-shot' });
  let blob = null, aud = 'mutuals';
  const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true });
  const audBtns = ['mutuals', 'close'].map(a => h('button', { type: 'button', class: 'in-aud' + (a === aud ? ' on' : ''), onclick: () => { aud = a; audBtns.forEach(b => b.classList.toggle('on', b.dataset.a === a)); } }, a === 'mutuals' ? (EN ? 'Mutuals' : 'Mutuels') : (EN ? 'Close friends' : 'Amis proches')));
  audBtns.forEach((b, i) => b.dataset.a = ['mutuals', 'close'][i]);
  const share = h('button', { class: 'in-share', type: 'button', disabled: true, 'aria-label': 'Envoyer' }, ic('send', 26));
  const snap = h('button', { class: 'in-snap', type: 'button', onclick: () => file.click() }, h('span'));
  const paintShot = () => { prev.replaceChildren(blob ? h('img', { src: URL.createObjectURL(blob), alt: '' }) : h('div', { class: 'in-empty' }, ic('camera', 40), h('p', { text: EN ? 'Tap the button to take a photo. No edits: what you shoot is what they see.' : 'Touche le bouton pour prendre une photo. Pas de retouche : ils verront ce que tu prends.' }))); share.disabled = !blob; };
  file.onchange = async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { blob = (await prepareImage(f)).blob; paintShot(); } catch { toast(EN ? 'Unreadable photo.' : 'Photo illisible.'); } };
  share.onclick = async () => {
    if (!blob) return; share.disabled = true;
    try {
      const { id: media } = await uploadMedia(blob);
      const r = await api('/api/instants', { media, caption: cap.value, audience: aud });
      blob = null; cap.value = ''; paintShot(); toast(EN ? 'Sent ✓' : 'Envoyé ✓');
      const undo = h('button', { class: 'in-undo', text: EN ? 'Undo' : 'Annuler l’envoi', onclick: async () => { try { await api('/api/instants/undo', { id: r.id }); undo.remove(); toast(EN ? 'Removed' : 'Supprimé'); loadInstants(); } catch (ex) { toast(ex.message); } } });
      pg.body.querySelector('.in-cam').append(undo); setTimeout(() => undo.remove(), 8000);
      loadInstants();
    } catch (ex) { toast(ex.message); share.disabled = false; }
  };
  const recv = h('div', { class: 'in-recv' });
  const paintRecv = () => {
    recv.replaceChildren(h('div', { class: 'ng-title', text: instUnseen.length ? (EN ? 'To see' : 'À voir') : (EN ? 'Nothing new' : 'Rien de nouveau') }),
      h('div', { class: 'in-row' }, ...instUnseen.map(it => h('button', { class: 'in-who', type: 'button', onclick: () => { pg.close(); viewInstants(instUnseen.indexOf(it)); } }, avatar(it.user, 62, true), h('span', { text: it.user.name.split(' ')[0] })))));
  };
  pg.body.append(h('div', { class: 'in-cam' }, cap, prev, h('div', { class: 'in-bar' }, h('div', { class: 'in-auds' }, ...audBtns), snap, share)), recv, file);
  paintShot(); paintRecv();
  loadInstants().then(paintRecv);
}
async function viewInstants(start) {
  const list = instUnseen.slice(start >= 0 ? start : 0); if (!list.length) return;
  const ov = h('div', { class: 'in-view' }); document.body.append(ov);
  let i = 0;
  const close = () => { ov.remove(); loadInstants(); };
  const show = async () => {
    if (i >= list.length) return close();
    const it = list[i];
    let d; try { d = await api('/api/instants/view', { id: it.id }); } catch (ex) { toast(ex.message); i++; return show(); }
    const emojis = ['❤️', '😂', '😮', '🔥'].map(e => h('button', { type: 'button', onclick: ev => { ev.stopPropagation(); socket.emit('msg:send', { to: it.user.id, kind: 'text', body: '↩ ' + (EN ? 'Instant' : 'Instantané') + ' · ' + e }, () => {}); toast(EN ? 'Sent' : 'Envoyé'); } }, e));
    ov.replaceChildren(h('div', { class: 'iv-top' }, avatar(it.user, 36, false), h('b', { text: it.user.name }), h('small', { text: fmtShort(d.created) }), h('span', { class: 'grow' }), h('button', { type: 'button', class: 'iv-x', 'aria-label': 'Fermer', onclick: ev => { ev.stopPropagation(); close(); } }, ic('close', 24))),
      h('img', { src: mu(d.media), alt: '' }), ...(d.caption ? [h('p', { class: 'iv-cap', text: d.caption })] : []),
      h('div', { class: 'iv-react' }, ...emojis), h('div', { class: 'iv-hint', text: (EN ? 'Tap for next · ' : 'Touche pour la suite · ') + (i + 1) + '/' + list.length }));
    ov.onclick = () => { i++; show(); };
  };
  show();
}

// ===== Tirer vers le bas pour actualiser (téléphone) =====
(function pullToRefresh() {
  let y0 = 0, x0 = 0, el = null, on = false, dy = 0, busy = false;
  const ind = h('div', { id: 'ptr' }, h('i'));
  document.body.append(ind);
  const scroller = t => { for (let n = t; n && n !== document.body; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight + 1) return n; } return null; };
  const action = () => {
    const v = app().dataset.view;
    if (tab === 'messages' && v === 'list') return Promise.all([loadConvos(), loadGroups(), loadStories(true)]);
    if (tab === 'reels') return loadReels(true);
    if (tab === 'me' || (tab === 'discover' && v === 'detail')) return tab === 'me' ? openProfile(me.username, null) : null;
    if (tab === 'discover') return renderDiscover($('search')?.value || '');
    return null;
  };
  document.addEventListener('touchstart', e => {
    if (busy || e.touches.length !== 1 || window.innerWidth > 820) return;
    const t = e.target;
    if (t.closest('.tabbar, .modal, .pg, .in-view, .viewer, input, textarea, .cm-list, #chat, .msgs, video')) return;
    if (app().hidden) return;
    el = scroller(t); if (el && el.scrollTop > 0) return;
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; on = true; dy = 0;
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!on) return;
    const d = e.touches[0].clientY - y0;
    if (Math.abs(e.touches[0].clientX - x0) > d || d <= 0 || (el && el.scrollTop > 0)) { if (d <= 0) { on = false; ind.style.transform = ''; } return; }
    dy = Math.min(d * .5, 90);
    ind.style.opacity = Math.min(dy / 60, 1); ind.style.transform = 'translate(-50%,' + dy + 'px) rotate(' + dy * 4 + 'deg)';
  }, { passive: true });
  document.addEventListener('touchend', async () => {
    if (!on) return; on = false;
    if (dy < 60) { ind.style.opacity = 0; ind.style.transform = ''; return; }
    busy = true; ind.classList.add('spin'); ind.style.transform = 'translate(-50%,60px)';
    try { await Promise.race([action(), new Promise(r => setTimeout(r, 6000))]); } catch {}
    await new Promise(r => setTimeout(r, 400));
    ind.classList.remove('spin'); ind.style.opacity = 0; ind.style.transform = ''; busy = false;
  }, { passive: true });
})();

// ===== Barre du bas : une seule pastille qui suit le doigt (et les glissements de page) =====
(function tabbarSlide() {
  const bar = document.getElementById('tabbar'); if (!bar) return;
  const clone = h('div', { class: 'tb-clone', 'aria-hidden': 'true' });
  const pill = h('div', { class: 'tb-pill', 'aria-hidden': 'true' }, clone); bar.prepend(pill);
  const btns = () => [...bar.querySelectorAll('button')];
  const lerp = (a, b, k) => a + (b - a) * k;
  let pos = 0, on = false, moved = false;
  const fillClone = bs => {
    clone.dataset.n = String(bs.length); clone.dataset.w = String(bar.clientWidth);
    clone.style.width = bar.clientWidth + 'px'; clone.style.height = bar.clientHeight + 'px';
    clone.replaceChildren(...bs.map(b => { const d = h('div', { class: 'tb-c' }); d.innerHTML = b.innerHTML; d.style.cssText = `left:${b.offsetLeft}px;top:${b.offsetTop}px;width:${b.offsetWidth}px;height:${b.offsetHeight}px`; return d; }));
  };
  const place = (p, animate) => {
    const bs = btns(); if (!bs.length || isDesktop()) return;
    pos = Math.max(0, Math.min(bs.length - 1, p));
    const i0 = Math.floor(pos), i1 = Math.min(bs.length - 1, i0 + 1), k = pos - i0, a = bs[i0], c = bs[i1];
    const T = animate ? 'transform .32s cubic-bezier(.16,1,.3,1), width .32s cubic-bezier(.16,1,.3,1)' : 'none';
    const x = lerp(a.offsetLeft, c.offsetLeft, k), y = a.offsetTop;
    pill.style.transition = T; clone.style.transition = T;
    pill.style.width = lerp(a.offsetWidth, c.offsetWidth, k) + 'px'; pill.style.height = a.offsetHeight + 'px';
    pill.style.transform = `translate3d(${x}px,${y}px,0)`;
    clone.style.transform = `translate3d(${-x}px,${-y}px,0)`;      // le contenu blanc reste aligné sur les vrais boutons : il voyage avec la pastille
    if (clone.dataset.n !== String(bs.length) || clone.dataset.w !== String(bar.clientWidth)) fillClone(bs);
  };
  const current = () => Math.max(0, btns().findIndex(b => b.getAttribute('aria-current') === 'true'));
  const rest = animate => { if (!on) place(current(), animate); };
  window.__tbPlace = place; window.__tbRest = rest;
  new MutationObserver(() => rest(true)).observe(bar, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  addEventListener('resize', () => rest(false));
  setTimeout(() => rest(false), 50); setTimeout(() => rest(false), 600);
  const fromX = x => { const bs = btns(), f = bs[0].getBoundingClientRect(), l = bs[bs.length - 1].getBoundingClientRect(); return (x - (f.left + f.width / 2)) / ((l.left + l.width / 2 - (f.left + f.width / 2)) / (bs.length - 1)); };
  bar.addEventListener('touchstart', e => { if (e.touches.length !== 1) return; on = true; moved = false; bar.classList.add('dragging'); place(fromX(e.touches[0].clientX), true); }, { passive: true });
  bar.addEventListener('touchmove', e => { if (!on) return; moved = true; place(fromX(e.touches[0].clientX), false); }, { passive: true });
  const end = commit => {
    if (!on) return; on = false; bar.classList.remove('dragging');
    const i = Math.round(pos), b = btns()[i];
    if (commit && b && b.getAttribute('aria-current') !== 'true') { place(i, true); b.click(); } else place(commit ? current() : current(), true);
  };
  bar.addEventListener('touchend', () => end(true), { passive: true });
  bar.addEventListener('touchcancel', () => end(false), { passive: true });
})();
let savedCache = null;
function tabsWithSaved(grid, posts, p) {
  const t1 = h('button', { class: 'on', 'aria-label': 'Publications' }, ic('grid', 22)), t2 = h('button', { 'aria-label': EN ? 'Saved' : 'Enregistrés' }, ic('bookmark', 22));
  const show = async saved => {
    t1.classList.toggle('on', !saved); t2.classList.toggle('on', saved);
    if (!saved) { grid.className = 'posts'; grid.replaceChildren(...posts.map((po, i) => h('button', { 'aria-label': 'Ouvrir la publication', onclick: () => openPost(p, posts, i) }, thumb(po)))); if (!posts.length) grid.className = 'posts-empty', grid.textContent = 'Pas encore de publication. Partage ta première photo.'; return; }
    grid.className = 'posts-empty'; grid.textContent = '…';
    try {
      savedCache = savedCache || (await api('/api/saves')).posts; const list = savedCache;
      if (!list.length) { grid.className = 'posts-empty'; grid.textContent = EN ? 'Nothing saved yet. Tap “Save” on a post.' : 'Rien d’enregistré. Touche « Enregistrer » sur une publication.'; return; }
      grid.className = 'posts'; grid.replaceChildren(...list.map((po, i) => h('button', { 'aria-label': 'Ouvrir la publication', onclick: () => openPost(po.author, list, i) }, thumb(po))));
    } catch (ex) { grid.textContent = ex.message; }
  };
  t1.onclick = () => show(false); t2.onclick = () => show(true);
  return h('div', { class: 'pf-tabs two' }, t1, t2);
}
function thumb(po) {
  const t = h('div', { class: 'thumb' });
  if (!po.meta) t.append(h('img', { src: mu(po.thumb || po.media), alt: po.caption || 'Publication', loading: 'lazy', decoding: 'async', style: 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover' }));
  else {
    const f = renderFrame({ media: po.thumb || po.media, meta: po.meta });
    const ar = num(po.meta.ar, .8); f.style.width = (ar > 1 ? ar * 100 : 100) + '%';
    t.append(f);
    if (po.meta.music) t.append(h('span', { class: 'note-badge' }, ic('mic', 11)));
  }
  return t;
}

function profileMenu(p) {
  const muted = mutedSet.has(p.id);
  const item = (icon, label, fn, danger) => h('button', { class: 'menu-item' + (danger ? ' danger' : ''), onclick: () => { closeModal(); fn(); } }, ic(icon, 20), h('span', { text: label }));
  openModal(h('h3', { text: p.name }), h('div', { class: 'menu-list' },
    item(muted ? 'bell' : 'bellx', muted ? (EN ? 'Turn notifications back on' : 'Réactiver les notifications') : (EN ? 'Mute notifications' : 'Mettre en sourdine'), async () => {
      try { await api('/api/mute', { id: p.id, on: !muted }); muted ? mutedSet.delete(p.id) : mutedSet.add(p.id); toast(muted ? (EN ? 'Unmuted' : 'Sourdine retirée') : (EN ? 'Muted' : 'En sourdine')); } catch (ex) { toast(ex.message); } }),
    item('qr', EN ? 'QR code' : 'QR code du profil', () => qrModal(p)),
    item('flag', EN ? 'Report' : 'Signaler', () => reportModal('user', p.id, p.name)),
    item('block', EN ? 'Block' : 'Bloquer', () => blockUser(p), true)),
    h('div', { class: 'modal-actions', style: 'margin-top:10px' }, h('button', { class: 'btn-small', text: EN ? 'Close' : 'Fermer', onclick: closeModal })));
}
const REPORT_REASONS = [['spam', 'Spam ou arnaque', 'Spam or scam'], ['harcelement', 'Harcèlement ou haine', 'Harassment or hate'], ['sexuel', 'Nudité ou contenu sexuel', 'Nudity or sexual content'], ['violence', 'Violence ou danger', 'Violence or danger'], ['faux', 'Faux compte ou usurpation', 'Fake account or impersonation'], ['mineur', 'Enfant en danger', 'Child safety'], ['autre', 'Autre', 'Other']];
function reportModal(kind, id, label) {
  let chosen = null;
  const note = h('textarea', { maxlength: 400, rows: 2, placeholder: EN ? 'Add details (optional)' : 'Ajoute des détails (facultatif)' });
  const send = h('button', { class: 'btn-small primary', text: EN ? 'Send report' : 'Envoyer', disabled: true });
  const opts = REPORT_REASONS.map(([k, fr, en]) => h('button', { class: 'rp-opt', onclick: e => { chosen = k; opts.forEach(o => o.classList.remove('on')); e.currentTarget.classList.add('on'); send.disabled = false; } }, EN ? en : fr));
  send.onclick = async () => { send.disabled = true; try { await api('/api/report', { kind, id, reason: chosen, note: note.value }); closeModal(); toast(EN ? 'Thanks, our team will look at it' : 'Merci, l’équipe va regarder ça'); } catch (ex) { toast(ex.message); send.disabled = false; } };
  openModal(h('h3', { text: (EN ? 'Report ' : 'Signaler ') + (label || '') }), h('p', { class: 'hint', text: EN ? 'Why are you reporting this? The person will not know.' : 'Pourquoi signales-tu ça ? La personne ne le saura pas.' }), h('div', { class: 'rp-list' }, opts), note,
    h('div', { class: 'modal-actions', style: 'margin-top:12px' }, h('button', { class: 'btn-small', text: EN ? 'Cancel' : 'Annuler', onclick: closeModal }), send));
}
// QR code « Clik » : points ronds, yeux arrondis, dégradé bleu → rose, étoile au centre
function styledQR(text) {
  const q = qrcode(0, 'H'); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 2, S = n + m * 2;
  const inEye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const mid = n / 2, hole = 4.6;                                   // trou central pour l'étoile
  let dots = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!q.isDark(r, c) || inEye(r, c)) continue;
    if (Math.abs(r + .5 - mid) < hole && Math.abs(c + .5 - mid) < hole) continue;
    dots += `<circle cx="${c + m + .5}" cy="${r + m + .5}" r=".47"/>`;
  }
  const eye = (x, y) => `<rect x="${x + m + .5}" y="${y + m + .5}" width="6" height="6" rx="1.9" fill="none" stroke="url(#qg)" stroke-width="1"/><rect x="${x + m + 2}" y="${y + m + 2}" width="3" height="3" rx="1.1" fill="url(#qg)"/>`;
  const cx = S / 2, k = hole * 2 * .9;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" role="img" aria-label="QR code"><defs><linearGradient id="qg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f4bff"/><stop offset=".55" stop-color="#7a3cff"/><stop offset="1" stop-color="#ff2e93"/></linearGradient></defs>
<g fill="url(#qg)">${dots}</g>${eye(0, 0)}${eye(n - 7, 0)}${eye(0, n - 7)}
<circle cx="${cx}" cy="${cx}" r="${k / 2 + .35}" fill="#fff" stroke="url(#qg)" stroke-width=".35"/><image href="/wm-star.png" x="${cx - k / 2 + .45}" y="${cx - k / 2 + .45}" width="${k - .9}" height="${k - .9}"/></svg>`;
}
function qrModal(p) {
  const link = location.origin + '/?u=' + p.username;
  const box = h('div', { class: 'qr-box' });
  try { box.innerHTML = styledQR(link); } catch { box.textContent = link; }
  openModal(h('h3', { text: '@' + p.username }), box, h('p', { class: 'hint', style: 'text-align:center', text: EN ? 'Scan with a phone camera to open this profile.' : 'Scanne avec l’appareil photo d’un téléphone pour ouvrir ce profil.' }),
    h('div', { class: 'modal-actions', style: 'margin-top:12px' }, h('button', { class: 'btn-small', text: EN ? 'Copy link' : 'Copier le lien', onclick: async () => { try { await navigator.clipboard.writeText(link); toast(EN ? 'Link copied' : 'Lien copié'); } catch { toast(link); } } }),
      navigator.share ? h('button', { class: 'btn-small primary', text: EN ? 'Share' : 'Partager', onclick: () => navigator.share({ title: 'Clik', url: link }).catch(() => {}) }) : null,
      h('button', { class: 'btn-small', text: EN ? 'Close' : 'Fermer', onclick: closeModal })));
}
async function toggleFollow(p) {
  try {
    await api(p.isFollowing || p.requested ? '/api/unfollow' : '/api/follow', { id: p.id });
    refreshProfile(p.username);
  } catch (ex) { toast(ex.message); }
}
async function blockUser(p) {
  if (!await confirmModal(`Bloquer ${p.name} ?`, 'Cette personne ne pourra plus t’écrire, t’appeler ni voir ton profil. Vous ne serez plus abonnés l’un à l’autre. Tu pourras la débloquer dans les réglages.', 'Bloquer', true)) return;
  try { await api('/api/block', { id: p.id }); iBlocked.set(p.id, true); toast(`${p.name} est bloqué`); refreshProfile(p.username); } catch (ex) { toast(ex.message); }
}
async function showFollows(p, type) {
  const list = h('div', { class: 'modal-list' }, h('p', { class: 'hint-box', text: 'Chargement…' }));
  openModal(h('h3', { text: type === 'followers' ? 'Abonnés' : 'Abonnements' }), list, h('div', { class: 'modal-actions', style: 'margin-top:14px' }, h('button', { class: 'btn-small', text: 'Fermer', onclick: closeModal })));
  try {
    const { users } = await api(`/api/follows/${p.id}?type=${type}`);
    list.replaceChildren(...(users.length ? users.map(u => personRow(u, () => { closeModal(); if (tab === 'discover') discoverUser = u.username; openProfile(u.username, null, u); })) : [h('p', { class: 'hint-box', text: type === 'followers' ? 'Aucun abonné pour l’instant.' : 'Aucun abonnement pour l’instant.' })]));
  } catch (ex) { list.replaceChildren(h('p', { class: 'hint-box', text: ex.message })); }
}
function field(label, input) { return h('label', { class: 'field' }, h('span', { text: label }), input); }
function editProfile(p) {
  let newAvatar;   // undefined = inchangé, '' = retirer, id = nouvelle photo
  const holder = h('div', { class: 'ep-av' }, avatar(p, 112, false));
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const name = h('input', { value: p.name, maxlength: 40, id: 'ed-name', placeholder: 'Ton nom', autocomplete: 'name' });
  const bio = h('textarea', { maxlength: 150, id: 'ed-bio', placeholder: 'Quelques mots sur toi', rows: 3 }); bio.value = p.bio || '';
  const count = h('small', { class: 'ep-count', text: `${bio.value.length}/150` });
  bio.oninput = () => { count.textContent = `${bio.value.length}/150`; };
  const link = h('input', { value: p.link || '', maxlength: 120, id: 'ed-link', placeholder: 'https://…', type: 'text', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off' });
  const err = h('p', { class: 'form-error', hidden: true });
  const save = h('button', { class: 'pg-act strong', text: 'Terminé' });
  const pg = openPage('Modifier le profil', { left: h('button', { class: 'pg-act', text: 'Annuler', onclick: () => pg.close() }), right: save });
  const paint = (node) => holder.replaceChildren(node);
  file.onchange = async () => {
    const f = file.files[0]; if (!f) return;
    try {
      const pr = await processImage(f, { square: 512, q: .92 });
      const { id } = await uploadMedia(pr.blob);
      newAvatar = id;
      paint(h('div', { class: 'av', style: '--s:112px' }, h('img', { src: URL.createObjectURL(pr.blob), alt: '' })));
    } catch (ex) { toast(ex.message === 'image' ? 'Photo illisible.' : ex.message); }
  };
  save.onclick = async () => {
    save.disabled = true; err.hidden = true;
    try {
      const body = { name: name.value, bio: bio.value, link: link.value };
      if (newAvatar !== undefined) body.avatar = newAvatar;
      const r = await api('/api/profile', body);
      me = { ...me, ...r.user, bio: r.bio, link: r.link }; profCache.delete(me.username); refreshMeIcon(); pg.close(); openProfile(me.username);
      if (tab === 'settings') renderSettings();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; save.disabled = false; }
  };
  pg.body.append(
    h('div', { class: 'ep-top' }, holder, h('button', { class: 'ep-change', text: 'Changer la photo', onclick: () => file.click() }),
      h('button', { class: 'ep-remove', text: 'Retirer la photo', onclick: () => { newAvatar = ''; paint(avatar({ ...p, avatar: null }, 112, false)); } }), file),
    h('div', { class: 's-group ep-group' },
      h('label', { class: 'ep-row' }, h('span', { text: 'Nom' }), name),
      h('div', { class: 'ep-row' }, h('span', { text: 'Pseudo' }), h('span', { class: 'ep-fixed', text: '@' + p.username }))),
    h('div', { class: 's-label', text: 'Bio' }),
    h('div', { class: 's-group ep-bio' }, bio, count),
    h('div', { class: 's-label', text: EN ? 'Link' : 'Lien' }),
    h('div', { class: 's-group ep-group' }, h('label', { class: 'ep-row' }, h('span', { text: EN ? 'Website' : 'Site' }), link)),
    h('div', { class: 's-label', text: 'Statut' }),
    h('div', { class: 's-group' }, sRow({ icon: 'sparkle', color: TILE.purple, title: p.status ? 'Modifier mon statut' : 'Ajouter un statut', sub: p.status ? (p.status.text || p.status.music?.title) : 'Un mot ou une chanson, pendant 24 h', onclick: () => { pg.close(); statusModal(p, p.status); } })),
    err);
}
/* ================= NOTIFICATIONS PUSH ================= */
const u8 = b64 => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64.length / 4) * 4, '=')), c => c.charCodeAt(0));
const iosNotInstalled = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode:standalone)').matches);
async function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return iosNotInstalled() ? 'ios-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try { const reg = await navigator.serviceWorker.ready; return (await reg.pushManager.getSubscription()) ? 'on' : 'off'; } catch { return 'unsupported'; }
}
async function enablePush() {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications refusées dans les réglages du téléphone.');
  const { key } = await api('/api/push/key');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(key) });
  await api('/api/push/subscribe', { subscription: sub.toJSON() });
}
async function disablePush() {
  try {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { await api('/api/push/unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
  } catch {}
}
// à chaque ouverture : on relie l'appareil au compte connecté
async function refreshPush() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) await api('/api/push/subscribe', { subscription: sub.toJSON() });
  } catch {}
}

/* ================= PAGES PLEIN ÉCRAN ================= */
function openPage(title, { left, right, onClose } = {}) {
  const body = h('div', { class: 'pg-body' });
  const close = () => { page.classList.add('out'); setTimeout(() => page.remove(), 300); onClose && onClose(); };
  const page = h('div', { class: 'pg', role: 'dialog', 'aria-label': title },
    h('header', { class: 'pg-head' }, left || h('button', { class: 'icon-btn', 'aria-label': 'Retour', onclick: close }, ic('back', 22)), h('h2', { text: title }), right || h('span', { class: 'pg-sp' })), body);
  document.body.append(page);
  return { body, close, page };
}

/* ================= GROUPES ================= */
const groups = new Map();      // id -> { id, name, role, muted, members, unread, last }
let gOpen = null;              // { gid, list, group, members, msgs, page }
async function loadGroups() {
  try { const d = await api('/api/groups'); groups.clear(); d.groups.forEach(g => groups.set(g.id, g)); } catch {}
  if (tab === 'messages') renderList(); else updateBadges();
}
function groupPreview(g) {
  const m = g.last; if (!m) return EN ? 'New group' : 'Nouveau groupe';
  if (m.deleted) return EN ? 'Message deleted' : 'Message supprimé';
  if (m.kind === 'sys') return m.body;
  const who = m.sender === me.id ? (EN ? 'You' : 'Toi') : (m.name || '').split(' ')[0];
  return who + ' : ' + (m.kind === 'poll' ? '📊' : m.kind === 'image' ? (EN ? 'Photo' : 'Photo') : m.kind === 'voice' ? (EN ? 'Voice message' : 'Message vocal') : m.body);
}
function groupAvatar(g, size = 46) {
  const el = h('div', { class: 'av gav', style: `--s:${size}px;background:${colorFor(g.name)}` }, ic('group', Math.round(size * .5)));
  return el;
}
function groupRow(g) {
  return h('button', { class: 'row', 'aria-current': String(gOpen?.gid === g.id), onclick: () => openGroup(g.id) },
    groupAvatar(g),
    h('div', { class: 'row-main' },
      h('div', { class: 'row-top' }, h('span', { class: 'row-name' }, g.name), g.last ? h('span', { class: 'row-time', text: fmtShort(g.last.created) }) : null),
      h('div', { class: 'row-sub' + (g.unread ? ' strong' : ''), text: groupPreview(g) })),
    g.unread && !g.muted ? h('span', { class: 'badge', text: g.unread > 99 ? '99+' : g.unread }) : null);
}
function newGroupModal() {
  if (!matchMedia('(max-width:820px)').matches) return newGroupModalDesk();
  const picked = new Map();
  let base = [...convos.values()].filter(c => c.user && !c.group).map(c => c.user);
  const seen = new Set(); base = base.filter(u => !seen.has(u.id) && seen.add(u.id));
  const name = h('input', { class: 'ng-in', maxlength: 40, placeholder: EN ? 'Group name' : 'Nom du groupe', autocomplete: 'off' });
  const q = h('input', { class: 'ng-in', placeholder: EN ? 'Search' : 'Chercher', autocomplete: 'off', enterkeyhint: 'search' });
  const chips = h('span', { class: 'ng-chips' });
  const list = h('div', { class: 'ng-list' });
  const title = h('div', { class: 'ng-title', text: EN ? 'Suggested' : 'Suggestions' });
  const go = h('button', { class: 'ng-go', text: EN ? 'Create' : 'Créer', disabled: true });
  const refresh = () => { go.disabled = !(name.value.trim() && picked.size); go.textContent = (EN ? 'Create' : 'Créer') + (picked.size ? ' · ' + picked.size : ''); };
  const paintChips = () => chips.replaceChildren(...[...picked.values()].map(u => h('button', { class: 'ng-chip', onclick: () => toggle(u) }, u.name.split(' ')[0], ' ✕')));
  let shown = base;
  const paint = () => list.replaceChildren(...shown.map(u => h('button', { class: 'ng-row' + (picked.has(u.id) ? ' on' : ''), onclick: () => toggle(u) },
    avatar(u, 46), h('div', { class: 'ng-who' }, h('b', { text: u.name }), h('span', { text: u.username })), h('i', { class: 'ng-check' }, picked.has(u.id) ? ic('check', 16) : ''))));
  const toggle = u => { picked.has(u.id) ? picked.delete(u.id) : picked.set(u.id, u); paintChips(); paint(); refresh(); };
  let t;
  q.oninput = () => { clearTimeout(t); t = setTimeout(async () => { const v = q.value.trim(); title.textContent = v ? (EN ? 'Results' : 'Résultats') : (EN ? 'Suggested' : 'Suggestions'); if (!v) { shown = base; return paint(); } try { shown = (await api('/api/users?q=' + encodeURIComponent(v))).users || []; paint(); } catch {} }, 250); };
  name.oninput = refresh;
  const pg = openPage(EN ? 'New group' : 'Nouveau groupe', { right: go });
  pg.body.classList.add('ng-body');
  pg.body.append(h('label', { class: 'ng-line' }, h('span', { text: EN ? 'Name:' : 'Nom :' }), name), h('label', { class: 'ng-line' }, h('span', { text: EN ? 'To:' : 'À :' }), chips, q), title, list);
  paint(); refresh();
  go.onclick = async () => {
    go.disabled = true;
    try { const r = await api('/api/groups', { name: name.value.trim(), members: [...picked.keys()] }); pg.close(); await loadGroups(); openGroup(r.id); } catch (ex) { toast(ex.message); refresh(); }
  };
}
function newGroupModalDesk() {
  const name = h('input', { maxlength: 40, placeholder: EN ? 'Group name' : 'Nom du groupe' });
  const picked = new Map();
  const chips = h('div', { class: 'g-chips' });
  const results = h('div', { class: 'g-results' });
  const q = h('input', { placeholder: EN ? 'Search people' : 'Chercher des personnes', autocomplete: 'off' });
  const paintChips = () => chips.replaceChildren(...[...picked.values()].map(u => h('button', { class: 'g-chip', text: u.name + ' ✕', onclick: () => { picked.delete(u.id); paintChips(); paintResults(base); } })));
  let base = [...convos.values()].map(c => c.user);
  const paintResults = list => { base = list; results.replaceChildren(...list.map(u => personRow(u, () => { picked.has(u.id) ? picked.delete(u.id) : picked.set(u.id, u); paintChips(); paintResults(list); }))); [...results.children].forEach((r, i) => r.classList.toggle('picked', picked.has(list[i].id))); };
  paintResults(base);
  let t; q.oninput = () => { clearTimeout(t); t = setTimeout(async () => { const v = q.value.trim(); if (!v) return paintResults([...convos.values()].map(c => c.user)); try { paintResults((await api('/api/users?q=' + encodeURIComponent(v))).users); } catch {} }, 250); };
  const go = h('button', { class: 'btn-small primary', text: EN ? 'Create' : 'Créer', onclick: async () => {
    if (!name.value.trim()) return toast(EN ? 'Give the group a name.' : 'Donne un nom au groupe.');
    if (!picked.size) return toast(EN ? 'Add at least one person.' : 'Ajoute au moins une personne.');
    go.disabled = true;
    try { const r = await api('/api/groups', { name: name.value.trim(), members: [...picked.keys()] }); closeModal(); await loadGroups(); openGroup(r.id); } catch (ex) { toast(ex.message); go.disabled = false; }
  } });
  openModal(h('h3', { text: EN ? 'New group' : 'Nouveau groupe' }), name, chips, q, results,
    h('div', { class: 'modal-actions', style: 'margin-top:12px' }, h('button', { class: 'btn-small', text: EN ? 'Cancel' : 'Annuler', onclick: closeModal }), go));
}
async function openGroup(gid) {
  closeModal();
  if (gOpen) gOpen.page.close();
  const pg = openPage('…', { left: h('button', { class: 'icon-btn', 'aria-label': EN ? 'Back' : 'Retour', onclick: () => closeGroupPage() }, ic('back', 22)), right: h('button', { class: 'icon-btn', 'aria-label': EN ? 'Group info' : 'Infos du groupe', onclick: () => groupInfo() }, ic('more', 22)), onClose: () => { gOpen = null; if (tab === 'messages') renderList(); } });
  pg.body.className = 'pg-body g-body';
  const list = h('div', { class: 'gmsgs' }), input = h('input', { class: 'g-input', placeholder: EN ? 'Message' : 'Message', maxlength: 2000, autocomplete: 'off' });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const rbar = h('div', { class: 'reply-bar', hidden: true });
  const takeGRef = () => { const r = gOpen?.reply; gOpen.reply = null; rbar.hidden = true; rbar.replaceChildren(); return r ? { id: r.id } : null; };
  const setGReply = m => { gOpen.reply = m; rbar.hidden = false; rbar.replaceChildren(h('div', { class: 'rb-text' }, h('b', { text: (EN ? 'Replying to ' : 'Réponse à ') + (m.sender === me.id ? (EN ? 'yourself' : 'toi') : (m.from?.name || '')) }), h('span', { text: m.kind === 'text' ? m.body.slice(0, 80) : m.kind === 'image' ? '📷 Photo' : m.kind === 'poll' ? '📊 Sondage' : '🎤 ' + (EN ? 'Voice message' : 'Message vocal') })), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Annuler', onclick: () => { gOpen.reply = null; rbar.hidden = true; rbar.replaceChildren(); } }, ic('close', 18))); input.focus(); };
  const send = () => { const v = input.value.trim(); if (!v) return; input.value = ''; socket.emit('gmsg:send', { gid, body: v, ref: takeGRef() }, r => { if (r?.error) toast(r.error); }); };
  let grec = null;
  const mic = h('button', { class: 'icon-btn', 'aria-label': EN ? 'Voice message' : 'Message vocal', onclick: async () => {
    if (grec) { const r = grec; grec = null; clearInterval(r.t); mic.classList.remove('recording'); mic.replaceChildren(ic('mic', 22)); r.mr.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast(EN ? 'Voice not supported here.' : 'Ce navigateur ne gère pas les vocaux.');
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast(EN ? 'Allow the microphone.' : 'Autorise le micro pour envoyer un vocal.'); }
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
    const mr = new MediaRecorder(stream, type ? { mimeType: type } : {}), chunks = [], start = Date.now();
    mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    mr.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      const dur = Math.round((Date.now() - start) / 1000); if (dur < 1 || !chunks.length) return toast(EN ? 'Too short.' : 'Vocal trop court.');
      try { const r = await uploadMedia(new Blob(chunks, { type: (mr.mimeType || 'audio/webm').split(';')[0] })); socket.emit('gmsg:send', { gid, kind: 'voice', body: JSON.stringify({ id: r.id, dur }), ref: takeGRef() }, x => { if (x?.error) toast(x.error); }); } catch (ex) { toast(ex.message); }
    };
    grec = { mr, t: setInterval(() => { const sec = (Date.now() - start) / 1000; mic.title = fmtClock(sec); if (sec >= 120) mic.click(); }, 500) };
    mic.classList.add('recording'); mic.replaceChildren(ic('send', 22)); toast(EN ? 'Recording… tap again to send' : 'Enregistrement… retouche pour envoyer');
    mr.start();
  } }, ic('mic', 22));
  const pollBtn = h('button', { class: 'icon-btn', 'aria-label': EN ? 'Poll' : 'Sondage', onclick: () => {
    const q = h('input', { maxlength: 120, placeholder: 'Question' }), opts = [0, 1, 2, 3].map(i => h('input', { maxlength: 60, placeholder: (EN ? 'Option ' : 'Choix ') + (i + 1) }));
    openModal(h('h3', { text: EN ? 'New poll' : 'Nouveau sondage' }), h('div', { class: 'poll-form' }, q, ...opts), h('div', { class: 'modal-actions', style: 'margin-top:12px' }, h('button', { class: 'btn-small', text: EN ? 'Cancel' : 'Annuler', onclick: closeModal }), h('button', { class: 'btn-small primary', text: EN ? 'Send' : 'Envoyer', onclick: () => {
      const o = opts.map(x => x.value.trim()).filter(Boolean); if (!q.value.trim() || o.length < 2) return toast(EN ? 'Add a question and at least 2 options.' : 'Ajoute une question et au moins 2 choix.');
      socket.emit('gmsg:send', { gid, kind: 'poll', body: JSON.stringify({ q: q.value.trim(), o }) }, r => { if (r?.error) toast(r.error); }); closeModal(); } })));
  } }, ic('chart', 22));
  input.onkeydown = e => { if (e.key === 'Enter') send(); };
  file.onchange = async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    try { toast(EN ? 'Sending photo…' : 'Envoi de la photo…'); const p = await prepareImage(f); const r = await uploadMedia(p.blob); socket.emit('gmsg:send', { gid, kind: 'image', body: JSON.stringify({ id: r.id, w: p.w, h: p.h }), ref: takeGRef() }, x => { if (x?.error) toast(x.error); }); } catch (ex) { toast(ex.message || 'Erreur'); }
  };
  pg.body.replaceChildren(list, rbar, h('div', { class: 'g-composer' }, h('button', { class: 'icon-btn', 'aria-label': 'Photo', onclick: () => file.click() }, ic('photo', 22)), pollBtn, input, mic, h('button', { class: 'icon-btn g-send', 'aria-label': EN ? 'Send' : 'Envoyer', onclick: send }, ic('send', 20)), file));
  gOpen = { gid, list, page: pg, group: null, members: [], msgs: [], reply: null, setReply: setGReply, sel: null };
  try {
    const d = await api('/api/groups/' + gid);
    gOpen.group = d.group; gOpen.members = d.members; gOpen.msgs = d.messages; gOpen.more = d.more;
    pg.page.querySelector('h2').textContent = d.group.name;
    paintGroup(); const g = groups.get(gid); if (g) { g.unread = 0; g.name = d.group.name; } updateBadges(); renderList();
    if (isDesktop()) input.focus();
  } catch (ex) { toast(ex.message); closeGroupPage(); }
}
function closeGroupPage() { if (gOpen) { const p = gOpen.page; gOpen = null; p.close(); } }
function gBubble(m, prev) {
  const nodes = [];
  if (!prev || new Date(prev.created).toDateString() !== new Date(m.created).toDateString()) nodes.push(h('div', { class: 'day', text: fmtDay(m.created) }));
  if (m.kind === 'sys') { nodes.push(h('div', { class: 'callmsg g-sys' }, h('span', { text: m.body }))); return nodes; }
  const mine = m.sender === me.id, side = mine ? 'me' : 'them';
  const showName = !mine && (!prev || prev.sender !== m.sender || prev.kind === 'sys');
  let bubble;
  if (m.deleted) bubble = h('div', { class: `bubble deleted ${side}`, text: EN ? 'Message deleted' : 'Message supprimé' });
  else if (m.kind === 'image') { const b = parse(m); bubble = h('div', { class: `bubble image ${side}` }, h('button', { 'aria-label': 'Photo', onclick: () => openLightbox(mu(b.id)) }, h('img', { src: mu(b.id), alt: 'Photo', loading: 'lazy', width: b.w || null, height: b.h || null }))); }
  else if (m.kind === 'voice') {
    const b = parse(m), bars = voiceBars(b.id || m.id).map(v => h('i', { style: `height:${v}px` }));
    const btn = h('button', { class: 'vplay', 'aria-label': 'Écouter' }), dur = h('span', { class: 'vdur', text: fmtClock(b.dur || 0) });
    const ui = { btn, bars, dur, total: b.dur || 0 }; btn.append(ic('play', 15)); btn.onclick = e => { e.stopPropagation(); playVoice({ ...m, id: 'g' + m.id }, ui); };
    if (curAudio?.mid === 'g' + m.id) { curAudio.ui = ui; setVoiceUI(curAudio); }
    bubble = h('div', { class: `bubble voice ${side}` }, h('div', { class: 'voice' }, btn, h('div', { class: 'vbars' }, bars), dur));
  } else if (m.kind === 'poll') {
    const b = parse(m), v = (() => { try { return JSON.parse(m.votes || '{}'); } catch { return {}; } })(), total = Object.keys(v).length, mineV = v[me.id];
    bubble = h('div', { class: `bubble poll ${side}` }, h('b', { class: 'poll-q', text: '📊 ' + (b.q || '') }),
      ...(b.o || []).map((o, i) => { const n = Object.values(v).filter(x => x === i).length, pct = total ? Math.round(n / total * 100) : 0;
        return h('button', { class: 'poll-opt' + (mineV === i ? ' on' : ''), onclick: async e => { e.stopPropagation(); try { await api('/api/groups/poll', { id: m.id, opt: i }); } catch (ex) { toast(ex.message); } } }, h('i', { style: `width:${pct}%` }), h('span', { text: o }), h('em', { text: total ? n + '' : '' })); }),
      h('small', { class: 'poll-n', text: total ? total + ((EN ? ' vote' : ' vote') + (total === 1 ? '' : 's')) : (EN ? 'Tap to vote' : 'Touche pour voter') }));
  }
  else bubble = h('div', { class: `bubble ${side}`, title: fmtTime(m.created) }, ...rich(m.body));
  const row = h('div', { class: `mrow ${side}${gOpen?.sel === m.id ? ' sel' : ''}`, 'data-id': m.id });
  if (showName && m.from) row.append(h('div', { class: 'g-who' }, m.from.name, vb(m.from)));
  const line = h('div', { class: 'mline' }, bubble);
  if (!m.deleted && (mine || ['owner', 'admin'].includes(gOpen?.group?.role))) {
    row.oncontextmenu = e => { e.preventDefault(); gDelete(m); };
    line.append(h('button', { class: 'more', 'aria-label': EN ? 'Delete' : 'Supprimer', onclick: e => { e.stopPropagation(); gDelete(m); } }, ic('trash', 15)));
  }
  if (!m.deleted) {
    let rf = null; try { rf = m.ref ? JSON.parse(m.ref) : null; } catch {}
    if (rf) row.insertBefore(h('div', { class: `quote ${side}` }, h('b', { text: (rf.from === me.id ? (EN ? 'You' : 'Toi') : rf.name || '') + ' ' }), h('span', { text: rf.text })), row.querySelector('.g-who')?.nextSibling || null);
    line.onclick = () => { gOpen.sel = gOpen.sel === m.id ? null : m.id; paintGroup(false); };
  }
  row.append(line);
  if (!m.deleted && gOpen?.sel === m.id) row.append(h('div', { class: 'tools' }, REACTIONS.map(e => h('button', { onclick: async () => { gOpen.sel = null; try { await api('/api/groups/react', { id: m.id, emoji: e }); } catch (ex) { toast(ex.message); } } }, e)),
    h('span', { class: 'sep' }), h('button', { 'aria-label': EN ? 'Reply' : 'Répondre', onclick: () => { gOpen.sel = null; paintGroup(false); gOpen.setReply(m); } }, ic('reply', 18))));
  if (!m.deleted) { let r = {}; try { r = JSON.parse(m.react || '{}'); } catch {} const cnt = {}; Object.values(r).forEach(e => { cnt[e] = (cnt[e] || 0) + 1; });
    if (Object.keys(cnt).length) row.append(h('div', { class: 'reacts' }, Object.entries(cnt).map(([e, n]) => h('button', { class: 'chip', onclick: async () => { try { await api('/api/groups/react', { id: m.id, emoji: e }); } catch {} } }, n > 1 ? `${e} ${n}` : e)))); }
  nodes.push(row); return nodes;
}
async function gDelete(m) {
  if (!await confirmModal(EN ? 'Delete this message?' : 'Supprimer ce message ?', EN ? 'It disappears for everyone in the group.' : 'Il disparaît pour tout le monde dans le groupe.', EN ? 'Delete' : 'Supprimer', true)) return;
  try { await api('/api/groups/messages/delete', { id: m.id }); } catch (ex) { toast(ex.message); }
}
function paintGroup(stick = true) {
  if (!gOpen) return;
  const nodes = []; gOpen.msgs.forEach((m, i) => nodes.push(...gBubble(m, gOpen.msgs[i - 1])));
  gOpen.list.replaceChildren(...nodes);
  if (stick) gOpen.list.scrollTop = gOpen.list.scrollHeight;
}
function groupInfo() {
  if (!gOpen?.group) return;
  const { gid, group, members } = gOpen, staff = ['owner', 'admin'].includes(group.role), isOwner = group.role === 'owner';
  const pg = openPage(EN ? 'Group info' : 'Infos du groupe');
  const body = pg.body, fresh = async () => { const d = await api('/api/groups/' + gid); gOpen.group = d.group; gOpen.members = d.members; gOpen.msgs = d.messages; paintGroup(false); groupInfo(); pg.close(); };
  const roleTag = r => r === 'owner' ? (EN ? 'Creator' : 'Créateur') : r === 'admin' ? 'Admin' : '';
  body.replaceChildren(
    h('div', { class: 'g-head' }, groupAvatar(group, 84), h('h3', { text: group.name }), h('p', { class: 'muted', text: members.length + (EN ? ' members' : ' membres') })),
    h('div', { class: 's-group' },
      staff ? sRow({ icon: 'edit', color: TILE.blue, title: EN ? 'Rename group' : 'Renommer le groupe', onclick: async () => { const v = prompt(EN ? 'New name' : 'Nouveau nom', group.name); if (v && v.trim()) { try { await api('/api/groups/' + gid + '/rename', { name: v }); pg.close(); await loadGroups(); gOpen.page.page.querySelector('h2').textContent = v.trim(); gOpen.group.name = v.trim(); } catch (ex) { toast(ex.message); } } } }) : null,
      staff ? sRow({ icon: 'userplus', color: TILE.green, title: EN ? 'Add people' : 'Ajouter des personnes', onclick: () => addMembersModal(pg) }) : null,
      sRow({ icon: 'bellx', color: TILE.orange, title: EN ? 'Mute notifications' : 'Couper les notifications', right: switchBtn(!!group.muted, async v => { try { await api('/api/groups/' + gid + '/mute', { on: v }); group.muted = v; const g = groups.get(gid); if (g) g.muted = v; } catch (ex) { toast(ex.message); } }, 'Mute') })),
    h('h4', { class: 'g-sub', text: EN ? 'Members' : 'Membres' }),
    h('div', { class: 's-group' }, ...members.map(u => h('div', { class: 'prow g-mem' }, avatar(u), h('div', { class: 'row-main' }, h('div', { class: 'row-name' }, u.name, vb(u), roleTag(u.role) ? h('span', { class: 'pill blue', text: roleTag(u.role) }) : null), h('div', { class: 'row-sub', text: '@' + u.username })),
      u.id !== me.id && staff && u.role !== 'owner' && !(u.role === 'admin' && !isOwner) ? h('button', { class: 'btn-small', text: EN ? 'Remove' : 'Retirer', onclick: async () => { if (!await confirmModal((EN ? 'Remove ' : 'Retirer ') + u.name + ' ?', '', EN ? 'Remove' : 'Retirer', true)) return; try { await api('/api/groups/' + gid + '/remove', { id: u.id }); await fresh(); } catch (ex) { toast(ex.message); } } }) : null,
      isOwner && u.id !== me.id ? h('button', { class: 'btn-small', text: u.role === 'admin' ? (EN ? 'Remove admin' : 'Retirer admin') : (EN ? 'Make admin' : 'Nommer admin'), onclick: async () => { try { await api('/api/groups/' + gid + '/admin', { id: u.id, on: u.role !== 'admin' }); await fresh(); } catch (ex) { toast(ex.message); } } }) : null))),
    h('div', { class: 's-group' },
      sRow({ icon: 'logout', color: TILE.red, title: EN ? 'Leave group' : 'Quitter le groupe', danger: true, onclick: async () => { if (!await confirmModal(EN ? 'Leave this group?' : 'Quitter ce groupe ?', '', EN ? 'Leave' : 'Quitter', true)) return; try { await api('/api/groups/' + gid + '/leave', {}); pg.close(); closeGroupPage(); groups.delete(gid); renderList(); } catch (ex) { toast(ex.message); } } }),
      isOwner ? sRow({ icon: 'trash', color: TILE.red, title: EN ? 'Delete group' : 'Supprimer le groupe', danger: true, onclick: async () => { if (!await confirmModal(EN ? 'Delete this group for everyone?' : 'Supprimer ce groupe pour tout le monde ?', '', EN ? 'Delete' : 'Supprimer', true)) return; try { await api('/api/groups/' + gid + '/delete', {}); pg.close(); closeGroupPage(); groups.delete(gid); renderList(); } catch (ex) { toast(ex.message); } } }) : null));
}
function addMembersModal(infoPg) {
  const picked = new Map(), have = new Set(gOpen.members.map(u => u.id));
  const results = h('div', { class: 'g-results' }), q = h('input', { placeholder: EN ? 'Search people' : 'Chercher des personnes', autocomplete: 'off' });
  const paint = list => { const l = list.filter(u => !have.has(u.id)); results.replaceChildren(...l.map(u => { const r = personRow(u, () => { picked.has(u.id) ? picked.delete(u.id) : picked.set(u.id, u); r.classList.toggle('picked', picked.has(u.id)); }); r.classList.toggle('picked', picked.has(u.id)); return r; })); };
  paint([...convos.values()].map(c => c.user));
  let t; q.oninput = () => { clearTimeout(t); t = setTimeout(async () => { const v = q.value.trim(); if (!v) return paint([...convos.values()].map(c => c.user)); try { paint((await api('/api/users?q=' + encodeURIComponent(v))).users); } catch {} }, 250); };
  openModal(h('h3', { text: EN ? 'Add people' : 'Ajouter des personnes' }), q, results,
    h('div', { class: 'modal-actions', style: 'margin-top:12px' }, h('button', { class: 'btn-small', text: EN ? 'Cancel' : 'Annuler', onclick: closeModal }),
      h('button', { class: 'btn-small primary', text: EN ? 'Add' : 'Ajouter', onclick: async () => { if (!picked.size) return closeModal(); try { await api('/api/groups/' + gOpen.gid + '/add', { ids: [...picked.keys()] }); closeModal(); infoPg.close(); const d = await api('/api/groups/' + gOpen.gid); gOpen.members = d.members; gOpen.msgs = d.messages; paintGroup(false); groupInfo(); } catch (ex) { toast(ex.message); } } })));
}
function onGroupMsg(m) {
  const g = groups.get(m.group_id);
  if (!g) { loadGroups(); return; }
  const mine = m.sender === me.id;
  g.last = { id: m.id, sender: m.sender, kind: m.kind, body: m.body, created: m.created, deleted: 0, name: m.from?.name };
  if (gOpen && gOpen.gid === m.group_id) {
    if (!gOpen.msgs.some(x => x.id === m.id)) { const near = gOpen.list.scrollHeight - gOpen.list.scrollTop - gOpen.list.clientHeight < 140; gOpen.msgs.push(m); paintGroup(near || mine); }
    if (!document.hidden && !mine) api('/api/groups/' + m.group_id + '/read', {}).catch(() => {});
    g.unread = 0;
  } else if (!mine && m.kind !== 'sys') {
    g.unread = (g.unread || 0) + 1;
    if (!g.muted) { ping(); notify({ name: g.name }, groupPreview(g)); }
  }
  if (tab === 'messages') renderList(); else updateBadges();
}

/* ================= ACTIVITÉ (le cœur) ================= */
let actCount = 0;
function setActBadge(n) {
  actCount = Math.max(0, n | 0);
  const b = document.querySelector('#act-btn .act-badge'); if (!b) return;
  b.hidden = !actCount; b.textContent = actCount > 9 ? '9+' : actCount;
}
const bumpAct = () => setActBadge(actCount + 1);
(function mountActBtn() {
  const btn = h('button', { id: 'act-btn', class: 'icon-btn', 'aria-label': 'Activité', onclick: () => openActivity() }, ic('heart', 24), h('span', { class: 'act-badge', hidden: true }));
  const gb = h('button', { id: 'grp-btn', class: 'icon-btn', 'aria-label': EN ? 'New group' : 'Nouveau groupe', title: EN ? 'New group' : 'Nouveau groupe', onclick: newGroupModal }, ic('group', 24));
  document.querySelector('#side .side-head').append(gb, btn);
  // téléphone : simple « + » noir à droite de la ligne « Discussions »
  const lab = $('side-label'), row = h('div', { class: 'side-label-row' });
  lab.parentNode.insertBefore(row, lab);
  const INSTANTS_ON = false; // mets true pour réactiver les Instants
  if (INSTANTS_ON) { const fab = h('button', { id: 'inst-fab', type: 'button', 'aria-label': EN ? 'Instants' : 'Instantanés', onclick: openInstants }); document.body.append(fab); paintFab(); loadInstants(); }
  row.append(lab, h('button', { id: 'grp-plus', 'aria-label': EN ? 'New group' : 'Nouveau groupe', title: EN ? 'New group' : 'Nouveau groupe', onclick: newGroupModal }, ic('plus', 28)));
})();
function actText(it) {
  switch (it.kind) {
    case 'follow': return 'a commencé à te suivre';
    case 'follow:request': return 'veut s’abonner à ton compte';
    case 'follow:accepted': return 'a accepté ta demande';
    case 'story:like': return 'a aimé ta story';
    case 'post:like': return 'a aimé ta publication';
    case 'reel:like': return 'a aimé ton reel';
    case 'comment:reel': return 'a commenté ton reel : ' + (it.text || '');
    case 'comment:post': return 'a commenté ta publication : ' + (it.text || '');
    case 'mention:story': return 't’a cité dans une story';
    case 'mention:post': return 't’a cité dans une publication';
  }
  return '';
}
async function openActivity() {
  const pg = openPage('Activité');
  pg.body.append(h('p', { class: 'hint-box', text: 'Chargement…' }));
  api('/api/activity/seen', {}).then(() => setActBadge(0)).catch(() => {});
  try {
    const { items } = await api('/api/activity');
    pg.body.replaceChildren(...(items.length ? items.map(it => {
      const row = h('div', { class: 'act-row' + (it.fresh ? ' fresh' : ''), role: 'button', tabindex: '0', onclick: e => { if (e.target.closest('button')) return; pg.close(); if (tab === 'discover') discoverUser = it.user.username; openProfile(it.user.username, null, it.user); } },
        avatar(it.user, 46, false),
        h('div', { class: 'act-main' }, h('span', {}, h('b', { text: it.user.name }), h('span', { class: 'act-t' , text: ' ' + actText(it) })), h('small', { text: ago(it.created) })));
      if (it.kind === 'follow:request') {
        const done = t => row.querySelector('.act-acts')?.replaceWith(h('small', { class: 'act-done', text: t }));
        row.append(h('div', { class: 'act-acts' },
          h('button', { class: 'btn-small primary', text: 'Accepter', onclick: async () => { try { await api('/api/follow/accept', { id: it.user.id }); profCache.delete(me.username); done('Accepté'); } catch (ex) { toast(ex.message); } } }),
          h('button', { class: 'btn-small', text: 'Refuser', onclick: async () => { try { await api('/api/follow/decline', { id: it.user.id }); done('Refusé'); } catch (ex) { toast(ex.message); } } })));
      }
      return row;
    }) : [h('div', { class: 'act-empty' }, ic('heart', 40), h('b', { text: 'Rien pour l’instant' }), h('span', { text: 'Les j’aime, commentaires et nouveaux abonnés apparaîtront ici.' }))]));
  } catch (ex) { pg.body.replaceChildren(h('p', { class: 'hint-box', text: ex.message })); }
}

/* ================= ARCHIVE DES STORIES ================= */
let storiesBackup = null;
async function openArchive() {
  const pg = openPage('Archive des stories');
  pg.body.append(h('p', { class: 'hint-box', text: 'Chargement…' }));
  try {
    const { stories: list } = await api('/api/stories/archive');
    if (!list.length) { pg.body.replaceChildren(h('div', { class: 'act-empty' }, ic('archive', 40), h('b', { text: 'Aucune story archivée' }), h('span', { text: 'Tes stories restent ici après leurs 24 h, rien n’est perdu.' }))); return; }
    const tiles = list.map((st, i) => {
      const t = h('button', { class: 'arch-tile', 'aria-label': 'Ouvrir la story', onclick: () => openArchiveStory(list, i, pg) });
      const f = renderFrame({ media: st.media, kind: st.kind, meta: { ...(st.meta || {}), ar: (st.meta && st.meta.ar) || .5625 } });
      f.style.width = '100%'; t.append(f);
      t.append(h('span', { class: 'arch-date', text: new Date(st.created).toLocaleDateString(LOC, { day: 'numeric', month: 'short' }) }),
        h('span', { class: 'arch-stat' }, ic('eye', 12), String(st.views || 0), ic('heart', 12), String(st.likes || 0)));
      return t;
    });
    pg.body.replaceChildren(h('p', { class: 'arch-hint', text: `${list.length} story${list.length > 1 ? ' archivées' : ' archivée'} · visibles uniquement par toi` }), h('div', { class: 'arch-grid' }, tiles));
  } catch (ex) { pg.body.replaceChildren(h('p', { class: 'hint-box', text: ex.message })); }
}
function openArchiveStory(list, i, pg) {
  const asc = list.slice().sort((a, b) => a.id - b.id);
  storiesBackup = stories;
  stories = [{ user: me, stories: asc }];
  openStory(0, asc.findIndex(x => x.id === list[i].id));
}

/* ================= AUTORISATIONS ================= */
async function askMedia(c) {
  const st = await navigator.mediaDevices.getUserMedia(c);
  st.getTracks().forEach(t => t.stop());
}
async function permState(name) {
  try { return (await navigator.permissions.query({ name })).state; } catch { return 'prompt'; }
}
function permissionsPage(first) {
  const items = [
    { id: 'mic', icon: 'mic', color: '#ff453a', title: 'Microphone', sub: 'Pour les messages vocaux et les appels', state: () => permState('microphone'), ask: () => askMedia({ audio: true }) },
    { id: 'cam', icon: 'camera', color: '#0a84ff', title: 'Caméra', sub: 'Pour les appels vidéo et les photos dans les stories', state: () => permState('camera'), ask: () => askMedia({ video: true }) },
    { id: 'push', icon: 'bell', color: '#ff9f0a', title: 'Notifications', sub: 'Messages, appels et activité, même quand Clik est fermé', state: async () => { const s = await pushState(); return s === 'on' ? 'granted' : s === 'denied' ? 'denied' : s === 'ios-install' ? 'ios' : s === 'unsupported' ? 'na' : 'prompt'; }, ask: enablePush },
    { id: 'photos', icon: 'photo', color: '#30d158', title: 'Photos et vidéos', sub: 'Rien à autoriser : Clik te laisse choisir tes photos à chaque fois.', state: async () => 'info' },
  ];
  const finish = () => { store.set('clik-onboarded', '1'); pg.close(); };
  const pg = openPage('Autorisations', { onClose: () => store.set('clik-onboarded', '1') });
  const rows = items.map(it => {
    const right = h('span');
    const paint = async () => {
      const st = await it.state();
      if (st === 'granted') right.replaceChildren(h('span', { class: 'pill blue', text: 'Autorisé' }));
      else if (st === 'info') right.replaceChildren(h('span', { class: 'pill', text: 'Rien à faire' }));
      else if (st === 'denied') right.replaceChildren(h('span', { class: 'pill', text: 'Refusé : à changer dans les réglages du téléphone' }));
      else if (st === 'ios') right.replaceChildren(h('span', { class: 'pill', text: 'Ajoute d’abord Clik à l’écran d’accueil' }));
      else if (st === 'na') right.replaceChildren(h('span', { class: 'pill', text: 'Indisponible ici' }));
      else right.replaceChildren(h('button', { class: 'btn-small primary', text: 'Autoriser', onclick: async () => { try { await it.ask(); } catch (ex) { if (ex?.message && it.id === 'push') toast(ex.message); } paint(); } }));
    };
    paint();
    return sRow({ icon: it.icon, color: it.color, title: it.title, sub: it.sub, right });
  });
  pg.body.append(h('div', { class: 'pg-intro' }, h('h3', { text: first ? 'Bienvenue sur Clik' : 'Ce que Clik peut utiliser' }), h('p', { text: 'Autorise ce dont Clik a besoin pour que tout marche sans te demander à chaque fois. Tu peux tout changer plus tard.' })),
    h('div', { class: 's-group' }, rows),
    h('div', { class: 'pg-foot' },
      h('button', { class: 'btn-primary', onclick: async () => { for (const it of items) { if (it.id === 'photos') continue; if ((await it.state()) === 'prompt') { try { await it.ask(); } catch {} } } finish(); } }, h('span', { text: 'Tout autoriser' })),
      h('button', { class: 'link-btn center', text: first ? 'Plus tard' : 'Fermer', onclick: finish })));
}

/* ================= SÉCURITÉ, CONFIDENTIALITÉ ================= */
function passwordModal() {
  const cur = h('input', { type: 'text', class: 'pw-mask', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' }), nw = h('input', { type: 'text', class: 'pw-mask', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', placeholder: '8 caractères minimum' });
  const err = h('p', { class: 'form-error', hidden: true }), go = h('button', { class: 'btn-small primary', text: 'Changer' });
  go.onclick = async () => {
    err.hidden = true; go.disabled = true;
    try { await api('/api/password/change', { current: cur.value, password: nw.value }); closeModal(); toast('Mot de passe changé. Tes autres appareils sont déconnectés.'); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; go.disabled = false; }
  };
  openModal(h('h3', { text: 'Changer le mot de passe' }), field('Mot de passe actuel', cur), field('Nouveau mot de passe', nw), err,
    h('div', { class: 'modal-actions' }, h('button', { class: 'btn-small', text: 'Annuler', onclick: closeModal }), go));
}
function deleteAccountModal() {
  const pw = h('input', { type: 'text', class: 'pw-mask', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' });
  const err = h('p', { class: 'form-error', hidden: true }), go = h('button', { class: 'btn-small danger', text: 'Supprimer pour toujours' });
  go.onclick = async () => {
    err.hidden = true; go.disabled = true;
    try { await api('/api/account/delete', { password: pw.value }); wipeLocal(); location.reload(); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; go.disabled = false; }
  };
  openModal(h('h3', { text: 'Supprimer mon compte' }),
    h('p', { class: 'm-text', text: 'Tout sera effacé : messages, photos, stories, reels, abonnés. Impossible de revenir en arrière.' }),
    field('Écris ton mot de passe pour confirmer', pw), err,
    h('div', { class: 'modal-actions' }, h('button', { class: 'btn-small', text: 'Annuler', onclick: closeModal }), go));
}
async function requestsModal() {
  const list = h('div', { class: 'modal-list' }, h('p', { class: 'hint-box', text: 'Chargement…' }));
  openModal(h('h3', { text: 'Demandes d’abonnement' }), list, h('div', { class: 'modal-actions', style: 'margin-top:14px' }, h('button', { class: 'btn-small', text: 'Fermer', onclick: () => { closeModal(); if (tab === 'settings') renderSettings(); } })));
  const paint = users => list.replaceChildren(...(users.length ? users.map(u => {
    const row = h('div', { class: 's-row' }, avatar(u, 40, false), h('div', { class: 'grow' }, h('b', { text: u.name }), h('small', { class: 'mono', text: '@' + u.username })),
      h('button', { class: 'btn-small primary', text: 'Accepter', onclick: async () => { try { await api('/api/follow/accept', { id: u.id }); row.remove(); profCache.delete(me.username); if (!list.children.length) paint([]); } catch (ex) { toast(ex.message); } } }),
      h('button', { class: 'btn-small', text: 'Refuser', onclick: async () => { try { await api('/api/follow/decline', { id: u.id }); row.remove(); if (!list.children.length) paint([]); } catch (ex) { toast(ex.message); } } }));
    return row;
  }) : [h('p', { class: 'hint-box', text: 'Aucune demande en attente.' })]));
  try { paint((await api('/api/follow/requests')).users); } catch (ex) { list.replaceChildren(h('p', { class: 'hint-box', text: ex.message })); }
}
async function closeFriendsModal() {
  const list = h('div', { class: 'modal-list' }, h('p', { class: 'hint-box', text: 'Chargement…' }));
  openModal(h('h3', { text: 'Amis proches' }), h('p', { class: 'm-text', text: 'Choisis qui peut voir tes stories « Amis proches ». Ces personnes ne sont pas prévenues.' }), list,
    h('div', { class: 'modal-actions', style: 'margin-top:14px' }, h('button', { class: 'btn-small', text: 'Terminé', onclick: closeModal })));
  try {
    const [{ users: cf }, { users: fol }] = await Promise.all([api('/api/close-friends'), api(`/api/follows/${me.id}?type=followers`)]);
    const on = new Set(cf.map(u => u.id));
    const all = [...cf, ...fol.filter(u => !on.has(u.id))];
    list.replaceChildren(...(all.length ? all.map(u => h('div', { class: 's-row' }, avatar(u, 40, false),
      h('div', { class: 'grow' }, h('b', { text: u.name }), h('small', { class: 'mono', text: '@' + u.username })),
      switchBtn(on.has(u.id), async v => { try { await api('/api/close-friends', { id: u.id, on: v }); } catch (ex) { toast(ex.message); } }, 'Ami proche'))) : [h('p', { class: 'hint-box', text: 'Personne ne te suit encore.' })]));
  } catch (ex) { list.replaceChildren(h('p', { class: 'hint-box', text: ex.message })); }
}

/* ================= RÉGLAGES ================= */
function switchBtn(on, onToggle, label) {
  const b = h('button', { class: 'switch', role: 'switch', 'aria-pressed': String(on), 'aria-label': label });
  b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); onToggle(v); };
  return b;
}
function qualitySeg() {
  const cur = quality();
  const seg = h('div', { class: 'seg' }, [['max', 'Maximale'], ['normal', 'Normale']].map(([v, l]) =>
    h('button', { type: 'button', 'data-v': v, 'aria-pressed': String(cur === v), text: l, onclick: () => {
      try { localStorage.setItem('clik-quality', v); } catch {}
      seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    } })));
  return seg;
}
const TILE = { blue: '#0a84ff', orange: '#ff9f0a', red: '#ff453a', green: '#30d158', gray: '#8e8e93', purple: '#bf5af2', pink: '#ff375f', teal: '#32ade6' };
function sRow({ icon, color, title, sub, right, onclick, danger }) {
  const el = h(onclick ? 'button' : 'div', { class: 's-row' + (onclick ? ' link' : '') + (danger ? ' danger' : ''), onclick },
    h('span', { class: 's-ico', style: `background:${color}` }, ic(icon, 17)),
    h('div', { class: 'grow' }, h('div', { class: 's-t', text: title }), sub ? h('small', { text: sub }) : null),
    right || null, (onclick && !right && !danger) ? h('span', { class: 'chev', text: '›' }) : null);
  return el;
}
function langSeg() {
  const seg = h('div', { class: 'seg' }, [['fr', 'Français'], ['en', 'English']].map(([v, l]) =>
    h('button', { 'aria-pressed': String(LANG === v), text: l, onclick: () => { if (v === LANG) return; store.set('clik-lang', v); location.reload(); } })));
  return seg;
}
function accentPicker() {
  const cur = Number(store.get('clik-accent')) || 0;
  const box = h('div', { class: 'accents' }, ACCENTS.map((a, i) => h('button', { class: 'acc' + (cur === i ? ' on' : ''), style: `background:${a[0]}`, 'aria-label': a[2], title: a[2], onclick: () => {
    store.set('clik-accent', String(i)); applyAccent(); box.querySelectorAll('.acc').forEach((b, k) => b.classList.toggle('on', k === i));
  } })));
  return box;
}
function applyMode() {
  const m = store.get('clik-mode') || 'light';
  const dark = m === 'dark' || (m === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.mode = dark ? 'dark' : 'light';
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = dark ? '#0b1020' : '#d9e1ec';
}
function modeSeg() {
  const cur = store.get('clik-mode') || 'light';
  const seg = h('div', { class: 'seg' }, [['light', EN ? 'Light' : 'Clair'], ['dark', EN ? 'Dark' : 'Sombre'], ['auto', 'Auto']].map(([v, l]) =>
    h('button', { 'aria-pressed': String(cur === v), text: l, onclick: e => { store.set('clik-mode', v); applyMode(); const me2 = e.currentTarget; seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === me2))); } })));
  return seg;
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyMode); } catch {}
function renderSettings() {
  const pane = $('pane-settings');
  const theme = store.get('clik-theme') || 'y2k';
  const seg = h('div', { class: 'seg' }, [['y2k', 'Y2K'], ['auto', 'Auto'], ['light', EN ? 'Light' : 'Clair'], ['dark', EN ? 'Dark' : 'Sombre']].map(([v, l]) =>
    h('button', { 'aria-pressed': String(theme === v), text: l, onclick: () => {
      store.set('clik-theme', v);
      if (v === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v;
      applyAccent();
      seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === l)));
    } })));
  const notifBtn = h('span');
  pushState().then(st => {
    const set = (...n) => notifBtn.replaceChildren(...n);
    if (st === 'on') set(switchBtn(true, async v => { if (!v) { await disablePush(); renderSettings(); } }, 'Notifications'));
    else if (st === 'off') set(h('button', { class: 'btn-small primary', text: 'Activer', onclick: async () => { try { await enablePush(); toast('Notifications activées'); renderSettings(); } catch (ex) { toast(ex.message); } } }));
    else if (st === 'denied') set(h('span', { class: 'pill', text: 'Bloquées' }));
    else if (st === 'ios-install') set(h('span', { class: 'pill', text: 'Installe l’app' }));
    else set(h('span', { class: 'pill', text: 'Indisponible' }));
  });
  const reqCount = h('span', { class: 'pill blue', hidden: true });
  api('/api/follow/requests').then(({ users }) => { if (users.length) { reqCount.textContent = users.length; reqCount.hidden = false; } }).catch(() => {});
  const blockedCount = h('span', { class: 'pill', hidden: true });
  api('/api/blocks').then(({ users }) => { if (users.length) { blockedCount.textContent = users.length; blockedCount.hidden = false; } }).catch(() => {});
  const chev = h('span', { class: 'chev', text: '›' });
  const content = h('div', { class: 's-wrap' },
    h('div', { class: 's-head' }, h('button', { class: 'icon-btn', 'aria-label': 'Retour au profil', onclick: () => setTab('me') }, ic('back', 22))),
    h('h1', { text: 'Réglages' }),
    h('button', { class: 's-card', onclick: () => setTab('me') }, avatar(me, 62, false),
      h('div', { class: 'grow' }, h('b', { text: me.name }), h('small', { text: '@' + me.username })), h('span', { class: 'chev', text: '›' })),
    h('div', { class: 's-group' },
      sRow({ icon: 'edit', color: TILE.blue, title: 'Modifier le profil', onclick: () => openProfileThenEdit() }),
      sRow({ icon: 'mail', color: me.email ? TILE.green : TILE.orange, title: 'E-mail de récupération', sub: me.email || 'Pas encore ajouté, ton compte n’est pas protégé', right: me.email ? h('span', { class: 'pill blue', text: 'Confirmé' }) : null, onclick: () => emailModal(false) }),
      sRow({ icon: 'key', color: TILE.gray, title: 'Mot de passe', onclick: passwordModal })),
    h('div', { class: 's-group' },
      sRow({ icon: 'bell', color: TILE.red, title: 'Notifications', sub: 'Messages, appels et activité, même quand Clik est fermé', right: notifBtn }),
      sRow({ icon: 'vol', color: TILE.pink, title: 'Son des messages', right: switchBtn(store.get('clik-sound') !== 'off', v => store.set('clik-sound', v ? 'on' : 'off'), 'Son des messages') }),
      sRow({ icon: 'bell', color: TILE.orange, title: EN ? 'Vibration' : 'Vibration', sub: EN ? 'Taps, messages, likes, incoming calls' : 'Touches, messages, likes, appels entrants', right: switchBtn(store.get('clik-haptic') !== 'off', v => { store.set('clik-haptic', v ? 'on' : 'off'); if (v) buzz('like'); }, 'Vibration') }),
      sRow({ icon: 'shield', color: TILE.teal, title: 'Autorisations', sub: 'Micro, caméra, notifications', onclick: () => permissionsPage(false) })),
    h('div', { class: 's-group' },
      sRow({ icon: 'eye', color: TILE.gray, title: EN ? 'Hide my last seen' : 'Masquer ma dernière connexion', sub: EN ? 'Nobody sees when you were last online — and you won’t see theirs' : 'Personne ne voit quand tu étais en ligne, et tu ne vois pas celle des autres', right: switchBtn(!!me.hideSeen, async v => { try { await api('/api/seen-privacy', { hide: v }); me.hideSeen = v; } catch (ex) { toast(ex.message); } }, 'Hide last seen') }),
      sRow({ icon: 'lock', color: TILE.blue, title: 'Compte privé', sub: 'Seuls tes abonnés acceptés voient tes publications',
        right: switchBtn(!!me.private, async v => { try { await api('/api/privacy', { private: v }); me.private = v; profCache.delete(me.username); toast(v ? 'Ton compte est privé' : 'Ton compte est public'); renderSettings(); } catch (ex) { toast(ex.message); } }, 'Compte privé') }),
      sRow({ icon: 'userplus', color: TILE.green, title: 'Demandes d’abonnement', right: reqCount, onclick: requestsModal }),
      sRow({ icon: 'star', color: TILE.green, title: 'Amis proches', sub: 'Pour tes stories réservées', onclick: closeFriendsModal }),
      sRow({ icon: 'block', color: TILE.red, title: 'Comptes bloqués', right: blockedCount, onclick: blockedModal })),
    h('div', { class: 's-group' },
      sRow({ icon: 'archive', color: TILE.purple, title: 'Archive des stories', sub: 'Retrouve toutes tes anciennes stories', onclick: openArchive }),
      sRow({ icon: 'photo', color: TILE.teal, title: 'Qualité des envois', sub: 'Maximale : aucune perte. Normale : plus léger.', right: qualitySeg() })),
    h('div', { class: 's-group' },
      sRow({ icon: 'star', color: TILE.orange, title: EN ? 'Starred messages' : 'Messages favoris', onclick: starredPage }),
      sRow({ icon: 'moon', color: TILE.purple, title: EN ? 'Appearance' : 'Apparence', right: modeSeg() }),
      sRow({ icon: 'palette', color: TILE.pink, title: 'Couleur', right: accentPicker() }),
      sRow({ icon: 'globe', color: TILE.blue, title: 'Langue', right: langSeg() })),
    h('div', { class: 's-group' },
      sRow({ icon: 'download', color: TILE.blue, title: 'Installer sur l’iPhone', sub: 'Safari, bouton Partager, puis « Sur l’écran d’accueil ». L’icône Y2K apparaît comme une vraie application.' })),
    h('div', { class: 's-group' },
      sRow({ icon: 'shield', color: TILE.green, title: 'Politique de confidentialité', onclick: () => openLegal('privacy') }),
      sRow({ icon: 'info', color: TILE.gray, title: 'Conditions d’utilisation', onclick: () => openLegal('terms') }),
      sRow({ icon: 'info', color: TILE.gray, title: 'Remboursements', sub: 'Clik est gratuit : aucun paiement', onclick: () => openLegal('refunds') }),
      sRow({ icon: 'info', color: TILE.gray, title: 'Cookies et stockage', right: h('span', { class: 's-val', text: consent() === 'all' ? 'Tout' : consent() === 'essential' ? 'Essentiel' : '—' }), onclick: () => { showConsent(true); } })),
    h('div', { class: 's-group' },
      sRow({ icon: 'download', color: TILE.blue, title: 'Télécharger mes données', sub: 'Un fichier avec tout ce que Clik garde sur toi', onclick: exportChoice }),
      isDesktop() ? sRow({ icon: 'keyboard', color: TILE.gray, title: EN ? 'Keyboard shortcuts' : 'Raccourcis clavier', sub: 'Ctrl + K, Échap…', onclick: shortcutsModal }) : null,
      sRow({ icon: 'trash', color: TILE.red, title: 'Demander la suppression de mes données', sub: 'Supprime ton compte et tout ce qui s’y rattache', danger: true, onclick: deleteAccountModal }),
      ...(window.__admin ? [sRow({ icon: 'shield', color: TILE.purple, title: 'Espace staff', sub: 'Comptes, contenus, statistiques', onclick: () => { location.href = '/admin.html'; } })] : [])),
    h('div', { class: 's-group' },
      sRow({ icon: 'info', color: TILE.gray, title: 'Version', sub: 'Clik 0.02 beta · ' + VERSION, right: h('span', { class: 's-val', text: EN ? 'Check' : 'Chercher' }), onclick: checkUpdate }),
      sRow({ icon: 'logout', color: TILE.gray, title: 'Se déconnecter', danger: true, onclick: async () => { try { await disablePush(); await api('/api/logout', {}); } catch {} wipeLocal(); location.reload(); } })),
    h('p', { class: 'hint-box', style: 'text-align:center;padding-top:20px', text: 'Clik beta · messages, appels audio et vidéo' }));
  pane.replaceChildren(content);
}
const openLegal = sec => { location.href = '/legal.html#' + sec; };
function exportChoice() {
  openModal(h('h3', { text: EN ? 'Download my data' : 'Télécharger mes données' }), h('p', { class: 'hint', text: EN ? 'PDF is easy to read. JSON is complete and can be imported elsewhere.' : 'Le PDF est facile à lire. Le JSON est complet et peut être réutilisé ailleurs.' }),
    h('div', { class: 'modal-actions col' }, h('button', { class: 'btn-small primary', text: 'PDF (lisible)', onclick: () => { closeModal(); exportData('pdf'); } }), h('button', { class: 'btn-small', text: 'JSON (complet)', onclick: () => { closeModal(); exportData('json'); } }), h('button', { class: 'btn-small', text: EN ? 'Cancel' : 'Annuler', onclick: closeModal })));
}
async function exportData(fmt = 'json') {
  try {
    const r = await fetch('/api/me/export' + (fmt === 'pdf' ? '?format=pdf' : '')); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Erreur');
    const blob = await r.blob(), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = fmt === 'pdf' ? 'clik-mes-donnees.pdf' : 'clik-mes-donnees.json'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(EN ? 'Your data was downloaded' : 'Tes données sont téléchargées');
  } catch (e) { toast(e.message || 'Erreur'); }
}
/* --- bannière de consentement (stockage) --- */
const consent = () => store.get('clik-consent');
function showConsent(force) {
  if (!force && consent()) return;
  document.getElementById('consent')?.remove();
  const done = v => { store.set('clik-consent', v); if (v === 'essential') wipeLocal(); b.remove(); if (tab === 'settings') renderSettings(); };
  const b = h('div', { id: 'consent', class: 'consent', role: 'dialog', 'aria-label': 'Cookies et stockage' },
    h('div', {}, h('b', { text: EN ? 'Your choice about storage' : 'Ton choix sur le stockage' }),
      h('p', { text: EN ? 'Clik only uses what it needs to work: your login and your settings. No ads, no tracking, nothing sold. “Everything” also keeps a copy of your chats on this phone so the app opens faster.' : 'Clik utilise seulement ce qui est nécessaire : ta connexion et tes réglages. Aucune pub, aucun traçage, rien n’est vendu. « Tout accepter » garde aussi une copie de tes discussions sur ce téléphone pour ouvrir l’app plus vite.' }),
      h('a', { href: '/legal.html#cookies', text: EN ? 'Learn more' : 'En savoir plus' })),
    h('div', { class: 'consent-act' },
      h('button', { class: 'btn-small', text: EN ? 'Essential only' : 'Essentiel seulement', onclick: () => done('essential') }),
      h('button', { class: 'btn-primary', text: EN ? 'Accept all' : 'Tout accepter', onclick: () => done('all') })));
  document.body.append(b);
}
setTimeout(() => showConsent(false), 900);
async function blockedModal() {
  const list = h('div', { class: 'modal-list' }, h('p', { class: 'hint-box', text: 'Chargement…' }));
  openModal(h('h3', { text: 'Comptes bloqués' }), list, h('div', { class: 'modal-actions', style: 'margin-top:14px' }, h('button', { class: 'btn-small', text: 'Fermer', onclick: () => { closeModal(); renderSettings(); } })));
  try {
    const { users } = await api('/api/blocks');
    list.replaceChildren(...(users.length ? users.map(u => { const row = h('div', { class: 's-row' }, avatar(u, 40, false), h('div', { class: 'grow' }, h('b', { text: u.name }), h('small', { text: '@' + u.username })),
      h('button', { class: 'btn-small', text: 'Débloquer', onclick: async () => { try { await api('/api/unblock', { id: u.id }); iBlocked.set(u.id, false); row.remove(); toast('Débloqué'); } catch (ex) { toast(ex.message); } } })); return row; })
      : [h('p', { class: 'hint-box', text: 'Personne n’est bloqué.' })]));
  } catch (ex) { list.replaceChildren(h('p', { class: 'hint-box', text: ex.message })); }
}
async function openProfileThenEdit() {
  try { const { profile } = await api('/api/profile/' + me.username); editProfile(profile); } catch (ex) { toast(ex.message); }
}

/* ================= SONS ================= */
let actx;
function audio() { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; }
function tone(freqs, dur, vol = .06, when = 0) {
  let a; try { a = audio(); } catch { return; }
  const t = a.currentTime + when, g = a.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.linearRampToValueAtTime(0, t + dur);
  g.connect(a.destination);
  freqs.forEach(f => { const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + dur + .02); });
}
async function checkAnnouncement() {
  try {
    const { announcement: a } = await api('/api/announcements');
    if (!a || Number(store.get('clik-ann') || 0) >= a.id) return;
    setTimeout(() => openModal(h('h3', { text: '📣 ' + (EN ? 'Announcement' : 'Annonce') }), h('p', { class: 'ann-text', text: a.text }),
      h('div', { class: 'modal-actions', style: 'margin-top:14px' }, h('button', { class: 'btn-small primary', text: 'OK', onclick: () => { store.set('clik-ann', String(a.id)); closeModal(); } }))), 1500);
  } catch {}
}
// lien de profil (QR code ou partage) : /?u=pseudo
try { const u0 = new URLSearchParams(location.search).get('u'); if (u0 && /^[a-z0-9._]{3,20}$/i.test(u0)) { store.set('clik-pending-u', u0); history.replaceState(null, '', location.pathname); } } catch {}
function openPendingProfile() { const u = store.get('clik-pending-u'); if (!u) return; store.set('clik-pending-u', ''); setTimeout(() => openProfile(u), 600); }
/* raccourcis clavier (PC) */
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (tab !== 'messages' && tab !== 'discover') setTab('messages'); $('search').focus(); $('search').select(); return; }
  if (e.altKey && /^[1-5]$/.test(e.key)) { const b = document.querySelectorAll('#tabbar button')[Number(e.key) - 1]; if (b) { e.preventDefault(); b.click(); } return; }
  if (e.key === '/' && !typing) { e.preventDefault(); $('search').focus(); return; }
  if (e.key === 'Escape') {
    if (document.querySelector('#modal:not([hidden])')) { closeModal(); return; }
    if (typing) { document.activeElement.blur(); return; }
    const pg = document.querySelector('.pg'); if (pg) { pg.querySelector('.pg-act')?.click(); return; }
    if (chatId && isDesktop()) $('back').click();
  }
});
function shortcutsModal() {
  const k = (a, b) => h('div', { class: 'kb-row' }, h('kbd', { text: a }), h('span', { text: b }));
  openModal(h('h3', { text: EN ? 'Keyboard shortcuts' : 'Raccourcis clavier' }), h('div', { class: 'kb-list' },
    k('Ctrl + K', EN ? 'Search' : 'Chercher'), k('/', EN ? 'Search' : 'Chercher'), k('Échap', EN ? 'Close / go back' : 'Fermer / revenir'),
    k('Alt + 1…5', EN ? 'Switch tab' : 'Changer d’onglet'), k('Entrée', EN ? 'Send message' : 'Envoyer le message')),
    h('div', { class: 'modal-actions', style: 'margin-top:12px' }, h('button', { class: 'btn-small', text: EN ? 'Close' : 'Fermer', onclick: closeModal })));
}
function ping() { buzz('msg'); if (store.get('clik-sound') === 'off') return; tone([880], .12, .04); tone([1320], .14, .03, .09); }
let ringT;
function startRing(incoming) {
  stopRing();
  const pattern = incoming ? () => { tone([660, 880], .35); tone([660, 880], .35, .06, .45); } : () => tone([440, 480], 1.2, .035);
  pattern(); if (incoming) buzz('ring'); ringT = setInterval(() => { pattern(); if (incoming) buzz('ring'); }, incoming ? 2000 : 3000);
}
function stopRing() { clearInterval(ringT); ringT = null; }

/* ================= APPELS (WebRTC) ================= */
let call = null, iceConfig = null;
async function getIce() {
  if (!iceConfig) { try { iceConfig = await api('/api/config'); } catch { iceConfig = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] }; } }
  return iceConfig;
}
async function getMedia(kind) {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: kind === 'video' ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false });
  } catch (e) {
    toast(e.name === 'NotAllowedError' ? 'Autorise le micro' + (kind === 'video' ? ' et la caméra' : '') + ' dans ton navigateur pour appeler.' : 'Micro ou caméra introuvable.');
    return null;
  }
}
function showCallUI(user, kind, status) {
  const el = $('call');
  el.hidden = false;
  el.classList.toggle('has-video', kind === 'video');
  el.classList.remove('video-on');
  $('call-name').textContent = user.name;
  $('call-status').textContent = status;
  $('call-av').replaceChildren(avatar(user, 140, false));
  $('call-av').classList.remove('still');
  $('c-mute').setAttribute('aria-pressed', 'false');
  $('c-cam').setAttribute('aria-pressed', 'false');
  $('local').srcObject = call.stream;
  $('local').style.left = ''; $('local').style.top = ''; $('local').style.right = '';
}
async function startCall(kind, user) {
  if (call) return;
  user = user || convos.get(chatId)?.user; if (!user) return;
  if (!navigator.mediaDevices?.getUserMedia) return toast('Ce navigateur ne permet pas les appels. Ouvre Clik en https.');
  const stream = await getMedia(kind); if (!stream) return;
  call = { id: null, peer: user, kind, stream, state: 'calling', pc: null, pending: [] };
  showCallUI(user, kind, 'Appel…');
  startRing(false);
  socket.emit('call:invite', { to: user.id, kind }, res => {
    if (!call) return;
    if (res?.error) { toast(res.error); return closeCall(); }
    call.id = res.callId;
    $('call-status').textContent = res.online ? 'Ça sonne…' : 'Appel… (hors ligne)';
  });
}
$('call-audio').onclick = () => startCall('audio');
$('call-video').onclick = () => startCall('video');

function onIncoming({ callId, kind, from }) {
  if (call) { socket.emit('call:decline', { callId }); return; }
  call = { id: callId, peer: from, kind, stream: null, state: 'ringing-in', pc: null, pending: [] };
  $('in-av').replaceChildren(avatar(from, 112, false));
  $('in-name-label').textContent = from.name;
  $('in-kind').textContent = kind === 'video' ? 'Appel vidéo entrant' : 'Appel audio entrant';
  $('incoming').hidden = false;
  startRing(true);
  notify(from, 't’appelle');
}
$('in-decline').onclick = () => { if (call) socket.emit('call:decline', { callId: call.id }); closeCall(); };
$('in-accept').onclick = async () => {
  if (!call) return;
  stopRing();
  $('incoming').hidden = true;
  const stream = await getMedia(call.kind);
  if (!stream || !call) { if (call) socket.emit('call:decline', { callId: call.id }); return closeCall(); }
  call.stream = stream; call.state = 'connecting';
  showCallUI(call.peer, call.kind, 'Connexion…');
  await createPeer();
  socket.emit('call:accept', { callId: call.id });
};
async function onAccepted({ callId }) {
  if (!call || call.id !== callId) return;
  stopRing();
  call.state = 'connecting';
  $('call-status').textContent = 'Connexion…';
  await createPeer();
  const offer = await call.pc.createOffer();
  await call.pc.setLocalDescription(offer);
  socket.emit('rtc:signal', { callId, data: { sdp: call.pc.localDescription } });
}
async function createPeer() {
  const pc = new RTCPeerConnection(await getIce());
  call.pc = pc;
  call.stream.getTracks().forEach(t => pc.addTrack(t, call.stream));
  pc.onicecandidate = e => { if (e.candidate && call) socket.emit('rtc:signal', { callId: call.id, data: { candidate: e.candidate } }); };
  pc.ontrack = e => {
    const remote = $('remote');
    if (remote.srcObject !== e.streams[0]) remote.srcObject = e.streams[0];
    remote.play().catch(() => {});
    if (e.track.kind === 'video') {
      const set = () => $('call').classList.toggle('video-on', !e.track.muted);
      e.track.onunmute = set; e.track.onmute = set; set();
    }
  };
  pc.onconnectionstatechange = () => {
    if (!call) return;
    if (pc.connectionState === 'connected' && call.state !== 'live') goLive();
    if (pc.connectionState === 'failed') { toast('Connexion impossible. Le réseau bloque peut-être l’appel.'); hangUp(); }
  };
}
async function onSignal({ callId, data }) {
  if (!call || call.id !== callId || !call.pc) return;
  const pc = call.pc;
  try {
    if (data.sdp) {
      await pc.setRemoteDescription(data.sdp);
      if (data.sdp.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('rtc:signal', { callId, data: { sdp: pc.localDescription } });
      }
      for (const c of call.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
    } else if (data.candidate) {
      if (pc.remoteDescription) await pc.addIceCandidate(data.candidate).catch(() => {});
      else call.pending.push(data.candidate);
    }
  } catch (e) { console.error(e); }
}
function goLive() {
  call.state = 'live'; call.start = Date.now();
  $('call-av').classList.add('still');
  const tick = () => {
    if (!call || call.state !== 'live') return;
    const s = Math.floor((Date.now() - call.start) / 1000);
    $('call-status').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  tick(); call.timer = setInterval(tick, 1000);
}
function onEnded({ callId, status }) {
  if (!call || call.id !== callId) return;
  if (call.state === 'calling' && status === 'declined') toast(`${call.peer.name} ne peut pas répondre.`);
  else if (call.state === 'calling' && status === 'missed') toast('Pas de réponse.');
  closeCall();
}
function hangUp() { if (call?.id) socket.emit('call:end', { callId: call.id }); closeCall(); }
$('c-end').onclick = hangUp;
function closeCall() {
  stopRing();
  if (call) { clearInterval(call.timer); call.pc?.close(); call.stream?.getTracks().forEach(t => t.stop()); }
  call = null;
  $('remote').srcObject = null; $('local').srcObject = null;
  $('call').hidden = true; $('incoming').hidden = true;
  tone([520], .15, .05); tone([390], .2, .05, .14);
}
$('c-mute').onclick = () => {
  const t = call?.stream?.getAudioTracks()[0]; if (!t) return;
  t.enabled = !t.enabled; $('c-mute').setAttribute('aria-pressed', String(!t.enabled));
};
$('c-cam').onclick = () => {
  const t = call?.stream?.getVideoTracks()[0]; if (!t) return;
  t.enabled = !t.enabled; $('c-cam').setAttribute('aria-pressed', String(!t.enabled));
};
document.addEventListener('keydown', e => { if (e.key === 'Escape' && call && !$('incoming').hidden) $('in-decline').click(); });
(() => {
  const v = $('local'); let sx, sy, ox, oy, drag = false;
  v.addEventListener('pointerdown', e => { drag = true; v.setPointerCapture(e.pointerId); const r = v.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; });
  v.addEventListener('pointermove', e => {
    if (!drag) return;
    const x = Math.max(8, Math.min(innerWidth - v.offsetWidth - 8, ox + e.clientX - sx));
    const y = Math.max(8, Math.min(innerHeight - v.offsetHeight - 8, oy + e.clientY - sy));
    v.style.left = x + 'px'; v.style.top = y + 'px'; v.style.right = 'auto';
  });
  v.addEventListener('pointerup', () => { drag = false; });
})();

/* ================= VIDÉOS (préparation) ================= */
const VIDEO_LIMIT = 8e6;    // en qualité normale, au-dessus on recompresse
function videoType(f) {
  const t = (f.type || '').split(';')[0];
  if (t.startsWith('video/')) return t;
  const m = /\.(mp4|m4v|mov|webm)$/i.exec(f.name || '');
  return m ? (m[1].toLowerCase() === 'webm' ? 'video/webm' : 'video/mp4') : '';
}
async function prepareVideo(f, maxSec, onP) {
  const url = URL.createObjectURL(f);
  try {
    const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.src = url;
    await new Promise((ok, ko) => { v.onloadedmetadata = ok; v.onerror = () => ko(new Error('Vidéo illisible dans ce navigateur.')); });
    if (v.duration > maxSec + 0.5) throw new Error(`Vidéo trop longue (${maxSec} s maximum).`);
    const type = videoType(f);
    const relabel = () => new Blob([f], { type: type === 'video/quicktime' ? 'video/mp4' : type });
    if (quality() === 'max' && type) {                                   // qualité maximale : la vidéo part telle quelle
      if (f.size > 400e6) throw new Error('Vidéo trop lourde (400 Mo maximum).');
      onP(1); return relabel();
    }
    if (f.size <= VIDEO_LIMIT && type) { onP(1); return relabel(); }
    // trop lourde : on la recompresse en la relisant (durée réelle de la vidéo)
    if (!HTMLCanvasElement.prototype.captureStream || !window.MediaRecorder) throw new Error('Vidéo trop lourde. Choisis une vidéo plus courte.');
    return await transcode(url, v.duration, v.videoWidth, v.videoHeight, onP);
  } finally { URL.revokeObjectURL(url); }
}
async function transcode(url, dur, vw, vh, onP) {
  const v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.src = url;
  await new Promise((ok, ko) => { v.onloadeddata = ok; v.onerror = () => ko(new Error('Vidéo illisible dans ce navigateur.')); });
  const k = Math.min(1, 720 / Math.max(vw, vh)), w = Math.max(2, Math.round(vw * k / 2) * 2), hh = Math.max(2, Math.round(vh * k / 2) * 2);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
  const ctx = cv.getContext('2d');
  const stream = cv.captureStream(30);
  try { const a = audio(); const src = a.createMediaElementSource(v); const dest = a.createMediaStreamDestination(); src.connect(dest); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)); } catch {}
  const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t));
  const mr = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 2500000, audioBitsPerSecond: 96000 });
  const chunks = []; mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => { mr.onstop = r; });
  mr.start(500);
  let stop = false;
  const draw = () => { if (stop) return; ctx.drawImage(v, 0, 0, w, hh); onP(Math.min(1, v.currentTime / dur)); requestAnimationFrame(draw); };
  v.onended = () => { stop = true; setTimeout(() => mr.state !== 'inactive' && mr.stop(), 200); };
  await v.play(); draw();
  await done;
  stream.getTracks().forEach(t => t.stop());
  const blob = new Blob(chunks, { type: (mr.mimeType || 'video/webm').split(';')[0] });
  if (blob.size > 400e6) throw new Error('Vidéo encore trop lourde. Choisis une vidéo plus courte.');
  return blob;
}

/* fenêtre « publier une photo / vidéo » (stories et reels) */
function pickMedia(o) {
  let media = null;
  const file = h('input', { type: 'file', accept: o.videoOnly ? 'video/*' : 'image/*,video/*', hidden: true });
  const box = h('div', {});
  const choose = h('button', { class: 'btn-wide', text: o.videoOnly ? 'Choisir une vidéo' : 'Choisir une photo ou une vidéo', onclick: () => file.click() });
  const cap = h('textarea', { maxlength: o.cap, placeholder: 'Ajoute une légende (facultatif)', style: 'margin-top:12px' });
  const bar = h('b'); const prog = h('div', { class: 'progress-line', hidden: true }, bar);
  const msg = h('p', { class: 'form-error', hidden: true });
  const go = h('button', { class: 'btn-small primary', text: 'Publier', disabled: true });
  box.append(choose);
  const setP = p => { bar.style.width = Math.round(p * 100) + '%'; };
  file.onchange = async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    choose.disabled = true; choose.textContent = 'Préparation…'; msg.hidden = true; prog.hidden = false; setP(.02); go.disabled = true;
    try {
      const isVideo = !!videoType(f);
      if (!isVideo && o.videoOnly) throw new Error('Choisis une vidéo.');
      const blob = isVideo ? await prepareVideo(f, o.maxSec, p => setP(p * .5)) : (await prepareImage(f)).blob;
      choose.textContent = 'Envoi…';
      const { id } = await uploadMedia(blob, p => setP(.5 + p * .5));
      media = id;
      const src = URL.createObjectURL(blob);
      box.replaceChildren(isVideo ? h('video', { class: 'preview-vid', src, controls: true, muted: true, playsinline: true }) : h('img', { class: 'preview-img', src, alt: 'Aperçu' }));
      prog.hidden = true; go.disabled = false;
    } catch (ex) {
      choose.disabled = false; choose.textContent = o.videoOnly ? 'Choisir une vidéo' : 'Choisir une photo ou une vidéo'; prog.hidden = true;
      msg.textContent = ex.message === 'image' ? 'Photo illisible.' : ex.message; msg.hidden = false;
    }
  };
  go.onclick = async () => {
    go.disabled = true;
    try { await o.publish(media, cap.value); closeModal(); o.done(); }
    catch (ex) { msg.textContent = ex.message; msg.hidden = false; go.disabled = false; }
  };
  openModal(h('h3', { text: o.title }), box, prog, cap, msg, file,
    h('div', { class: 'modal-actions', style: 'margin-top:14px' }, h('button', { class: 'btn-small', text: 'Annuler', onclick: closeModal }), go));
}

/* ================= STORIES ================= */
let stories = [], storiesAt = 0, sv = null;
try { stories = JSON.parse(store.get('clik-stories') || '[]'); } catch {}
const seenSet = () => { try { return new Set(JSON.parse(store.get('clik-seen') || '[]')); } catch { return new Set(); } };
function markSeen(id) { const s = seenSet(); s.add(id); store.set('clik-seen', JSON.stringify([...s].slice(-500))); }
async function loadStories(force) {
  if (force || Date.now() - storiesAt > 4000) {
    try { stories = (await api('/api/stories')).groups; storiesAt = Date.now(); store.set('clik-stories', JSON.stringify(stories)); } catch {}
  }
  renderStories();
}
function renderStories() {
  const box = $('stories');
  if (tab !== 'messages') { box.hidden = true; return; }
  box.hidden = false;
  const seen = seenSet();
  const mine = stories.find(g => g.user.id === me.id);
  const allSeen = g => g.stories.every(s => seen.has(s.id));
  const item = (g, label, cls, click, plus) => h('div', { class: 'st ' + cls, role: 'button', tabindex: '0', onclick: click, onkeydown: e => { if (e.key === 'Enter') click(); } },
    h('div', { class: 'ring-av' }, avatar(g, 56, false), plus ? h('span', { class: 'plus', role: 'button', 'aria-label': 'Ajouter une story', onclick: e => { e.stopPropagation(); addStory(); } }, '+') : null),
    h('span', { class: 'lbl', text: label }));
  const nodes = [item(me, 'Ta story', 'mine' + (mine ? (allSeen(mine) ? ' seen' : '') : ' none'), () => mine ? openStory(stories.indexOf(mine)) : addStory(), true)];
  stories.forEach((g, i) => { if (g.user.id !== me.id) nodes.push(item(g.user, g.user.name.split(' ')[0], allSeen(g) ? 'seen' : '', () => openStory(i), false)); });
  box.replaceChildren(...nodes);
}
/* --- cadre à calques : la même image sert aux stories, aux publications, aux miniatures et au studio --- */
const BGS = [
  'linear-gradient(135deg,#2438ff,#7a5cff)','linear-gradient(135deg,#ff5fa2,#ff8a00)','linear-gradient(160deg,#00c6ff,#2438ff)','linear-gradient(135deg,#0b0b0f,#2a2d3a)',
  'linear-gradient(135deg,#14a660,#b6f500)','linear-gradient(135deg,#ff3b30,#d6337a)','linear-gradient(160deg,#ffe14a,#ff8a00)','linear-gradient(135deg,#7a5cff,#ff5fa2)',
  'linear-gradient(135deg,#e8f0ff,#b9c8e6 45%,#6a7aa0)','linear-gradient(160deg,#00e1ff,#7a5cff 60%,#ff5fa2)','linear-gradient(135deg,#1b1d26,#2438ff)','linear-gradient(135deg,#ff9ad5,#ffd6f0)',
  'linear-gradient(135deg,#00a3c4,#14a660)','linear-gradient(160deg,#ff8a00,#ff3b30 60%,#7a1fff)','linear-gradient(135deg,#070a52,#00a6ff)','linear-gradient(135deg,#f3f4f7,#d6dbe8)',
  'conic-gradient(from 200deg at 50% 50%,#2438ff,#7a5cff,#d6337a,#ff8a00,#2438ff)','radial-gradient(circle at 30% 20%,#8ff7ff,#2438ff 60%,#070a52)','linear-gradient(135deg,#d6337a,#2438ff)','linear-gradient(135deg,#b6f500,#00c6ff)',
  'linear-gradient(135deg,#3a0ca3,#f72585)','linear-gradient(135deg,#0b0b0f,#d6337a)','linear-gradient(160deg,#ffffff,#ffd6f0 50%,#9ad0ff)','linear-gradient(135deg,#232526,#414345)',
];
const ICONSET = {
  sparkle: '<svg viewBox="0 0 100 100"><path d="M50 4C55 38 62 45 96 50 62 55 55 62 50 96 45 62 38 55 4 50 38 45 45 38 50 4z" fill="#ffe14a" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>',
  heart: '<svg viewBox="0 0 100 100"><path d="M50 88S8 62 8 34a22 22 0 0 1 42-9 22 22 0 0 1 42 9c0 28-42 54-42 54z" fill="#ff3d8b" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><ellipse cx="28" cy="32" rx="9" ry="5" fill="#fff" opacity=".7" transform="rotate(-35 28 32)"/></svg>',
  smile: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#ffe14a" stroke="#0b0b0f" stroke-width="5"/><circle cx="35" cy="42" r="6" fill="#0b0b0f"/><circle cx="65" cy="42" r="6" fill="#0b0b0f"/><path d="M26 58c6 18 42 18 48 0" fill="none" stroke="#0b0b0f" stroke-width="6" stroke-linecap="round"/></svg>',
  flame: '<svg viewBox="0 0 100 100"><path d="M52 4C58 26 84 38 84 64a34 34 0 0 1-68 0c0-16 8-26 16-34 2 10 6 14 12 16C42 30 44 16 52 4z" fill="#ff6a00" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M50 94c-12 0-20-8-20-18 0-12 12-18 16-30 8 8 24 16 24 30 0 10-8 18-20 18z" fill="#ffe14a"/></svg>',
  bolt: '<svg viewBox="0 0 100 100"><path d="M58 4 20 56h26L38 96 82 40H56z" fill="#ffe14a" stroke="#0b0b0f" stroke-width="5" stroke-linejoin="round"/></svg>',
  butterfly: '<svg viewBox="0 0 100 100"><path d="M50 50C34 14 6 16 8 40c1 14 18 20 28 16-12 6-20 22-8 34 12 10 20-8 22-40zm0 0c16-36 44-34 42-10-1 14-18 20-28 16 12 6 20 22 8 34-12 10-20-8-22-40z" fill="#4a63ff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M50 30v44" stroke="#0b0b0f" stroke-width="5" stroke-linecap="round"/></svg>',
  cd: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="#d9e4ff" stroke="#fff" stroke-width="4"/><path d="M50 5a45 45 0 0 1 40 24L50 50z" fill="#ff5fa2" opacity=".8"/><path d="M90 29A45 45 0 0 1 72 88L50 50z" fill="#00e1ff" opacity=".8"/><path d="M10 71A45 45 0 0 1 28 12L50 50z" fill="#b6f500" opacity=".7"/><circle cx="50" cy="50" r="14" fill="#2438ff" stroke="#fff" stroke-width="4"/><circle cx="50" cy="50" r="5" fill="#fff"/></svg>',
  cursor: '<svg viewBox="0 0 100 100"><path d="M24 8v72l18-16 12 28 14-6-12-27h26z" fill="#fff" stroke="#0b0b0f" stroke-width="6" stroke-linejoin="round"/></svg>',
  burst: '<svg viewBox="0 0 100 100"><path d="M50 2 61 20 82 12 80 34 98 38 86 55 98 72 78 74 76 96 58 86 44 98 38 78 16 84 20 62 2 52 18 40 8 20 30 26z" fill="#ff3d8b" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><text x="50" y="58" font-family="Arial Black,sans-serif" font-size="24" font-weight="900" text-anchor="middle" fill="#fff">WOW</text></svg>',
  bubble: '<svg viewBox="0 0 100 100"><path d="M14 14h72a8 8 0 0 1 8 8v40a8 8 0 0 1-8 8H48L28 90V70H14a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z" fill="#fff" stroke="#0b0b0f" stroke-width="5" stroke-linejoin="round"/><circle cx="32" cy="42" r="5" fill="#0b0b0f"/><circle cx="50" cy="42" r="5" fill="#0b0b0f"/><circle cx="68" cy="42" r="5" fill="#0b0b0f"/></svg>',
  star: '<svg viewBox="0 0 100 100"><path d="M50 6 62 38l34 2-27 21 9 33-28-19-28 19 9-33L4 40l34-2z" fill="#d9e4ff" stroke="#2438ff" stroke-width="5" stroke-linejoin="round"/></svg>',
  y2k: '<svg viewBox="0 0 160 70"><rect x="4" y="6" width="152" height="58" rx="29" fill="#2438ff" stroke="#fff" stroke-width="5"/><rect x="12" y="12" width="136" height="20" rx="10" fill="#fff" opacity=".25"/><text x="80" y="50" font-family="Arial Black,sans-serif" font-size="32" font-weight="900" text-anchor="middle" fill="#fff">Y2K</text></svg>',
};
const num = (v, d) => Number.isFinite(+v) ? +v : d;
const safeColor = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#ffffff';
function placeLayer(el, l) {
  el.style.left = (num(l.x, .5) * 100) + '%'; el.style.top = (num(l.y, .5) * 100) + '%';
  el.style.setProperty('--s', num(l.s, 10)); el.style.setProperty('--c', safeColor(l.color));
  el.style.transform = `translate(-50%,-50%) rotate(${num(l.r, 0)}deg)`;
}
function pollLayer(el, l, o) {
  const st = o.story, live = st && !o.edit;
  const paint = () => {
    const p = st?.poll || { counts: [], mine: -1 }, show = live && (o.mine || p.mine >= 0), total = (p.counts || []).reduce((a, b) => a + (b || 0), 0);
    el.replaceChildren(h('div', { class: 'lp-q', text: l.text }), ...(l.o || []).map((txt, i) => {
      const n = (p.counts || [])[i] || 0, pct = total ? Math.round(n / total * 100) : 0;
      return h('button', { type: 'button', class: 'lp-o' + (p.mine === i ? ' on' : ''), onclick: e => { e.stopPropagation(); if (!live || o.mine) return; vote(i); } },
        show ? h('i', { style: `width:${pct}%` }) : null, h('span', { text: txt }), show ? h('em', { text: pct + '%' }) : null);
    }));
  };
  const vote = async i => { try { const r = await api('/api/stories/vote', { id: st.id, opt: i }); st.poll = { counts: r.counts, mine: r.mine }; paint(); } catch (ex) { toast(ex.message); } };
  paint();
}
function questionLayer(el, l, o) {
  const st = o.story, live = st && !o.edit && !o.mine;
  el.append(h('div', { class: 'lq-q', text: l.text }));
  if (!live) return;
  const inp = h('input', { class: 'lq-in', placeholder: EN ? 'Type your answer…' : 'Écris ta réponse…', maxlength: 300, onclick: e => e.stopPropagation(), onpointerdown: e => e.stopPropagation() });
  const go = h('button', { type: 'button', class: 'lq-go', text: EN ? 'Send' : 'Envoyer', onclick: e => {
    e.stopPropagation(); const v = inp.value.trim(); if (!v || !sv) return;
    const g = stories[sv.gi];
    socket.emit('msg:send', { to: g.user.id, body: '❓ ' + l.text + '\n' + v, ref: { k: 'story', id: st.id } }, res => { if (res?.error) toast(res.error); else { toast(EN ? 'Answer sent' : 'Réponse envoyée'); inp.value = ''; inp.disabled = go.disabled = true; } });
  } });
  inp.onfocus = () => { if (sv && !sv.paused) togglePause(); }; 
  el.append(h('div', { class: 'lq-row' }, inp, go));
}
function layerEl(l, o = {}) {
  const st = String(l.style || '').replace(/[^a-z]/g, '');
  const el = h('div', { class: `layer l-${String(l.t).replace(/[^a-z]/g, '')}${st ? ' st-' + st : ''}` });
  if (l.id != null) el.dataset.lid = l.id;
  placeLayer(el, l);
  if (l.t === 'icon') { if (ICONSET[l.name]) el.innerHTML = ICONSET[l.name]; }       // dessins fixes de l'application
  else if (l.t === 'img') el.append(h('img', { src: l.local || mu(l.media), alt: '', draggable: 'false' }));
  else if (l.t === 'poll') pollLayer(el, l, o);
  else if (l.t === 'question') questionLayer(el, l, o);
  else el.textContent = l.t === 'mention' ? '@' + l.text : l.text;
  if (l.t === 'mention' && !o.edit) el.onclick = e => { e.stopPropagation(); closeOverlays(); openProfile(l.text, 'x', { id: l.uid, username: l.text, name: l.text }); };
  return el;
}
function renderFrame(it, o = {}) {
  const meta = it.meta || {};
  const frame = h('div', { class: 'frame' + (meta.fit === 'contain' ? ' contain' : '') + (/^[a-z]+$/.test(meta.filter || '') ? ' f-' + meta.filter : '') });
  frame.style.setProperty('--ar', num(meta.ar, .8));
  const src = it.local || (it.media ? mu(it.media) : null);
  if (src) {
    if (it.kind === 'video') frame.append(h('video', { class: 'fm', src, playsinline: true, preload: 'auto' }));
    else frame.append(h('img', { class: 'fbg', src, alt: '', decoding: 'async' }), h('img', { class: 'fm', src, alt: '', decoding: 'async', draggable: 'false' }));
  } else frame.style.background = BGS[meta.bg] || BGS[0];
  const layers = h('div', { class: 'layers' });
  (meta.layers || []).forEach(l => layers.append(layerEl(l, o)));
  frame.append(layers);
  return frame;
}
function ambient(host, bg) {
  let amb = host.querySelector(':scope > .amb');
  if (!amb) { amb = h('div', { class: 'amb' }); host.prepend(amb); }
  amb.style.background = bg;
}
function closeOverlays() { if (sv) closeStory(); if (pv) closePost(); }

/* --- musique des stories et des publications --- */
let curMusic = null;
function startMusic(m) {
  stopMusic();
  const src = m.url || (m.media && mu(m.media)); if (!src) return null;
  const a = new Audio(src); a.loop = true; a.preload = 'auto';
  a.addEventListener('loadedmetadata', () => { try { if (m.start) a.currentTime = m.start; } catch {} }, { once: true });
  a.play().catch(() => {});
  curMusic = a; return a;
}
function stopMusic() { if (curMusic) { curMusic.pause(); curMusic.removeAttribute('src'); curMusic.load(); curMusic = null; } }
function musicChip(m, cls = '') {
  return h('div', { class: 'music-chip ' + cls }, m.art ? h('img', { src: m.art, alt: '' }) : h('span', { class: 'ph' }, ic('mic', 13)),
    h('span', { class: 't', text: [m.title, m.artist].filter(Boolean).join(' · ') || 'Musique' }));
}

/* ================= STORIES ================= */
let studioP;
function loadStudio() {
  return studioP ||= new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = '/studio.js';
    s.onload = () => res(window.ClikStudio); s.onerror = () => { studioP = null; rej(new Error('studio')); };
    document.head.append(s);
  });
}
function openStudio(kind) {
  return loadStudio().then(S => S.open({ kind, onDone: () => {
    if (kind === 'story') { loadStories(true); toast('Story publiée pour 24 h'); }
    else { toast('Publié'); profCache.delete(me.username); if (!$('pane-profile').hidden) openProfile(me.username); }
  } })).catch(() => toast('Studio indisponible. Vérifie ta connexion.'));
}
function addStory() { openStudio('story'); }
function ago(ts) { const m = Math.floor((Date.now() - ts) / 60000); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h` : `il y a ${Math.floor(m / 1440)} j`; }
function openStory(gi, si) {
  const g = stories[gi]; if (!g) return;
  if (si == null) { const seen = seenSet(); si = g.stories.findIndex(s => !seen.has(s.id)); if (si < 0) si = 0; }
  sv = { gi, si, raf: null, paused: false, elapsed: 0, t0: 0 };
  $('story').hidden = false; showStory();
}
function stopStoryTimers() { if (sv?.raf) cancelAnimationFrame(sv.raf); if (sv) sv.raf = null; }
function ppIcon(paused) { return ic(paused ? 'play' : 'pause', 17); }
function togglePause() {
  if (!sv) return;
  const v = $('story-media').querySelector('video');
  sv.paused = !sv.paused;
  if (sv.paused) { sv.elapsed += performance.now() - sv.t0; stopStoryTimers(); v?.pause(); curMusic?.pause(); }
  else { sv.t0 = performance.now(); if (sv.tick) sv.raf = requestAnimationFrame(sv.tick); v?.play().catch(() => {}); curMusic?.play().catch(() => {}); }
  $('story-top').querySelector('.pp')?.replaceChildren(ppIcon(sv.paused));
}
function showStory() {
  stopStoryTimers(); stopMusic();
  const g = stories[sv.gi], st = g.stories[sv.si];
  markSeen(st.id);
  try { const nx = g.stories[sv.si + 1] || (stories[sv.gi + 1] && stories[sv.gi + 1].stories[0]); if (nx && nx.kind !== 'video' && nx.media) new Image().src = mu(nx.media); } catch {}
  sv.paused = false; sv.elapsed = 0; sv.tick = null;
  const bars = g.stories.map((s, i) => h('i', { class: i < sv.si ? 'done' : '' }, h('b')));
  $('story-bars').replaceChildren(...bars);
  const fill = bars[sv.si].firstChild;
  const mineStory = g.user.id === me.id;
  $('story-top').replaceChildren(...[avatar(g.user, 36, false),
    h('div', { class: 'who' }, h('b', { text: mineStory ? 'Ta story' : g.user.name }), h('small', { text: ago(st.created) + (st.audience === 'close' ? ' · ★ Amis proches' : '') })),
    h('button', { class: 'icon-btn pp', 'aria-label': 'Pause / lecture', onclick: togglePause }, ppIcon(false)),
    mineStory ? h('button', { class: 'icon-btn', 'aria-label': 'Modifier', onclick: () => editStoryModal(st) }, ic('edit', 19)) : null,
    mineStory ? h('button', { class: 'icon-btn', 'aria-label': 'Supprimer', onclick: deleteStory }, ic('trash', 20)) : null,
    h('button', { class: 'icon-btn', 'aria-label': 'Fermer', onclick: closeStory }, ic('close', 22))].filter(Boolean));
  $('story-cap').textContent = st.caption || '';
  paintStoryLike(st, mineStory);
  paintStoryReply(g, st, mineStory);
  paintStoryViews(st, mineStory);
  if (!mineStory && !viewedStories.has(st.id)) { viewedStories.add(st.id); api('/api/stories/view', { id: st.id }).catch(() => {}); }
  const box = $('story-media'); box.replaceChildren();
  const meta = st.meta || {};
  ambient($('story'), st.kind === 'image' && st.media ? 'url(' + mu(st.media) + ') center/cover' : (st.media ? BGS[14] : (BGS[meta.bg] || BGS[0])));
  const frame = renderFrame({ media: st.media, kind: st.kind, meta: { ...meta, ar: meta.ar || .5625 } }, { story: st, mine: mineStory });
  box.append(frame);
  box.parentNode.querySelectorAll('.music-chip').forEach(n => n.remove());
  if (meta.music) { $('story').append(musicChip(meta.music, 'spin')); startMusic(meta.music); }
  const myGi = sv.gi, mySi = sv.si;
  const alive = () => sv && sv.gi === myGi && sv.si === mySi;
  const v = frame.querySelector('video');
  if (v) {
    v.muted = !!meta.music;
    v.ontimeupdate = () => { if (v.duration) fill.style.width = (v.currentTime / v.duration * 100) + '%'; };
    v.onended = () => alive() && nextStory();
    v.onerror = () => { toast('Vidéo indisponible.'); alive() && nextStory(); };
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  } else {
    const D = 6000;
    sv.t0 = performance.now();
    sv.tick = t => { if (!alive() || sv.paused) return; const p = Math.min(1, (sv.elapsed + t - sv.t0) / D); fill.style.width = p * 100 + '%'; if (p >= 1) nextStory(); else sv.raf = requestAnimationFrame(sv.tick); };
    sv.raf = requestAnimationFrame(sv.tick);
  }
}
const viewedStories = new Set();
function paintStoryViews(st, mine) {
  let b = $('story-views');
  if (!b) { b = h('button', { id: 'story-views', class: 'story-views' }); $('story').append(b); }
  b.hidden = !mine;
  if (!mine) return;
  b.replaceChildren(ic('eye', 20), h('span', { text: `${st.views || 0} vue${(st.views || 0) > 1 ? 's' : ''}` }));
  b.onclick = e => { e.stopPropagation(); viewersSheet(st); };
}
async function viewersSheet(st) {
  const wasPaused = sv?.paused; if (sv && !sv.paused) togglePause();
  const list = h('div', { class: 'cm-list' }, h('p', { class: 'cm-empty', text: 'Chargement…' }));
  const title = h('b', { text: 'Vues' });
  const close = () => { sheet.classList.add('out'); setTimeout(() => sheet.remove(), 200); if (sv && sv.paused && !wasPaused) togglePause(); };
  const sheet = h('div', { class: 'cm-sheet', onclick: e => { if (e.target === sheet) close(); } },
    h('div', { class: 'cm-card short' }, h('div', { class: 'cm-head' }, h('span', { class: 'cm-grab' }), title, h('button', { class: 'icon-btn', 'aria-label': 'Fermer', onclick: close }, ic('close', 20))), list));
  document.body.append(sheet);
  try {
    const { viewers } = await api('/api/stories/viewers?id=' + st.id);
    st.views = viewers.length; paintStoryViews(st, true);
    title.textContent = viewers.length ? `${viewers.length} vue${viewers.length > 1 ? 's' : ''}` : 'Vues';
    list.replaceChildren(...(viewers.length ? viewers.map(v => h('div', { class: 'cm-row' }, avatar(v, 40, false),
      h('div', { class: 'cm-body' }, h('div', {}, h('b', { text: v.name })), h('small', { text: '@' + v.username + ' · ' + ago(v.created) })),
      v.liked ? h('span', { class: 'v-like', 'aria-label': 'A aimé' }, ic('heart', 18)) : null)) : [h('p', { class: 'cm-empty', text: 'Personne n’a encore vu cette story.' })]));
  } catch (ex) { list.replaceChildren(h('p', { class: 'cm-empty', text: ex.message })); }
}
function editStoryModal(st) {
  const wasPaused = sv?.paused; if (sv && !sv.paused) togglePause();
  let aud = st.audience || 'all';
  const cap = h('input', { value: st.caption || '', maxlength: 150, placeholder: 'Ajoute une légende' });
  const seg = h('div', { class: 'seg' }, [['all', 'Tous mes abonnés'], ['close', '★ Amis proches']].map(([v, l]) => h('button', { 'aria-pressed': String(aud === v), text: l, onclick: () => { aud = v; seg.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(['all', 'close'][i] === v))); } })));
  const done = () => { closeModal(); if (sv && sv.paused && !wasPaused) togglePause(); };
  const save = h('button', { class: 'btn-small primary', text: 'Enregistrer' });
  save.onclick = async () => {
    save.disabled = true;
    try { const r = await api('/api/stories/edit', { id: st.id, caption: cap.value, audience: aud }); st.caption = r.caption; st.audience = r.audience; $('story-cap').textContent = st.caption || ''; toast('Story modifiée'); done(); if (sv) { const keep = sv.paused; showStory(); } }
    catch (ex) { toast(ex.message); save.disabled = false; }
  };
  openModal(h('h3', { text: 'Modifier la story' }), field('Légende', cap), h('div', { class: 's-label', style: 'margin:14px 0 8px', text: 'Qui peut la voir' }), seg,
    h('div', { class: 'modal-actions' }, h('button', { class: 'btn-small', text: 'Annuler', onclick: done }), save));
}
function paintStoryReply(g, st, mine) {
  const f = $('story-reply'), inp = $('story-reply-in');
  f.hidden = mine; inp.value = ''; inp.blur();
  f.querySelector('.sr-send').replaceChildren(ic('send', 20));
  inp.placeholder = 'Répondre à ' + g.user.name + '…';
  inp.onfocus = () => { if (sv && !sv.paused) togglePause(); sv && (sv.typing = true); };
  inp.onblur = () => { if (sv && sv.paused && sv.typing && !inp.value.trim()) togglePause(); sv && (sv.typing = false); };
  f.onsubmit = e => {
    e.preventDefault();
    const body = inp.value.trim(); if (!body) return;
    socket.emit('msg:send', { to: g.user.id, body, ref: { k: 'story', id: st.id } }, res => { if (res?.error) toast(res.error); else toast('Réponse envoyée'); });
    inp.value = ''; inp.blur();
  };
}
function paintStoryLike(st, mine) {
  let b = $('story-like');
  if (!b) { b = h('button', { id: 'story-like', class: 'story-like' }); $('story').append(b); }
  b.className = 'story-like' + (st.liked ? ' liked' : '') + (mine ? ' mine' : '');
  b.replaceChildren(ic('heart', 26), h('span', { text: st.likes || '' }));
  b.setAttribute('aria-label', mine ? 'J’aime reçus' : 'J’aime');
  b.onclick = e => {
    e.stopPropagation();
    if (mine) return;
    const want = !st.liked; st.liked = want; st.likes = Math.max(0, (st.likes || 0) + (want ? 1 : -1)); paintStoryLike(st, mine);
    if (want) toast('❤️ Story aimée');
    api('/api/stories/like', { id: st.id, like: want }).then(d => { st.liked = d.liked; st.likes = d.likes; paintStoryLike(st, mine); }).catch(ex => { st.liked = !want; st.likes += want ? -1 : 1; paintStoryLike(st, mine); toast(ex.message); });
  };
}
function nextStory() {
  const g = stories[sv.gi];
  if (sv.si < g.stories.length - 1) sv.si++;
  else if (sv.gi < stories.length - 1) { sv.gi++; sv.si = 0; }
  else return closeStory();
  showStory();
}
function prevStory() {
  if (sv.si > 0) sv.si--;
  else if (sv.gi > 0) { sv.gi--; sv.si = 0; }
  showStory();
}
function closeStory() {
  stopStoryTimers(); stopMusic(); sv = null;
  if (storiesBackup) { stories = storiesBackup; storiesBackup = null; }
  $('story').hidden = true; $('story-media').replaceChildren();
  $('story').querySelectorAll('.music-chip').forEach(n => n.remove());
  renderStories();
}
async function deleteStory() {
  const g = stories[sv.gi], st = g.stories[sv.si];
  if (!sv.paused) togglePause();
  if (!await confirmModal('Supprimer cette story ?', 'Elle disparaîtra pour tout le monde.', 'Supprimer', true)) { if (sv?.paused) togglePause(); return; }
  try { await api('/api/stories/delete', { id: st.id }); } catch (ex) { toast(ex.message); }
  closeStory(); loadStories(true);
}

/* ================= VISIONNEUSE DE PUBLICATION ================= */
let pv = null;
function openPost(p, list, i) { pv = { p, list, i, paused: false }; $('pview').hidden = false; showPost(); }
function closePost() { stopMusic(); pv = null; $('pview').hidden = true; $('pview-stage').replaceChildren(); }
function showPost() {
  stopMusic();
  const { list, i } = pv, po = list[i], p = po.author ? { ...po.author, isMe: po.author.id === me.id } : pv.p, meta = po.meta;
  pv.paused = false;
  const hasSound = !!meta?.music;
  $('pview-top').replaceChildren(...[avatar(p, 36, false),
    h('div', { class: 'who' }, h('b', { text: p.name }), h('small', { text: new Date(po.created).toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' }) })),
    hasSound ? h('button', { class: 'icon-btn pp', 'aria-label': 'Musique : pause / lecture', onclick: () => { pv.paused = !pv.paused; if (pv.paused) curMusic?.pause(); else curMusic?.play().catch(() => {}); $('pview-top').querySelector('.pp').replaceChildren(ppIcon(pv.paused)); } }, ppIcon(false)) : null,
    p.isMe ? h('button', { class: 'icon-btn', 'aria-label': 'Modifier la légende', onclick: () => editPostModal(po) }, ic('edit', 19)) : null,
    p.isMe ? h('button', { class: 'icon-btn' + (po.pinned ? ' on' : ''), 'aria-label': po.pinned ? 'Détacher' : 'Épingler sur mon profil', onclick: () => pinPost(p, po) }, ic('pin', 20)) : null,
    p.isMe ? h('button', { class: 'icon-btn', 'aria-label': 'Supprimer', onclick: () => deletePost(p, po) }, ic('trash', 20)) : null,
    h('button', { class: 'icon-btn', 'aria-label': 'Fermer', onclick: closePost }, ic('close', 22))].filter(Boolean));
  ambient($('pview'), po.media ? 'url(' + mu(po.media) + ') center/cover' : (BGS[meta?.bg] || BGS[0]));
  const stage = $('pview-stage');
  stage.replaceChildren(meta ? renderFrame({ media: po.media, meta }) : h('img', { class: 'plain', src: mu(po.media), alt: po.caption || 'Publication' }));
  const foot = [];
  if (po.caption) foot.push(h('div', {}, ...rich(po.caption)));
  const cb = h('button', { class: 'pv-cm' }); const paint = () => cb.replaceChildren(ic('comment', 20), h('span', { text: po.comments ? `${po.comments} commentaire${po.comments > 1 ? 's' : ''}` : 'Commenter' }));
  paint(); cb.onclick = () => openComments('post', po.id, n => { po.comments = n; paint(); });
  const lk = h('button', { class: 'pv-like' + (po.liked ? ' on' : ''), 'aria-label': 'J’aime' });
  const paintLk = () => { lk.className = 'pv-like' + (po.liked ? ' on' : ''); lk.replaceChildren(ic('heart', 20), h('span', { text: po.likes ? String(po.likes) : 'J’aime' })); };
  paintLk();
  lk.onclick = () => {
    const want = !po.liked; po.liked = want; po.likes = Math.max(0, (po.likes || 0) + (want ? 1 : -1)); paintLk();
    api('/api/posts/like', { id: po.id, like: want }).then(d => { po.liked = d.liked; po.likes = d.likes; paintLk(); }).catch(ex => { po.liked = !want; po.likes += want ? -1 : 1; paintLk(); toast(ex.message); });
  };
  const sv = h('button', { class: 'pv-like pv-save', 'aria-label': EN ? 'Save' : 'Enregistrer' });
  const paintSv = () => { sv.className = 'pv-like pv-save' + (po.saved ? ' on' : ''); sv.replaceChildren(ic('bookmark', 20), h('span', { text: po.saved ? (EN ? 'Saved' : 'Enregistré') : (EN ? 'Save' : 'Enregistrer') })); };
  paintSv();
  sv.onclick = () => { const want = !po.saved; po.saved = want ? 1 : 0; paintSv(); api('/api/posts/save', { id: po.id, on: want }).then(() => { savedCache = null; if (want) toast(EN ? 'Saved to your profile' : 'Enregistré dans ton profil'); }).catch(ex => { po.saved = want ? 0 : 1; paintSv(); toast(ex.message); }); };
  foot.push(h('div', { class: 'pv-actions' }, lk, cb, sv, (p && !p.isMe) || (po.author && po.author.id !== me.id) ? h('button', { class: 'pv-like', 'aria-label': EN ? 'Report' : 'Signaler', onclick: () => reportModal('post', po.id, EN ? 'this post' : 'cette publication') }, ic('flag', 20)) : null));
  if (hasSound) { foot.push(musicChip(meta.music, 'spin')); startMusic(meta.music); }
  $('pview-foot').replaceChildren(...foot);
  $('pview-prev').hidden = i === 0; $('pview-next').hidden = i === list.length - 1;
}
function editPostModal(po) {
  const cap = h('textarea', { maxlength: 300, rows: 3, placeholder: 'Ajoute une légende' }); cap.value = po.caption || '';
  const save = h('button', { class: 'btn-small primary', text: 'Enregistrer' });
  save.onclick = async () => { save.disabled = true; try { await api('/api/posts/edit', { id: po.id, caption: cap.value }); po.caption = cap.value.trim(); profCache.delete(me.username); closeModal(); showPost(); toast('Légende modifiée'); } catch (ex) { toast(ex.message); save.disabled = false; } };
  openModal(h('h3', { text: 'Modifier la légende' }), field('Légende', cap), h('div', { class: 'modal-actions' }, h('button', { class: 'btn-small', text: 'Annuler', onclick: closeModal }), save));
}
async function pinPost(p, po) {
  try { const r = await api('/api/posts/pin', { id: po.id, pin: !po.pinned }); po.pinned = r.pinned ? 1 : 0; toast(r.pinned ? 'Épinglée en haut de ton profil' : 'Publication détachée'); profCache.delete(p.username); showPost(); }
  catch (ex) { toast(ex.message); }
}
async function deletePost(p, po) {
  stopMusic();
  closePost();
  if (!await confirmModal('Supprimer cette publication ?', 'Elle disparaîtra de ton profil.', 'Supprimer', true)) return;
  try { await api('/api/posts/delete', { id: po.id }); refreshProfile(p.username); } catch (ex) { toast(ex.message); }
}
$('pview-next').onclick = () => { if (pv && pv.i < pv.list.length - 1) { pv.i++; showPost(); } };
$('pview-prev').onclick = () => { if (pv && pv.i > 0) { pv.i--; showPost(); } };
document.addEventListener('keydown', e => {
  if ($('pview').hidden || !pv) return;
  if (e.key === 'Escape') closePost(); else if (e.key === 'ArrowRight') $('pview-next').click(); else if (e.key === 'ArrowLeft') $('pview-prev').click();
});
$('story-next').onclick = () => sv && nextStory();
$('story-prev').onclick = () => sv && prevStory();
document.addEventListener('keydown', e => {
  if ($('story').hidden || !sv || e.target.tagName === 'INPUT') return;
  if (e.key === 'Escape') closeStory(); else if (e.key === 'ArrowRight') nextStory(); else if (e.key === 'ArrowLeft') prevStory(); else if (e.key === ' ') { e.preventDefault(); togglePause(); }
});

/* ================= COMMENTAIRES ================= */
function openComments(kind, id, onCount) {
  const list = h('div', { class: 'cm-list' });
  const input = h('input', { placeholder: 'Ajouter un commentaire…', maxlength: '300', autocomplete: 'off', enterkeyhint: 'send' });
  const send = h('button', { class: 'cm-send', 'aria-label': 'Envoyer', disabled: true }, ic('send', 20));
  const title = h('b', { text: 'Commentaires' });
  const close = () => { sheet.classList.add('out'); setTimeout(() => sheet.remove(), 200); };
  const sheet = h('div', { class: 'cm-sheet', onclick: e => { if (e.target === sheet) close(); } },
    h('div', { class: 'cm-card' },
      h('div', { class: 'cm-head' }, h('span', { class: 'cm-grab' }), title, h('button', { class: 'icon-btn', 'aria-label': 'Fermer', onclick: close }, ic('close', 20))),
      list,
      h('form', { class: 'cm-form', onsubmit: async e => {
        e.preventDefault();
        const text = input.value.trim(); if (!text || send.disabled) return;
        send.disabled = true;
        try {
          const { comment } = await api('/api/comments', { kind, id, body: text });
          input.value = ''; list.querySelector('.cm-empty')?.remove();
          list.append(row(comment)); list.scrollTop = list.scrollHeight;
          count(+1);
        } catch (ex) { toast(ex.message); }
        send.disabled = !input.value.trim(); 
      } }, avatar(me, 32, false), input, send)));
  let n = 0;
  const count = d => { n += d; title.textContent = n ? `${n} commentaire${n > 1 ? 's' : ''}` : 'Commentaires'; onCount && onCount(n); };
  const row = c => {
    const el = h('div', { class: 'cm-row' }, avatar(c.user, 34, false),
      h('div', { class: 'cm-body' }, h('div', {}, h('b', { text: c.user.id === me.id ? 'Toi' : c.user.name }), h('small', { text: ' ' + ago(c.created) })), h('p', {}, ...rich(c.body))),
      c.canDelete ? h('button', { class: 'icon-btn cm-del', 'aria-label': 'Supprimer', onclick: async () => {
        try { await api('/api/comments/delete', { id: c.id }); el.remove(); count(-1); if (!list.children.length) list.append(empty()); } catch (ex) { toast(ex.message); }
      } }, ic('trash', 16)) : null);
    el.querySelector('.av')?.addEventListener('click', () => { close(); closePost?.(); openProfile(c.user.username, null, c.user); });
    return el;
  };
  const empty = () => h('p', { class: 'cm-empty', text: 'Aucun commentaire. Écris le premier.' });
  input.oninput = () => { send.disabled = !input.value.trim(); };
  list.append(h('p', { class: 'cm-empty', text: 'Chargement…' }));
  $('app').append(sheet);
  api(`/api/comments?kind=${kind}&id=${id}`).then(d => {
    list.replaceChildren(...(d.comments.length ? d.comments.map(row) : [empty()]));
    n = d.comments.length; count(0); list.scrollTop = list.scrollHeight;
  }).catch(ex => { list.replaceChildren(h('p', { class: 'cm-empty', text: ex.message })); });
  setTimeout(() => { if (!matchMedia('(pointer:coarse)').matches) input.focus(); }, 250);
}

/* ================= REELS ================= */
let reels = [], reelsMore = true, reelsLoading = false, reelsReady = false, reelMuted = false;
let reelPlay = null, reelLoad = null;
function pauseReels() { document.querySelectorAll('#pane-reels video').forEach(v => v.pause()); }
function resumeReels() {
  const feed = $('reels-feed'); if (!feed) return;
  const i = Math.round(feed.scrollTop / Math.max(1, feed.clientHeight));
  feed.children[i]?.querySelector('video')?.play().catch(() => {});
}
function renderReels() {
  const pane = $('pane-reels');
  if (!reelsReady) {
    reelsReady = true;
    const feed = h('div', { class: 'reels-feed', id: 'reels-feed' });
    pane.replaceChildren(
      h('div', { class: 'reels-top' }, h('h2', { text: 'Reels' }), h('button', { class: 'icon-btn', 'aria-label': 'Publier un reel', onclick: addReel }, ic('plus', 22))), feed);
    reelPlay = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target.querySelector('video'); if (!v) return;
      if (e.isIntersecting) {
        if (!v.src) v.src = v.dataset.src;
        v.muted = reelMuted;
        v.play().catch(() => { reelMuted = true; v.muted = true; v.play().catch(() => {}); syncMute(); });
        e.target.classList.remove('paused');
        const idx = [...feed.children].indexOf(e.target);
        if (idx >= feed.children.length - 3) loadReels();
      } else { v.pause(); }
    }), { root: feed, threshold: .7 });
    reelLoad = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target.querySelector('video');
      if (e.isIntersecting && v && !v.src) v.src = v.dataset.src;
    }), { root: feed, rootMargin: '150% 0px' });
    loadReels(true);
  } else resumeReels();
}
async function loadReels(reset) {
  if (reelsLoading || (!reset && !reelsMore)) return;
  reelsLoading = true;
  const feed = $('reels-feed');
  try {
    const q = !reset && reels.length ? '?before=' + reels[reels.length - 1].id : '';
    const { reels: list, more } = await api('/api/reels' + q);
    if (reset) { reels = []; feed.replaceChildren(); }
    reels.push(...list); reelsMore = more;
    list.forEach(r => { const n = reelNode(r); feed.append(n); reelPlay.observe(n); reelLoad.observe(n); });
    if (!reels.length) feed.replaceChildren(h('div', { class: 'reels-empty' }, h('div', {},
      h('p', { text: 'Aucun reel pour l’instant. Sois le premier à publier !' }),
      h('button', { class: 'btn-small primary', text: 'Publier un reel', onclick: addReel }))));
  } catch (ex) { toast(ex.message); }
  reelsLoading = false;
}
function syncMute() {
  document.querySelectorAll('#pane-reels .rl-mute').forEach(b => b.replaceChildren(ic(reelMuted ? 'volx' : 'vol', 18)));
  document.querySelectorAll('#pane-reels video').forEach(v => { v.muted = reelMuted; });
}
function burst(el, e) {
  const b = el.getBoundingClientRect();
  const n = h('div', { class: 'burst', style: `left:${e.clientX - b.left}px;top:${e.clientY - b.top}px` }, ic('heart', 96));
  el.append(n); setTimeout(() => n.remove(), 800);
}
function reelNode(r) {
  const v = h('video', { loop: true, playsinline: true, preload: 'auto', disablepictureinpicture: true, 'x-webkit-airplay': 'deny' }); v.dataset.src = mu(r.media); v.muted = reelMuted;
  const likeBtn = h('button', { 'aria-label': 'J’aime' });
  const paintLike = () => { likeBtn.className = r.liked ? 'liked' : ''; likeBtn.replaceChildren(ic('heart'), h('span', { text: r.likes || '' })); };
  paintLike();
  // on change tout de suite à l'écran, puis le serveur confirme (et on revient en arrière en cas d'erreur)
  let chain = Promise.resolve();
  const setLike = want => {
    if (r.liked === want) return;
    const before = { liked: r.liked, likes: r.likes };
    r.liked = want; r.likes = Math.max(0, r.likes + (want ? 1 : -1)); paintLike();
    if (want) toast(`❤️ Tu as aimé le reel de ${r.user.id === me.id ? 'toi' : '@' + r.user.username}`);
    chain = chain.then(() => api('/api/reels/like', { id: r.id, like: want }))
      .then(d => { r.liked = d.liked; r.likes = d.likes; paintLike(); })
      .catch(ex => { r.liked = before.liked; r.likes = before.likes; paintLike(); toast(ex.message); });
  };
  likeBtn.onclick = e => { e.stopPropagation(); buzz('like'); setLike(!r.liked); };
  const el = h('div', { class: 'reel' }, v,
    h('div', { class: 'rl-play' }, h('span', {}, ic('play', 30))));
  let tapT;
  el.addEventListener('click', e => {
    if (e.target.closest('button,.rl-user')) return;
    if (tapT) { clearTimeout(tapT); tapT = null; burst(el, e); setLike(true); return; }
    tapT = setTimeout(() => { tapT = null; if (v.paused) { v.play().catch(() => {}); el.classList.remove('paused'); } else { v.pause(); el.classList.add('paused'); } }, 250);
  });
  const mute = h('button', { class: 'rl-mute', 'aria-label': 'Son', onclick: e => { e.stopPropagation(); reelMuted = !reelMuted; syncMute(); } }, ic(reelMuted ? 'volx' : 'vol', 18));
  const cmBtn = h('button', { 'aria-label': 'Commentaires' });
  const paintCm = () => cmBtn.replaceChildren(ic('comment'), h('span', { text: r.comments || '' }));
  paintCm();
  cmBtn.onclick = e => { e.stopPropagation(); openComments('reel', r.id, n => { r.comments = n; paintCm(); }); };
  const act = h('div', { class: 'rl-act' }, likeBtn, cmBtn);
  if (r.user.id === me.id) act.append(h('button', { 'aria-label': 'Supprimer', onclick: async e => {
    e.stopPropagation();
    if (!await confirmModal('Supprimer ce reel ?', 'Il disparaîtra pour tout le monde.', 'Supprimer', true)) return;
    try { await api('/api/reels/delete', { id: r.id }); reels = reels.filter(x => x.id !== r.id); reelPlay.unobserve(el); reelLoad.unobserve(el); el.remove(); if (!reels.length) loadReels(true); } catch (ex) { toast(ex.message); }
  } }, ic('trash'), h('span', { text: '' })));
  el.append(mute,
    h('div', { class: 'rl-info' },
      h('div', { class: 'rl-user', role: 'button', tabindex: '0', onclick: () => openProfile(r.user.username, 'reels', r.user), onkeydown: ev => { if (ev.key === 'Enter') ev.currentTarget.click(); } }, avatar(r.user, 36, false), h('span', { text: r.user.name })),
      r.caption ? h('div', { class: 'rl-cap' }, ...rich(r.caption)) : null),
    act);
  return el;
}
function addReel() {
  pickMedia({ title: 'Nouveau reel', videoOnly: true, maxSec: 180, cap: 200,
    publish: (media, caption) => api('/api/reels', { media, caption }),
    done: () => { toast('Reel publié'); loadReels(true); } });
}

window.Clik = { h, ic, api, toast, avatar, mu, uploadMedia, prepareImage, prepareVideo, quality, renderFrame, layerEl, placeLayer, BGS, ICONSET, imageSize, videoType };
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault()));
document.addEventListener('touchmove', e => { if (e.scale && e.scale !== 1) e.preventDefault(); }, { passive: false });

/* ================= GESTES : glisser entre les pages, caméra des stories, retour ================= */
(function () {
  const ORDER = ['messages', 'discover', 'reels', 'me'];
  const blocked = el => el.closest('.tabbar,input,textarea,select,.stories,#stories,.rec-bar,.seg,[data-noswipe],.cm-sheet,.lightbox,.studio,.story,.pview');
  const overlayOpen = () => !!document.querySelector('.pg, .studio, .cm-sheet') || ['story', 'pview', 'call', 'incoming', 'lightbox', 'modal'].some(i => $(i) && !$(i).hidden);
  let g = null, noanimT = 0, peekAt = 0, lockUntil = 0;
  const root = document.getElementById('app');
  const pageEl = t => document.querySelector((t === 'messages' || t === 'discover') ? '.side' : '.main');
  function startPeek(dir) {                                       // copie figée de la page actuelle + vraie page voisine à côté
    const from = tab, to = ORDER[g.cur + dir], curEl = pageEl(from);
    const wrap = document.createElement('div'); wrap.className = 'app peek-app';
    wrap.dataset.tab = app().dataset.tab; wrap.dataset.view = app().dataset.view; wrap.setAttribute('aria-hidden', 'true');
    const clone = curEl.cloneNode(true);
    clone.querySelectorAll('video,audio,iframe').forEach(n => n.remove());
    clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); clone.removeAttribute('id');
    wrap.append(clone); document.body.append(wrap);
    clearTimeout(noanimT); peekAt = Date.now();
    app().classList.add('noanim');
    setTab(to);
    const el = pageEl(to); el.style.transition = 'none'; el.style.willChange = 'transform';
    el.style.transform = `translate3d(${dir * innerWidth}px,0,0)`;
    g.peek = { wrap, from, to, el, dir, x: 0 };
  }
  const detailBack = () => {
    if (app().dataset.view !== 'detail') return null;
    if (!$('pane-chat').hidden) return $('back');
    return document.querySelector('#pane-profile .icon-btn.back');
  };
  const sweep = () => {                                           // sécurité : rien ne doit rester coincé après un glissement
    const w = document.querySelector('.peek-app');
    if (w && !g && Date.now() - peekAt > 700) {
      w.remove(); clearTimeout(noanimT); app().classList.remove('noanim');
      document.querySelectorAll('.side,.main').forEach(n => { n.style.transition = ''; n.style.transform = ''; n.style.willChange = ''; });
    }
    document.querySelectorAll('.swipe-cam').forEach(n => { if (!g) n.remove(); });
  };
  setInterval(sweep, 400);
  root.addEventListener('touchstart', e => {
    sweep();
    if (Date.now() < lockUntil) { g = null; return; }
    if (e.touches.length > 1 && g) { root.dispatchEvent(new Event('touchcancel')); return; }
    if (isDesktop() || e.touches.length !== 1 || overlayOpen() || blocked(e.target) || document.querySelector('.peek-app')) { g = null; return; }
    const t = e.touches[0];
    g = { x: t.clientX, y: t.clientY, dx: 0, mode: '', el: null, t: Date.now() };
  }, { passive: true });
  root.addEventListener('touchmove', e => {
    if (!g) return;
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.mode) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.4) {
        const back = detailBack();
        g.mode = back && dx > 0 ? 'back' : 'tab';
        if (g.mode === 'back') { g.el = $('pane-chat').hidden ? $('pane-profile') : $('pane-chat'); g.el.style.transition = 'none'; }
      } else { g = null; return; }
    }
    g.dx = dx;
    if (g.mode === 'back' && g.el) g.el.style.transform = `translateX(${Math.max(0, dx)}px)`;
    if (g.mode === 'tab') {
      const W = innerWidth;
      if (!g.init) {
        g.init = true; g.cur = ORDER.indexOf(tab === 'settings' ? 'me' : tab);
        const detail = app().dataset.view === 'detail', dir = dx < 0 ? 1 : -1;
        if (!detail && g.cur === 0 && dx > 0) {                       // zone caméra derrière la page
          g.el = pageEl(tab); if (g.el) g.el.style.transition = 'none';
          g.cam = h('div', { class: 'swipe-cam' }, h('i', {}, ic('camera', 34)), h('b', { text: 'Story' }));
          document.body.append(g.cam);
        } else if (!detail && ORDER[g.cur + dir]) { g.slide = dir; g.el = pageEl(tab); if (g.el) { g.el.style.transition = 'none'; g.el.style.willChange = 'transform'; } }   // la page suit le doigt, puis la voisine glisse
        else { g.el = detail ? ($('pane-chat').hidden ? $('pane-profile') : $('pane-chat')) : pageEl(tab); if (g.el) g.el.style.transition = 'none'; }
      }
      if (g.peek) {
        const d = g.peek.dir, x = d > 0 ? Math.min(0, dx) : Math.max(0, dx);   // on ne peut aller que vers la page voisine
        g.peek.x = x;
        g.peek.wrap.style.transform = `translate3d(${x}px,0,0)`;
        g.peek.el.style.transform = `translate3d(${d * W + x}px,0,0)`;
        g.peek.wrap.style.setProperty('--sh', String(Math.min(1, Math.abs(x) / W)));
      } else {
        const edge = !g.cam && !g.slide;
        let x = edge ? dx * .25 : dx;
        if (g.slide) { x = g.slide > 0 ? Math.min(0, dx) : Math.max(0, dx); window.__tbPlace && window.__tbPlace(g.cur + g.slide * Math.min(1, Math.abs(x) / innerWidth * 1.6), false); }
        if (g.el) g.el.style.transform = `translate3d(${x}px,0,0)`;
        if (g.cam) { g.cam.style.opacity = String(Math.min(1, Math.max(0, dx) / 160)); g.cam.firstChild.style.transform = `scale(${.6 + Math.min(.5, Math.max(0, dx) / W)})`; if (g.el) g.el.style.transform = `translate3d(${Math.max(0, dx)}px,0,0)`; }
      }
    }
  }, { passive: true });
  const end = () => {
    if (!g || !g.mode) { g = null; return; }
    const this_g = g, { dx, mode, el } = g, fast = Math.abs(dx) / Math.max(1, Date.now() - g.t) > .5; g = null;
    if (mode === 'back' && el) {
      el.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
      if (dx > 90 || (fast && dx > 40)) {
        el.style.transform = 'translateX(100%)';
        setTimeout(() => { const b = detailBack(); app().classList.add('noanim'); el.style.transition = ''; el.style.transform = ''; b && b.click(); setTimeout(() => app().classList.remove('noanim'), 60); }, 200);
      } else { el.style.transform = ''; setTimeout(() => { el.style.transition = ''; }, 230); }
      return;
    }
    if (mode !== 'tab') return;
    const gg = this_g, W = innerWidth, pk = gg.peek, cam = gg.cam, pg = gg.el;
    const commit = Math.abs(dx) >= 70 || (fast && Math.abs(dx) > 35);
    if (gg.slide && pg) {
      const dir = gg.slide, ok = commit && (dir > 0 ? dx < 0 : dx > 0), to = ORDER[gg.cur + dir];
      if (!ok) { window.__tbPlace && window.__tbPlace(gg.cur, true); pg.style.transition = 'transform .25s cubic-bezier(.16,1,.3,1)'; pg.style.transform = ''; setTimeout(() => { pg.style.transition = ''; pg.style.willChange = ''; }, 270); return; }
      lockUntil = Date.now() + 300; window.__tbPlace && window.__tbPlace(gg.cur + dir, true);
      pg.style.transition = 'transform .16s cubic-bezier(.4,0,1,1)'; pg.style.transform = `translate3d(${-dir * W}px,0,0)`;
      setTimeout(() => {
        pg.style.transition = 'none'; pg.style.willChange = ''; pg.style.transform = '';
        app().classList.add('noanim'); clearTimeout(noanimT);
        setTab(to);
        const el2 = pageEl(to);
        if (el2 && el2.animate) el2.animate([{ transform: `translate3d(${dir * W * .35}px,0,0)`, opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.16,1,.3,1)' });
        noanimT = setTimeout(() => { app().classList.remove('noanim'); pg.style.transition = ''; }, 260);
      }, 150);
      return;
    }
    if (pk) {
      const ok = commit && (pk.dir > 0 ? dx < 0 : dx > 0), T = 'transform .32s cubic-bezier(.16,1,.3,1)';
      pk.wrap.style.transition = T; pk.el.style.transition = T;
      pk.wrap.style.transform = `translate3d(${ok ? -pk.dir * W : 0}px,0,0)`;
      pk.el.style.transform = `translate3d(${ok ? 0 : pk.dir * W}px,0,0)`;
      setTimeout(() => {
        if (!ok) setTab(pk.from);                                   // retour : on remet la page d'origine
        pk.el.style.transition = ''; pk.el.style.transform = ''; pk.el.style.willChange = '';
        pk.wrap.remove();
        clearTimeout(noanimT); noanimT = setTimeout(() => app().classList.remove('noanim'), 80);
      }, 330);
      return;
    }
    const reset = () => { if (pg) { pg.style.transition = ''; pg.style.transform = ''; pg.style.opacity = ''; } if (cam) cam.remove(); };
    const wantsCam = cam && dx > 0 && gg.cur === 0;
    if (wantsCam && commit) {
      pg.style.transition = 'transform .24s cubic-bezier(.4,0,1,1)'; pg.style.transform = `translate3d(${W}px,0,0)`; cam.style.opacity = '1';
      setTimeout(() => { addStory(); setTimeout(reset, 340); }, 220);
      return;
    }
    if (pg) { pg.style.transition = 'transform .3s cubic-bezier(.16,1,.3,1)'; pg.style.transform = ''; }
    if (cam) { cam.style.transition = 'opacity .2s'; cam.style.opacity = '0'; }
    setTimeout(reset, 320);
  };
  root.addEventListener('touchend', end, { passive: true });
  root.addEventListener('touchcancel', () => { const q = g; g = null; if (!q) return; if (q.el) { q.el.style.transform = ''; q.el.style.transition = ''; } if (q.cam) q.cam.remove(); if (q.peek) { setTab(q.peek.from); q.peek.el.style.transform = ''; q.peek.wrap.remove(); clearTimeout(noanimT); app().classList.remove('noanim'); } }, { passive: true });
})();

const VERSION = '2026.12.23-15';
// la bande du haut (heure, batterie) prend la couleur de la barre qui est juste dessous, partout dans l'app
(function () {
  const meta = document.querySelector('meta[name="theme-color"]');
  const parse = c => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const sample = () => {
    const w = innerWidth;
    for (const x of [w / 2, w * .15, w * .85]) {
      let el = document.elementFromPoint(x, 3);
      while (el && el !== document.documentElement) {
        const cs = getComputedStyle(el); const c = parse(cs.backgroundColor);
        if (c && c.a > .9) return c;
        const g = /rgba?\([^)]*\)/.exec(cs.backgroundImage || ''); if (g) { const gc = parse(g[0]); if (gc && gc.a > .9) return gc; }
        el = el.parentElement;
      }
    }
    return parse(getComputedStyle(document.body).backgroundColor);
  };
  let t;
  const sync = () => {
    let c = sample(); if (!c) return;
    const modal = document.getElementById('modal');
    if (modal && !modal.hidden) { const k = .55; c = { r: c.r * (1 - k) + 11 * k, g: c.g * (1 - k) + 11 * k, b: c.b * (1 - k) + 15 * k }; }
    glide(c);
  };
  // la couleur du haut glisse en douceur vers la nouvelle (au lieu de sauter)
  let cur = null, raf = 0, target = null;
  const hexOf = c => '#' + [c.r, c.g, c.b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const paintC = c => { const hex = hexOf(c); if (meta && meta.content !== hex) meta.setAttribute('content', hex); document.documentElement.style.backgroundColor = hex; };
  const glide = c => {
    if (target && Math.abs(target.r - c.r) + Math.abs(target.g - c.g) + Math.abs(target.b - c.b) < 3) return;
    target = { r: c.r, g: c.g, b: c.b };
    if (!cur) { cur = { ...target }; paintC(cur); return; }
    cancelAnimationFrame(raf);
    const from = { ...cur }, t0 = performance.now(), D = 300;
    const step = now => {
      const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      cur = { r: from.r + (target.r - from.r) * e, g: from.g + (target.g - from.g) * e, b: from.b + (target.b - from.b) * e };
      paintC(cur);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  window.__syncTheme = () => { clearTimeout(t); sync(); };
  const later = () => { clearTimeout(t); t = setTimeout(sync, 90); };
  new MutationObserver(later).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-view', 'data-tab', 'data-mode'] });
  new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-mode', 'class'] });
  addEventListener('resize', later); addEventListener('orientationchange', later); document.addEventListener('transitionend', later);
  setTimeout(sync, 300); setInterval(sync, 2500);
})();
(function () {
  const vv = window.visualViewport; if (!vv) return;
  const fit = () => {
    const open = vv.height < innerHeight - 90;
    const s = document.body.style;
    document.documentElement.classList.toggle('kb', open);
    if (open) { s.top = vv.offsetTop + 'px'; s.height = vv.height + 'px'; s.bottom = 'auto'; scrollTo(0, 0); }
    else { s.top = ''; s.height = ''; s.bottom = ''; }
  };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
})();
if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    reg.update().catch(() => {});
  }).catch(() => {}));
  // une nouvelle version vient d'être installée : on recharge une seule fois
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { try { if (sessionStorage.getItem('clik-reloaded') === VERSION) return; sessionStorage.setItem('clik-reloaded', VERSION); } catch {} location.reload(); } had = true; });
}
async function checkUpdate() {
  try {
    const txt = await (await fetch('/sw.js', { cache: 'no-store' })).text();
    const remote = (txt.match(/VERSION = '([^']+)'/) || [])[1];
    if (remote && remote !== VERSION) {
      toast('Mise à jour en cours…');
      const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update();
      try { for (const k of await caches.keys()) await caches.delete(k); } catch {}
      setTimeout(() => location.reload(), 600);
    } else toast('Clik est à jour ✓');
  } catch { toast('Réseau indisponible.'); }
}
setTimeout(() => { loadStudio().catch(() => {}); if (me) prefetchProfile(me.username); }, 4000);

/* molette partout (PC) : si rien sous le curseur ne peut défiler, c'est la page visible qui défile */
addEventListener('wheel', e => {
  if (e.ctrlKey || e.defaultPrevented || !e.deltaY) return;
  const down = e.deltaY > 0, can = el => { const o = getComputedStyle(el).overflowY; if (o !== 'auto' && o !== 'scroll') return false; return down ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0; };
  for (let n = e.target; n && n !== document.documentElement; n = n.parentElement) if (n.scrollHeight > n.clientHeight && can(n)) return;   // le navigateur s'en occupe
  if (e.target.closest && e.target.closest('.reels-feed,.cam,.story-view')) return;
  const vis = el => el && el.offsetParent !== null && el.scrollHeight > el.clientHeight && can(el);
  const pgs = [...document.querySelectorAll('.pg .pg-body')].reverse(), modal = document.querySelector('.modal-card');
  const t = [modal, ...document.querySelectorAll('.gmsgs'), ...pgs, ...document.querySelectorAll('.pane:not([hidden])'), ...document.querySelectorAll('.msgs')].find(vis);
  if (t) { t.scrollTop += e.deltaY; e.preventDefault(); }
}, { passive: false });

boot();
})();

;(function () { try { const K = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Keyboard; if (K && K.setAccessoryBarVisible) K.setAccessoryBarVisible({ isVisible: false }); } catch {} })();
