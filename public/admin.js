const $ = id => document.getElementById(id);
const api = async (p, body) => { const r = await fetch(p, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || 'Erreur'), { status: r.status }); return d; };
const el = (t, props = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(props)) k === 'text' ? e.textContent = v : k.startsWith('on') ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(Boolean)); return e; };
const date = ms => new Date(ms).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
const VS = { blue: ['Bleu', '#2f6bff'], gold: ['Or', '#f5b301'], pink: ['Rose', '#ff3d8b'], lime: ['Vert', '#6fcf2e'], rainbow: ['Arc-en-ciel', 'linear-gradient(135deg,#ff3d8b,#f5b301,#2f6bff)'] };
const day = (ms) => new Date(ms).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
function chart(title, rows, color) {
  const days = []; for (let i = 13; i >= 0; i--) days.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  const m = Object.fromEntries(rows.map(r => [r.d, r.n])), vals = days.map(d => m[d] || 0), max = Math.max(1, ...vals);
  return el('div', { class: 'card' }, el('b', { text: title }), el('span', { style: 'color:var(--muted);float:right', text: 'total ' + vals.reduce((a, b) => a + b, 0) }),
    el('div', { class: 'chart', style: 'margin-top:10px' }, ...vals.map((v, i) => el('i', { style: `height:${Math.max(3, v / max * 100)}%;background:${color}`, title: `${days[i]} : ${v}` }))),
    el('div', { class: 'row', style: 'justify-content:space-between;color:var(--muted);font-size:12px;margin-top:4px' }, el('span', { text: days[0].slice(5) }), el('span', { text: days[13].slice(5) })));
}
async function stats() {
  const d = await api('/api/admin/stats'), L = { users: 'Comptes', messages: 'Messages', posts: 'Publications', reels: 'Reels', stories: 'Stories', comments: 'Commentaires', follows: 'Abonnements', suspended: 'Suspendus' };
  const all = { ...d.totals, verified: d.verified, activeToday: d.activeToday, reportsOpen: d.reportsOpen }; Object.assign(L, { verified: 'Vérifiés', activeToday: 'Actifs aujourd’hui', reportsOpen: 'Signalements ouverts' });
  $('stats').replaceChildren(...Object.entries(all).map(([k, v]) => el('div', { class: 'card stat' }, el('b', { text: String(v) }), el('span', { text: L[k] }))));
  $('charts').replaceChildren(chart('Inscriptions / jour', d.signups, '#3a49e0'), chart('Messages / jour', d.messagesPerDay, '#e0399b'), chart('Publications / jour', d.postsPerDay, '#2fa36b'));
  const b = $('rb'); b.hidden = !d.reportsOpen; b.textContent = d.reportsOpen;
}
const mediaEl = (kind, media) => { if (!media) return null; const src = '/api/media/' + String(media).split(',')[0].replace(/[^a-f0-9]/g, '').slice(0, 32); return kind === 'reel' ? el('video', { src, muted: '', playsinline: '', preload: 'metadata', controls: '' }) : el('img', { src, loading: 'lazy', alt: '' }); };
async function reports() {
  const { reports } = await api('/api/admin/reports?status=' + $('rstatus').value), open = $('rstatus').value === 'open';
  const act = async (r, action, msg) => { if (msg && !confirm(msg)) return; await api('/api/admin/report-handle', { id: r.id, action }); reports_(); stats(); };
  const reports_ = () => window.__reports();
  $('reports').replaceChildren(...reports.map(r => {
    const what = r.who ? el('div', {}, el('b', { text: '@' + r.who.username }), ' ' + r.who.name, r.who.suspended ? el('span', { class: 'tag bad', text: 'suspendu' }) : null)
      : r.item ? el('div', {}, el('b', { text: '@' + r.item.username }), el('div', { text: (r.item.caption || '').slice(0, 160) })) : el('div', { style: 'color:var(--muted)', text: 'Contenu déjà supprimé.' });
    return el('div', { class: 'card rep' }, r.item ? mediaEl(r.kind, r.item.media) : null,
      el('div', { style: 'flex:1;min-width:200px' }, el('div', {}, el('span', { class: 'tag', text: r.kind }), ' ', el('b', { text: r.reason }), r.note ? ' · ' + r.note : ''), what,
        el('div', { style: 'color:var(--muted);font-size:13px;margin-top:4px', text: 'Signalé par @' + (r.reporter || '?') + ' · ' + day(r.created) + (open ? '' : ' · ' + r.status) })),
      open ? el('div', { class: 'row' },
        el('button', { text: 'Ignorer', onclick: () => act(r, 'dismiss') }),
        r.kind !== 'user' && r.kind !== 'message' ? el('button', { class: 'danger', text: 'Retirer le contenu', onclick: () => act(r, 'remove', 'Retirer ce contenu ?') }) : null,
        el('button', { class: 'danger', text: 'Suspendre le compte', onclick: () => act(r, 'suspend', 'Suspendre ce compte ?') })) : null);
  }));
  if (!reports.length) $('reports').textContent = open ? 'Aucun signalement à traiter 🎉' : 'Rien ici.';
}
window.__reports = reports;
async function logs() {
  const { log } = await api('/api/admin/log');
  $('logb').replaceChildren(...log.map(l => el('tr', {}, el('td', { text: day(l.created) }), el('td', { text: '@' + l.admin_name }), el('td', { text: l.action }), el('td', { text: l.target || '—' }), el('td', { text: l.detail || '' }))));
  if (!log.length) $('logb').replaceChildren(el('tr', {}, el('td', { colspan: '5', text: 'Aucune action pour l’instant.' })));
}
function verifySel(u) {
  const sel = el('select', { title: 'Badge vérifié' }, el('option', { value: '', text: 'Sans badge' }), ...Object.entries(VS).map(([k, [n]]) => el('option', { value: k, text: '✔ ' + n })));
  sel.value = u.verified ? (u.vstyle || '') : '';
  sel.onchange = async () => { await api('/api/admin/verify', { id: u.id, style: sel.value || null }); stats(); };
  return sel;
}
async function users() {
  const { users } = await api('/api/admin/users?q=' + encodeURIComponent($('q').value));
  $('users').replaceChildren(...users.map(u => el('tr', {},
    el('td', {}, el('b', { text: u.name }), el('br'), el('span', { text: '@' + u.username }), ' ', u.is_admin ? el('span', { class: 'tag', text: 'staff' }) : null, u.suspended ? el('span', { class: 'tag bad', text: 'suspendu' }) : null),
    el('td', { text: u.email ? u.email + (u.email_ok ? '' : ' (non confirmé)') : '—' }),
    el('td', { text: date(u.created) + (u.birth_year ? ' · né en ' + u.birth_year : '') }),
    el('td', { text: `${u.posts} publis · ${u.reels} reels · ${u.followers} abonnés · ${u.sent} messages` }),
    el('td', {}, el('div', { class: 'row' },
      verifySel(u),
      el('button', { text: u.suspended ? 'Réactiver' : 'Suspendre', onclick: async () => { if (u.suspended || confirm('Suspendre @' + u.username + ' ?')) { await api('/api/admin/suspend', { id: u.id, on: !u.suspended }); users(); stats(); } } }),
      el('button', { text: u.is_admin ? 'Retirer staff' : 'Rendre staff', onclick: async () => { if (confirm('Changer le rôle de @' + u.username + ' ?')) { await api('/api/admin/role', { id: u.id, on: !u.is_admin }); users(); } } }),
      el('button', { class: 'danger', text: 'Supprimer', onclick: async () => { if (confirm('Supprimer définitivement @' + u.username + ' et toutes ses données ?')) { await api('/api/admin/delete-user', { id: u.id }); users(); stats(); } } }))))));
}
async function content() {
  const { kind, items } = await api('/api/admin/content?kind=' + $('kind').value);
  $('items').replaceChildren(...items.map(i => {
    const src = '/api/media/' + String(i.media).split(',')[0].replace(/[^a-f0-9]/g, '').slice(0, 32);
    const media = kind === 'reels' ? el('video', { src, muted: '', playsinline: '', preload: 'metadata', controls: '' }) : el('img', { src, loading: 'lazy', alt: '' });
    return el('div', { class: 'it' }, media, el('div', { class: 'm' }, el('b', { text: '@' + i.username }), el('span', { text: (i.caption || '').slice(0, 80) }), el('span', { style: 'color:var(--muted)', text: date(i.created) }),
      el('button', { class: 'danger', text: 'Retirer', onclick: async () => { if (confirm('Retirer ce contenu ?')) { await api('/api/admin/remove', { kind, id: i.id }); content(); stats(); } } })));
  }));
  if (!items.length) $('items').textContent = 'Rien pour l’instant.';
}
const tabs = { stats, reports, users, content, ann: () => {}, log: logs };
function show(t) {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  document.querySelectorAll('.sec').forEach(x => x.hidden = x.dataset.s !== t);
  history.replaceState(null, '', '#' + t); tabs[t]();
}
(async () => {
  try { await stats(); } catch { $('deny').hidden = false; return; }
  $('main').hidden = false;
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => show(b.dataset.t));
  $('go').onclick = users; $('q').onkeydown = e => { if (e.key === 'Enter') users(); }; $('kind').onchange = content; $('rstatus').onchange = reports;
  $('anns').onclick = async () => { const t = $('annt').value.trim(); if (!t) return; if (!confirm('Envoyer ce message à tous les utilisateurs ?')) return;
    try { await api('/api/admin/announce', { text: t }); $('annt').value = ''; $('annm').textContent = 'Envoyé ✓'; } catch (e) { $('annm').textContent = e.message; } };
  $('pab').onclick = async () => {
    const f = $('paf').files[0]; if (!f) { $('pam').textContent = 'Choisis un fichier.'; return; }
    $('pam').textContent = 'Envoi…'; $('pab').disabled = true;
    try {
      const up = await fetch('/api/media', { method: 'POST', headers: { 'content-type': f.type }, body: f }).then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Envoi impossible'); return d; });
      const r = await api('/api/admin/post-as', { as: $('pas').value, media: up.id, caption: $('pac').value });
      $('pam').textContent = 'Publié ✓ (' + r.kind + ')'; $('paf').value = ''; $('pac').value = '';
    } catch (e) { $('pam').textContent = e.message; }
    $('pab').disabled = false;
  };
  show(location.hash.slice(1) in tabs ? location.hash.slice(1) : 'stats');
})();
