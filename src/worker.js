import { DurableObject } from 'cloudflare:workers';
import { pushTo, vapid } from './push.js';

const SESSION_DAYS = 30;
const PBKDF2_ITER = 100000;
const USERNAME_RE = /^[a-z0-9._]{3,20}$/i;
const RING_MS = 40000;
const MEDIA_PER_HOUR = 300;
const LIMITS = { image: 60e6, audio: 60e6, video: 400e6 };
const CHUNK = 1000000;
const PART = 8 * CHUNK;
const STEP = 16 * CHUNK;
const STORY_HOURS = 24;
const limitOfMime = m => LIMITS[m.split('/')[0]] || 0;
const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/aac', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/flac', 'video/mp4', 'video/webm', 'video/quicktime'];
const FILTERS = ['none', 'chrome', 'cyber', 'polaroid', 'noir', 'soft', 'vhs', 'candy'];
const LAYER_TYPES = ['text', 'emoji', 'icon', 'img', 'meme', 'mention', 'place', 'poll', 'question'];
const REACTIONS = ['❤️', '😂', '😮', '😢', '👍', '🔥'];
const USER_COLS = 'id, username, name, bio, avatar, verified, vstyle, link';
const VSTYLES = ['blue', 'gold', 'pink', 'lime', 'rainbow'];

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const err = (msg, status = 400, extra = {}) => json({ error: msg, ...extra }, status);
const now = () => Date.now();
const enc = new TextEncoder();
const b64 = u8 => btoa(String.fromCharCode(...u8));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = u8 => [...u8].map(b => b.toString(16).padStart(2, '0')).join('');
const publicUser = u => ({ id: u.id, username: u.username, name: u.name, avatar: u.avatar || null, ...(u.verified ? { v: VSTYLES.includes(u.vstyle) ? u.vstyle : 'blue' } : {}) });
const hub = env => env.HUB.get(env.HUB.idFromName('global'));

function parseCookies(req) {
  const out = {};
  (req.headers.get('cookie') || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

async function derive(password, salt, iter) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}

async function sha256hex(t) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)))); }
const sessionCache = new Map();
const ipSeen = new Map();
async function userFromRequest(env, req) {
  const token = parseCookies(req).clik_session;
  if (!token) return null;
  const c = sessionCache.get(token);
  if (c && now() - c.at < 20e3) return c.user;
  const skey = 'h1:' + await sha256hex(token);
  const r = await env.DB.prepare(`SELECT s.created AS s_created, s.token AS s_token, u.id, u.username, u.name, u.bio, u.avatar, u.verified, u.vstyle, u.link, u.email, u.email_ok, u.private, u.status_text, u.status_music, u.status_at, u.is_admin, u.suspended, u.hide_seen FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token IN (?1, ?2)`).bind(skey, token).first();
  if (!r || r.suspended) return null;
  if (now() - r.s_created > SESSION_DAYS * 864e5) {
    await env.DB.prepare('DELETE FROM sessions WHERE token IN (?1, ?2)').bind(skey, token).run();
    return null;
  }
  const { s_created, s_token, ...u } = r;
  const user = { ...u, token: s_token };
  const ipk = user.id + '|' + (req.headers.get('cf-connecting-ip') || '');
  if (now() - (ipSeen.get(ipk) || 0) > 36e5) { if (ipSeen.size > 2000) ipSeen.clear(); ipSeen.set(ipk, now()); await noteIp(env, req, user.id); }
  if (sessionCache.size > 500) sessionCache.clear();
  sessionCache.set(token, { user, at: now() });
  return user;
}
async function noteIp(env, req, userId) {
  try {
    const ip = (req.headers.get('cf-connecting-ip') || '').slice(0, 64); if (!ip) return;
    const country = req.cf && req.cf.country ? String(req.cf.country).slice(0, 2) : null, t = now();
    await env.DB.prepare('INSERT INTO user_ips(user_id, ip, country, first, last, n) VALUES (?,?,?,?,?,1) ON CONFLICT(user_id, ip) DO UPDATE SET last = excluded.last, n = n + 1, country = COALESCE(excluded.country, country)').bind(userId, ip, country, t, t).run();
    if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM user_ips WHERE last < ?').bind(t - 90 * 864e5).run();
  } catch {}
}
async function sessionCookie(env, req, userId) {
  await noteIp(env, req, userId);
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare('INSERT INTO sessions(token, user_id, created) VALUES (?,?,?)').bind('h1:' + await sha256hex(token), userId, now()).run();
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `clik_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

const isBlocked = async (env, a, b) =>
  !!(await env.DB.prepare('SELECT 1 FROM blocks WHERE (blocker = ?1 AND blocked = ?2) OR (blocker = ?2 AND blocked = ?1)').bind(a, b).first());

const CAN_SEE = col => `(${col} = ?2 OR NOT EXISTS (SELECT 1 FROM users pu WHERE pu.id = ${col} AND pu.private = 1) OR EXISTS (SELECT 1 FROM follows pf WHERE pf.follower = ?2 AND pf.followee = ${col} AND pf.pending = 0))`;
const STATUS_HOURS = 24;
const statusOf = u => (u.status_at && now() - u.status_at < STATUS_HOURS * 3600e3 && (u.status_text || u.status_music)) ? { text: u.status_text || '', music: u.status_music ? JSON.parse(u.status_music) : null, at: u.status_at } : null;
const NOT_BLOCKED = col => `NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker = ?2 AND b.blocked = ${col}) OR (b.blocker = ${col} AND b.blocked = ?2))`;

const attempts = new Map();
function throttled(ip) {
  const a = attempts.get(ip) || { n: 0, t: now() };
  if (now() - a.t > 15 * 60e3) { a.n = 0; a.t = now(); }
  a.n++; attempts.set(ip, a);
  return a.n > 20;
}

const maskOnce = m => (m && m.once ? { ...m, body: JSON.stringify({ once: m.opened ? 2 : 1 }) } : m);
async function groupMembers(env, gid) { return (await env.DB.prepare('SELECT user_id FROM group_members WHERE group_id = ?').bind(gid).all()).results.map(r => r.user_id); }
async function groupPing(env, gid, type, payload) { for (const uid of await groupMembers(env, gid)) { try { await hub(env).notify(uid, type, payload); } catch {} } }
async function groupSys(env, gid, text) {
  const msg = await env.DB.prepare("INSERT INTO group_messages(group_id, sender, kind, body, created) VALUES (?, 0, 'sys', ?, ?) RETURNING *").bind(gid, text, now()).first();
  await groupPing(env, gid, 'gmsg:new', { ...msg, from: null });
}

const buckets = new Map();
function rate(key, max, ms) {
  const t = now(), b = buckets.get(key);
  if (!b || t - b.t > ms) { if (buckets.size > 5000) buckets.clear(); buckets.set(key, { n: 1, t }); return false; }
  b.n++; return b.n > max;
}
const TOO_FAST = () => err('Doucement ! Tu fais ça trop vite. Réessaie dans un instant.', 429);

async function failCount(env, key, sec) { const r = await env.DB.prepare('SELECT n, t FROM rl WHERE k = ?').bind(key).first(); return r && now() - r.t < sec * 1000 ? r.n : 0; }
async function failHit(env, key, sec) {
  const r = await env.DB.prepare('SELECT n, t FROM rl WHERE k = ?').bind(key).first();
  if (!r || now() - r.t >= sec * 1000) await env.DB.prepare('INSERT OR REPLACE INTO rl(k, n, t) VALUES (?,?,?)').bind(key, 1, now()).run();
  else await env.DB.prepare('UPDATE rl SET n = n + 1 WHERE k = ?').bind(key).run();
}
const DUMMY_HASH = 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

const WEAK = new Set(['12345678','123456789','1234567890','password','password1','motdepasse','motdepasse1','azertyui','azerty123','qwertyui','qwerty123','11111111','00000000','iloveyou','abcd1234','clik1234','12341234','987654321']);
const weakPass = (p, username) => WEAK.has(p.toLowerCase()) || p.toLowerCase() === username || /^(.)\1+$/.test(p);
async function limitDb(env, key, max, sec) {
  const t = now(), r = await env.DB.prepare('SELECT n, t FROM rl WHERE k = ?').bind(key).first();
  if (!r || t - r.t > sec * 1000) { await env.DB.prepare('INSERT OR REPLACE INTO rl(k, n, t) VALUES (?,?,?)').bind(key, 1, t).run(); return false; }
  await env.DB.prepare('UPDATE rl SET n = n + 1 WHERE k = ?').bind(key).run();
  return r.n + 1 > max;
}

function pdfFromLines(items) {
  const clean = t => String(t ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/[–—]/g, '-').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/€/g, 'EUR').replace(/[\r\n\t]+/g, ' ').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
  const esc = t => t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const pages = [[]]; let y = 790;
  for (const it of items) {
    const size = it.s || 10, lh = size * 1.45, maxc = Math.floor(495 / (size * (it.b ? 0.56 : 0.5)));
    let words = clean(it.t).split(' '), line = '';
    const out = [];
    for (const w of words) { if ((line + ' ' + w).trim().length > maxc) { out.push(line); line = w.slice(0, maxc); } else line = (line + ' ' + w).trim(); }
    out.push(line);
    if (it.gap) y -= it.gap;
    for (const l of out) {
      if (y < 60) { pages.push([]); y = 790; }
      pages[pages.length - 1].push(`BT /${it.b ? 'F2' : 'F1'} ${size} Tf 50 ${y.toFixed(1)} Td (${esc(l)}) Tj ET`);
      y -= lh;
    }
  }
  const objs = [];
  const add = body => { objs.push(body); return objs.length; };
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add('PAGES');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = [];
  for (const pg of pages) {
    const stream = pg.join('\n');
    const c = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${c} 0 R >>`));
  }
  objs[1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  let out = '%PDF-1.4\n'; const offs = [];
  objs.forEach((b, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${b}\nendobj\n`; });
  const xr = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return bytes;
}
async function logAdmin(env, me, action, target, detail) { try { await env.DB.prepare('INSERT INTO admin_log(admin_id, admin_name, action, target, detail, created) VALUES (?,?,?,?,?,?)').bind(me.id, me.username, action, target || null, detail ? String(detail).slice(0, 200) : null, now()).run(); } catch {} }
const isAdmin = (env, me) => !!me && (me.is_admin === 1 || String(env.ADMINS || '').toLowerCase().split(',').map(x => x.trim()).includes(me.username));

async function serveMedia(req, env, id) {
  const stub = hub(env);
  const info = await stub.meta(id);
  if (!info) return err('Fichier introuvable.', 404);
  const size = info.size;
  const headers = { 'content-type': info.mime, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' };
  let start = 0, end = size - 1, status = 200;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (range && (range[1] || range[2])) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    status = 206; headers['content-range'] = `bytes ${start}-${end}/${size}`;
  }
  headers['content-length'] = String(end - start + 1);
  if (end - start + 1 <= STEP) return new Response(await stub.getRange(id, start, end), { status, headers });
  let pos = start, ahead = null;
  const grab = from => { const to = Math.min(end, from + STEP - 1); return { to, p: stub.getRange(id, from, to) }; };
  const body = new ReadableStream({
    async pull(ctl) {
      if (pos > end) return ctl.close();
      const cur = ahead || grab(pos);
      ahead = cur.to < end ? grab(cur.to + 1) : null;
      ctl.enqueue(new Uint8Array(await cur.p));
      pos = cur.to + 1;
      if (pos > end) ctl.close();
    },
  });
  return new Response(body, { status, headers });
}

const clamp = (n, a, b, d = 0) => { n = Number(n); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
const str = (v, n) => String(v ?? '').slice(0, n);
const httpsHost = (u, ...ends) => { try { const x = new URL(u); return x.protocol === 'https:' && ends.some(e => x.hostname.endsWith(e)) ? x.href : null; } catch { return null; } };
async function cleanMeta(env, me, raw) {
  const m = raw && typeof raw === 'object' ? raw : {};
  const out = { ar: clamp(m.ar, 0.5, 2, 0.8) };
  if (FILTERS.includes(m.filter) && m.filter !== 'none') out.filter = m.filter;
  if (m.fit === 'contain') out.fit = 'contain';
  if (Number.isInteger(m.bg) && m.bg >= 0 && m.bg < 24) out.bg = m.bg;
  const layers = [], mentions = [], imgs = [];
  for (const l of Array.isArray(m.layers) ? m.layers.slice(0, 60) : []) {
    if (!l || !LAYER_TYPES.includes(l.t)) continue;
    const c = { t: l.t, x: clamp(l.x, -0.2, 1.2, 0.5), y: clamp(l.y, -0.2, 1.2, 0.5), s: clamp(l.s, 2, 200, 10), r: clamp(l.r, -360, 360, 0) };
    if (l.t === 'text' || l.t === 'meme') { c.text = str(l.text, 200); c.color = /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : '#ffffff'; c.style = str(l.style, 12); if (l.t === 'meme') c.pos = l.pos === 'bottom' ? 'bottom' : 'top'; }
    else if (l.t === 'emoji' || l.t === 'place') c.text = str(l.text, l.t === 'emoji' ? 8 : 60);
    else if (l.t === 'icon') c.name = str(l.name, 20);
    else if (l.t === 'poll') { c.text = str(l.text, 80).trim(); c.o = (Array.isArray(l.o) ? l.o : []).map(x => str(x, 30).trim()).filter(Boolean).slice(0, 4); if (c.o.length < 2 || !c.text || layers.some(x => x.t === 'poll')) continue; }
    else if (l.t === 'question') { c.text = str(l.text, 80).trim(); if (!c.text || layers.some(x => x.t === 'question')) continue; }
    else if (l.t === 'mention') { c.uid = Math.floor(Number(l.uid)) || 0; if (!c.uid) continue; mentions.push(c); }
    else if (l.t === 'img') { c.media = str(l.media, 32); if (!/^[a-f0-9]{32}$/.test(c.media) || imgs.length >= 10) continue; imgs.push(c); }
    if ((c.t === 'text' || c.t === 'meme' || c.t === 'emoji' || c.t === 'place') && !c.text) continue;
    layers.push(c);
  }

  const keep = new Set();
  for (const c of imgs) { const i = await hub(env).mediaInfo(c.media); if (i && i.owner === me.id && i.mime.startsWith('image/')) keep.add(c); }

  const cited = [];
  for (const c of mentions) {
    const u = await env.DB.prepare(`SELECT id, username FROM users WHERE id = ?1 AND ${NOT_BLOCKED('users.id')}`).bind(c.uid, me.id).first();
    if (u) { c.text = u.username; cited.push(u.id); } else keep.add(c);
  }
  out.layers = layers.filter(c => !(c.t === 'img' && !keep.has(c)) && !(c.t === 'mention' && !cited.includes(c.uid)));
  const mu = m.music;
  if (mu && typeof mu === 'object') {
    const music = { title: str(mu.title, 80), artist: str(mu.artist, 80) };
    const art = httpsHost(mu.art, 'mzstatic.com'); if (art) music.art = art;
    const url = httpsHost(mu.url, 'itunes.apple.com', 'mzstatic.com');
    if (url) music.url = url;
    else if (typeof mu.media === 'string' && /^[a-f0-9]{32}$/.test(mu.media)) { const i = await hub(env).mediaInfo(mu.media); if (i && i.owner === me.id && i.mime.startsWith('audio/')) music.media = mu.media; }
    if (music.url || music.media) { music.start = clamp(mu.start, 0, 3600, 0); out.music = music; }
  }
  const json = JSON.stringify(out);
  return json.length > 20000 ? null : { meta: json, mentions: [...new Set(cited)], parsed: out };
}

function mediaOfRow(row) {
  const ids = [];
  if (row.media) ids.push(row.media);
  try { const m = JSON.parse(row.meta || '{}'); (m.layers || []).forEach(l => l.t === 'img' && l.media && ids.push(l.media)); if (m.music?.media) ids.push(m.music.media); } catch {}
  return ids;
}
const dropMedia = async (env, row, owner) => { for (const id of mediaOfRow(row)) { try { await hub(env).deleteMedia(id, owner); } catch {} } };
const parseMeta = r => { let m = null; try { m = r.meta ? JSON.parse(r.meta) : null; } catch {} return m; };

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const sha = async t => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));

async function smtpSend(env, to, subject, text) {
  const { connect } = await import('cloudflare:sockets');
  const host = env.SMTP_HOST || 'smtp.gmail.com', port = Number(env.SMTP_PORT || 465);
  const sock = connect({ hostname: host, port }, { secureTransport: env.SMTP_TLS === 'off' ? 'off' : 'on', allowHalfOpen: false });
  const w = sock.writable.getWriter(), rd = sock.readable.getReader(), enc = new TextEncoder(), dec = new TextDecoder();
  let buf = '';
  const line = async () => { for (;;) { const i = buf.indexOf('\r\n'); if (i >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2); return l; } const { value, done } = await rd.read(); if (done) throw new Error('smtp closed'); buf += dec.decode(value); } };
  const reply = async () => { let l, all = ''; do { l = await line(); all += l + '\n'; } while (/^\d{3}-/.test(l)); return { code: Number(all.slice(0, 3)), text: all.trim() }; };
  const send = async (cmd, ok) => { await w.write(enc.encode(cmd + '\r\n')); const r = await reply(); if (!ok.includes(r.code)) throw new Error(cmd.slice(0, 10) + ' -> ' + r.text.slice(0, 160)); return r; };
  const b64 = str => { let bin = ''; for (const b of enc.encode(str)) bin += String.fromCharCode(b); return btoa(bin); };
  try {
    const g = await reply(); if (g.code !== 220) throw new Error('greeting ' + g.text);
    await send('EHLO clik', [250]);
    await send('AUTH LOGIN', [334]); await send(b64(env.SMTP_USER), [334]); await send(b64(env.SMTP_PASS), [235]);
    const fromAddr = env.SMTP_FROM || env.SMTP_USER;
    await send('MAIL FROM:<' + fromAddr + '>', [250]); await send('RCPT TO:<' + to + '>', [250, 251]); await send('DATA', [354]);
    const body = b64(text).replace(/(.{76})/g, '$1\r\n');
    const msg = ['From: Clik <' + fromAddr + '>', 'To: <' + to + '>', 'Subject: =?UTF-8?B?' + b64(subject) + '?=', 'Date: ' + new Date().toUTCString(), 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', body, '.'].join('\r\n');
    await send(msg, [250]);
    try { await w.write(enc.encode('QUIT\r\n')); } catch {}
    return { ok: true };
  } catch (e) { console.error('smtp', String(e.message || e)); return { ok: false, reason: String(e.message || e).slice(0, 160) }; }
  finally { try { sock.close(); } catch {} }
}
async function sendMail(env, to, subject, text) {
  if (!env.SMTP_USER || !env.SMTP_PASS) return { ok: false, missing: true };
  const r = await smtpSend(env, to, subject, text);
  return r.ok ? r : { ...r, smtp: true };
}

async function issueCode(env, user, email, purpose, lang) {
  const last = await env.DB.prepare('SELECT created FROM codes WHERE user_id = ? AND purpose = ? ORDER BY id DESC LIMIT 1').bind(user.id, purpose).first();
  if (last && now() - last.created < 30e3) return { error: `Attends encore ${Math.max(1, Math.ceil((30e3 - (now() - last.created)) / 1000))} s avant de redemander un code.`, status: 429 };
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM codes WHERE user_id = ? AND purpose = ?').bind(user.id, purpose),
    env.DB.prepare('INSERT INTO codes(user_id, email, purpose, hash, expires, created) VALUES (?,?,?,?,?,?)').bind(user.id, email, purpose, await sha(`${code}:${user.id}:${email}`), now() + 10 * 60e3, now())
  ]);
  const en = lang === 'en';
  const subject = en ? `Your Clik code: ${code}` : purpose === 'reset' ? `Ton code Clik : ${code}` : `Ton code de vérification Clik : ${code}`;
  const text = en
    ? (purpose === 'reset' ? `Here is your code to change your Clik password:\n\n${code}\n\nIt is valid for 10 minutes. If this wasn’t you, ignore this message.` : `Here is your code to confirm your email on Clik:\n\n${code}\n\nIt is valid for 10 minutes.`)
    : purpose === 'reset'
    ? `Voici ton code pour changer ton mot de passe Clik :\n\n${code}\n\nIl est valable 10 minutes. Si ce n’est pas toi, ignore ce message.`
    : `Voici ton code pour confirmer ton e-mail sur Clik :\n\n${code}\n\nIl est valable 10 minutes.`;
  const m = await sendMail(env, email, subject, text);
  if (!m.ok) {
    await env.DB.prepare('DELETE FROM codes WHERE user_id = ? AND purpose = ?').bind(user.id, purpose).run();
    if (env.MAIL_DEBUG === '1') return { ok: true, debugCode: code };
    const msg = m.missing ? 'L’envoi d’e-mails n’est pas encore activé sur Clik (SMTP_USER et SMTP_PASS manquants dans Cloudflare).'
      : /535|auth|credentials|username|password/i.test(m.reason || '') ? 'Gmail a refusé la connexion. Vérifie SMTP_USER (ton adresse Gmail) et SMTP_PASS (mot de passe d’application, 16 lettres sans espaces).'
      : 'Impossible d’envoyer l’e-mail pour le moment.' + (m.reason ? ' (' + m.reason + ')' : '');
    return { error: msg, status: 503 };
  }
  return env.MAIL_DEBUG === '1' ? { ok: true, debugCode: code } : { ok: true };
}

async function checkCode(env, userId, purpose, code) {
  const row = await env.DB.prepare('SELECT * FROM codes WHERE user_id = ? AND purpose = ? ORDER BY id DESC LIMIT 1').bind(userId, purpose).first();
  if (!row || row.expires < now() || row.tries >= 5) return null;
  await env.DB.prepare('UPDATE codes SET tries = tries + 1 WHERE id = ?').bind(row.id).run();
  if (await sha(`${String(code || '').trim()}:${userId}:${row.email}`) !== row.hash) return null;
  await env.DB.prepare('DELETE FROM codes WHERE id = ?').bind(row.id).run();
  return row;
}

async function eraseUser(env, id) {
  const db = env.DB;
    await hub(env).dropOwner(id);
    await db.batch([
      db.prepare("DELETE FROM comments WHERE (kind = 'post' AND target IN (SELECT id FROM posts WHERE user_id = ?1)) OR (kind = 'reel' AND target IN (SELECT id FROM reels WHERE user_id = ?1)) OR user_id = ?1").bind(id),
      db.prepare('DELETE FROM reel_likes WHERE user_id = ?1 OR reel_id IN (SELECT id FROM reels WHERE user_id = ?1)').bind(id),
      db.prepare('DELETE FROM story_likes WHERE user_id = ?1 OR story_id IN (SELECT id FROM stories WHERE user_id = ?1)').bind(id),
      db.prepare('DELETE FROM post_likes WHERE user_id = ?1 OR post_id IN (SELECT id FROM posts WHERE user_id = ?1)').bind(id),
      db.prepare('DELETE FROM saves WHERE user_id = ?1 OR post_id IN (SELECT id FROM posts WHERE user_id = ?1)').bind(id),
      db.prepare('DELETE FROM story_votes WHERE user_id = ?1 OR story_id IN (SELECT id FROM stories WHERE user_id = ?1)').bind(id),
      db.prepare('DELETE FROM story_views WHERE user_id = ?1 OR story_id IN (SELECT id FROM stories WHERE user_id = ?1)').bind(id),
      db.prepare('DELETE FROM posts WHERE user_id = ?').bind(id), db.prepare('DELETE FROM stories WHERE user_id = ?').bind(id), db.prepare('DELETE FROM reels WHERE user_id = ?').bind(id),
      db.prepare('DELETE FROM messages WHERE sender = ?1 OR recipient = ?1').bind(id),
      db.prepare('DELETE FROM message_stars WHERE user_id = ?').bind(id),
      db.prepare('DELETE FROM scheduled WHERE sender = ? OR recipient = ?').bind(id, id),
      db.prepare('DELETE FROM group_members WHERE user_id = ?').bind(id),
      db.prepare('UPDATE group_messages SET deleted = 1, body = \'\' WHERE sender = ?').bind(id),
      db.prepare('DELETE FROM follows WHERE follower = ?1 OR followee = ?1').bind(id),
      db.prepare('DELETE FROM blocks WHERE blocker = ?1 OR blocked = ?1').bind(id),
      db.prepare('DELETE FROM close_friends WHERE owner = ?1 OR friend = ?1').bind(id),
      db.prepare('DELETE FROM chat_prefs WHERE user_id = ?1 OR peer_id = ?1').bind(id),
      db.prepare('DELETE FROM activity WHERE user_id = ?1 OR from_id = ?1').bind(id),
      db.prepare('DELETE FROM push_subs WHERE user_id = ?').bind(id), db.prepare('DELETE FROM codes WHERE user_id = ?').bind(id),
      db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id), db.prepare('DELETE FROM users WHERE id = ?').bind(id),
    ]);
  sessionCache.clear();
}

async function api(req, env, url) {
  const path = url.pathname;
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const isMedia = path === '/api/media' || path === '/api/media/part';
  const body = req.method === 'POST' && !isMedia ? await req.json().catch(() => ({})) : {};

  if (path === '/api/signup' && req.method === 'POST') {
    if (throttled(ip)) return err('Trop d’essais. Réessaie dans quelques minutes.', 429);
    if (body.website) return json({ error: 'Inscription refusée.' }, 400);
    if (await limitDb(env, 'su:' + ip, 5, 3600)) return err('Trop d’inscriptions depuis ce réseau. Réessaie plus tard.', 429);
    const username = String(body.username || '').trim().replace(/^@/, '').toLowerCase();
    const name = String(body.name || '').trim().slice(0, 40);
    const password = String(body.password || '');
    const year = Number(body.birthYear), thisYear = new Date().getUTCFullYear();
    if (!USERNAME_RE.test(username)) return err('Pseudo : 3 à 20 caractères, lettres, chiffres, point ou tiret bas.', 400, { field: 'username' });
    if (!name) return err('Ajoute ton nom.', 400, { field: 'name' });
    if (password.length < 8) return err('Mot de passe : au moins 8 caractères.', 400, { field: 'password' });
    if (password.length > 200) return err('Mot de passe trop long.', 400, { field: 'password' });
    if (weakPass(password, username)) return err('Ce mot de passe est trop facile à deviner. Choisis-en un autre.', 400, { field: 'password' });
    if (!Number.isInteger(year) || year < thisYear - 110 || year > thisYear) return err('Indique ton année de naissance.', 400, { field: 'birth' });
    if (thisYear - year < 13) return err('Clik est réservé aux personnes de 13 ans et plus.', 403, { field: 'birth' });
    if (thisYear - year < 16 && body.parental !== true) return err('Avant 16 ans, un parent ou tuteur doit être d’accord. Coche la case.', 400, { field: 'parental' });
    if (body.consent !== true) return err('Tu dois accepter les Conditions et la Politique de confidentialité.', 400, { field: 'consent' });
    if (await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first()) return err('Ce pseudo est déjà pris.', 409, { field: 'username' });
    const pass = await hub(env).hash(password);
    const user = await env.DB.prepare(`INSERT INTO users(username, name, pass, created, birth_year, consent_at) VALUES (?,?,?,?,?,?) RETURNING ${USER_COLS}`)
      .bind(username, name, pass, now(), year, now()).first();
    return json({ user: publicUser(user) }, 200, { 'set-cookie': await sessionCookie(env, req, user.id) });
  }

  if (path === '/api/login' && req.method === 'POST') {
    if (throttled(ip)) return err('Trop d’essais. Réessaie dans quelques minutes.', 429);
    const username = String(body.username || '').trim().replace(/^@/, '').toLowerCase().slice(0, 40);

    if (await failCount(env, 'lf:u:' + username, 900) >= 10 || await failCount(env, 'lf:i:' + ip, 900) >= 30) return err('Trop d’essais ratés. Réessaie dans 15 minutes.', 429);
    const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
    const okPass = u ? await hub(env).verify(String(body.password || ''), u.pass) : (await hub(env).verify(String(body.password || ''), DUMMY_HASH), false);
    if (!u || !okPass) { await failHit(env, 'lf:u:' + username, 900); await failHit(env, 'lf:i:' + ip, 900); return err('Pseudo ou mot de passe incorrect.', 401); }
    if (u.suspended) return err('Ce compte est suspendu.', 403);
    await env.DB.prepare('DELETE FROM rl WHERE k = ?').bind('lf:u:' + username).run();
    return json({ user: publicUser(u) }, 200, { 'set-cookie': await sessionCookie(env, req, u.id) });
  }

  if (path === '/api/password/forgot' && req.method === 'POST') {
    if (throttled(ip)) return err('Trop d’essais. Réessaie dans quelques minutes.', 429);
    const id = String(body.identifier || '').trim().replace(/^@/, '').toLowerCase();
    if (!id) return err('Écris ton pseudo ou ton e-mail.', 400);
    const u = await env.DB.prepare('SELECT id, email FROM users WHERE (username = ?1 OR (email = ?1 AND email_ok = 1)) AND email_ok = 1 LIMIT 1').bind(id).first();
    if (u) {
      const r = await issueCode(env, u, u.email, 'reset', body.lang === 'en' ? 'en' : 'fr');
      if (r.error && r.status === 503) return err(r.error, 503);
      const hint = u.email.replace(/^(.).*(@.*)$/, '$1•••$2');
      return json({ ok: true, hint, ...(r.debugCode ? { debugCode: r.debugCode } : {}) });
    }
    const exists = await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(id).first();
    if (exists) return err('Ce compte n’a pas d’e-mail confirmé, impossible de récupérer le mot de passe.', 400);
    return json({ ok: true });
  }
  if (path === '/api/password/reset' && req.method === 'POST') {
    if (throttled(ip)) return err('Trop d’essais. Réessaie dans quelques minutes.', 429);
    const id = String(body.identifier || '').trim().replace(/^@/, '').toLowerCase();
    const password = String(body.password || '');
    if (password.length < 8 || password.length > 200) return err('Mot de passe : entre 8 et 200 caractères.', 400, { field: 'password' });
    const u = await env.DB.prepare('SELECT id FROM users WHERE (username = ?1 OR (email = ?1 AND email_ok = 1)) AND email_ok = 1 LIMIT 1').bind(id).first();
    const ok = u && await checkCode(env, u.id, 'reset', body.code);
    if (!ok) return err('Code incorrect ou expiré.', 400, { field: 'code' });
    const pass = await hub(env).hash(password);
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET pass = ? WHERE id = ?').bind(pass, u.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id)
    ]);
    sessionCache.clear();
    return json({ ok: true }, 200, { 'set-cookie': await sessionCookie(env, req, u.id) });
  }

  const me = await userFromRequest(env, req);
  if (!me) return err('Connecte-toi pour continuer.', 401);
  const db = env.DB;

  if (path === '/api/logout' && req.method === 'POST') {
    sessionCache.clear();
    await db.prepare('DELETE FROM sessions WHERE token = ?').bind(me.token).run();
    return json({ ok: true }, 200, { 'set-cookie': 'clik_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
  }

  if (path === '/api/email/request' && req.method === 'POST') {
    if (rate('emr:' + me.id, 8, 15 * 60e3)) return err('Trop de demandes de code. Réessaie dans quelques minutes.', 429);
    const email = String(body.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return err('Cette adresse e-mail n’a pas l’air correcte.', 400, { field: 'email' });
    if (await db.prepare('SELECT 1 FROM users WHERE email = ? AND email_ok = 1 AND id != ?').bind(email, me.id).first()) return err('Cet e-mail est déjà utilisé par un autre compte.', 409, { field: 'email' });
    const r = await issueCode(env, me, email, 'verify', body.lang === 'en' ? 'en' : 'fr');
    if (r.error) return err(r.error, r.status || 400);
    await db.prepare('UPDATE users SET email = ?, email_ok = 0 WHERE id = ?').bind(email, me.id).run();
    sessionCache.clear();
    return json({ ok: true, ...(r.debugCode ? { debugCode: r.debugCode } : {}) });
  }
  if (path === '/api/email/verify' && req.method === 'POST') {
    if (rate('emv:' + me.id, 20, 15 * 60e3)) return err('Trop d’essais. Réessaie dans quelques minutes.', 429);
    const row = await checkCode(env, me.id, 'verify', body.code);
    if (!row) return err('Code incorrect ou expiré.', 400, { field: 'code' });
    try { await db.prepare('UPDATE users SET email = ?, email_ok = 1 WHERE id = ?').bind(row.email, me.id).run(); }
    catch { return err('Cet e-mail est déjà utilisé par un autre compte.', 409); }
    sessionCache.clear();
    return json({ ok: true, email: row.email });
  }

  if (path === '/api/me') return json({ admin: isAdmin(env, me), user: publicUser(me), bio: me.bio, email: me.email_ok ? me.email : null, pendingEmail: !me.email_ok && me.email ? me.email : null, private: !!me.private, hideSeen: !!me.hide_seen, status: statusOf(me), activity: (await db.prepare('SELECT COUNT(*) AS n FROM activity a WHERE a.user_id = ?1 AND a.created > (SELECT activity_seen FROM users WHERE id = ?1)').bind(me.id).first()).n });

  if (path === '/api/music') {
    const q = (url.searchParams.get('q') || '').trim().slice(0, 100);
    if (!q) return json({ results: [] });
    const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; Clik/1.0)', Accept: 'application/json' };
    const tries = [
      async () => {
        const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=15`, { headers: UA });
        if (!r.ok) throw new Error('itunes ' + r.status);
        const d = JSON.parse(await r.text());
        return (d.results || []).filter(x => x.previewUrl).map(x => ({ trackName: x.trackName, artistName: x.artistName, previewUrl: x.previewUrl, artworkUrl100: x.artworkUrl100 }));
      },
      async () => {
        const r = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=15`, { headers: UA });
        if (!r.ok) throw new Error('deezer ' + r.status);
        const d = await r.json();
        return (d.data || []).filter(x => x.preview).map(x => ({ trackName: x.title, artistName: x.artist?.name || '', previewUrl: x.preview, artworkUrl100: (x.album?.cover_medium || '').replace('250x250', '100x100') }));
      }
    ];
    const why = [];
    for (const t of tries) {
      try { const results = await t(); if (results.length) return json({ results }); } catch (e) { why.push(String(e.message || e).slice(0, 60)); }
    }
    return why.length === tries.length ? json({ error: 'unavailable', why }, 502) : json({ results: [] });
  }

  if (path === '/api/config') {
    const iceServers = [{ urls: ['stun:stun.cloudflare.com:3478'] }];
    if (env.TURN_URL) iceServers.push({ urls: env.TURN_URL.split(',').map(s => s.trim()), username: env.TURN_USERNAME, credential: env.TURN_PASSWORD });
    return json({ iceServers });
  }

  const mimeOf = r => (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const limitOf = mime => LIMITS[mime.split('/')[0]];
  if (path === '/api/media' && req.method === 'POST') {
    const mime = mimeOf(req);
    if (!MEDIA_TYPES.includes(mime)) return err('Ce type de fichier n’est pas accepté.', 415);
    const buf = await req.arrayBuffer();
    if (buf.byteLength > PART) return err('Fichier trop gros pour un seul envoi.', 413);
    const res = await hub(env).putMedia(me.id, mime, buf);
    return res.error ? err(res.error, res.status || 400) : json({ id: res.id });
  }
  if (path === '/api/media/start' && req.method === 'POST') {
    const mime = String(body.mime || '').toLowerCase(), size = Number(body.size);
    if (!MEDIA_TYPES.includes(mime)) return err('Ce type de fichier n’est pas accepté.', 415);
    if (!size || size > limitOf(mime)) return err(`Fichier trop gros (${Math.round(limitOf(mime) / 1e6)} Mo maximum).`, 413);
    const res = await hub(env).begin(me.id, mime, size);
    return res.error ? err(res.error, res.status || 400) : json({ id: res.id, part: PART });
  }
  if (path === '/api/media/part' && req.method === 'POST') {
    const id = url.searchParams.get('id') || '', k = Number(url.searchParams.get('k'));
    if (!/^[a-f0-9]{32}$/.test(id) || !(k >= 0)) return err('Envoi invalide.');
    const buf = await req.arrayBuffer();
    const res = await hub(env).putPart(me.id, id, k, buf);
    return res.error ? err(res.error, res.status || 400) : json({ ok: true });
  }
  if (path === '/api/media/finish' && req.method === 'POST') {
    const res = await hub(env).finish(me.id, String(body.id || ''));
    return res.error ? err(res.error, res.status || 400) : json({ id: res.id });
  }
  const mm = path.match(/^\/api\/media\/([a-f0-9]{32})$/);
  if (mm && req.method === 'GET') return serveMedia(req, env, mm[1]);

  if (path === '/api/users') {
    const term = String(url.searchParams.get('q') || '').trim().replace(/^@/, '').replace(/[%_]/g, '');
    if (!term) return json({ users: [] });
    const { results } = await db.prepare(`SELECT id, username, name, avatar, verified, vstyle FROM users
      WHERE id != ?2 AND (username LIKE ?1 OR name LIKE ?3) AND ${NOT_BLOCKED('users.id')} ORDER BY username LIMIT 20`)
      .bind(term + '%', me.id, '%' + term + '%').all();
    return json({ users: results.map(publicUser) });
  }
  if (path === '/api/suggestions') {

    const { results } = await db.prepare(`SELECT id, username, name, avatar, verified, vstyle,
        (SELECT COUNT(*) FROM follows f1 JOIN follows f2 ON f2.follower = f1.followee AND f2.followee = users.id
          WHERE f1.follower = ?2 AND f1.pending = 0 AND f2.pending = 0) AS mutual
      FROM users
      WHERE id != ?2 AND suspended = 0 AND ${NOT_BLOCKED('users.id')}
        AND id NOT IN (SELECT followee FROM follows WHERE follower = ?2)
      ORDER BY mutual DESC, id DESC LIMIT 20`).bind(0, me.id).all();
    return json({ users: results.map(r => ({ ...publicUser(r), mutual: r.mutual })) });
  }

  let m = path.match(/^\/api\/profile\/([a-z0-9._]{3,20})$/i);
  if (m && req.method === 'GET') {

    const p = await db.prepare(`SELECT ${USER_COLS}, created, private, status_text, status_music, status_at, EXISTS(SELECT 1 FROM blocks WHERE blocker = users.id AND blocked = ?2) AS blocked_me FROM users WHERE username = ?1`).bind(m[1], me.id).first();
    if (!p || p.blocked_me) return err('Profil introuvable.', 404);
    const isMe = p.id === me.id;
    const [followers, following, posts, iFollow, followsMe, iBlocked, list] = await db.batch([
      db.prepare('SELECT COUNT(*) AS n FROM follows WHERE followee = ? AND pending = 0').bind(p.id),
      db.prepare('SELECT COUNT(*) AS n FROM follows WHERE follower = ? AND pending = 0').bind(p.id),
      db.prepare('SELECT COUNT(*) AS n FROM posts WHERE user_id = ?').bind(p.id),
      db.prepare('SELECT pending AS x FROM follows WHERE follower = ? AND followee = ?').bind(me.id, p.id),
      db.prepare('SELECT 1 AS x FROM follows WHERE follower = ? AND followee = ? AND pending = 0').bind(p.id, me.id),
      db.prepare('SELECT 1 AS x FROM blocks WHERE blocker = ? AND blocked = ?').bind(me.id, p.id),
      db.prepare("SELECT id, media, thumb, caption, meta, created, pinned, (SELECT COUNT(*) FROM comments WHERE kind = 'post' AND target = posts.id) AS comments, (SELECT COUNT(*) FROM post_likes WHERE post_id = posts.id) AS likes, EXISTS(SELECT 1 FROM post_likes WHERE post_id = posts.id AND user_id = ?2) AS liked, EXISTS(SELECT 1 FROM saves WHERE post_id = posts.id AND user_id = ?2) AS saved FROM posts WHERE user_id = ?1 ORDER BY pinned DESC, id DESC LIMIT 60").bind(p.id, me.id),
    ]);
    const rel = iFollow.results[0];
    const canSee = isMe || !p.private || (rel && !rel.x);
    return json({ profile: {
      ...publicUser(p), link: p.link || null, bio: p.bio, created: p.created, isMe, private: !!p.private, locked: !canSee, status: statusOf(p),
      followers: followers.results[0].n, following: following.results[0].n, posts: posts.results[0].n,
      isFollowing: !!rel && !rel.x, requested: !!rel && !!rel.x, followsYou: !!followsMe.results.length, blocked: !!iBlocked.results.length,
    }, posts: canSee ? list.results.map(r => ({ ...r, liked: !!r.liked, meta: parseMeta(r) })) : [] });
  }

  if (path === '/api/profile' && req.method === 'POST') {
    const name = String(body.name ?? me.name).trim().slice(0, 40);
    const bio = String(body.bio ?? me.bio ?? '').trim().slice(0, 150);
    if (!name) return err('Ajoute ton nom.', 400, { field: 'name' });
    let link = me.link || null;
    if (body.link !== undefined) {
      let l = String(body.link || '').trim().slice(0, 120);
      if (l && !/^https?:\/\//i.test(l)) l = 'https://' + l;
      if (l) { try { const u = new URL(l); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) throw 0; l = u.href; } catch { return err('Ce lien n’est pas valide.', 400, { field: 'link' }); } }
      link = l || null;
    }
    let avatar = me.avatar || null;
    if (body.avatar === '' || body.avatar === null) avatar = null;
    else if (typeof body.avatar === 'string') {
      const info = await hub(env).mediaInfo(body.avatar);
      if (!info || info.owner !== me.id || !info.mime.startsWith('image/')) return err('Photo invalide.');
      avatar = body.avatar;
    }
    if (me.avatar && me.avatar !== avatar) await hub(env).deleteMedia(me.avatar, me.id);
    await db.prepare('UPDATE users SET name = ?, bio = ?, avatar = ?, link = ? WHERE id = ?').bind(name, bio, avatar, link, me.id).run();
    sessionCache.clear();
    return json({ user: { id: me.id, username: me.username, name, avatar }, bio, link });
  }

  if (path === '/api/follow' && req.method === 'POST') {
    if (rate('fo:' + me.id, 60, 3600000)) return TOO_FAST();
    const id = Number(body.id);
    if (!id || id === me.id || !(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first())) return err('Utilisateur introuvable.', 404);
    if (await isBlocked(env, me.id, id)) return err('Impossible de s’abonner à ce profil.', 403);
    const target = await db.prepare('SELECT private FROM users WHERE id = ?').bind(id).first();
    const pending = target.private ? 1 : 0;
    const r = await db.prepare('INSERT OR IGNORE INTO follows(follower, followee, created, pending) VALUES (?,?,?,?)').bind(me.id, id, now(), pending).run();
    if (r.meta.changes) await hub(env).notify(id, pending ? 'follow:request' : 'follow', { from: publicUser(me) });
    return json({ ok: true, requested: !!pending });
  }
  if (path === '/api/unfollow' && req.method === 'POST') {
    await db.prepare('DELETE FROM follows WHERE follower = ? AND followee = ?').bind(me.id, Number(body.id)).run();
    return json({ ok: true });
  }
  if (path === '/api/follow/requests') {
    const { results } = await db.prepare('SELECT u.id, u.username, u.name, u.avatar FROM follows f JOIN users u ON u.id = f.follower WHERE f.followee = ?1 AND f.pending = 1 ORDER BY f.created DESC LIMIT 100').bind(me.id).all();
    return json({ users: results });
  }
  if ((path === '/api/follow/accept' || path === '/api/follow/decline') && req.method === 'POST') {
    const id = Number(body.id);
    if (path.endsWith('accept')) {
      const r = await db.prepare('UPDATE follows SET pending = 0 WHERE follower = ? AND followee = ? AND pending = 1').bind(id, me.id).run();
      if (r.meta.changes) await hub(env).notify(id, 'follow:accepted', { from: publicUser(me) });
    } else await db.prepare('DELETE FROM follows WHERE follower = ? AND followee = ? AND pending = 1').bind(id, me.id).run();
    return json({ ok: true });
  }
  if (path === '/api/privacy' && req.method === 'POST') {
    const priv = body.private ? 1 : 0;
    await db.prepare('UPDATE users SET private = ? WHERE id = ?').bind(priv, me.id).run();
    if (!priv) await db.prepare('UPDATE follows SET pending = 0 WHERE followee = ?').bind(me.id).run();
    sessionCache.clear();
    return json({ private: !!priv });
  }
  m = path.match(/^\/api\/follows\/(\d+)$/);
  if (m) {
    const type = url.searchParams.get('type') === 'following' ? 'following' : 'followers';
    const [mine, other] = type === 'followers' ? ['follower', 'followee'] : ['followee', 'follower'];
    const { results } = await db.prepare(`SELECT u.id, u.username, u.name, u.avatar,
        EXISTS (SELECT 1 FROM follows x WHERE x.follower = ?2 AND x.followee = u.id AND x.pending = 0) AS iFollow
      FROM follows f JOIN users u ON u.id = f.${mine}
      WHERE f.${other} = ?1 AND f.pending = 0 AND ${NOT_BLOCKED('u.id')} ORDER BY f.created DESC LIMIT 100`).bind(Number(m[1]), me.id).all();
    return json({ users: results.map(u => ({ ...u, iFollow: !!u.iFollow })) });
  }

  if (path === '/api/block' && req.method === 'POST') {
    const id = Number(body.id);
    if (!id || id === me.id || !(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first())) return err('Utilisateur introuvable.', 404);
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO blocks(blocker, blocked, created) VALUES (?,?,?)').bind(me.id, id, now()),
      db.prepare('DELETE FROM follows WHERE (follower = ?1 AND followee = ?2) OR (follower = ?2 AND followee = ?1)').bind(me.id, id),
    ]);
    return json({ ok: true });
  }
  if (path === '/api/unblock' && req.method === 'POST') {
    await db.prepare('DELETE FROM blocks WHERE blocker = ? AND blocked = ?').bind(me.id, Number(body.id)).run();
    return json({ ok: true });
  }
  if (path === '/api/blocks') {
    const { results } = await db.prepare(`SELECT u.id, u.username, u.name, u.avatar FROM blocks b JOIN users u ON u.id = b.blocked
      WHERE b.blocker = ? ORDER BY b.created DESC`).bind(me.id).all();
    return json({ users: results });
  }

  if (path === '/api/close-friends' && req.method === 'GET') {
    const { results } = await db.prepare('SELECT u.id, u.username, u.name, u.avatar FROM close_friends c JOIN users u ON u.id = c.friend WHERE c.owner = ? ORDER BY u.name').bind(me.id).all();
    return json({ users: results });
  }
  if (path === '/api/close-friends' && req.method === 'POST') {
    const id = Number(body.id);
    if (!id || id === me.id) return err('Utilisateur introuvable.', 404);
    if (body.on === false) await db.prepare('DELETE FROM close_friends WHERE owner = ? AND friend = ?').bind(me.id, id).run();
    else {
      if (!(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first()) || await isBlocked(env, me.id, id)) return err('Utilisateur introuvable.', 404);
      const n = await db.prepare('SELECT COUNT(*) AS n FROM close_friends WHERE owner = ?').bind(me.id).first();
      if (n.n >= 200) return err('Liste pleine.', 400);
      await db.prepare('INSERT OR IGNORE INTO close_friends(owner, friend) VALUES (?,?)').bind(me.id, id).run();
    }
    return json({ ok: true });
  }

  if (path === '/api/chat-prefs' && req.method === 'GET') {
    const { results } = await db.prepare('SELECT peer_id, theme, pinned FROM chat_prefs WHERE user_id = ?').bind(me.id).all();
    return json({ prefs: Object.fromEntries(results.map(r => [r.peer_id, { theme: r.theme || '', pinned: !!r.pinned }])) });
  }
  if (path === '/api/chat-prefs' && req.method === 'POST') {
    const peer = Number(body.peer);
    if (!peer) return err('Discussion introuvable.', 404);
    const cur = await db.prepare('SELECT theme, pinned FROM chat_prefs WHERE user_id = ? AND peer_id = ?').bind(me.id, peer).first() || { theme: '', pinned: 0 };
    const theme = typeof body.theme === 'string' ? (/^[a-z0-9]{0,12}(~[0-9a-f]{6})?$/.test(body.theme) ? body.theme : '') : (cur.theme || '');
    const pinned = typeof body.pinned === 'boolean' ? (body.pinned ? 1 : 0) : cur.pinned;
    if (pinned && !cur.pinned) {
      const n = await db.prepare('SELECT COUNT(*) AS n FROM chat_prefs WHERE user_id = ? AND pinned = 1').bind(me.id).first();
      if (n.n >= 3) return err('Tu peux épingler 3 discussions au maximum.', 400);
    }
    await db.prepare('INSERT INTO chat_prefs(user_id, peer_id, theme, pinned) VALUES (?,?,?,?) ON CONFLICT(user_id, peer_id) DO UPDATE SET theme = excluded.theme, pinned = excluded.pinned').bind(me.id, peer, theme, pinned).run();
    return json({ theme, pinned: !!pinned });
  }

  if (path.startsWith('/api/instants')) {
    const IH = 24 * 3600e3;

    const ELIGIBLE = `((i.audience = 'close' AND EXISTS (SELECT 1 FROM close_friends c WHERE c.owner = i.user_id AND c.friend = ?1))
      OR (i.audience = 'mutuals' AND EXISTS (SELECT 1 FROM follows f1 WHERE f1.follower = ?1 AND f1.followee = i.user_id AND f1.pending = 0) AND EXISTS (SELECT 1 FROM follows f2 WHERE f2.follower = i.user_id AND f2.followee = ?1 AND f2.pending = 0)))`;

    const old = await db.prepare('SELECT id, media, user_id FROM instants WHERE created < ? LIMIT 20').bind(now() - IH).all();
    for (const o of old.results) { try { await hub(env).deleteMedia(o.media, o.user_id); } catch {} await db.batch([db.prepare('DELETE FROM instants WHERE id = ?').bind(o.id), db.prepare('DELETE FROM instant_views WHERE instant_id = ?').bind(o.id)]); }
    if (path === '/api/instants' && req.method === 'GET') {
      const { results } = await db.prepare(`SELECT i.id, i.user_id, i.created, u.username, u.name, u.avatar, u.verified, u.vstyle FROM instants i JOIN users u ON u.id = i.user_id
        WHERE i.user_id != ?1 AND ${ELIGIBLE} AND NOT EXISTS (SELECT 1 FROM instant_views v WHERE v.instant_id = i.id AND v.viewer = ?1)
        AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker = ?1 AND b.blocked = i.user_id) OR (b.blocker = i.user_id AND b.blocked = ?1)) ORDER BY i.created ASC LIMIT 60`).bind(me.id).all();
      const mine = await db.prepare('SELECT i.id, i.caption, i.audience, i.created, (SELECT COUNT(*) FROM instant_views v WHERE v.instant_id = i.id) AS views FROM instants i WHERE i.user_id = ? ORDER BY i.created DESC LIMIT 20').bind(me.id).all();
      return json({ items: results.map(r => ({ id: r.id, created: r.created, user: publicUser({ id: r.user_id, username: r.username, name: r.name, avatar: r.avatar, verified: r.verified, vstyle: r.vstyle }) })), mine: mine.results });
    }
    if (path === '/api/instants' && req.method === 'POST') {
      const info = typeof body.media === 'string' ? await hub(env).mediaInfo(body.media) : null;
      if (!info || info.owner !== me.id || !info.mime.startsWith('image/')) return err('Ajoute d’abord une photo.');
      if (rate('inst:' + me.id, 30, 3600e3)) return err('Trop d’instantanés, réessaie plus tard.', 429);
      const audience = body.audience === 'close' ? 'close' : 'mutuals';
      const caption = String(body.caption || '').trim().slice(0, 100);
      const r = await db.prepare('INSERT INTO instants(user_id, media, caption, audience, created) VALUES (?,?,?,?,?) RETURNING id').bind(me.id, body.media, caption, audience, now()).first();
      const { results: who } = await db.prepare(`SELECT DISTINCT u.id FROM users u JOIN instants i ON i.id = ${Number(r.id)} WHERE u.id != i.user_id AND ${ELIGIBLE.replace(/\?1/g, 'u.id')}`).all().catch(() => ({ results: [] }));
      for (const w of who.slice(0, 100)) { try { await hub(env).notify(w.id, 'instant:new', { id: r.id, from: me.id }); } catch {} }
      return json({ id: r.id });
    }
    if (path === '/api/instants/view' && req.method === 'POST') {
      const i = await db.prepare(`SELECT i.* FROM instants i WHERE i.id = ?2 AND i.user_id != ?1 AND ${ELIGIBLE}`).bind(me.id, Number(body.id)).first();
      if (!i) return err('Instantané introuvable ou expiré.', 404);
      const ins = await db.prepare('INSERT OR IGNORE INTO instant_views(instant_id, viewer, viewed_at) VALUES (?,?,?)').bind(i.id, me.id, now()).run();
      if (!ins.meta.changes) return err('Tu as déjà vu cet instantané.', 410);
      return json({ media: i.media, caption: i.caption, created: i.created });
    }
    if (path === '/api/instants/undo' && req.method === 'POST') {
      const i = await db.prepare('SELECT * FROM instants WHERE id = ? AND user_id = ?').bind(Number(body.id), me.id).first();
      if (!i) return err('Introuvable.', 404);
      const v = await db.prepare('SELECT COUNT(*) AS n FROM instant_views WHERE instant_id = ?').bind(i.id).first();
      if (v.n) return err('Déjà ouvert par quelqu’un, impossible d’annuler.', 400);
      try { await hub(env).deleteMedia(i.media, me.id); } catch {}
      await db.prepare('DELETE FROM instants WHERE id = ?').bind(i.id).run();
      return json({ ok: true });
    }
  }
  if (path === '/api/notes' && req.method === 'GET') {
    const { results } = await db.prepare(`SELECT id, username, name, bio, avatar, verified, vstyle, link, status_text, status_music, status_at FROM users u
      WHERE u.id != ?2 AND u.status_at > ?1 AND (COALESCE(u.status_text, '') != '' OR u.status_music IS NOT NULL)
      AND EXISTS (SELECT 1 FROM follows f WHERE f.follower = ?2 AND f.followee = u.id AND f.pending = 0)
      AND EXISTS (SELECT 1 FROM follows f WHERE f.follower = u.id AND f.followee = ?2 AND f.pending = 0)
      AND ${NOT_BLOCKED('u.id')} ORDER BY u.status_at DESC LIMIT 40`).bind(now() - STATUS_HOURS * 3600e3, me.id).all();
    return json({ notes: results.map(u => ({ user: publicUser(u), note: statusOf(u) })).filter(x => x.note) });
  }
  if (path === '/api/status' && req.method === 'POST') {
    const text = String(body.text || '').trim().slice(0, 60);
    let music = null;
    const m0 = body.music;
    if (m0 && typeof m0 === 'object' && typeof m0.url === 'string' && /^https:\/\//.test(m0.url) && m0.url.length < 400) {
      music = { title: String(m0.title || '').slice(0, 80), artist: String(m0.artist || '').slice(0, 80), url: m0.url, art: typeof m0.art === 'string' && /^https:\/\//.test(m0.art) && m0.art.length < 400 ? m0.art : '' };
    }
    if (!text && !music) { await db.prepare('UPDATE users SET status_text = NULL, status_music = NULL, status_at = 0 WHERE id = ?').bind(me.id).run(); sessionCache.clear(); return json({ status: null }); }
    await db.prepare('UPDATE users SET status_text = ?, status_music = ?, status_at = ? WHERE id = ?').bind(text, music ? JSON.stringify(music) : null, now(), me.id).run();
    sessionCache.clear();
    return json({ status: { text, music, at: now() } });
  }

  if (path === '/api/password/change' && req.method === 'POST') {
    if (throttled(ip)) return err('Trop d’essais. Réessaie dans quelques minutes.', 429);
    const u = await db.prepare('SELECT pass FROM users WHERE id = ?').bind(me.id).first();
    if (rate('pwc:' + me.id, 8, 15 * 60e3)) return err('Trop d’essais. Réessaie dans quelques minutes.', 429);
    if (!(await hub(env).verify(String(body.current || ''), u.pass))) return err('Mot de passe actuel incorrect.', 400, { field: 'current' });
    const pw = String(body.password || '');
    if (pw.length < 8 || pw.length > 200) return err('Nouveau mot de passe : entre 8 et 200 caractères.', 400, { field: 'password' });
    if (weakPass(pw, me.username)) return err('Ce mot de passe est trop facile à deviner.', 400, { field: 'password' });
    await db.batch([
      db.prepare('UPDATE users SET pass = ? WHERE id = ?').bind(await hub(env).hash(pw), me.id),
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').bind(me.id, me.token)
    ]);
    sessionCache.clear();
    return json({ ok: true });
  }
  if (path === '/api/account/delete' && req.method === 'POST') {
    if (throttled(ip)) return err('Trop d’essais. Réessaie dans quelques minutes.', 429);
    const u = await db.prepare('SELECT pass FROM users WHERE id = ?').bind(me.id).first();
    if (!(await hub(env).verify(String(body.password || ''), u.pass))) return err('Mot de passe incorrect.', 400, { field: 'password' });
    await eraseUser(env, me.id);
    return json({ ok: true }, 200, { 'set-cookie': 'clik_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
  }

  if (path === '/api/mute' && req.method === 'POST') {
    const id = Number(body.id); if (!id || id === me.id) return err('Impossible.');
    await db.prepare(body.on ? 'INSERT OR IGNORE INTO mutes(user_id, peer_id) VALUES (?,?)' : 'DELETE FROM mutes WHERE user_id = ? AND peer_id = ?').bind(me.id, id).run();
    return json({ ok: true });
  }
  if (path === '/api/report' && req.method === 'POST') {
    if (rate('rp:' + me.id, 10, 3600000)) return TOO_FAST();
    const kind = ['user', 'post', 'reel', 'story', 'comment', 'message'].includes(body.kind) ? body.kind : null;
    const id = Number(body.id), reason = String(body.reason || '').slice(0, 40), note = String(body.note || '').trim().slice(0, 400);
    if (!kind || !id || !reason) return err('Signalement incomplet.');
    const dup = await db.prepare("SELECT 1 FROM reports WHERE reporter = ? AND kind = ? AND target = ? AND status = 'open'").bind(me.id, kind, id).first();
    if (!dup) await db.prepare('INSERT INTO reports(reporter, kind, target, reason, note, created) VALUES (?,?,?,?,?,?)').bind(me.id, kind, id, reason, note || null, now()).run();
    return json({ ok: true });
  }
  if (path === '/api/streaks') {

    const off = Math.max(-840, Math.min(840, Number(url.searchParams.get('tz')) || 0)) * 60000;
    const day = t => Math.floor((t - off) / 864e5), today = day(now());
    const { results } = await db.prepare('SELECT sender, recipient, created FROM messages WHERE (sender = ?1 OR recipient = ?1) AND deleted = 0 AND created > ?2 ORDER BY created DESC LIMIT 8000').bind(me.id, now() - 120 * 864e5).all();
    const per = new Map();
    for (const r of results) {
      const peer = r.sender === me.id ? r.recipient : r.sender, d = day(r.created);
      let m = per.get(peer); if (!m) per.set(peer, m = new Map());
      m.set(d, (m.get(d) || 0) | (r.sender === me.id ? 1 : 2));
    }
    const out = {};
    for (const [peer, m] of per) {
      let d = today, risk = false;
      if (m.get(d) !== 3) { risk = true; d--; }
      let n = 0; while (m.get(d) === 3) { n++; d--; }
      if (n >= 2 || (n === 1 && !risk)) out[peer] = { n, risk };
    }
    return json({ streaks: out });
  }
  if (path === '/api/announcements') {
    const a = await db.prepare('SELECT id, text, created FROM announcements WHERE created > ? ORDER BY id DESC LIMIT 1').bind(now() - 14 * 864e5).first();
    return json({ announcement: a || null });
  }

  if (path === '/api/me/export') {
    if (rate('ex:' + me.id, 5, 3600000)) return TOO_FAST();
    const id = me.id, all = async (q, ...b) => (await db.prepare(q).bind(...b).all()).results;
    const u = await db.prepare('SELECT id, username, name, bio, avatar, email, email_ok, private, created, birth_year, consent_at FROM users WHERE id = ?').bind(id).first();
    const data = {
      exported_at: new Date().toISOString(), service: 'Clik', profile: u,
      posts: await all('SELECT * FROM posts WHERE user_id = ?', id),
      reels: await all('SELECT * FROM reels WHERE user_id = ?', id),
      stories: await all('SELECT * FROM stories WHERE user_id = ?', id),
      comments: await all('SELECT * FROM comments WHERE user_id = ?', id),
      messages: await all('SELECT m.id, s.username AS from_user, r.username AS to_user, m.kind, m.body, m.created FROM messages m JOIN users s ON s.id = m.sender JOIN users r ON r.id = m.recipient WHERE m.sender = ?1 OR m.recipient = ?1 ORDER BY m.id', id),
      following: await all('SELECT u.username FROM follows f JOIN users u ON u.id = f.followee WHERE f.follower = ?', id),
      followers: await all('SELECT u.username FROM follows f JOIN users u ON u.id = f.follower WHERE f.followee = ?', id),
      blocked: await all('SELECT u.username FROM blocks b JOIN users u ON u.id = b.blocked WHERE b.blocker = ?', id),
      devices_notifications: (await db.prepare('SELECT COUNT(*) AS n FROM push_subs WHERE user_id = ?').bind(id).first()).n,
    };
    if (url.searchParams.get('format') === 'pdf') {
      const d = x => x ? new Date(x).toLocaleDateString('fr-FR') : '-';
      const L = [{ t: 'Clik - Mes données', s: 20, b: 1 }, { t: 'Exporté le ' + new Date().toLocaleString('fr-FR') + '. Ce document contient les informations que Clik conserve sur ton compte.', s: 10, gap: 4 }];
      const H = t => L.push({ t, s: 14, b: 1, gap: 16 });
      const R = t => L.push({ t, s: 10 });
      H('Ton compte');
      R('Nom : ' + u.name); R('Pseudo : @' + u.username); R('Bio : ' + (u.bio || '-')); R('E-mail : ' + (u.email || '-') + (u.email && !u.email_ok ? ' (non confirmé)' : '')); R('Compte privé : ' + (u.private ? 'oui' : 'non')); R('Année de naissance : ' + (u.birth_year || '-')); R('Compte créé le : ' + d(u.created)); R('Consentement donné le : ' + d(u.consent_at));
      H('Abonnements'); R('Tu suis ' + data.following.length + ' personne(s) : ' + (data.following.map(x => '@' + x.username).join(', ') || '-')); R('Tes ' + data.followers.length + ' abonné(s) : ' + (data.followers.map(x => '@' + x.username).join(', ') || '-'));
      if (data.blocked.length) R('Comptes bloqués : ' + data.blocked.map(x => '@' + x.username).join(', '));
      H('Publications (' + data.posts.length + ')'); data.posts.slice(0, 300).forEach(x => R('- ' + d(x.created) + ' : ' + (x.caption || '(sans légende)')));
      H('Reels (' + data.reels.length + ')'); data.reels.slice(0, 300).forEach(x => R('- ' + d(x.created) + ' : ' + (x.caption || '(sans légende)')));
      H('Stories actives (' + data.stories.length + ')'); data.stories.slice(0, 100).forEach(x => R('- ' + d(x.created) + ' : ' + (x.caption || '(sans légende)')));
      H('Commentaires (' + data.comments.length + ')'); data.comments.slice(0, 300).forEach(x => R('- ' + d(x.created) + ' : ' + x.body));
      H('Messages (' + data.messages.length + ')'); data.messages.slice(0, 1500).forEach(x => R('- ' + d(x.created) + ' ' + x.from_user + ' -> ' + x.to_user + ' : ' + (x.kind === 'text' ? x.body : '[' + x.kind + ']')));
      H('Appareils'); R(data.devices_notifications + ' appareil(s) avec notifications.');
      return new Response(pdfFromLines(L), { headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="clik-mes-donnees.pdf"', 'cache-control': 'no-store' } });
    }
    return new Response(JSON.stringify(data, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="clik-mes-donnees.json"', 'cache-control': 'no-store' } });
  }

  if (path.startsWith('/api/admin/')) {
    if (!isAdmin(env, me)) return err('Accès réservé à l’équipe.', 403);
    const q = async (sql, ...b) => (await db.prepare(sql).bind(...b).all()).results;
    const n = async t => (await db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first()).n;
    if (path === '/api/admin/stats') {
      const day = 864e5, t0 = now() - 14 * day;
      return json({
        totals: { users: await n('users'), messages: await n('messages'), posts: await n('posts'), reels: await n('reels'), stories: await n('stories'), comments: await n('comments'), follows: await n('follows'), suspended: (await db.prepare('SELECT COUNT(*) AS n FROM users WHERE suspended = 1').first()).n },
        signups: await q("SELECT date(created/1000,'unixepoch') AS d, COUNT(*) AS n FROM users WHERE created > ? GROUP BY d ORDER BY d", t0),
        messagesPerDay: await q("SELECT date(created/1000,'unixepoch') AS d, COUNT(*) AS n FROM messages WHERE created > ? GROUP BY d ORDER BY d", t0),
        postsPerDay: await q("SELECT date(created/1000,'unixepoch') AS d, COUNT(*) AS n FROM posts WHERE created > ? GROUP BY d ORDER BY d", t0),
        reportsOpen: (await db.prepare("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'").first()).n,
        verified: (await db.prepare('SELECT COUNT(*) AS n FROM users WHERE verified = 1').first()).n,
        activeToday: (await db.prepare('SELECT COUNT(DISTINCT sender) AS n FROM messages WHERE created > ?').bind(now() - day).first()).n,
        online: 0,
      });
    }
    if (path === '/api/admin/reports') {
      const st = url.searchParams.get('status') === 'closed' ? "r.status != 'open'" : "r.status = 'open'";
      const rows = await q(`SELECT r.id, r.kind, r.target, r.reason, r.note, r.created, r.status, ru.username AS reporter FROM reports r LEFT JOIN users ru ON ru.id = r.reporter WHERE ${st} ORDER BY r.id DESC LIMIT 80`);
      for (const r of rows) {
        const tb = { user: 'users', post: 'posts', reel: 'reels', story: 'stories', comment: 'comments' }[r.kind];
        if (r.kind === 'user') r.who = (await db.prepare('SELECT username, name, suspended FROM users WHERE id = ?').bind(r.target).first()) || null;
        else if (tb) r.item = (await db.prepare(`SELECT t.id, ${r.kind === 'comment' ? 't.body AS caption, NULL AS media' : 't.caption, t.media'}, u.username FROM ${tb} t JOIN users u ON u.id = t.user_id WHERE t.id = ?`).bind(r.target).first()) || null;
      }
      return json({ reports: rows });
    }
    if (path === '/api/admin/cmd' && req.method === 'POST') {
      const line = String(body.line || '').trim().slice(0, 400);
      if (!line) return json({ out: [] });
      return json(await runCmd(env, me, line, req));
    }
    if (path === '/api/admin/log') return json({ log: await q('SELECT id, admin_name, action, target, detail, created FROM admin_log ORDER BY id DESC LIMIT 100') });
    if (path === '/api/admin/users') {
      const term = String(url.searchParams.get('q') || '').trim().replace(/[%_]/g, '').slice(0, 40);
      const rows = await q(`SELECT u.id, u.username, u.name, u.email, u.email_ok, u.created, u.suspended, u.is_admin, u.verified, u.vstyle, u.birth_year,
        (SELECT COUNT(*) FROM posts WHERE user_id = u.id) AS posts, (SELECT COUNT(*) FROM reels WHERE user_id = u.id) AS reels,
        (SELECT COUNT(*) FROM follows WHERE followee = u.id) AS followers, (SELECT COUNT(*) FROM messages WHERE sender = u.id) AS sent
        FROM users u WHERE (?1 = '' OR u.username LIKE '%' || ?1 || '%' OR u.name LIKE '%' || ?1 || '%' OR u.email LIKE '%' || ?1 || '%') ORDER BY u.id DESC LIMIT 100`, term);
      return json({ users: rows });
    }
    if (path === '/api/admin/content') {
      const kind = ['posts', 'reels', 'stories'].includes(url.searchParams.get('kind')) ? url.searchParams.get('kind') : 'posts';
      return json({ kind, items: await q(`SELECT c.id, c.media, c.caption, c.created, u.username FROM ${kind} c JOIN users u ON u.id = c.user_id ORDER BY c.id DESC LIMIT 60`) });
    }
    if (req.method === 'POST') {
      if (path === '/api/admin/post-as') {
        const t = await db.prepare('SELECT id, username FROM users WHERE username = ? AND suspended = 0').bind(String(body.as || '').trim().replace(/^@/, '').toLowerCase()).first();
        if (!t) return err('Compte introuvable.', 404);
        const caption = String(body.caption || '').trim().slice(0, 300);
        const info = typeof body.media === 'string' ? await hub(env).mediaInfo(body.media) : null;
        if (!info || info.owner !== me.id) return err('Ajoute d’abord un fichier.');
        let id, kind;
        if (info.mime.startsWith('video/')) {
          kind = 'reel'; await hub(env).setMediaOwner(body.media, t.id);
          id = (await db.prepare('INSERT INTO reels(user_id, media, caption, created) VALUES (?,?,?,?) RETURNING id').bind(t.id, body.media, caption.slice(0, 200), now()).first()).id;
        } else if (info.mime.startsWith('image/')) {
          kind = 'post'; const cm = await cleanMeta(env, t, null); await hub(env).setMediaOwner(body.media, t.id);
          id = (await db.prepare('INSERT INTO posts(user_id, media, caption, meta, created) VALUES (?,?,?,?,?) RETURNING id').bind(t.id, body.media, caption, cm.meta, now()).first()).id;
        } else return err('Format non pris en charge.');
        await logAdmin(env, me, 'post-as', '@' + t.username, kind + ' #' + id);
        return json({ ok: true, kind, id });
      }
      if (path === '/api/admin/verify') {
        const id = Number(body.id), st = VSTYLES.includes(body.style) ? body.style : null;
        const t = await db.prepare('SELECT username FROM users WHERE id = ?').bind(id).first(); if (!t) return err('Introuvable.', 404);
        await db.prepare('UPDATE users SET verified = ?, vstyle = ? WHERE id = ?').bind(st ? 1 : 0, st, id).run(); sessionCache.clear();
        await logAdmin(env, me, st ? 'verify' : 'unverify', '@' + t.username, st);
        return json({ ok: true });
      }
      if (path === '/api/admin/announce') {
        const text = String(body.text || '').trim().slice(0, 300); if (!text) return err('Écris un message.');
        await db.prepare('INSERT INTO announcements(text, admin_id, created) VALUES (?,?,?)').bind(text, me.id, now()).run();
        await logAdmin(env, me, 'announce', null, text); return json({ ok: true });
      }
      if (path === '/api/admin/report-handle') {
        const r = await db.prepare('SELECT * FROM reports WHERE id = ?').bind(Number(body.id)).first(); if (!r) return err('Introuvable.', 404);
        const act = ['dismiss', 'remove', 'suspend', 'done'].includes(body.action) ? body.action : 'done';
        if (act === 'remove' && ['post', 'reel', 'story'].includes(r.kind)) {
          const tb = r.kind + 's', row = await db.prepare(`SELECT * FROM ${tb} WHERE id = ?`).bind(r.target).first();
          if (row) { await dropMedia(env, row, row.user_id); await db.prepare(`DELETE FROM ${tb} WHERE id = ?`).bind(r.target).run(); }
        } else if (act === 'remove' && r.kind === 'comment') await db.prepare('DELETE FROM comments WHERE id = ?').bind(r.target).run();
        if (act === 'suspend') {
          let uid = r.target;
          if (r.kind !== 'user') { const tb = { post: 'posts', reel: 'reels', story: 'stories', comment: 'comments' }[r.kind]; uid = tb ? (await db.prepare(`SELECT user_id FROM ${tb} WHERE id = ?`).bind(r.target).first())?.user_id : 0; }
          if (uid && uid !== me.id) { await db.batch([db.prepare('UPDATE users SET suspended = 1 WHERE id = ?').bind(uid), db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(uid)]); sessionCache.clear(); }
        }
        await db.prepare("UPDATE reports SET status = ?, handled_by = ?, handled_at = ? WHERE id = ?").bind(act === 'dismiss' ? 'dismissed' : 'handled', me.id, now(), r.id).run();
        await logAdmin(env, me, 'report-' + act, r.kind + '#' + r.target, r.reason); return json({ ok: true });
      }
      if (path === '/api/admin/suspend') {
        const id = Number(body.id); if (id === me.id) return err('Tu ne peux pas te suspendre toi-même.');
        await db.batch([db.prepare('UPDATE users SET suspended = ? WHERE id = ?').bind(body.on ? 1 : 0, id), db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id)]);
        sessionCache.clear(); await logAdmin(env, me, body.on ? 'suspend' : 'unsuspend', '#' + id); return json({ ok: true });
      }
      if (path === '/api/admin/delete-user') {
        const id = Number(body.id); if (id === me.id) return err('Utilise « Supprimer mon compte » pour toi-même.');
        await logAdmin(env, me, 'delete-user', '#' + id); await eraseUser(env, id); return json({ ok: true });
      }
      if (path === '/api/admin/remove') {
        const kind = ['posts', 'reels', 'stories'].includes(body.kind) ? body.kind : null, id = Number(body.id);
        if (!kind) return err('Type inconnu.');
        const r = await db.prepare(`SELECT * FROM ${kind} WHERE id = ?`).bind(id).first();
        if (!r) return err('Introuvable.', 404);
        await dropMedia(env, r, r.user_id);
        await db.prepare(`DELETE FROM ${kind} WHERE id = ?`).bind(id).run();
        await logAdmin(env, me, 'remove-' + kind, '#' + id);
        return json({ ok: true });
      }
      if (path === '/api/admin/role') {
        const id = Number(body.id); if (id === me.id) return err('Impossible sur ton propre compte.');
        await db.prepare('UPDATE users SET is_admin = ? WHERE id = ?').bind(body.on ? 1 : 0, id).run(); sessionCache.clear(); await logAdmin(env, me, body.on ? 'make-staff' : 'remove-staff', '#' + id); return json({ ok: true });
      }
    }
    return err('Introuvable.', 404);
  }

  if (path === '/api/push/key') return json({ key: (await vapid(db)).pub });
  if (path === '/api/push/subscribe' && req.method === 'POST') {
    const sub = body.subscription || {};
    const ep = String(sub.endpoint || ''), k = sub.keys || {};
    if (!/^https:\/\//.test(ep) || ep.length > 600 || typeof k.p256dh !== 'string' || typeof k.auth !== 'string') return err('Abonnement invalide.');
    await db.prepare('INSERT INTO push_subs(user_id, endpoint, p256dh, auth, created) VALUES (?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth').bind(me.id, ep, k.p256dh, k.auth, now()).run();
    return json({ ok: true });
  }
  if (path === '/api/push/unsubscribe' && req.method === 'POST') {
    await db.prepare('DELETE FROM push_subs WHERE endpoint = ? AND user_id = ?').bind(String(body.endpoint || ''), me.id).run();
    return json({ ok: true });
  }

  if (path === '/api/posts/save' && req.method === 'POST') {
    const id = Number(body.id), on = body.on !== false;
    if (on) {
      const po = await db.prepare(`SELECT t.id FROM posts t WHERE t.id = ?1 AND ${NOT_BLOCKED('t.user_id')} AND ${CAN_SEE('t.user_id')}`).bind(id, me.id).first();
      if (!po) return err('Publication introuvable.', 404);
      await db.prepare('INSERT OR IGNORE INTO saves(user_id, post_id, created) VALUES (?,?,?)').bind(me.id, id, now()).run();
    } else await db.prepare('DELETE FROM saves WHERE user_id = ? AND post_id = ?').bind(me.id, id).run();
    return json({ saved: on });
  }
  if (path === '/api/saves') {
    const { results } = await db.prepare(`SELECT t.id, t.media, t.caption, t.meta, t.created, t.pinned, u.id AS uid, u.username, u.name, u.avatar,
      (SELECT COUNT(*) FROM comments WHERE kind = 'post' AND target = t.id) AS comments, (SELECT COUNT(*) FROM post_likes WHERE post_id = t.id) AS likes,
      EXISTS(SELECT 1 FROM post_likes WHERE post_id = t.id AND user_id = ?2) AS liked, 1 AS saved
      FROM saves sv JOIN posts t ON t.id = sv.post_id JOIN users u ON u.id = t.user_id
      WHERE sv.user_id = ?2 AND ${NOT_BLOCKED('t.user_id')} AND ${CAN_SEE('t.user_id')} ORDER BY sv.created DESC LIMIT 100`).bind(0, me.id).all();
    return json({ posts: results.map(r => ({ id: r.id, media: r.media, caption: r.caption, meta: r.meta, created: r.created, pinned: 0, comments: r.comments, likes: r.likes, liked: r.liked, saved: 1, author: { id: r.uid, username: r.username, name: r.name, avatar: r.avatar } })) });
  }

  if (path === '/api/posts/like' && req.method === 'POST') {
    const id = Number(body.id);
    const po = await db.prepare(`SELECT t.user_id FROM posts t WHERE t.id = ?1 AND ${NOT_BLOCKED('t.user_id')} AND ${CAN_SEE('t.user_id')}`).bind(id, me.id).first();
    if (!po) return err('Publication introuvable.', 404);
    const like = body.like !== false;
    const [w, cnt] = await db.batch([
      like ? db.prepare('INSERT OR IGNORE INTO post_likes(post_id, user_id) VALUES (?,?)').bind(id, me.id) : db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').bind(id, me.id),
      db.prepare('SELECT COUNT(*) AS n FROM post_likes WHERE post_id = ?').bind(id)
    ]);
    if (like && w.meta.changes && po.user_id !== me.id) { try { await hub(env).notify(po.user_id, 'post:like', { from: publicUser(me), post: id }); } catch {} }
    return json({ liked: like, likes: cnt.results[0].n });
  }
  if (path === '/api/posts/edit' && req.method === 'POST') {
    const r = await db.prepare('UPDATE posts SET caption = ? WHERE id = ? AND user_id = ?').bind(String(body.caption || '').trim().slice(0, 300), Number(body.id), me.id).run();
    return r.meta.changes ? json({ ok: true }) : err('Publication introuvable.', 404);
  }

  if (path === '/api/stories/view' && req.method === 'POST') {
    const id = Number(body.id);
    const st = await db.prepare(`SELECT s.user_id FROM stories s WHERE s.id = ?1 AND s.user_id != ?2 AND (EXISTS(SELECT 1 FROM follows f WHERE f.follower = ?2 AND f.followee = s.user_id AND f.pending = 0)) AND (s.audience = 'all' OR EXISTS(SELECT 1 FROM close_friends cf WHERE cf.owner = s.user_id AND cf.friend = ?2)) AND ${NOT_BLOCKED('s.user_id')}`).bind(id, me.id).first();
    if (st) await db.prepare('INSERT OR IGNORE INTO story_views(story_id, user_id, created) VALUES (?,?,?)').bind(id, me.id, now()).run();
    return json({ ok: true });
  }
  if (path === '/api/stories/vote' && req.method === 'POST') {
    const id = Number(body.id), opt = Math.floor(Number(body.opt));
    const st = await db.prepare(`SELECT s.user_id, s.meta FROM stories s WHERE s.id = ?1 AND s.created >= ?3 AND (s.user_id = ?2 OR (EXISTS(SELECT 1 FROM follows f WHERE f.follower = ?2 AND f.followee = s.user_id AND f.pending = 0) AND (s.audience = 'all' OR EXISTS(SELECT 1 FROM close_friends cf WHERE cf.owner = s.user_id AND cf.friend = ?2)))) AND ${NOT_BLOCKED('s.user_id')}`).bind(id, me.id, now() - STORY_HOURS * 3600e3).first();
    if (!st) return err('Story introuvable.', 404);
    let n = 0; try { n = (JSON.parse(st.meta).layers.find(l => l.t === 'poll') || { o: [] }).o.length; } catch {}
    if (!(opt >= 0 && opt < n)) return err('Choix invalide.', 400);
    if (st.user_id === me.id) return err('Tu ne peux pas voter à ton propre sondage.', 400);
    await db.prepare('INSERT OR REPLACE INTO story_votes(story_id, user_id, opt) VALUES (?,?,?)').bind(id, me.id, opt).run();
    const { results } = await db.prepare('SELECT opt, COUNT(*) AS n FROM story_votes WHERE story_id = ? GROUP BY opt').bind(id).all();
    const counts = []; for (const r of results) counts[r.opt] = r.n;
    return json({ counts: Array.from({ length: n }, (_, i) => counts[i] || 0), mine: opt });
  }
  if (path === '/api/stories/viewers' && req.method === 'GET') {
    const id = Number(url.searchParams.get('id'));
    if (!(await db.prepare('SELECT 1 FROM stories WHERE id = ? AND user_id = ?').bind(id, me.id).first())) return err('Story introuvable.', 404);
    const { results } = await db.prepare(`SELECT u.id, u.username, u.name, u.avatar, v.created, EXISTS(SELECT 1 FROM story_likes l WHERE l.story_id = v.story_id AND l.user_id = u.id) AS liked
      FROM story_views v JOIN users u ON u.id = v.user_id WHERE v.story_id = ?1 ORDER BY v.created DESC LIMIT 300`).bind(id).all();
    return json({ viewers: results.map(r => ({ ...r, liked: !!r.liked })) });
  }
  if (path === '/api/stories/archive' && req.method === 'GET') {
    const { results } = await db.prepare(`SELECT s.id, s.media, s.kind, s.caption, s.meta, s.created, s.audience,
      (SELECT COUNT(*) FROM story_likes WHERE story_id = s.id) AS likes, (SELECT COUNT(*) FROM story_views WHERE story_id = s.id) AS views
      FROM stories s WHERE s.user_id = ? ORDER BY s.id DESC LIMIT 200`).bind(me.id).all();
    return json({ stories: results.map(r => ({ ...r, meta: parseMeta(r) })) });
  }
  if (path === '/api/stories/edit' && req.method === 'POST') {
    const st = await db.prepare('SELECT id, caption, audience FROM stories WHERE id = ? AND user_id = ?').bind(Number(body.id), me.id).first();
    if (!st) return err('Story introuvable.', 404);
    const caption = typeof body.caption === 'string' ? body.caption.trim().slice(0, 150) : st.caption;
    const audience = body.audience === 'close' ? 'close' : body.audience === 'all' ? 'all' : st.audience;
    await db.prepare('UPDATE stories SET caption = ?, audience = ? WHERE id = ?').bind(caption, audience, st.id).run();
    return json({ ok: true, caption, audience });
  }

  if (path === '/api/activity' && req.method === 'GET') {
    const { results } = await db.prepare(`SELECT a.id, a.kind, a.target, a.text, a.created, u.id AS uid, u.username, u.name, u.avatar
      FROM activity a JOIN users u ON u.id = a.from_id WHERE a.user_id = ?1 AND ${NOT_BLOCKED('a.from_id')} ORDER BY a.id DESC LIMIT 80`).bind(me.id, me.id).all();
    const seen = (await db.prepare('SELECT activity_seen FROM users WHERE id = ?').bind(me.id).first()).activity_seen;
    return json({ items: results.map(r => ({ id: r.id, kind: r.kind, target: r.target, text: r.text, created: r.created, fresh: r.created > seen, user: { id: r.uid, username: r.username, name: r.name, avatar: r.avatar } })) });
  }
  if (path === '/api/activity/seen' && req.method === 'POST') {
    await db.prepare('UPDATE users SET activity_seen = ? WHERE id = ?').bind(now(), me.id).run();
    return json({ ok: true });
  }

  if (path === '/api/posts' && req.method === 'POST') {
    if (rate('post:' + me.id, 10, 3600.0)) return TOO_FAST();
    const caption = String(body.caption || '').trim().slice(0, 300);
    const cm = await cleanMeta(env, me, body.meta);
    if (!cm) return err('Publication trop chargée.');
    const media = typeof body.media === 'string' ? body.media : '';
    if (media) {
      const info = await hub(env).mediaInfo(media);
      if (!info || info.owner !== me.id || !info.mime.startsWith('image/')) return err('Ajoute une photo.');
    } else if (cm.parsed.bg === undefined) return err('Ajoute une photo ou choisis un fond.');
    let thumb = null;
    if (media && typeof body.thumb === 'string' && body.thumb) { const ti = await hub(env).mediaInfo(body.thumb); if (ti && ti.owner === me.id && ti.mime.startsWith('image/')) thumb = body.thumb; }
    const post = await db.prepare('INSERT INTO posts(user_id, media, caption, meta, created, thumb) VALUES (?,?,?,?,?,?) RETURNING id').bind(me.id, media, caption, cm.meta, now(), thumb).first();
    for (const uid of cm.mentions) if (uid !== me.id) await hub(env).notify(uid, 'mention', { from: publicUser(me), where: 'publication' });
    return json({ id: post.id });
  }
  m = path.match(/^\/api\/posts\/(\d+)$/);
  if (m && req.method === 'GET') {
    const uid = Number(m[1]);
    if (uid !== me.id && await db.prepare('SELECT 1 FROM blocks WHERE blocker = ? AND blocked = ?').bind(uid, me.id).first()) return json({ posts: [] });
    const vis = await db.prepare(`SELECT 1 AS ok FROM users t WHERE t.id = ?1 AND ${CAN_SEE('t.id')}`).bind(uid, me.id).first();
    if (!vis) return json({ posts: [] });
    const { results } = await db.prepare('SELECT id, media, caption, meta, created, pinned FROM posts WHERE user_id = ? ORDER BY pinned DESC, id DESC LIMIT 60').bind(uid).all();
    return json({ posts: results.map(r => ({ ...r, meta: parseMeta(r) })) });
  }
  if (path === '/api/posts/pin' && req.method === 'POST') {
    const id = Number(body.id), pin = body.pin !== false;
    const post = await db.prepare('SELECT id FROM posts WHERE id = ? AND user_id = ?').bind(id, me.id).first();
    if (!post) return err('Publication introuvable.', 404);
    if (pin) {
      const n = await db.prepare('SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND pinned = 1').bind(me.id).first();
      if (n.n >= 3) return err('Tu peux épingler 3 publications au maximum.', 400);
    }
    await db.prepare('UPDATE posts SET pinned = ? WHERE id = ?').bind(pin ? 1 : 0, id).run();
    return json({ pinned: pin });
  }
  if (path === '/api/posts/delete' && req.method === 'POST') {
    const post = await db.prepare('SELECT id, media, meta, thumb FROM posts WHERE id = ? AND user_id = ?').bind(Number(body.id), me.id).first();
    if (!post) return err('Publication introuvable.', 404);
    await db.batch([db.prepare('DELETE FROM posts WHERE id = ?').bind(post.id), db.prepare("DELETE FROM comments WHERE kind = 'post' AND target = ?").bind(post.id), db.prepare('DELETE FROM post_likes WHERE post_id = ?').bind(post.id)]);
    await dropMedia(env, post, me.id);
    if (post.thumb) { try { await hub(env).deleteMedia(post.thumb, me.id); } catch {} }
    return json({ ok: true });
  }

  if (path === '/api/stories' && req.method === 'POST') {
    if (rate('st:' + me.id, 30, 3600000)) return TOO_FAST();
    const caption = String(body.caption || '').trim().slice(0, 150);
    const cm = await cleanMeta(env, me, body.meta);
    if (!cm) return err('Story trop chargée.');
    const media = typeof body.media === 'string' ? body.media : '';
    let kind = 'image';
    if (media) {
      const info = await hub(env).mediaInfo(media);
      if (!info || info.owner !== me.id || !/^(image|video)\//.test(info.mime)) return err('Ajoute une photo ou une vidéo.');
      kind = info.mime.startsWith('video/') ? 'video' : 'image';
    } else if (cm.parsed.bg === undefined) return err('Ajoute une photo, une vidéo ou choisis un fond.');
    const audience = body.audience === 'close' ? 'close' : 'all';
    const story = await db.prepare('INSERT INTO stories(user_id, media, kind, caption, meta, created, audience) VALUES (?,?,?,?,?,?,?) RETURNING id').bind(me.id, media, kind, caption, cm.meta, now(), audience).first();
    for (const uid of cm.mentions) if (uid !== me.id) await hub(env).notify(uid, 'mention', { from: publicUser(me), where: 'story' });
    return json({ id: story.id });
  }
  if (path === '/api/stories' && req.method === 'GET') {
    const { results } = await db.prepare(`SELECT s.id, s.media, s.kind, s.caption, s.meta, s.created, s.audience, (SELECT COUNT(*) FROM story_likes WHERE story_id = s.id) AS likes, (SELECT COUNT(*) FROM story_views WHERE story_id = s.id) AS views, EXISTS(SELECT 1 FROM story_likes WHERE story_id = s.id AND user_id = ?2) AS liked, u.id AS uid, u.username, u.name, u.avatar
      FROM stories s JOIN users u ON u.id = s.user_id
      WHERE s.created >= ?1 AND (s.user_id = ?2 OR s.user_id IN (SELECT followee FROM follows WHERE follower = ?2 AND pending = 0)) AND (s.audience = 'all' OR s.user_id = ?2 OR EXISTS(SELECT 1 FROM close_friends cf WHERE cf.owner = s.user_id AND cf.friend = ?2)) AND ${NOT_BLOCKED('s.user_id')}
      ORDER BY s.id ASC LIMIT 300`).bind(now() - STORY_HOURS * 3600e3, me.id).all();
    const groups = new Map();
    for (const r of results) {
      if (!groups.has(r.uid)) groups.set(r.uid, { user: { id: r.uid, username: r.username, name: r.name, avatar: r.avatar }, stories: [] });
      groups.get(r.uid).stories.push({ id: r.id, media: r.media, kind: r.kind, caption: r.caption, meta: parseMeta(r), created: r.created, audience: r.audience, likes: r.likes, views: r.views, liked: !!r.liked });
    }
    const ids = results.filter(r => /"t":"poll"/.test(r.meta || '')).map(r => r.id);
    if (ids.length) {
      const { results: vr } = await db.prepare(`SELECT story_id, opt, COUNT(*) AS n, SUM(user_id = ?1) AS mine FROM story_votes WHERE story_id IN (${ids.map(() => '?').join(',')}) GROUP BY story_id, opt`).bind(me.id, ...ids).all();
      for (const g of groups.values()) for (const st of g.stories) if (ids.includes(st.id)) { st.poll = { counts: [], mine: -1 }; for (const v of vr) if (v.story_id === st.id) { st.poll.counts[v.opt] = v.n; if (v.mine) st.poll.mine = v.opt; } }
    }
    const list = [...groups.values()].sort((a, b) => (a.user.id === me.id ? -1 : b.user.id === me.id ? 1 : b.stories[b.stories.length - 1].id - a.stories[a.stories.length - 1].id));
    return json({ groups: list });
  }
  if (path === '/api/stories/delete' && req.method === 'POST') {
    const st = await db.prepare('SELECT id, media, meta FROM stories WHERE id = ? AND user_id = ?').bind(Number(body.id), me.id).first();
    if (!st) return err('Story introuvable.', 404);
    await db.batch([db.prepare('DELETE FROM stories WHERE id = ?').bind(st.id), db.prepare('DELETE FROM story_likes WHERE story_id = ?').bind(st.id)]);
    await dropMedia(env, st, me.id);
    return json({ ok: true });
  }

  if (path === '/api/stories/like' && req.method === 'POST') {
    const id = Number(body.id);
    const st = await db.prepare(`SELECT s.user_id FROM stories s WHERE s.id = ?1 AND s.created >= ?3 AND (s.user_id = ?2 OR EXISTS(SELECT 1 FROM follows f WHERE f.follower = ?2 AND f.followee = s.user_id AND f.pending = 0)) AND (s.audience = 'all' OR s.user_id = ?2 OR EXISTS(SELECT 1 FROM close_friends cf WHERE cf.owner = s.user_id AND cf.friend = ?2)) AND ${NOT_BLOCKED('s.user_id')}`).bind(id, me.id, now() - STORY_HOURS * 3600e3).first();
    if (!st) return err('Story introuvable.', 404);
    const like = body.like !== false;
    const [w, cnt] = await db.batch([
      like ? db.prepare('INSERT OR IGNORE INTO story_likes(story_id, user_id) VALUES (?,?)').bind(id, me.id) : db.prepare('DELETE FROM story_likes WHERE story_id = ? AND user_id = ?').bind(id, me.id),
      db.prepare('SELECT COUNT(*) AS n FROM story_likes WHERE story_id = ?').bind(id)
    ]);
    if (like && w.meta.changes && st.user_id !== me.id) { try { await hub(env).notify(st.user_id, 'story:like', { from: publicUser(me), story: id }); } catch {} }
    return json({ liked: like, likes: cnt.results[0].n });
  }

  const commentTarget = async (kind, id) => {
    const table = kind === 'reel' ? 'reels' : kind === 'post' ? 'posts' : null;
    if (!table || !id) return null;
    return db.prepare(`SELECT t.user_id FROM ${table} t WHERE t.id = ?1 AND ${NOT_BLOCKED('t.user_id')} AND ${CAN_SEE('t.user_id')}`).bind(id, me.id).first();
  };
  if (path === '/api/comments' && req.method === 'GET') {
    const kind = url.searchParams.get('kind'), id = Number(url.searchParams.get('id'));
    const t = await commentTarget(kind, id);
    if (!t) return err('Introuvable.', 404);
    const { results } = await db.prepare(`SELECT c.id, c.body, c.created, u.id AS uid, u.username, u.name, u.avatar FROM comments c JOIN users u ON u.id = c.user_id
      WHERE c.kind = ?1 AND c.target = ?3 AND ${NOT_BLOCKED('c.user_id')} ORDER BY c.id DESC LIMIT 100`).bind(kind, me.id, id).all();
    return json({ comments: results.reverse().map(c => ({ id: c.id, body: c.body, created: c.created, user: { id: c.uid, username: c.username, name: c.name, avatar: c.avatar }, canDelete: c.uid === me.id || t.user_id === me.id })) });
  }
  if (path === '/api/comments' && req.method === 'POST') {
    if (rate('cm:' + me.id, 20, 60000)) return TOO_FAST();
    const kind = body.kind, id = Number(body.id);
    const text = String(body.body || '').trim().slice(0, 300);
    if (!text) return err('Écris quelque chose.');
    const t = await commentTarget(kind, id);
    if (!t) return err('Introuvable.', 404);
    if (t.user_id !== me.id && await db.prepare('SELECT 1 FROM blocks WHERE blocker = ? AND blocked = ?').bind(me.id, t.user_id).first()) return err('Impossible de commenter.', 403);
    const c = await db.prepare('INSERT INTO comments(kind, target, user_id, body, created) VALUES (?,?,?,?,?) RETURNING id, created').bind(kind, id, me.id, text, now()).first();
    if (t.user_id !== me.id) { try { await hub(env).notify(t.user_id, 'comment', { from: publicUser(me), kind, target: id, text: text.slice(0, 80) }); } catch {} }
    return json({ comment: { id: c.id, body: text, created: c.created, user: publicUser(me), canDelete: true } });
  }
  if (path === '/api/comments/delete' && req.method === 'POST') {
    const c = await db.prepare('SELECT id, kind, target, user_id FROM comments WHERE id = ?').bind(Number(body.id)).first();
    if (!c) return json({ ok: true });
    let ok = c.user_id === me.id;
    if (!ok) { const o = await db.prepare(`SELECT user_id FROM ${c.kind === 'reel' ? 'reels' : 'posts'} WHERE id = ?`).bind(c.target).first(); ok = o && o.user_id === me.id; }
    if (!ok) return err('Non autorisé.', 403);
    await db.prepare('DELETE FROM comments WHERE id = ?').bind(c.id).run();
    return json({ ok: true });
  }

  if (path === '/api/reels' && req.method === 'POST') {
    if (rate('re:' + me.id, 15, 3600000)) return TOO_FAST();
    const caption = String(body.caption || '').trim().slice(0, 200);
    const info = typeof body.media === 'string' ? await hub(env).mediaInfo(body.media) : null;
    if (!info || info.owner !== me.id || !info.mime.startsWith('video/')) return err('Ajoute une vidéo.');
    const r = await db.prepare('INSERT INTO reels(user_id, media, caption, created) VALUES (?,?,?,?) RETURNING id').bind(me.id, body.media, caption, now()).first();
    return json({ id: r.id });
  }
  if (path === '/api/reels' && req.method === 'GET') {
    const before = Number(url.searchParams.get('before')) || 9e15;
    const { results } = await db.prepare(`SELECT r.id, r.media, r.caption, r.created, u.id AS uid, u.username, u.name, u.avatar,
      (SELECT COUNT(*) FROM reel_likes WHERE reel_id = r.id) AS likes, (SELECT COUNT(*) FROM comments WHERE kind = 'reel' AND target = r.id) AS comments,
      EXISTS(SELECT 1 FROM reel_likes WHERE reel_id = r.id AND user_id = ?2) AS liked
      FROM reels r JOIN users u ON u.id = r.user_id
      WHERE r.id < ?1 AND ${NOT_BLOCKED('r.user_id')} AND ${CAN_SEE('r.user_id')} ORDER BY r.id DESC LIMIT 12`).bind(before, me.id).all();
    return json({ reels: results.map(r => ({ id: r.id, media: r.media, caption: r.caption, created: r.created, likes: r.likes, comments: r.comments, liked: !!r.liked, user: { id: r.uid, username: r.username, name: r.name, avatar: r.avatar } })), more: results.length === 12 });
  }
  if (path === '/api/reels/like' && req.method === 'POST') {

    const id = Number(body.id);
    const r = await db.prepare(`SELECT r.user_id FROM reels r WHERE r.id = ?1 AND ${NOT_BLOCKED('r.user_id')} AND ${CAN_SEE('r.user_id')} AND NOT EXISTS(SELECT 1 FROM blocks WHERE blocker = ?2 AND blocked = r.user_id)`).bind(id, me.id).first();
    if (!r) return err('Reel introuvable.', 404);
    let like = typeof body.like === 'boolean' ? body.like : null;
    if (like === null) like = !(await db.prepare('SELECT 1 FROM reel_likes WHERE reel_id = ? AND user_id = ?').bind(id, me.id).first());
    const [w, cnt] = await db.batch([
      like ? db.prepare('INSERT OR IGNORE INTO reel_likes(reel_id, user_id) VALUES (?,?)').bind(id, me.id) : db.prepare('DELETE FROM reel_likes WHERE reel_id = ? AND user_id = ?').bind(id, me.id),
      db.prepare('SELECT COUNT(*) AS n FROM reel_likes WHERE reel_id = ?').bind(id),
    ]);
    if (like && w.meta.changes && r.user_id !== me.id) { try { await hub(env).notify(r.user_id, 'reel:like', { from: publicUser(me), reel: id }); } catch {} }
    return json({ liked: like, likes: cnt.results[0].n });
  }
  if (path === '/api/reels/delete' && req.method === 'POST') {
    const r = await db.prepare('SELECT id, media FROM reels WHERE id = ? AND user_id = ?').bind(Number(body.id), me.id).first();
    if (!r) return err('Reel introuvable.', 404);
    await db.prepare('DELETE FROM reels WHERE id = ?').bind(r.id).run();
    await db.prepare('DELETE FROM reel_likes WHERE reel_id = ?').bind(r.id).run();
    await db.prepare("DELETE FROM comments WHERE kind = 'reel' AND target = ?").bind(r.id).run();
    await hub(env).deleteMedia(r.media, me.id);
    return json({ ok: true });
  }

  if (path === '/api/groups' && req.method === 'GET') {
    const { results } = await db.prepare(`
      SELECT g.id, g.name, g.owner, gm.role, gm.muted, gm.last_read,
        (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) AS members,
        (SELECT COUNT(*) FROM group_messages WHERE group_id = g.id AND id > gm.last_read AND sender != ?1 AND deleted = 0 AND kind != 'sys') AS unread,
        (SELECT json_object('id', m.id, 'sender', m.sender, 'kind', m.kind, 'body', m.body, 'created', m.created, 'deleted', m.deleted, 'name', (SELECT name FROM users WHERE id = m.sender))
           FROM group_messages m WHERE m.group_id = g.id ORDER BY m.id DESC LIMIT 1) AS last
      FROM group_members gm JOIN groups g ON g.id = gm.group_id WHERE gm.user_id = ?1`).bind(me.id).all();
    return json({ groups: results.map(r => ({ id: r.id, name: r.name, owner: r.owner, role: r.role, muted: !!r.muted, members: r.members, unread: r.unread, last: r.last ? JSON.parse(r.last) : null })) });
  }
  if (path === '/api/groups' && req.method === 'POST') {
    if (rate('gcreate:' + me.id, 10, 3600e3)) return TOO_FAST();
    const name = String(body.name || '').trim().slice(0, 40);
    if (!name) return err('Donne un nom au groupe.', 400);
    const ids = [...new Set((Array.isArray(body.members) ? body.members : []).map(Number).filter(x => x > 0 && x !== me.id))].slice(0, 49);
    if (!ids.length) return err('Ajoute au moins une personne.', 400);
    const ok = [];
    for (const id of ids) {
      const u = await db.prepare('SELECT id FROM users WHERE id = ? AND suspended = 0').bind(id).first();
      if (u && !(await db.prepare('SELECT 1 FROM blocks WHERE (blocker = ?1 AND blocked = ?2) OR (blocker = ?2 AND blocked = ?1)').bind(me.id, id).first())) ok.push(id);
    }
    if (!ok.length) return err('Impossible d’ajouter ces personnes.', 400);
    const g = await db.prepare('INSERT INTO groups(name, owner, created) VALUES (?,?,?) RETURNING id').bind(name, me.id, now()).first();
    await db.batch([db.prepare("INSERT INTO group_members(group_id, user_id, role, joined) VALUES (?,?, 'owner', ?)").bind(g.id, me.id, now()), ...ok.map(id => db.prepare("INSERT INTO group_members(group_id, user_id, role, joined) VALUES (?,?, 'member', ?)").bind(g.id, id, now()))]);
    await groupSys(env, g.id, `${me.name} a créé le groupe`);
    await groupPing(env, g.id, 'group:update', { id: g.id });
    return json({ id: g.id });
  }
  m = path.match(/^\/api\/groups\/(\d+)(?:\/(\w+))?$/);
  if (m) {
    const gid = Number(m[1]), act = m[2] || '';
    const mem = await db.prepare('SELECT * FROM group_members WHERE group_id = ? AND user_id = ?').bind(gid, me.id).first();
    if (!mem) return err('Groupe introuvable.', 404);
    const group = await db.prepare('SELECT * FROM groups WHERE id = ?').bind(gid).first();
    const staff = mem.role === 'owner' || mem.role === 'admin';
    if (!act && req.method === 'GET') {
      const before = Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
      const [{ results: msgs }, { results: members }] = await db.batch([
        db.prepare(`SELECT gm.id, gm.group_id, gm.sender, gm.kind, gm.body, gm.created, gm.deleted, gm.react, gm.ref, gm.votes, u.username, u.name, u.avatar, u.verified, u.vstyle FROM group_messages gm LEFT JOIN users u ON u.id = gm.sender WHERE gm.group_id = ? AND gm.id < ? ORDER BY gm.id DESC LIMIT 60`).bind(gid, before),
        db.prepare('SELECT u.id, u.username, u.name, u.avatar, u.verified, u.vstyle, gm.role FROM group_members gm JOIN users u ON u.id = gm.user_id WHERE gm.group_id = ? ORDER BY gm.joined').bind(gid)]);
      const last = msgs[0]?.id || 0;
      if (before === Number.MAX_SAFE_INTEGER && last > mem.last_read) await db.prepare('UPDATE group_members SET last_read = ? WHERE group_id = ? AND user_id = ?').bind(last, gid, me.id).run();
      return json({
        group: { id: gid, name: group.name, owner: group.owner, role: mem.role, muted: !!mem.muted },
        members: members.map(u => ({ ...publicUser(u), role: u.role })),
        messages: msgs.reverse().map(x => ({ id: x.id, group_id: gid, sender: x.sender, kind: x.kind, body: x.deleted ? '' : x.body, created: x.created, deleted: x.deleted, from: x.username ? publicUser({ id: x.sender, username: x.username, name: x.name, avatar: x.avatar, verified: x.verified, vstyle: x.vstyle }) : null })),
        more: msgs.length === 60,
      });
    }
    if (act === 'read' && req.method === 'POST') {
      await db.prepare('UPDATE group_members SET last_read = (SELECT COALESCE(MAX(id), 0) FROM group_messages WHERE group_id = ?1) WHERE group_id = ?1 AND user_id = ?2').bind(gid, me.id).run();
      return json({ ok: true });
    }
    if (act === 'mute' && req.method === 'POST') {
      await db.prepare('UPDATE group_members SET muted = ? WHERE group_id = ? AND user_id = ?').bind(body.on ? 1 : 0, gid, me.id).run();
      return json({ muted: !!body.on });
    }
    if (act === 'rename' && req.method === 'POST') {
      if (!staff) return err('Réservé aux admins du groupe.', 403);
      const name = String(body.name || '').trim().slice(0, 40); if (!name) return err('Donne un nom au groupe.', 400);
      await db.prepare('UPDATE groups SET name = ? WHERE id = ?').bind(name, gid).run();
      await groupSys(env, gid, `${me.name} a renommé le groupe « ${name} »`); await groupPing(env, gid, 'group:update', { id: gid });
      return json({ ok: true });
    }
    if (act === 'add' && req.method === 'POST') {
      if (!staff) return err('Réservé aux admins du groupe.', 403);
      const cnt = (await db.prepare('SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?').bind(gid).first()).n;
      const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(Number).filter(x => x > 0))].slice(0, 50 - cnt);
      const names = [];
      for (const id of ids) {
        const u = await db.prepare('SELECT id, name FROM users WHERE id = ? AND suspended = 0').bind(id).first();
        if (!u || await db.prepare('SELECT 1 FROM blocks WHERE (blocker = ?1 AND blocked = ?2) OR (blocker = ?2 AND blocked = ?1)').bind(me.id, id).first()) continue;
        const r = await db.prepare("INSERT OR IGNORE INTO group_members(group_id, user_id, role, joined, last_read) VALUES (?,?, 'member', ?, (SELECT COALESCE(MAX(id), 0) FROM group_messages WHERE group_id = ?))").bind(gid, id, now(), gid).run();
        if (r.meta.changes) names.push(u.name);
      }
      if (names.length) { await groupSys(env, gid, `${me.name} a ajouté ${names.join(', ')}`); await groupPing(env, gid, 'group:update', { id: gid }); }
      return json({ added: names.length });
    }
    if (act === 'remove' && req.method === 'POST') {
      const target = Number(body.id);
      if (!staff) return err('Réservé aux admins du groupe.', 403);
      const t = await db.prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?').bind(gid, target).first();
      if (!t || t.role === 'owner' || target === me.id) return err('Impossible de retirer cette personne.', 400);
      if (t.role === 'admin' && mem.role !== 'owner') return err('Seul le créateur peut retirer un admin.', 403);
      const u = await db.prepare('SELECT name FROM users WHERE id = ?').bind(target).first();
      await groupPing(env, gid, 'group:update', { id: gid });
      await db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').bind(gid, target).run();
      await hub(env).notify(target, 'group:update', { id: gid, removed: true });
      await groupSys(env, gid, `${me.name} a retiré ${u?.name || 'quelqu’un'}`);
      return json({ ok: true });
    }
    if (act === 'admin' && req.method === 'POST') {
      if (mem.role !== 'owner') return err('Seul le créateur peut nommer des admins.', 403);
      const t = await db.prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?').bind(gid, Number(body.id)).first();
      if (!t || t.role === 'owner') return err('Impossible.', 400);
      await db.prepare('UPDATE group_members SET role = ? WHERE group_id = ? AND user_id = ?').bind(body.on ? 'admin' : 'member', gid, Number(body.id)).run();
      await groupPing(env, gid, 'group:update', { id: gid });
      return json({ ok: true });
    }
    if (act === 'leave' && req.method === 'POST') {
      await db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').bind(gid, me.id).run();
      const left = (await db.prepare('SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?').bind(gid).first()).n;
      if (!left) { await db.batch([db.prepare('DELETE FROM groups WHERE id = ?').bind(gid), db.prepare('DELETE FROM group_messages WHERE group_id = ?').bind(gid)]); return json({ ok: true }); }
      if (mem.role === 'owner') {
        const next = await db.prepare("SELECT user_id FROM group_members WHERE group_id = ? ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END, joined LIMIT 1").bind(gid).first();
        await db.batch([db.prepare("UPDATE group_members SET role = 'owner' WHERE group_id = ? AND user_id = ?").bind(gid, next.user_id), db.prepare('UPDATE groups SET owner = ? WHERE id = ?').bind(next.user_id, gid)]);
      }
      await groupSys(env, gid, `${me.name} a quitté le groupe`); await groupPing(env, gid, 'group:update', { id: gid });
      return json({ ok: true });
    }
    if (act === 'delete' && req.method === 'POST') {
      if (mem.role !== 'owner') return err('Seul le créateur peut supprimer le groupe.', 403);
      await groupPing(env, gid, 'group:update', { id: gid, removed: true });
      await db.batch([db.prepare('DELETE FROM group_messages WHERE group_id = ?').bind(gid), db.prepare('DELETE FROM group_members WHERE group_id = ?').bind(gid), db.prepare('DELETE FROM groups WHERE id = ?').bind(gid)]);
      return json({ ok: true });
    }
  }
  if (path === '/api/groups/react' && req.method === 'POST') {
    const msg = await db.prepare("SELECT gm.* FROM group_messages gm JOIN group_members m ON m.group_id = gm.group_id AND m.user_id = ? WHERE gm.id = ? AND gm.kind != 'sys' AND gm.deleted = 0").bind(me.id, Number(body.id)).first();
    if (!msg) return err('Message introuvable.', 404);
    let react = {}; try { react = JSON.parse(msg.react || '{}'); } catch {}
    const emoji = REACTIONS.includes(body.emoji) ? body.emoji : null;
    if (!emoji || react[me.id] === emoji) delete react[me.id]; else react[me.id] = emoji;
    const value = Object.keys(react).length ? JSON.stringify(react) : null;
    await db.prepare('UPDATE group_messages SET react = ? WHERE id = ?').bind(value, msg.id).run();
    await groupPing(env, msg.group_id, 'gmsg:react', { id: msg.id, group_id: msg.group_id, react: value });
    return json({ ok: true });
  }
  if (path === '/api/groups/poll' && req.method === 'POST') {
    const msg = await db.prepare("SELECT gm.* FROM group_messages gm JOIN group_members m ON m.group_id = gm.group_id AND m.user_id = ? WHERE gm.id = ? AND gm.kind = 'poll' AND gm.deleted = 0").bind(me.id, Number(body.id)).first();
    if (!msg) return err('Sondage introuvable.', 404);
    let n = 0; try { n = JSON.parse(msg.body).o.length; } catch {}
    const opt = Math.floor(Number(body.opt));
    if (!(opt >= 0 && opt < n)) return err('Choix invalide.', 400);
    let v = {}; try { v = JSON.parse(msg.votes || '{}'); } catch {}
    if (v[me.id] === opt) delete v[me.id]; else v[me.id] = opt;
    const votes = Object.keys(v).length ? JSON.stringify(v) : null;
    await db.prepare('UPDATE group_messages SET votes = ? WHERE id = ?').bind(votes, msg.id).run();
    await groupPing(env, msg.group_id, 'gmsg:poll', { id: msg.id, group_id: msg.group_id, votes });
    return json({ ok: true });
  }
  if (path === '/api/scheduled' && req.method === 'GET') {
    const { results } = await db.prepare('SELECT s.id, s.recipient, s.body, s.send_at, u.name, u.username FROM scheduled s JOIN users u ON u.id = s.recipient WHERE s.sender = ? ORDER BY s.send_at').bind(me.id).all();
    return json({ items: results });
  }
  if (path === '/api/scheduled' && req.method === 'POST') {
    const text = String(body.body || '').trim().slice(0, 2000), to = Number(body.to), at = Number(body.at);
    if (!text || !(at > Date.now() + 20e3) || at > Date.now() + 30 * 864e5) return err('Choisis une date entre maintenant et 30 jours.', 400);
    if (!await db.prepare('SELECT 1 FROM users WHERE id = ? AND id != ?').bind(to, me.id).first()) return err('Personne introuvable.', 404);
    if (rate('sch:' + me.id, 20, 3600e3)) return err('Trop de messages programmés.', 429);
    const c = await db.prepare('SELECT COUNT(*) AS n FROM scheduled WHERE sender = ?').bind(me.id).first();
    if (c.n >= 20) return err('Maximum 20 messages programmés.', 400);
    const r = await db.prepare('INSERT INTO scheduled(sender, recipient, body, send_at) VALUES (?,?,?,?) RETURNING id').bind(me.id, to, text, at).first();
    return json({ id: r.id });
  }
  if (path === '/api/scheduled/cancel' && req.method === 'POST') {
    await db.prepare('DELETE FROM scheduled WHERE id = ? AND sender = ?').bind(Number(body.id), me.id).run();
    return json({ ok: true });
  }
  if (path === '/api/groups/messages/delete' && req.method === 'POST') {
    const msg = await db.prepare("SELECT gm.* FROM group_messages gm WHERE gm.id = ? AND gm.kind != 'sys'").bind(Number(body.id)).first();
    if (!msg) return err('Message introuvable.', 404);
    const mem = await db.prepare('SELECT role FROM group_members WHERE group_id = ? AND user_id = ?').bind(msg.group_id, me.id).first();
    if (!mem || (msg.sender !== me.id && mem.role === 'member')) return err('Impossible.', 403);
    await db.prepare("UPDATE group_messages SET deleted = 1, body = '' WHERE id = ?").bind(msg.id).run();
    await groupPing(env, msg.group_id, 'gmsg:deleted', { id: msg.id, group_id: msg.group_id });
    return json({ ok: true });
  }

  if (path === '/api/conversations') {
    const { results } = await db.prepare(`
      WITH p AS (
        SELECT CASE WHEN sender = ?1 THEN recipient ELSE sender END AS pid, MAX(id) AS last_id
        FROM messages WHERE sender = ?1 OR recipient = ?1 GROUP BY pid)
      SELECT p.pid, u.username, u.name, u.avatar, u.verified, u.vstyle, m.id, m.sender, m.recipient, m.kind, m.body, m.created, m.read, m.deleted, m.once, m.opened,
        (SELECT COUNT(*) FROM messages WHERE sender = p.pid AND recipient = ?1 AND read = 0 AND deleted = 0) AS unread
      FROM p JOIN users u ON u.id = p.pid JOIN messages m ON m.id = p.last_id
      ORDER BY p.last_id DESC`).bind(me.id).all();
    return json({
      conversations: results.map(r => ({
        user: publicUser({ id: r.pid, username: r.username, name: r.name, avatar: r.avatar, verified: r.verified, vstyle: r.vstyle }),
        last: maskOnce({ id: r.id, sender: r.sender, recipient: r.recipient, kind: r.kind, body: r.body, created: r.created, read: r.read, deleted: r.deleted, once: r.once, opened: r.opened }),
        unread: r.unread,
      })),
      muted: (await db.prepare('SELECT peer_id FROM mutes WHERE user_id = ?').bind(me.id).all()).results.map(x => x.peer_id),
    });
  }

  m = path.match(/^\/api\/messages\/(\d+)$/);
  if (m) {
    const other = Number(m[1]);
    const user0 = await db.prepare('SELECT id, username, name, avatar, verified, vstyle, last_seen, hide_seen FROM users WHERE id = ?').bind(other).first();
    if (!user0) return err('Utilisateur introuvable.', 404);
    const user = publicUser(user0);
    if (!user0.hide_seen && !me.hide_seen && user0.last_seen) user.seen = user0.last_seen;
    const before = Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
    const [{ results }, upd, bl] = await db.batch([
      db.prepare(`SELECT * FROM messages
        WHERE ((sender = ?1 AND recipient = ?2) OR (sender = ?2 AND recipient = ?1)) AND id < ?3
        ORDER BY id DESC LIMIT 60`).bind(me.id, other, before),
      db.prepare('UPDATE messages SET read = 1 WHERE sender = ? AND recipient = ? AND read = 0').bind(other, me.id),
      db.prepare('SELECT 1 AS x FROM blocks WHERE blocker = ? AND blocked = ?').bind(me.id, other)]);
    if (upd.meta.changes) await hub(env).notify(other, 'msg:read', { by: me.id });
    const blocked = !!bl.results.length;
    for (const r of results) if (r.once && r.opened && Date.now() - r.opened > 600e3 && r.body.includes('"id"')) { try { await hub(env).deleteMedia(JSON.parse(r.body).id, r.sender); await db.prepare("UPDATE messages SET body = '{}' WHERE id = ?").bind(r.id).run(); r.body = '{}'; } catch {} }
    return json({ messages: results.reverse().map(maskOnce), user, blocked, more: results.length === 60 });
  }

  if (path === '/api/messages/delete' && req.method === 'POST') {
    const msg = await db.prepare('SELECT * FROM messages WHERE id = ? AND sender = ?').bind(Number(body.id), me.id).first();
    if (!msg) return err('Message introuvable.', 404);
    if (msg.kind !== 'text' && msg.kind !== 'call') { try { await hub(env).deleteMedia(JSON.parse(msg.body).id, me.id); } catch {} }
    await db.prepare("UPDATE messages SET deleted = 1, body = '', react = NULL WHERE id = ?").bind(msg.id).run();
    await hub(env).notify(msg.sender, 'msg:deleted', { id: msg.id });
    await hub(env).notify(msg.recipient, 'msg:deleted', { id: msg.id });
    return json({ ok: true });
  }

  if (path === '/api/tag' && req.method === 'GET') {
    const t = String(url.searchParams.get('t') || '').toLowerCase().replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 40);
    if (!t) return json({ posts: [], reels: [] });
    const like = '%#' + t + '%';
    const posts = (await db.prepare(`SELECT p.id, u.id AS uid, p.media, p.caption, p.meta, p.created, u.username, u.name, u.avatar, u.verified, u.vstyle FROM posts p JOIN users u ON u.id = p.user_id WHERE lower(p.caption) LIKE ?1 AND ${NOT_BLOCKED('p.user_id')} AND ${CAN_SEE('p.user_id')} ORDER BY p.id DESC LIMIT 60`).bind(like, me.id).all()).results;
    const reels = (await db.prepare(`SELECT r.id, u.id AS uid, r.media, r.caption, r.created, u.username, u.name, u.avatar, u.verified, u.vstyle FROM reels r JOIN users u ON u.id = r.user_id WHERE lower(r.caption) LIKE ?1 AND ${NOT_BLOCKED('r.user_id')} AND ${CAN_SEE('r.user_id')} ORDER BY r.id DESC LIMIT 30`).bind(like, me.id).all()).results;
    return json({ tag: t, posts: posts.map(x => ({ ...x, user: publicUser({ ...x, id: x.uid }) })), reels: reels.map(x => ({ ...x, user: publicUser({ ...x, id: x.uid }) })) });
  }

  if (path === '/api/messages/open' && req.method === 'POST') {
    const msg = await db.prepare('SELECT * FROM messages WHERE id = ? AND recipient = ? AND once = 1 AND deleted = 0').bind(Number(body.id), me.id).first();
    if (!msg) return err('Photo introuvable.', 404);
    if (msg.opened) return err('Cette photo a déjà été ouverte.', 410);
    await db.prepare('UPDATE messages SET opened = ?, read = 1 WHERE id = ?').bind(now(), msg.id).run();
    await hub(env).notify(msg.sender, 'msg:opened', { id: msg.id });
    return json({ body: msg.body });
  }
  if (path === '/api/messages/open-done' && req.method === 'POST') {
    const msg = await db.prepare('SELECT * FROM messages WHERE id = ? AND recipient = ? AND once = 1 AND opened > 0').bind(Number(body.id), me.id).first();
    if (msg && msg.body.includes('"id"')) { try { await hub(env).deleteMedia(JSON.parse(msg.body).id, msg.sender); } catch {} await db.prepare("UPDATE messages SET body = '{}' WHERE id = ?").bind(msg.id).run(); }
    return json({ ok: true });
  }
  if (path === '/api/search/messages' && req.method === 'GET') {
    const peer = Number(url.searchParams.get('peer')), q = String(url.searchParams.get('q') || '').trim().slice(0, 60).replace(/[\\%_]/g, c => '\\' + c);
    if (!peer || q.length < 2) return json({ results: [] });
    const { results } = await db.prepare("SELECT id, sender, body, created FROM messages WHERE ((sender = ?1 AND recipient = ?2) OR (sender = ?2 AND recipient = ?1)) AND kind = 'text' AND deleted = 0 AND body LIKE ?3 ESCAPE '\\' ORDER BY id DESC LIMIT 40").bind(me.id, peer, '%' + q + '%').all();
    return json({ results });
  }
  if (path === '/api/stars' && req.method === 'GET') {
    const { results } = await db.prepare(`SELECT m.id, m.sender, m.recipient, m.kind, m.body, m.created, u.id AS uid, u.username, u.name, u.avatar, u.verified, u.vstyle FROM message_stars s JOIN messages m ON m.id = s.msg_id JOIN users u ON u.id = CASE WHEN m.sender = ?1 THEN m.recipient ELSE m.sender END WHERE s.user_id = ?1 AND m.deleted = 0 AND m.once = 0 ORDER BY s.created DESC LIMIT 200`).bind(me.id).all();
    return json({ stars: results.map(r => ({ id: r.id, sender: r.sender, kind: r.kind, body: r.body, created: r.created, user: publicUser({ id: r.uid, username: r.username, name: r.name, avatar: r.avatar, verified: r.verified, vstyle: r.vstyle }) })), ids: results.map(r => r.id) });
  }
  if (path === '/api/stars' && req.method === 'POST') {
    const msg = await db.prepare('SELECT id FROM messages WHERE id = ?1 AND (sender = ?2 OR recipient = ?2) AND deleted = 0 AND once = 0').bind(Number(body.id), me.id).first();
    if (!msg) return err('Message introuvable.', 404);
    if (body.on) await db.prepare('INSERT OR IGNORE INTO message_stars(user_id, msg_id, created) VALUES (?,?,?)').bind(me.id, msg.id, now()).run();
    else await db.prepare('DELETE FROM message_stars WHERE user_id = ? AND msg_id = ?').bind(me.id, msg.id).run();
    return json({ on: !!body.on });
  }

  if (path === '/api/poll/vote' && req.method === 'POST') {
    const msg = await db.prepare("SELECT * FROM messages WHERE id = ?1 AND (sender = ?2 OR recipient = ?2) AND kind = 'poll' AND deleted = 0").bind(Number(body.id), me.id).first();
    if (!msg) return err('Sondage introuvable.', 404);
    let n = 0; try { n = JSON.parse(msg.body).o.length; } catch {}
    const opt = Math.floor(Number(body.opt));
    if (!(opt >= 0 && opt < n)) return err('Choix invalide.', 400);
    let v = {}; try { v = JSON.parse(msg.votes || '{}'); } catch {}
    if (v[me.id] === opt) delete v[me.id]; else v[me.id] = opt;
    const votes = Object.keys(v).length ? JSON.stringify(v) : null;
    await db.prepare('UPDATE messages SET votes = ? WHERE id = ?').bind(votes, msg.id).run();
    const payload = { id: msg.id, votes };
    await hub(env).notify(msg.sender, 'msg:poll', payload);
    await hub(env).notify(msg.recipient, 'msg:poll', payload);
    return json({ ok: true });
  }

  if (path === '/api/messages/edit' && req.method === 'POST') {
    const msg = await db.prepare("SELECT * FROM messages WHERE id = ? AND sender = ? AND kind = 'text' AND deleted = 0").bind(Number(body.id), me.id).first();
    if (!msg) return err('Message introuvable.', 404);
    if (now() - msg.created > 48 * 3600e3) return err('Tu ne peux plus modifier ce message (plus de 48 h).', 400);
    const text = String(body.text || '').trim().slice(0, 2000);
    if (!text) return err('Écris un message.', 400);
    await db.prepare('UPDATE messages SET body = ?, edited = 1 WHERE id = ?').bind(text, msg.id).run();
    const payload = { id: msg.id, body: text };
    await hub(env).notify(msg.sender, 'msg:edited', payload);
    await hub(env).notify(msg.recipient, 'msg:edited', payload);
    return json({ ok: true });
  }

  if (path === '/api/seen-privacy' && req.method === 'POST') {
    await db.prepare('UPDATE users SET hide_seen = ? WHERE id = ?').bind(body.hide ? 1 : 0, me.id).run();
    return json({ hide: !!body.hide });
  }

  if (path === '/api/messages/react' && req.method === 'POST') {
    const msg = await db.prepare('SELECT * FROM messages WHERE id = ?1 AND (sender = ?2 OR recipient = ?2) AND deleted = 0').bind(Number(body.id), me.id).first();
    if (!msg || msg.kind === 'call') return err('Message introuvable.', 404);
    let react = {}; try { react = JSON.parse(msg.react || '{}'); } catch {}
    const emoji = REACTIONS.includes(body.emoji) ? body.emoji : null;
    if (!emoji || react[me.id] === emoji) delete react[me.id]; else react[me.id] = emoji;
    const value = Object.keys(react).length ? JSON.stringify(react) : null;
    await db.prepare('UPDATE messages SET react = ? WHERE id = ?').bind(value, msg.id).run();
    const payload = { id: msg.id, react: value };
    await hub(env).notify(msg.sender, 'msg:react', payload);
    await hub(env).notify(msg.recipient, 'msg:react', payload);
    return json({ ok: true });
  }

  return err('Introuvable.', 404);
}

let wipeChecked = false;

const CMDS = {
  help: ['help [commande]', 'Liste toutes les commandes (ou détaille une commande)'],
  status: ['status', 'État du serveur : base de données, utilisateurs, activité, signalements'],
  stats: ['stats', 'Chiffres détaillés (contenus, abonnements, aujourd’hui)'],
  online: ['online', 'Nombre de personnes connectées en ce moment'],
  users: ['users [nombre]', 'Derniers comptes créés (10 par défaut, 40 max)'],
  find: ['find <texte>', 'Cherche un compte par pseudo ou nom'],
  ip: ['ip <pseudo> | ip <adresse>', 'Adresses IP d’un compte, ou comptes qui ont utilisé une adresse (90 jours)'],
  user: ['user <pseudo>', 'Fiche d’un compte (rôle, dates, contenus, état)'],
  verify: ['verify <pseudo> [blue|gold|pink|lime|rainbow]', 'Donne le badge vérifié'],
  unverify: ['unverify <pseudo>', 'Retire le badge vérifié'],
  suspend: ['suspend <pseudo>', 'Suspend un compte et coupe ses sessions'],
  unsuspend: ['unsuspend <pseudo>', 'Réactive un compte suspendu'],
  kick: ['kick <pseudo>', 'Déconnecte un compte partout (il pourra se reconnecter)'],
  reports: ['reports [all|closed]', 'Tous les signalements ouverts, avec le contenu signalé'],
  report: ['report <n°> [dismiss|done|remove|suspend]', 'Détail d’un signalement, ou le traiter'],
  watch: ['watch <commande>', 'Répète une commande toutes les 5 s (Ctrl+C pour arrêter)'],
  metrics: ['metrics', 'CPU, durée, requêtes et erreurs du serveur (24 h)'],
  db: ['db', 'Taille de la base et nombre de lignes par table'],
  log: ['log [nombre]', 'Dernières actions du staff'],
  announce: ['announce <texte>', 'Publie une annonce visible par tout le monde'],
  whoami: ['whoami', 'Qui est connecté dans la console'],
  clear: ['clear', 'Efface l’écran (aussi Ctrl+L)'],
  history: ['history', 'Tes dernières commandes'],
  theme: ['theme <cmd|green|white|amber|blue>', 'Change les couleurs de la console'],
  login: ['login <pseudo>', 'Se connecter avec un compte staff'],
  logout: ['logout', 'Se déconnecter'],
  exit: ['exit', 'Ferme la console'],
};
const ago = t => { if (!t) return 'jamais'; const m = Math.round((now() - t) / 60000); return m < 1 ? 'à l’instant' : m < 60 ? m + ' min' : m < 2880 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' j'; };
const fdate = t => t ? new Date(t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '-';
const pad = (v, n) => String(v).padEnd(n).slice(0, n);

async function runCmd(env, me, line, req) {
  const db = env.DB, parts = line.match(/"[^"]*"|\S+/g).map(x => x.replace(/^"|"$/g, '')), cmd = parts[0].toLowerCase(), args = parts.slice(1);
  const out = [], ok = t => out.push('[ok]' + t), bad = t => out.push('[err]' + t), warn = t => out.push('[warn]' + t), dim = t => out.push('[dim]' + t), h = t => out.push('[h]' + t), row = t => out.push(t), run = (c, t) => out.push('[run:' + c + ']' + t);
  const one = async (sql, ...b) => db.prepare(sql).bind(...b).first();
  const all = async (sql, ...b) => (await db.prepare(sql).bind(...b).all()).results;
  const cnt = async (sql, ...b) => (await one(sql, ...b)).n;
  const byName = async name => one('SELECT * FROM users WHERE username = ?', String(name || '').replace(/^@/, '').toLowerCase());
  const need = (n, usage) => args.length < n && (bad('Il manque quelque chose. Écris : ' + usage), true);
  const day = 864e5;
  try {
    if (cmd === 'help' || cmd === '?') {
      if (args[0] && CMDS[args[0].toLowerCase()]) { const c = CMDS[args[0].toLowerCase()]; h(c[0]); row('  ' + c[1]); }
      else { h('Commandes disponibles :'); for (const [k, v] of Object.entries(CMDS)) row('  ' + pad(v[0], 46) + v[1]); dim('Astuce : Tab complète une commande, ↑ ↓ rappellent les précédentes.'); }
    } else if (cmd === 'status') {
      const t0 = Date.now(); const pr = await db.prepare('SELECT 1 AS n').run(); const ms = Date.now() - t0;
      h('CLIK · état de l’application');
      ok(pad('Serveur', 18) + 'en ligne' + (req.cf && req.cf.colo ? '  (datacenter ' + req.cf.colo + (req.cf.country ? ', ' + req.cf.country : '') + ')' : ''));
      let sv = ''; try { const r = await env.ASSETS.fetch(new Request(new URL('/sw.js', req.url))); sv = ((await r.text()).match(/VERSION\s*=\s*'([^']+)'/) || [])[1] || ''; } catch {}
      if (sv) row(pad('Version du site', 18) + sv);
      (ms < 250 ? ok : warn)(pad('Base de données', 18) + (ms < 250 ? 'OK' : 'lente') + '  (' + ms + ' ms)');
      const bytes = pr.meta && pr.meta.size_after; if (bytes) row(pad('Taille base', 18) + (bytes / 1048576).toFixed(2) + ' Mo  (limite gratuite 500 Mo : ' + (bytes / 5242880).toFixed(1) + ' %)');
      let on = 0; try { on = (await hub(env).onlineIds()).length; } catch {}
      row(pad('Connectés', 18) + on);
      row(pad('Comptes', 18) + await cnt('SELECT COUNT(*) AS n FROM users') + '   (+' + await cnt('SELECT COUNT(*) AS n FROM users WHERE created > ?', now() - day) + ' aujourd’hui)');
      row(pad('Messages 24 h', 18) + await cnt('SELECT COUNT(*) AS n FROM messages WHERE created > ?', now() - day));
      row(pad('Actifs 24 h', 18) + await cnt('SELECT COUNT(DISTINCT sender) AS n FROM messages WHERE created > ?', now() - day));
      row(pad('Posts / reels 24 h', 18) + await cnt('SELECT COUNT(*) AS n FROM posts WHERE created > ?', now() - day) + ' / ' + await cnt('SELECT COUNT(*) AS n FROM reels WHERE created > ?', now() - day));
      row(pad('Sessions ouvertes', 18) + await cnt('SELECT COUNT(*) AS n FROM sessions'));
      try { row(pad('Notifs push', 18) + await cnt('SELECT COUNT(*) AS n FROM push_subs') + ' appareils'); } catch {}
      try { row(pad('Messages programmés', 18) + await cnt('SELECT COUNT(*) AS n FROM scheduled')); } catch {}
      const rep = await cnt("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'");
      (rep ? warn : ok)(pad('Signalements', 18) + rep + (rep ? ' à traiter  → reports' : ' ouverts'));
      row(pad('Suspendus', 18) + await cnt('SELECT COUNT(*) AS n FROM users WHERE suspended = 1'));
      row(pad('Courriel (SMTP)', 18) + (env.SMTP_USER && env.SMTP_PASS ? 'configuré' : 'NON configuré'));
      row(pad('Heure serveur', 18) + fdate(now()));
      dim('CPU, durée et erreurs : tape metrics.');
    } else if (cmd === 'metrics') {
      const tok = env.CF_API_TOKEN, acc = env.CF_ACCOUNT_ID || 'f73de5927eb2763af77eead2b9ab7541';
      if (!tok) { warn('Les chiffres de CPU viennent de Cloudflare et demandent une clé de lecture.'); dim('1) dash.cloudflare.com → Mon profil → Jetons API → Créer un jeton → modèle « Lire les analyses » (Analytics: Read).'); dim('2) Workers → clik → Paramètres → Variables et secrets → ajoute le secret CF_API_TOKEN.'); dim('Ensuite metrics affichera tout ici.'); }
      else {
        const t1 = new Date().toISOString(), t0 = new Date(now() - day).toISOString();
        const gql = { query: `query($a:String!,$s:String!,$f:Time!,$t:Time!){viewer{accounts(filter:{accountTag:$a}){w:workersInvocationsAdaptive(limit:1,filter:{scriptName:$s,datetime_geq:$f,datetime_leq:$t}){sum{requests errors subrequests} quantiles{cpuTimeP50 cpuTimeP99 wallTimeP50 wallTimeP99}} d:d1AnalyticsAdaptiveGroups(limit:1,filter:{datetime_geq:$f,datetime_leq:$t}){sum{readQueries writeQueries rowsRead rowsWritten}}}}}`, variables: { a: acc, s: 'clik', f: t0, t: t1 } };
        const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: JSON.stringify(gql) });
        const j = await r.json().catch(() => ({})); const A = j.data && j.data.viewer && j.data.viewer.accounts && j.data.viewer.accounts[0];
        if (!A) { bad('Cloudflare a refusé la requête (' + (j.errors && j.errors[0] && j.errors[0].message || r.status) + ').'); }
        else {
          const w = (A.w && A.w[0]) || { sum: {}, quantiles: {} }, d = (A.d && A.d[0]) || { sum: {} };
          h('CLIK · mesures Cloudflare, dernières 24 h');
          row(pad('Requêtes', 20) + (w.sum.requests || 0)); ((w.sum.errors || 0) ? warn : ok)(pad('Erreurs', 20) + (w.sum.errors || 0));
          const us = v => v == null ? '-' : v >= 1000 ? (v / 1000).toFixed(1) + ' ms' : Math.round(v) + ' µs';
          row(pad('CPU (médiane)', 20) + us(w.quantiles.cpuTimeP50)); row(pad('CPU (pire 1 %)', 20) + us(w.quantiles.cpuTimeP99));
          row(pad('Durée (médiane)', 20) + us(w.quantiles.wallTimeP50)); row(pad('Durée (pire 1 %)', 20) + us(w.quantiles.wallTimeP99));
          dim('La limite gratuite est de 10 ms de CPU par requête.');
          row(pad('Base : lectures', 20) + (d.sum.readQueries || 0)); row(pad('Base : écritures', 20) + (d.sum.writeQueries || 0));
          row(pad('Lignes lues', 20) + (d.sum.rowsRead || 0) + '   (limite gratuite 5 M / jour)'); row(pad('Lignes écrites', 20) + (d.sum.rowsWritten || 0) + '   (limite 100 000 / jour)');
        }
      }
    } else if (cmd === 'db') {
      const pr = await db.prepare('SELECT 1').run(); h('Base de données');
      if (pr.meta && pr.meta.size_after) row(pad('Taille', 20) + (pr.meta.size_after / 1048576).toFixed(2) + ' Mo');
      const ts = await all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name");
      const rows = []; for (const t of ts) { try { rows.push([t.name, await cnt(`SELECT COUNT(*) AS n FROM "${t.name}"`)]); } catch {} }
      rows.sort((x, y) => y[1] - x[1]); for (const [n, c] of rows) row(pad(n, 24) + c);
    } else if (cmd === 'stats') {
      h('CLIK · chiffres');
      for (const [l, t] of [['Comptes', 'users'], ['Messages', 'messages'], ['Posts', 'posts'], ['Reels', 'reels'], ['Stories', 'stories'], ['Commentaires', 'comments'], ['Abonnements', 'follows'], ['Groupes', 'groups']]) { try { row(pad(l, 14) + await cnt(`SELECT COUNT(*) AS n FROM ${t}`)); } catch {} }
      row(pad('Vérifiés', 14) + await cnt('SELECT COUNT(*) AS n FROM users WHERE verified = 1'));
      row(pad('Messages auj.', 14) + await cnt('SELECT COUNT(*) AS n FROM messages WHERE created > ?', now() - day));
      row(pad('Posts auj.', 14) + await cnt('SELECT COUNT(*) AS n FROM posts WHERE created > ?', now() - day));
    } else if (cmd === 'online') {
      let ids = []; try { ids = await hub(env).onlineIds(); } catch {}
      row('Connectés : ' + ids.length);
      if (ids.length && ids.length <= 20) { const us = await all(`SELECT username FROM users WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids); row('  ' + us.map(u => '@' + u.username).join('  ')); }
    } else if (cmd === 'users') {
      const nn = Math.min(Math.max(parseInt(args[0]) || 10, 1), 40);
      const us = await all('SELECT id, username, name, created, verified, suspended, is_admin FROM users ORDER BY id DESC LIMIT ?', nn);
      h(pad('ID', 6) + pad('PSEUDO', 20) + pad('CRÉÉ', 18) + 'ÉTAT');
      for (const u of us) run('user ' + u.username, pad(u.id, 6) + pad('@' + u.username, 20) + pad(fdate(u.created).slice(0, 16), 18) + [u.is_admin ? 'staff' : '', u.verified ? 'vérifié' : '', u.suspended ? 'SUSPENDU' : ''].filter(Boolean).join(' '));
    } else if (cmd === 'find') {
      if (need(1, 'find <texte>')) return { out };
      const like = '%' + args.join(' ').toLowerCase().replace(/[%_]/g, '') + '%';
      const us = await all('SELECT id, username, name, suspended FROM users WHERE lower(username) LIKE ? OR lower(name) LIKE ? ORDER BY id DESC LIMIT 20', like, like);
      if (!us.length) warn('Aucun résultat.'); else dim('Touche un compte pour l’ouvrir.'); for (const u of us) run('user ' + u.username, pad(u.id, 6) + pad('@' + u.username, 22) + u.name + (u.suspended ? '  [SUSPENDU]' : ''));
    } else if (cmd === 'user') {
      if (need(1, 'user <pseudo>')) return { out };
      const u = await byName(args[0]); if (!u) { bad('Compte introuvable.'); return { out }; }
      h('@' + u.username + (u.verified ? '  ✔ vérifié' : '') + (u.is_admin ? '  [staff]' : ''));
      row(pad('ID', 14) + u.id); row(pad('Nom', 14) + u.name);
      row(pad('Créé', 14) + fdate(u.created));
      row(pad('Abonnés', 14) + await cnt('SELECT COUNT(*) AS n FROM follows WHERE followee = ? AND pending = 0', u.id));
      row(pad('Abonnements', 14) + await cnt('SELECT COUNT(*) AS n FROM follows WHERE follower = ? AND pending = 0', u.id));
      row(pad('Posts', 14) + await cnt('SELECT COUNT(*) AS n FROM posts WHERE user_id = ?', u.id));
      row(pad('Reels', 14) + await cnt('SELECT COUNT(*) AS n FROM reels WHERE user_id = ?', u.id));
      row(pad('Sessions', 14) + await cnt('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?', u.id));
      { const li = await one('SELECT ip, country, last FROM user_ips WHERE user_id = ? ORDER BY last DESC LIMIT 1', u.id); run('ip ' + u.username, pad('Dernière IP', 14) + (li ? li.ip + '  (' + (li.country || '--') + ', ' + ago(li.last) + ')' : 'inconnue') + '   ▶ toutes'); }
      (u.suspended ? bad : ok)(pad('État', 14) + (u.suspended ? 'SUSPENDU' : 'actif'));
      dim('Les messages privés ne sont jamais affichés ici.');
    } else if (cmd === 'ip') {
      if (need(1, 'ip <pseudo> | ip <adresse>')) return { out };
      const arg = args[0].replace(/^@/, ''), isIp = /^[0-9a-fA-F:.]{3,45}$/.test(arg) && /[.:]/.test(arg);
      if (isIp) {
        const rs = await all('SELECT u.username, u.suspended, i.country, i.last, i.n FROM user_ips i JOIN users u ON u.id = i.user_id WHERE i.ip = ? ORDER BY i.last DESC LIMIT 40', arg);
        await logAdmin(env, me, 'ip-lookup', arg);
        h('Comptes vus sur ' + arg + '  (' + rs.length + ')'); if (!rs.length) dim('Aucun compte.');
        for (const r of rs) run('user ' + r.username, pad('@' + r.username, 22) + pad(r.country || '--', 5) + pad(ago(r.last), 10) + r.n + ' connexion(s)' + (r.suspended ? '  [SUSPENDU]' : ''));
        if (rs.length > 1) warn('Plusieurs comptes sur la même adresse : parfois une famille ou un wifi partagé, parfois des faux comptes.');
      } else {
        const u = await byName(arg); if (!u) { bad('Compte introuvable.'); return { out }; }
        const rs = await all('SELECT ip, country, first, last, n FROM user_ips WHERE user_id = ? ORDER BY last DESC LIMIT 30', u.id);
        await logAdmin(env, me, 'ip-lookup', '@' + u.username);
        h('Adresses IP de @' + u.username + '  (' + rs.length + ')'); if (!rs.length) dim('Aucune pour l’instant : elles sont notées à chaque connexion.');
        for (const r of rs) { const others = await cnt('SELECT COUNT(DISTINCT user_id) AS n FROM user_ips WHERE ip = ? AND user_id != ?', r.ip, u.id); run('ip ' + r.ip, pad(r.ip, 40) + pad(r.country || '--', 5) + pad(ago(r.last), 9) + r.n + 'x' + (others ? '   · ' + others + ' autre(s) compte(s)' : '')); }
        if (rs.length) dim('Touche une adresse pour voir qui d’autre l’a utilisée.');
      }
    } else if (cmd === 'verify' || cmd === 'unverify') {
      if (need(1, cmd + ' <pseudo>')) return { out };
      const u = await byName(args[0]); if (!u) { bad('Compte introuvable.'); return { out }; }
      const st = cmd === 'verify' ? (VSTYLES.includes(args[1]) ? args[1] : 'blue') : null;
      await one('UPDATE users SET verified = ?, vstyle = ? WHERE id = ? RETURNING id', st ? 1 : 0, st, u.id); sessionCache.clear();
      await logAdmin(env, me, cmd, '@' + u.username, st); ok(cmd === 'verify' ? '@' + u.username + ' est vérifié (' + st + ').' : 'Badge retiré à @' + u.username + '.');
    } else if (cmd === 'suspend' || cmd === 'unsuspend' || cmd === 'kick') {
      if (need(1, cmd + ' <pseudo>')) return { out };
      const u = await byName(args[0]); if (!u) { bad('Compte introuvable.'); return { out }; }
      if (u.id === me.id) { bad('Tu ne peux pas faire ça sur toi-même.'); return { out }; }
      if (u.is_admin && cmd !== 'kick') { bad('Un compte staff ne se suspend pas depuis la console.'); return { out }; }
      const stm = [db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id)];
      if (cmd !== 'kick') stm.push(db.prepare('UPDATE users SET suspended = ? WHERE id = ?').bind(cmd === 'suspend' ? 1 : 0, u.id));
      await db.batch(stm); sessionCache.clear(); await logAdmin(env, me, cmd, '@' + u.username);
      ok(cmd === 'suspend' ? '@' + u.username + ' est suspendu et déconnecté.' : cmd === 'unsuspend' ? '@' + u.username + ' est réactivé.' : '@' + u.username + ' est déconnecté partout.');
    } else if (cmd === 'reports' || cmd === 'report') {
      const tbl = { post: 'posts', reel: 'reels', story: 'stories', comment: 'comments' };
      const detail = async r => {
        let what = '';
        if (r.kind === 'user') { const u = await one('SELECT username, name, suspended FROM users WHERE id = ?', r.target); what = u ? '@' + u.username + ' (' + u.name + ')' + (u.suspended ? ' [SUSPENDU]' : '') : '(compte supprimé)'; }
        else if (tbl[r.kind]) { const it = await one(`SELECT t.id, ${r.kind === 'comment' ? 't.body AS cap' : 't.caption AS cap'}, u.username FROM ${tbl[r.kind]} t JOIN users u ON u.id = t.user_id WHERE t.id = ?`, r.target); what = it ? '@' + it.username + ' · « ' + String(it.cap || '(sans texte)').slice(0, 80) + ' »' : '(déjà supprimé)'; }
        return what;
      };
      if (cmd === 'report') {
        const id = parseInt(args[0]); if (!id) { bad('Écris : report <n°>   (voir reports)'); return { out }; }
        const r = await one('SELECT r.*, ru.username AS who FROM reports r LEFT JOIN users ru ON ru.id = r.reporter WHERE r.id = ?', id); if (!r) { bad('Signalement introuvable.'); return { out }; }
        const act = (args[1] || '').toLowerCase();
        if (!act) { h('Signalement n° ' + r.id + '  (' + r.status + ')'); row(pad('Type', 12) + r.kind + ' #' + r.target); row(pad('Contenu', 12) + await detail(r)); row(pad('Raison', 12) + r.reason); if (r.note) row(pad('Note', 12) + r.note); row(pad('Signalé par', 12) + '@' + (r.who || '?')); row(pad('Date', 12) + fdate(r.created)); if (r.status === 'open') { dim('Touche une action :'); run('report ' + r.id + ' dismiss', '  ▶ dismiss   (ignorer)'); run('report ' + r.id + ' done', '  ▶ done      (traité)'); run('report ' + r.id + ' remove', '  ▶ remove    (supprimer le contenu)'); run('report ' + r.id + ' suspend', '  ▶ suspend   (suspendre la personne)'); run('reports', '  ◀ retour à la liste'); } return { out }; }
        if (!['dismiss', 'done', 'remove', 'suspend'].includes(act)) { bad('Action inconnue. Choisis : dismiss, done, remove, suspend.'); return { out }; }
        if (act === 'remove' && ['post', 'reel', 'story'].includes(r.kind)) { const tb = tbl[r.kind], row0 = await one(`SELECT * FROM ${tb} WHERE id = ?`, r.target); if (row0) { await dropMedia(env, row0, row0.user_id); await db.prepare(`DELETE FROM ${tb} WHERE id = ?`).bind(r.target).run(); } }
        else if (act === 'remove' && r.kind === 'comment') await db.prepare('DELETE FROM comments WHERE id = ?').bind(r.target).run();
        if (act === 'suspend') {
          let uid = r.target; if (r.kind !== 'user') uid = tbl[r.kind] ? (await one(`SELECT user_id FROM ${tbl[r.kind]} WHERE id = ?`, r.target) || {}).user_id : 0;
          const tu = uid && await one('SELECT is_admin FROM users WHERE id = ?', uid);
          if (!uid || uid === me.id || (tu && tu.is_admin)) { bad('Impossible de suspendre cette personne.'); return { out }; }
          await db.batch([db.prepare('UPDATE users SET suspended = 1 WHERE id = ?').bind(uid), db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(uid)]); sessionCache.clear();
        }
        await db.prepare('UPDATE reports SET status = ?, handled_by = ?, handled_at = ? WHERE id = ?').bind(act === 'dismiss' ? 'dismissed' : 'handled', me.id, now(), r.id).run();
        await logAdmin(env, me, 'report-' + act, r.kind + '#' + r.target, r.reason); ok('Signalement n° ' + r.id + ' : ' + act + '.'); run('reports', '◀ retour à la liste');
      } else {
        const st = (args[0] || '').toLowerCase(), closed = st === 'closed', lim = st === 'all' ? 200 : 60;
        const rs = await all(`SELECT r.*, ru.username AS who FROM reports r LEFT JOIN users ru ON ru.id = r.reporter WHERE ${closed ? "r.status != 'open'" : "r.status = 'open'"} ORDER BY r.id DESC LIMIT ?`, lim);
        if (!rs.length) ok(closed ? 'Aucun signalement traité.' : 'Aucun signalement ouvert.');
        else {
          h(rs.length + (closed ? ' signalement(s) traité(s)' : ' signalement(s) ouvert(s)'));
          for (const r of rs) { run('report ' + r.id, '▶ report ' + r.id + '  ' + r.kind + ' #' + r.target + '  · ' + ago(r.created) + '  · par @' + (r.who || '?')); row('    ' + await detail(r)); row('    Raison : ' + String(r.reason || '').slice(0, 80) + (r.note ? ' — ' + String(r.note).slice(0, 80) : '')); }
          dim('Touche un signalement pour l’ouvrir.');
        }
      }
    } else if (cmd === 'log') {
      const ls = await all('SELECT admin_name, action, target, created FROM admin_log ORDER BY id DESC LIMIT ?', Math.min(parseInt(args[0]) || 10, 50));
      if (!ls.length) dim('Journal vide.'); for (const l of ls) row(pad(fdate(l.created).slice(5, 16), 13) + pad('@' + l.admin_name, 16) + pad(l.action, 14) + (l.target || ''));
    } else if (cmd === 'announce') {
      const text = args.join(' ').trim().slice(0, 300); if (!text) { bad('Écris le message : announce <texte>'); return { out }; }
      await one('INSERT INTO announcements(text, admin_id, created) VALUES (?,?,?) RETURNING id', text, me.id, now()); await logAdmin(env, me, 'announce', null, text); ok('Annonce publiée.');
    } else if (cmd === 'whoami') {
      row('@' + me.username + '  (staff)');
    } else if (cmd === 'version') {
      row('Clik · console staff 1.0');
    } else bad('Commande inconnue : « ' + cmd + ' ». Tape help pour la liste.');
  } catch (e) { bad('Erreur : ' + String(e.message || e).slice(0, 120)); }
  return { out };
}

const SEC_HEADERS = {
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cross-origin-opener-policy': 'same-origin',
  'permissions-policy': 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
};
function withSec(res) {
  const html = (res.headers.get('content-type') || '').includes('text/html');
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(SEC_HEADERS)) if (!(k === 'content-security-policy' && html) && !r.headers.has(k)) r.headers.set(k, v);
  return r;
}

const worker = {
  async scheduled(event, env, ctx) {
    const { results } = await env.DB.prepare('SELECT * FROM scheduled WHERE send_at <= ? ORDER BY send_at LIMIT 50').bind(Date.now()).all();
    for (const row of results) {
      const del = await env.DB.prepare('DELETE FROM scheduled WHERE id = ?').bind(row.id).run();
      if (!del.meta.changes) continue;
      try { await hub(env).deliverScheduled(row); } catch {}
    }
  },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);

    const origin = req.headers.get('origin');
    if (origin && (url.pathname.startsWith('/api/') || url.pathname === '/ws') && (req.method !== 'GET' && req.method !== 'HEAD' || url.pathname === '/ws')) {
      let ok = false; try { const o = new URL(origin); ok = o.host === url.host || o.host === 'localhost' || o.host === '127.0.0.1'; } catch {}
      if (!ok) return withSec(err('Requête refusée.', 403));
    }
    const res = await worker.handle(req, env, ctx, url);
    return res.status === 101 ? res : withSec(res);
  },
  async handle(req, env, ctx, url) {

    if (!wipeChecked) {
      wipeChecked = true;
      try {
        const done = await env.DB.prepare("SELECT 1 FROM kv WHERE k = 'wipe-20261208'").first();
        if (!done) { await hub(env).wipeAll(); await env.DB.prepare("INSERT OR IGNORE INTO kv(k, v) VALUES ('wipe-20261208', '1')").run(); }
      } catch (e) { console.error('wipe', e); wipeChecked = false; }
    }

    const mm = req.method === 'GET' && url.pathname.match(/^\/api\/media\/([a-f0-9]{32})$/);
    if (mm) {
      const cache = caches.default, key = new Request(url.origin + url.pathname);
      const rg = req.headers.get('range');
      const hit = await cache.match(rg ? new Request(key, { headers: { range: rg } }) : key);
      if (hit) return hit;
      const res = await api(req, env, url).catch(e => err('Erreur serveur. Réessaie.', 500));
      if (res.ok) {
        const total = Number((res.headers.get('content-range') || '').split('/')[1] || res.headers.get('content-length') || 0);
        if (total && total <= 60e6) ctx.waitUntil((async () => { const full = await serveMedia(new Request(key), env, mm[1]); if (full.ok) await cache.put(key, full); })().catch(() => {}));
      }
      return res;
    }
    if (url.pathname === '/ws') {
      if (req.headers.get('upgrade') !== 'websocket') return err('WebSocket attendu.', 426);
      const me = await userFromRequest(env, req);
      if (!me) return err('Connecte-toi pour continuer.', 401);
      const headers = new Headers(req.headers);
      headers.set('x-clik-user', JSON.stringify(publicUser(me)));
      return hub(env).fetch(new Request(req.url, { headers }));
    }
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url); }
      catch (e) { console.error(e); return err('Erreur serveur. Réessaie.', 500); }
    }
    return env.ASSETS.fetch(req);
  },
};
export default worker;

function activityOf(t, d) {
  switch (t) {
    case 'follow': case 'follow:request': case 'follow:accepted': return { kind: t };
    case 'story:like': return { kind: t, target: d.story };
    case 'post:like': return { kind: t, target: d.post };
    case 'reel:like': return { kind: t, target: d.reel };
    case 'comment': return { kind: 'comment:' + d.kind, target: d.target, text: d.text };
    case 'mention': return { kind: 'mention:' + d.where };
  }
  return null;
}
function pushText(t, d) {
  const n = d?.from?.name || 'Quelqu’un';
  switch (t) {
    case 'follow': return { title: n, body: 's’est abonné à toi', tag: 'f' + d.from.id };
    case 'follow:request': return { title: n, body: 'veut s’abonner à ton compte', tag: 'fr' + d.from.id };
    case 'follow:accepted': return { title: n, body: 'a accepté ta demande', tag: 'fa' + d.from.id };
    case 'comment': return { title: n, body: 'a commenté : ' + (d.text || ''), tag: 'c' };
    case 'story:like': return { title: n, body: 'a aimé ta story', tag: 'sl' };
    case 'reel:like': return { title: n, body: 'a aimé ton reel', tag: 'rl' };
    case 'post:like': return { title: n, body: 'a aimé ta publication', tag: 'pl' };
    case 'mention': return { title: n, body: 't’a cité dans ' + (d.where === 'story' ? 'une story' : 'une publication'), tag: 'm' };
  }
  return null;
}
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);

    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.sql.exec('CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, owner INTEGER NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL, created INTEGER NOT NULL)');
      this.sql.exec('CREATE INDEX IF NOT EXISTS idx_media_owner ON media(owner, created)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS media_part(id TEXT NOT NULL, seq INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY(id, seq))');
      this.sql.exec('CREATE TABLE IF NOT EXISTS upload(id TEXT PRIMARY KEY, owner INTEGER NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, created INTEGER NOT NULL)');
    });
  }
  get sql() { return this.ctx.storage.sql; }

  async hash(password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    return `pbkdf2$${PBKDF2_ITER}$${b64(salt)}$${b64(await derive(password, salt, PBKDF2_ITER))}`;
  }
  async verify(password, stored) {
    const [, iter, salt, hash] = String(stored).split('$');
    const a = await derive(password, unb64(salt), Number(iter));
    const b = unb64(hash);
    if (a.length !== b.length) return false;
    let diff = 0; for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  }

  rateOk(owner) {
    const a = this.sql.exec('SELECT COUNT(*) AS n FROM media WHERE owner = ? AND created > ?', owner, now() - 3600e3).one().n;
    const b = this.sql.exec('SELECT COUNT(*) AS n FROM upload WHERE owner = ?', owner).one().n;
    return a + b < MEDIA_PER_HOUR;
  }
  async putMedia(owner, mime, buf) {
    if (!buf.byteLength) return { error: 'Fichier vide.' };
    if (buf.byteLength > limitOfMime(mime)) return { error: 'Fichier trop gros.', status: 413 };
    if (!this.rateOk(owner)) return { error: 'Trop d’envois. Réessaie dans un moment.', status: 429 };
    const id = hex(crypto.getRandomValues(new Uint8Array(16)));
    if (buf.byteLength <= CHUNK) {
      this.sql.exec('INSERT INTO media(id, owner, mime, size, data, created) VALUES (?,?,?,?,?,?)', id, owner, mime, buf.byteLength, buf, now());
    } else {
      this.sql.exec('INSERT INTO media(id, owner, mime, size, data, created) VALUES (?,?,?,?,?,?)', id, owner, mime, buf.byteLength, new ArrayBuffer(0), now());
      for (let i = 0, seq = 0; i < buf.byteLength; i += CHUNK, seq++) this.sql.exec('INSERT INTO media_part(id, seq, data) VALUES (?,?,?)', id, seq, buf.slice(i, i + CHUNK));
    }
    return { id };
  }
  async begin(owner, mime, size) {

    for (const r of [...this.sql.exec('SELECT id FROM upload WHERE created < ?', now() - 3600e3)]) { this.sql.exec('DELETE FROM media_part WHERE id = ?', r.id); this.sql.exec('DELETE FROM upload WHERE id = ?', r.id); }
    if (!this.rateOk(owner)) return { error: 'Trop d’envois. Réessaie dans un moment.', status: 429 };
    const id = hex(crypto.getRandomValues(new Uint8Array(16)));
    this.sql.exec('INSERT INTO upload(id, owner, mime, size, created) VALUES (?,?,?,?,?)', id, owner, mime, size, now());
    return { id };
  }
  async putPart(owner, id, k, buf) {
    const up = [...this.sql.exec('SELECT size FROM upload WHERE id = ? AND owner = ?', id, owner)][0];
    if (!up) return { error: 'Envoi introuvable.', status: 404 };
    if (!buf.byteLength || buf.byteLength > PART || k * PART >= up.size) return { error: 'Bloc invalide.' };
    const base = k * (PART / CHUNK);
    for (let i = 0, n = 0; i < buf.byteLength; i += CHUNK, n++) this.sql.exec('INSERT OR REPLACE INTO media_part(id, seq, data) VALUES (?,?,?)', id, base + n, buf.slice(i, i + CHUNK));
    return { ok: true };
  }
  async finish(owner, id) {
    const up = [...this.sql.exec('SELECT mime, size FROM upload WHERE id = ? AND owner = ?', id, owner)][0];
    if (!up) return { error: 'Envoi introuvable.', status: 404 };
    const got = this.sql.exec('SELECT COALESCE(SUM(LENGTH(data)), 0) AS n FROM media_part WHERE id = ?', id).one().n;
    if (got !== up.size) return { error: 'Fichier incomplet. Réessaie.' };
    this.sql.exec('INSERT INTO media(id, owner, mime, size, data, created) VALUES (?,?,?,?,?,?)', id, owner, up.mime, up.size, new ArrayBuffer(0), now());
    this.sql.exec('DELETE FROM upload WHERE id = ?', id);
    return { id };
  }
  async meta(id) {
    const r = [...this.sql.exec('SELECT mime, size FROM media WHERE id = ?', id)][0];
    return r ? { mime: r.mime, size: r.size } : null;
  }
  async getRange(id, start, end) {
    const r = [...this.sql.exec('SELECT size, data FROM media WHERE id = ?', id)][0];
    if (!r) return new ArrayBuffer(0);
    if (r.data.byteLength) return r.data.slice(start, end + 1);
    const from = Math.floor(start / CHUNK), to = Math.floor(end / CHUNK);
    const out = new Uint8Array(end - start + 1); let off = 0;
    for (const p of this.sql.exec('SELECT seq, data FROM media_part WHERE id = ? AND seq BETWEEN ? AND ? ORDER BY seq', id, from, to)) {
      const d = new Uint8Array(p.data), a = p.seq === from ? start - from * CHUNK : 0;
      const piece = d.subarray(a, Math.min(d.length, a + out.length - off));
      out.set(piece, off); off += piece.length;
    }
    return out.buffer;
  }
  async mediaInfo(id) {
    const r = [...this.sql.exec('SELECT owner, mime FROM media WHERE id = ?', id)][0];
    return r ? { owner: r.owner, mime: r.mime } : null;
  }
  async setMediaOwner(id, owner) { this.sql.exec('UPDATE media SET owner = ? WHERE id = ?', owner, id); }
  async deleteMedia(id, owner) {
    const r = [...this.sql.exec('SELECT 1 FROM media WHERE id = ? AND owner = ?', id, owner)][0];
    if (!r) return;
    this.sql.exec('DELETE FROM media_part WHERE id = ?', id);
    this.sql.exec('DELETE FROM media WHERE id = ?', id);
  }

  async fetch(req) {
    const user = JSON.parse(req.headers.get('x-clik-user'));
    const { 0: client, 1: server } = new WebSocketPair();
    const wasOnline = this.ctx.getWebSockets('u:' + user.id).length > 0;
    this.ctx.acceptWebSocket(server, ['u:' + user.id]);
    server.serializeAttachment({ user, vis: true });
    if (!wasOnline) this.broadcast('presence', { id: user.id, online: true }, server);
    server.send(JSON.stringify({ t: 'presence:list', d: this.onlineIds() }));
    return new Response(null, { status: 101, webSocket: client });
  }

  onlineIds() {
    const ids = new Set();
    for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a?.user) ids.add(a.user.id); }
    return [...ids];
  }
  isOnline(id) { return this.ctx.getWebSockets('u:' + id).length > 0; }
  sendTo(uid, t, d, except) {
    const msg = JSON.stringify({ t, d });
    for (const ws of this.ctx.getWebSockets('u:' + uid)) if (ws !== except) { try { ws.send(msg); } catch {} }
  }
  broadcast(t, d, except) {
    const msg = JSON.stringify({ t, d });
    for (const ws of this.ctx.getWebSockets()) if (ws !== except) { try { ws.send(msg); } catch {} }
  }

  async notify(uid, t, d) {
    this.sendTo(uid, t, d);
    const act = activityOf(t, d);
    if (act) { try { await this.env.DB.prepare('INSERT INTO activity(user_id, kind, from_id, target, text, created) VALUES (?,?,?,?,?,?)').bind(uid, act.kind, d.from.id, act.target ?? null, act.text ?? null, now()).run(); } catch {} }
    const p = pushText(t, d);
    if (p) await this.maybePush(uid, p);
  }

  reachable(uid) { return this.ctx.getWebSockets('u:' + uid).some(ws => ws.deserializeAttachment()?.vis !== false); }
  async maybePush(uid, data, urgent) {
    if (this.reachable(uid)) return;
    try { await pushTo(this.env, uid, { icon: '/icon-192.png', url: '/', ...data }, urgent); } catch {}
  }
  async wipeAll() {
    this.sql.exec('DELETE FROM media_part'); this.sql.exec('DELETE FROM upload'); this.sql.exec('DELETE FROM media');
    for (const ws of this.ctx.getWebSockets()) { try { ws.close(1000, 'reset'); } catch {} }
  }
  async dropOwner(owner) {
    for (const r of [...this.sql.exec('SELECT id FROM media WHERE owner = ?', owner)]) this.sql.exec('DELETE FROM media_part WHERE id = ?', r.id);
    for (const r of [...this.sql.exec('SELECT id FROM upload WHERE owner = ?', owner)]) this.sql.exec('DELETE FROM media_part WHERE id = ?', r.id);
    this.sql.exec('DELETE FROM media WHERE owner = ?', owner);
    this.sql.exec('DELETE FROM upload WHERE owner = ?', owner);
  }

  async user(id) { return this.env.DB.prepare('SELECT id, username, name, avatar FROM users WHERE id = ?').bind(id).first(); }
  async blocked(a, b) {
    return !!(await this.env.DB.prepare('SELECT 1 FROM blocks WHERE (blocker = ?1 AND blocked = ?2) OR (blocker = ?2 AND blocked = ?1)').bind(a, b).first());
  }

  async deliverScheduled(row) {
    if (await this.blocked(row.sender, row.recipient)) return;
    const me = await this.user(row.sender); if (!me) return;
    await this.saveMessage(row.sender, row.recipient, 'text', row.body, null, false);
    if (!(await this.env.DB.prepare('SELECT 1 FROM mutes WHERE user_id = ? AND peer_id = ?').bind(row.recipient, row.sender).first())) await this.maybePush(row.recipient, { title: me.name, body: row.body.slice(0, 120), tag: 'msg-' + row.sender });
  }
  async saveMessage(sender, recipient, kind, body, ref, once) {
    const msg = await this.env.DB.prepare('INSERT INTO messages(sender, recipient, kind, body, created, ref, once) VALUES (?,?,?,?,?,?,?) RETURNING *')
      .bind(sender, recipient, kind, body, now(), ref ? JSON.stringify(ref) : null, once ? 1 : 0).first();
    const payload = { ...maskOnce(msg), from: await this.user(sender), to: await this.user(recipient) };
    this.sendTo(sender, 'msg:new', payload);
    if (recipient !== sender) this.sendTo(recipient, 'msg:new', payload);
    return msg;
  }

  async calls() { return [...(await this.ctx.storage.list({ prefix: 'call:' })).entries()].map(([k, v]) => ({ id: k.slice(5), ...v })); }
  async finishCall(callId, status) {
    const c = await this.ctx.storage.get('call:' + callId);
    if (!c) return;
    await this.ctx.storage.delete('call:' + callId);
    const dur = c.started ? Math.round((now() - c.started) / 1000) : 0;
    const final = c.started ? 'done' : status;
    this.sendTo(c.from, 'call:ended', { callId, status: final });
    this.sendTo(c.to, 'call:ended', { callId, status: final });
    await this.saveMessage(c.from, c.to, 'call', JSON.stringify({ kind: c.kind, status: final, dur }));
  }
  async alarm() {
    let next = null;
    for (const c of await this.calls()) {
      if (c.started) continue;
      if (now() - c.created >= RING_MS) await this.finishCall(c.id, 'missed');
      else next = Math.min(next ?? Infinity, c.created + RING_MS);
    }
    if (next) await this.ctx.storage.setAlarm(next);
  }

  async webSocketMessage(ws, raw) {
    let m; try { m = JSON.parse(raw); } catch { return; }
    const { user } = ws.deserializeAttachment() || {};
    if (!user) return;
    const ack = d => { if (m.id != null) try { ws.send(JSON.stringify({ t: 'ack', id: m.id, d })); } catch {} };
    try { await this.handle(user, ws, m.t, m.d || {}, ack); }
    catch (e) { console.error(e); ack({ error: 'Erreur serveur.' }); }
  }

  async cleanMedia(me, kind, raw) {
    let b; try { b = JSON.parse(raw); } catch { return null; }
    const info = typeof b?.id === 'string' ? await this.mediaInfo(b.id) : null;
    if (!info || info.owner !== me.id) return null;
    if (kind === 'image' && info.mime.startsWith('image/')) {
      return JSON.stringify({ id: b.id, w: Math.min(4000, Number(b.w) || 0), h: Math.min(4000, Number(b.h) || 0) });
    }
    if (kind === 'voice' && info.mime.startsWith('audio/')) {
      return JSON.stringify({ id: b.id, dur: Math.max(1, Math.min(300, Math.round(Number(b.dur) || 1))) });
    }
    return null;
  }

  async handle(me, ws, t, d, ack) {
    switch (t) {
      case 'msg:send': {
        if (rate('ms:' + me.id, 40, 30000)) return ack({ error: 'Doucement ! Tu envoies trop vite.' });
        const to = Number(d.to);
        const kind = ['image', 'voice', 'poll'].includes(d.kind) ? d.kind : 'text';
        if (to === me.id || !(await this.user(to))) return ack({ error: 'Message non envoyé.' });
        if (await this.blocked(me.id, to)) return ack({ error: 'Impossible d’envoyer ce message à cette personne.' });
        let body;
        if (kind === 'poll') {
          let pj; try { pj = JSON.parse(d.body); } catch {}
          const q = String(pj?.q || '').trim().slice(0, 120), o = (Array.isArray(pj?.o) ? pj.o : []).map(x => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 4);
          body = q && o.length >= 2 ? JSON.stringify({ q, o }) : '';
        } else body = kind === 'text' ? String(d.body || '').trim().slice(0, 2000) : await this.cleanMedia(me, kind, d.body);
        if (!body) return ack({ error: 'Message non envoyé.' });
        let ref = null;
        if (d.ref && typeof d.ref === 'object') {
          if (d.ref.k === 'msg') {
            const o = await this.env.DB.prepare('SELECT id, sender, kind, body, deleted FROM messages WHERE id = ?1 AND ((sender = ?2 AND recipient = ?3) OR (sender = ?3 AND recipient = ?2))').bind(Number(d.ref.id), me.id, to).first();
            if (o && !o.deleted) ref = { k: 'msg', id: o.id, from: o.sender, text: o.kind === 'text' ? o.body.slice(0, 90) : o.kind === 'image' ? '📷 Photo' : o.kind === 'voice' ? '🎤 Message vocal' : 'Appel' };
          } else if (d.ref.k === 'story') {
            const st = await this.env.DB.prepare('SELECT id, media, kind FROM stories WHERE id = ? AND user_id = ? AND created >= ?').bind(Number(d.ref.id), to, now() - STORY_HOURS * 3600e3).first();
            if (st) ref = { k: 'story', id: st.id, media: st.kind === 'image' ? st.media : '', to };
          }
        }
        const msg = await this.saveMessage(me.id, to, kind, body, ref, kind === 'image' && d.once === true);
        ack({ ok: true, id: msg.id });
        if (!(await this.env.DB.prepare('SELECT 1 FROM mutes WHERE user_id = ? AND peer_id = ?').bind(to, me.id).first())) await this.maybePush(to, { title: me.name, body: kind === 'text' ? body.slice(0, 120) : kind === 'image' ? '📷 Photo' : kind === 'poll' ? '📊 Sondage' : '🎤 Message vocal', tag: 'msg-' + me.id });
        return;
      }
      case 'gmsg:send': {
        if (rate('gs:' + me.id, 40, 30000)) return ack({ error: 'Doucement ! Tu envoies trop vite.' });
        const gid = Number(d.gid);
        if (!(await this.env.DB.prepare('SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?').bind(gid, me.id).first())) return ack({ error: 'Message non envoyé.' });
        const kind = ['image', 'voice', 'poll'].includes(d.kind) ? d.kind : 'text';
        let body;
        if (kind === 'poll') {
          let pj; try { pj = JSON.parse(d.body); } catch {}
          const q = String(pj?.q || '').trim().slice(0, 120), o = (Array.isArray(pj?.o) ? pj.o : []).map(x => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 4);
          body = q && o.length >= 2 ? JSON.stringify({ q, o }) : '';
        } else body = kind === 'text' ? String(d.body || '').trim().slice(0, 2000) : await this.cleanMedia(me, kind, d.body);
        let gref = null;
        if (d.ref?.id) {
          const o = await this.env.DB.prepare("SELECT gm.id, gm.sender, gm.kind, gm.body, gm.deleted, u.name FROM group_messages gm LEFT JOIN users u ON u.id = gm.sender WHERE gm.id = ? AND gm.group_id = ? AND gm.kind != 'sys'").bind(Number(d.ref.id), gid).first();
          if (o && !o.deleted) gref = JSON.stringify({ k: 'msg', id: o.id, from: o.sender, name: o.name, text: o.kind === 'text' ? o.body.slice(0, 90) : o.kind === 'image' ? '📷 Photo' : o.kind === 'poll' ? '📊 Sondage' : '🎤 Message vocal' });
        }
        if (!body) return ack({ error: 'Message non envoyé.' });
        const msg = await this.env.DB.prepare('INSERT INTO group_messages(group_id, sender, kind, body, created, ref) VALUES (?,?,?,?,?,?) RETURNING *').bind(gid, me.id, kind, body, now(), gref).first();
        const g = await this.env.DB.prepare('SELECT name FROM groups WHERE id = ?').bind(gid).first();
        const payload = { ...msg, from: await this.user(me.id) };
        ack({ ok: true, id: msg.id });
        const { results: mems } = await this.env.DB.prepare('SELECT user_id, muted FROM group_members WHERE group_id = ?').bind(gid).all();
        for (const x of mems) {
          this.sendTo(x.user_id, 'gmsg:new', payload);
          if (x.user_id !== me.id && !x.muted) await this.maybePush(x.user_id, { title: g?.name || 'Groupe', body: me.name + ' : ' + (kind === 'text' ? body.slice(0, 100) : kind === 'image' ? '📷 Photo' : kind === 'poll' ? '📊 Sondage' : '🎤 Message vocal'), tag: 'grp-' + gid });
        }
        return;
      }
      case 'vis': ws.serializeAttachment({ ...ws.deserializeAttachment(), vis: !!d.v }); return;
      case 'msg:read': {
        const from = Number(d.from);
        const r = await this.env.DB.prepare('UPDATE messages SET read = 1 WHERE sender = ? AND recipient = ? AND read = 0').bind(from, me.id).run();
        if (r.meta.changes) this.sendTo(from, 'msg:read', { by: me.id });
        return;
      }
      case 'typing':
        if (await this.blocked(me.id, Number(d.to))) return;
        return this.sendTo(Number(d.to), 'typing', { from: me.id });

      case 'call:invite': {
        const to = Number(d.to);
        const kind = d.kind === 'video' ? 'video' : 'audio';
        if (to === me.id || !(await this.user(to))) return ack({ error: 'Utilisateur introuvable.' });
        if (await this.blocked(me.id, to)) return ack({ error: 'Appel impossible.' });
        const busy = (await this.calls()).some(c => [c.from, c.to].includes(to) || [c.from, c.to].includes(me.id));
        if (busy) return ack({ error: 'Déjà en appel.' });
        const callId = crypto.randomUUID();
        await this.ctx.storage.put('call:' + callId, { from: me.id, to, kind, created: now(), started: null });
        const alarm = await this.ctx.storage.getAlarm();
        if (!alarm || alarm > now() + RING_MS) await this.ctx.storage.setAlarm(now() + RING_MS);
        this.sendTo(to, 'call:incoming', { callId, kind, from: await this.user(me.id) });
        await this.maybePush(to, { title: me.name, body: kind === 'video' ? 'Appel vidéo entrant' : 'Appel audio entrant', tag: 'call', requireInteraction: true }, true);
        return ack({ callId, online: this.isOnline(to) });
      }
      case 'call:accept': {
        const c = await this.ctx.storage.get('call:' + d.callId);
        if (!c || c.to !== me.id || c.started) return;
        c.started = now();
        await this.ctx.storage.put('call:' + d.callId, c);
        this.sendTo(c.from, 'call:accepted', { callId: d.callId });
        this.sendTo(me.id, 'call:taken', { callId: d.callId }, ws);
        return;
      }
      case 'call:decline': {
        const c = await this.ctx.storage.get('call:' + d.callId);
        if (c && c.to === me.id) await this.finishCall(d.callId, 'declined');
        return;
      }
      case 'call:end': {
        const c = await this.ctx.storage.get('call:' + d.callId);
        if (c && (c.from === me.id || c.to === me.id)) await this.finishCall(d.callId, c.from === me.id ? 'cancelled' : 'declined');
        return;
      }
      case 'rtc:signal': {
        const c = await this.ctx.storage.get('call:' + d.callId);
        if (!c || (c.from !== me.id && c.to !== me.id)) return;
        this.sendTo(c.from === me.id ? c.to : c.from, 'rtc:signal', { callId: d.callId, data: d.data });
        return;
      }
    }
  }

  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch {}
    await this.left(ws);
  }
  async webSocketError(ws) { await this.left(ws); }
  async left(ws) {
    const { user } = ws.deserializeAttachment() || {};
    if (!user) return;
    const still = this.ctx.getWebSockets('u:' + user.id).some(w => w !== ws);
    if (still) return;
    this.broadcast('presence', { id: user.id, online: false }, ws);
    try { await this.env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(Date.now(), user.id).run(); } catch {}
    for (const c of await this.calls()) if (c.from === user.id || c.to === user.id) await this.finishCall(c.id, c.from === user.id ? 'cancelled' : 'missed');
  }
}
