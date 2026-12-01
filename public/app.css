/* Clik — client */
(() => {
const $ = id => document.getElementById(id);
const PALETTE = ['#2438ff', '#0b0b0f', '#ff3b30', '#14a660', '#ff8a00', '#7a5cff', '#00a3c4', '#d6337a'];

/* ---------- petits outils ---------- */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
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
const svg = (inner, cls = '') => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); if (cls) s.setAttribute('class', cls);
  s.innerHTML = inner; return s; // contenu fixe, jamais de données utilisateur
};
const ICON = {
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10 5-3v10l-5-3z"/>',
};
function colorFor(username) {
  let n = 0; for (const ch of username) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[n % PALETTE.length];
}
function initials(name) {
  return name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
}
function avatar(user, size = 46, withStatus = true) {
  const el = h('div', { class: 'av' + (withStatus && online.has(user.id) ? ' online' : ''), style: `--s:${size}px;background:${colorFor(user.username)}`, 'data-uid': user.id },
    initials(user.name), withStatus ? h('span', { class: 'on' }) : null);
  return el;
}
const fmtTime = ts => new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
function fmtShort(ts) {
  const d = new Date(ts), t = new Date();
  if (d.toDateString() === t.toDateString()) return fmtTime(ts);
  const y = new Date(t); y.setDate(t.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Hier';
  if (t - d < 6 * 864e5) return d.toLocaleDateString('fr-FR', { weekday: 'short' });
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
function fmtDay(ts) {
  const d = new Date(ts), t = new Date();
  if (d.toDateString() === t.toDateString()) return 'Aujourd’hui';
  const y = new Date(t); y.setDate(t.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}
const fmtDur = s => s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 3600)} h ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`;
function callText(m, mine) {
  let c; try { c = JSON.parse(m.body); } catch { c = {}; }
  const kind = c.kind === 'video' ? 'vidéo' : 'audio';
  if (c.status === 'done') return { text: `Appel ${kind} · ${fmtDur(c.dur)}`, missed: false, kind: c.kind };
  if (c.status === 'declined') return { text: mine ? `Appel ${kind} refusé` : `Appel ${kind} refusé`, missed: !mine, kind: c.kind };
  if (c.status === 'cancelled') return { text: mine ? `Appel ${kind} annulé` : `Appel ${kind} manqué`, missed: !mine, kind: c.kind };
  return { text: mine ? `Appel ${kind} sans réponse` : `Appel ${kind} manqué`, missed: !mine, kind: c.kind };
}
async function api(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Erreur réseau.'), data, { status: res.status });
  return data;
}
let toastT;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2800);
}

/* ---------- état ---------- */
let me = null, socket = null, active = null;
const online = new Set();
const convos = new Map();   // id -> { user, last, unread }
const threads = new Map();  // id -> [messages]

/* ================= AUTH ================= */
let mode = 'login';
function setMode(m) {
  mode = m;
  document.querySelector('.tabs').dataset.mode = m;
  $('tab-login').setAttribute('aria-selected', m === 'login');
  $('tab-signup').setAttribute('aria-selected', m === 'signup');
  $('f-name').hidden = m !== 'signup';
  $('pw-hint').hidden = m !== 'signup';
  $('in-password').autocomplete = m === 'signup' ? 'new-password' : 'current-password';
  $('auth-submit').firstElementChild.textContent = m === 'signup' ? 'Créer mon compte' : 'Se connecter';
  $('auth-error').hidden = true;
  document.querySelectorAll('.auth-form input').forEach(i => i.removeAttribute('aria-invalid'));
  (m === 'signup' ? $('in-name') : $('in-username')).focus();
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
$('pw-toggle').onclick = () => {
  const i = $('in-password'), show = i.type === 'password';
  i.type = show ? 'text' : 'password';
  $('pw-toggle').textContent = show ? 'Cacher' : 'Voir';
};
$('in-username').addEventListener('input', e => { e.target.value = e.target.value.replace(/[^a-zA-Z0-9._]/g, '').toLowerCase(); });

$('auth-form').onsubmit = async e => {
  e.preventDefault();
  const btn = $('auth-submit'), err = $('auth-error');
  if (btn.getAttribute('aria-busy') === 'true') return;
  document.querySelectorAll('.auth-form input').forEach(i => i.removeAttribute('aria-invalid'));
  err.hidden = true; btn.setAttribute('aria-busy', 'true');
  try {
    const body = { username: $('in-username').value, password: $('in-password').value };
    if (mode === 'signup') body.name = $('in-name').value;
    const { user } = await api(mode === 'signup' ? '/api/signup' : '/api/login', body);
    enter(user);
  } catch (ex) {
    err.textContent = ex.message; err.hidden = false;
    const f = ex.field ? $('in-' + ex.field) : null;
    if (f) { f.setAttribute('aria-invalid', 'true'); f.focus(); }
    const form = $('auth-form'); form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
  } finally { btn.removeAttribute('aria-busy'); }
};

/* ================= ENTRÉE ================= */
async function boot() {
  try { const { user } = await api('/api/me'); enter(user); }
  catch { $('auth').hidden = false; setMode('login'); }
}
async function enter(user) {
  me = user;
  $('auth').hidden = true; $('app').hidden = false;
  $('me-btn').replaceChildren(avatar(me, 36, false));
  $('me-name').textContent = me.name; $('me-user').textContent = '@' + me.username;
  connect();
  await loadConvos();
  if (matchMedia('(min-width:821px)').matches && convos.size) openChat([...convos.values()][0].user.id);
}

$('me-btn').onclick = e => {
  e.stopPropagation();
  const m = $('me-menu'); m.hidden = !m.hidden; $('me-btn').setAttribute('aria-expanded', !m.hidden);
};
document.addEventListener('click', e => { if (!$('me-menu').contains(e.target)) $('me-menu').hidden = true; });
$('logout').onclick = async () => { try { await api('/api/logout', {}); } catch {} location.reload(); };

/* ================= TEMPS RÉEL ================= */
// connexion temps réel (WebSocket) avec reconnexion automatique
function createSocket() {
  const handlers = {}, acks = new Map(), queue = [];
  let ws, seq = 0, retry = 0, pingT;
  function open() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => {
      retry = 0; queue.splice(0).forEach(s => ws.send(s));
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
    if (active === by) renderReceipt();
  });
  socket.on('typing', ({ from }) => showTyping(from));
  socket.on('call:incoming', onIncoming);
  socket.on('call:accepted', onAccepted);
  socket.on('call:taken', ({ callId }) => { if (call && call.id === callId && call.state === 'ringing-in') closeCall(); });
  socket.on('call:ended', onEnded);
  socket.on('rtc:signal', onSignal);
}

function refreshPresence() {
  document.querySelectorAll('.av[data-uid]').forEach(el => el.classList.toggle('online', online.has(+el.dataset.uid)));
  if (active) renderPeerStatus();
}

/* ================= CONVERSATIONS ================= */
async function loadConvos() {
  const { conversations } = await api('/api/conversations');
  convos.clear();
  conversations.forEach(c => convos.set(c.user.id, c));
  renderList();
}
function sortedConvos() { return [...convos.values()].sort((a, b) => (b.last?.id || 0) - (a.last?.id || 0)); }
function updateTitle() {
  const n = [...convos.values()].reduce((s, c) => s + (c.unread || 0), 0);
  document.title = n ? `(${n}) Clik` : 'Clik';
}

function previewOf(c) {
  const m = c.last; if (!m) return 'Nouvelle discussion';
  if (m.kind === 'call') return callText(m, m.sender === me.id).text;
  return (m.sender === me.id ? 'Toi : ' : '') + m.body;
}

let searchTerm = '', searchSeq = 0;
function renderList(results) {
  const list = $('list');
  if (results) {
    $('side-label').textContent = 'Résultats';
    list.replaceChildren(...(results.length ? results.map(u => h('button', { class: 'row', onclick: () => { clearSearch(); openChat(u.id, u); } },
      avatar(u),
      h('div', { class: 'row-main' }, h('div', { class: 'row-name', text: u.name }), h('div', { class: 'row-sub', text: '@' + u.username }))))
      : [h('p', { class: 'empty-list', text: `Personne avec le pseudo « ${searchTerm} ».` })]));
    return;
  }
  $('side-label').textContent = 'Discussions';
  const items = sortedConvos();
  list.replaceChildren(...(items.length ? items.map(c => h('button', { class: 'row', 'aria-current': String(active === c.user.id), onclick: () => openChat(c.user.id) },
    avatar(c.user),
    h('div', { class: 'row-main' },
      h('div', { class: 'row-top' }, h('span', { class: 'row-name', text: c.user.name }), c.last ? h('span', { class: 'row-time', text: fmtShort(c.last.created) }) : null),
      h('div', { class: 'row-sub' + (c.unread ? ' strong' : ''), text: previewOf(c) })),
    c.unread ? h('span', { class: 'badge', text: c.unread > 99 ? '99+' : c.unread }) : null))
    : [h('p', { class: 'empty-list', text: 'Aucune discussion pour l’instant. Cherche le pseudo d’un pote pour lui écrire.' })]));
  updateTitle();
}

$('search').addEventListener('input', async e => {
  searchTerm = e.target.value.trim().replace(/^@/, '');
  if (!searchTerm) return renderList();
  const seq = ++searchSeq;
  try {
    const { users } = await api('/api/users?q=' + encodeURIComponent(searchTerm));
    if (seq === searchSeq) renderList(users);
  } catch {}
});
function clearSearch() { $('search').value = ''; searchTerm = ''; renderList(); }

/* ================= DISCUSSION ================= */
async function openChat(id, userHint) {
  active = id;
  const c = convos.get(id);
  const user = c?.user || userHint;
  $('chat-empty').hidden = true; $('chat-main').hidden = false;
  $('app').dataset.view = 'chat';
  if (user) renderPeer(user);
  $('msgs').replaceChildren();
  renderList();
  try {
    const data = await api('/api/messages/' + id);
    if (active !== id) return;
    threads.set(id, data.messages);
    if (!convos.has(id)) convos.set(id, { user: data.user, last: null, unread: 0 });
    convos.get(id).unread = 0;
    renderPeer(data.user); renderThread(); renderList();
  } catch (ex) { toast(ex.message); }
  if (matchMedia('(min-width:821px)').matches) $('text').focus();
}
$('back').onclick = () => { $('app').dataset.view = 'list'; active = null; renderList(); };

function renderPeer(user) {
  $('peer').replaceChildren(avatar(user, 40), h('div', { style: 'min-width:0' }, h('b', { text: user.name }), h('span', { class: 'mono', id: 'peer-status' })));
  renderPeerStatus();
}
function renderPeerStatus() {
  const s = $('peer-status'); if (!s) return;
  const user = convos.get(active)?.user; if (!user) return;
  const on = online.has(active);
  s.textContent = on ? '● en ligne' : '@' + user.username;
  s.classList.toggle('live', on);
}

function messageNodes(m, prev) {
  const nodes = [];
  if (!prev || new Date(prev.created).toDateString() !== new Date(m.created).toDateString()) nodes.push(h('div', { class: 'day', text: fmtDay(m.created) }));
  const mine = m.sender === me.id;
  if (m.kind === 'call') {
    const c = callText(m, mine);
    nodes.push(h('div', { class: 'callmsg' + (c.missed ? ' missed' : '') }, svg(ICON[c.kind === 'video' ? 'video' : 'phone']), h('span', { text: c.text }), h('time', { text: fmtTime(m.created) })));
    return nodes;
  }
  const gap = prev && prev.kind !== 'call' && prev.sender !== m.sender;
  const b = h('div', { class: `bubble ${mine ? 'me' : 'them'}${gap ? ' gap' : ''}${m.pending ? ' pending' : ''}`, title: fmtTime(m.created), text: m.body, 'data-id': m.id });
  nodes.push(b);
  return nodes;
}
function renderThread() {
  const list = threads.get(active) || [];
  const box = $('msgs');
  const frag = [];
  list.forEach((m, i) => frag.push(...messageNodes(m, list[i - 1])));
  box.replaceChildren(...frag);
  renderReceipt();
  box.scrollTop = box.scrollHeight;
}
// heure + « Lu » sous le dernier message du groupe
function renderReceipt() {
  const box = $('msgs');
  box.querySelectorAll('.meta').forEach(n => n.remove());
  const list = threads.get(active) || [];
  const last = list[list.length - 1];
  if (!last || last.kind === 'call') return;
  const mine = last.sender === me.id;
  const txt = fmtTime(last.created) + (mine ? (last.pending ? ' · envoi…' : last.read ? ' · Lu' : ' · Envoyé') : '');
  const typing = box.querySelector('.typing');
  const meta = h('div', { class: 'meta ' + (mine ? 'me' : 'them'), text: txt });
  typing ? box.insertBefore(meta, typing) : box.append(meta);
}
function appendMessage(m) {
  const list = threads.get(active) || [];
  const box = $('msgs');
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
  box.querySelector('.typing')?.remove();
  messageNodes(m, list[list.length - 2]).forEach(n => box.append(n));
  renderReceipt();
  if (nearBottom || m.sender === me.id) box.scrollTop = box.scrollHeight;
}

function onMessage(m) {
  const mine = m.sender === me.id;
  const pid = mine ? m.recipient : m.sender;
  const other = mine ? m.to : m.from;
  const clean = { id: m.id, sender: m.sender, recipient: m.recipient, kind: m.kind, body: m.body, created: m.created, read: m.read };
  if (!convos.has(pid)) convos.set(pid, { user: other, last: null, unread: 0 });
  const c = convos.get(pid);
  c.last = clean;
  if (threads.has(pid)) {
    const list = threads.get(pid);
    const pendingIdx = mine && m.kind === 'text' ? list.findIndex(x => x.pending && x.body === m.body) : -1;
    if (pendingIdx >= 0) {
      list[pendingIdx] = clean;
      if (active === pid) { const el = $('msgs').querySelector(`.bubble.pending[data-id="${list[pendingIdx].tmp || ''}"]`) || $('msgs').querySelector('.bubble.pending'); if (el) { el.classList.remove('pending'); el.dataset.id = m.id; } renderReceipt(); }
    } else if (!list.some(x => x.id === m.id)) {
      list.push(clean);
      if (active === pid) appendMessage(clean);
    }
  }
  if (active === pid && !document.hidden) { if (!mine) socket.emit('msg:read', { from: pid }); }
  else if (!mine) { c.unread = (c.unread || 0) + 1; if (m.kind === 'text') ping(); }
  if (!searchTerm) renderList();
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && active && convos.get(active)?.unread) { convos.get(active).unread = 0; socket.emit('msg:read', { from: active }); renderList(); }
});

/* envoi */
const text = $('text');
text.addEventListener('input', () => {
  $('send').disabled = !text.value.trim();
  const n = Date.now();
  if (active && n - (text._t || 0) > 2000) { text._t = n; socket.emit('typing', { to: active }); }
});
$('composer').onsubmit = e => {
  e.preventDefault();
  const body = text.value.trim();
  if (!body || !active) return;
  const tmp = 'tmp' + Date.now();
  const m = { id: tmp, tmp, sender: me.id, recipient: active, kind: 'text', body, created: Date.now(), read: 0, pending: true };
  (threads.get(active) || threads.set(active, []).get(active)).push(m);
  appendMessage(m);
  text.value = ''; $('send').disabled = true;
  const to = active;
  socket.emit('msg:send', { to, body }, res => {
    if (res?.error) {
      toast(res.error);
      const list = threads.get(to); const i = list.indexOf(m); if (i >= 0) list.splice(i, 1);
      if (active === to) renderThread();
    }
  });
};

/* indicateur « écrit… » */
const typingTimers = new Map();
function showTyping(from) {
  if (active !== from) return;
  const box = $('msgs');
  if (!box.querySelector('.typing')) {
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
    box.append(h('div', { class: 'typing' }, h('i'), h('i'), h('i')));
    if (nearBottom) box.scrollTop = box.scrollHeight;
  }
  clearTimeout(typingTimers.get(from));
  typingTimers.set(from, setTimeout(() => box.querySelector('.typing')?.remove(), 3500));
}

/* ================= SONS ================= */
let actx;
function audio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch {} return actx; }
function tone(freqs, dur, vol = .06, when = 0) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + when, g = a.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.linearRampToValueAtTime(0, t + dur);
  g.connect(a.destination);
  freqs.forEach(f => { const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + dur + .02); });
}
function ping() { tone([880], .12, .04); tone([1320], .14, .03, .09); }
let ringT;
function startRing(incoming) {
  stopRing();
  const pattern = incoming ? () => { tone([660, 880], .35); tone([660, 880], .35, .06, .45); } : () => tone([440, 480], 1.2, .035);
  pattern(); ringT = setInterval(pattern, incoming ? 2000 : 3000);
}
function stopRing() { clearInterval(ringT); ringT = null; }

/* ================= APPELS (WebRTC) ================= */
let call = null, iceConfig = null;
async function getIce() {
  if (!iceConfig) { try { iceConfig = await api('/api/config'); } catch { iceConfig = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }; } }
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

async function startCall(kind) {
  if (call || !active) return;
  const user = convos.get(active)?.user; if (!user) return;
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
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification('Clik', { body: `${from.name} t’appelle`, icon: '/icon.svg' }); } catch {}
  }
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
  await createPeer(false);
  socket.emit('call:accept', { callId: call.id });
};

async function onAccepted({ callId }) {
  if (!call || call.id !== callId) return;
  stopRing();
  call.state = 'connecting';
  $('call-status').textContent = 'Connexion…';
  await createPeer(true);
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
  if (call) {
    clearInterval(call.timer);
    call.pc?.close();
    call.stream?.getTracks().forEach(t => t.stop());
  }
  call = null;
  $('remote').srcObject = null; $('local').srcObject = null;
  $('call').hidden = true; $('incoming').hidden = true;
  tone([520], .15, .05); tone([390], .2, .05, .14);
}

$('c-mute').onclick = () => {
  if (!call?.stream) return;
  const t = call.stream.getAudioTracks()[0]; if (!t) return;
  t.enabled = !t.enabled; $('c-mute').setAttribute('aria-pressed', String(!t.enabled));
};
$('c-cam').onclick = () => {
  if (!call?.stream) return;
  const t = call.stream.getVideoTracks()[0]; if (!t) return;
  t.enabled = !t.enabled; $('c-cam').setAttribute('aria-pressed', String(!t.enabled));
};
document.addEventListener('keydown', e => { if (e.key === 'Escape' && call && !$('incoming').hidden) $('in-decline').click(); });

/* vignette déplaçable */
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

// demande la permission de notifier au premier clic (pour les appels quand l’onglet est caché)
document.addEventListener('click', () => { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); }, { once: true });

boot();
})();
