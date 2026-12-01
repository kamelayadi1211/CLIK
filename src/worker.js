// Clik — version Cloudflare
// Worker : comptes et API (base D1). Durable Object « Hub » : temps réel et relais des appels.
import { DurableObject } from 'cloudflare:workers';

const SESSION_DAYS = 30;
const PBKDF2_ITER = 100000; // maximum autorisé par Cloudflare
const USERNAME_RE = /^[a-z0-9._]{3,20}$/i;
const RING_MS = 40000;

/* ---------- utilitaires ---------- */
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const err = (msg, status = 400, extra = {}) => json({ error: msg, ...extra }, status);
const now = () => Date.now();
const enc = new TextEncoder();
const b64 = u8 => btoa(String.fromCharCode(...u8));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = u8 => [...u8].map(b => b.toString(16).padStart(2, '0')).join('');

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
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PBKDF2_ITER}$${b64(salt)}$${b64(await derive(password, salt, PBKDF2_ITER))}`;
}
async function checkPassword(password, stored) {
  const [, iter, salt, hash] = stored.split('$');
  const a = await derive(password, unb64(salt), Number(iter));
  const b = unb64(hash);
  if (a.length !== b.length) return false;
  let diff = 0; for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function userFromRequest(env, req) {
  const token = parseCookies(req).clik_session;
  if (!token) return null;
  const s = await env.DB.prepare('SELECT user_id, created FROM sessions WHERE token = ?').bind(token).first();
  if (!s) return null;
  if (now() - s.created > SESSION_DAYS * 864e5) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    return null;
  }
  const user = await env.DB.prepare('SELECT id, username, name FROM users WHERE id = ?').bind(s.user_id).first();
  return user ? { ...user, token } : null;
}
async function sessionCookie(env, req, userId) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare('INSERT INTO sessions(token, user_id, created) VALUES (?,?,?)').bind(token, userId, now()).run();
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `clik_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}
const publicUser = u => ({ id: u.id, username: u.username, name: u.name });
const hub = env => env.HUB.get(env.HUB.idFromName('global'));

// limite simple des essais de connexion (par instance)
const attempts = new Map();
function throttled(ip) {
  const a = attempts.get(ip) || { n: 0, t: now() };
  if (now() - a.t > 15 * 60e3) { a.n = 0; a.t = now(); }
  a.n++; attempts.set(ip, a);
  return a.n > 20;
}

/* ---------- API ---------- */
async function api(req, env, url) {
  const path = url.pathname;
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};

  if (path === '/api/signup' && req.method === 'POST') {
    if (throttled(ip)) return err('Trop d’essais. Réessaie dans quelques minutes.', 429);
    const username = String(body.username || '').trim().replace(/^@/, '').toLowerCase();
    const name = String(body.name || '').trim().slice(0, 40);
    const password = String(body.password || '');
    if (!USERNAME_RE.test(username)) return err('Pseudo : 3 à 20 caractères, lettres, chiffres, point ou tiret bas.', 400, { field: 'username' });
    if (!name) return err('Ajoute ton nom.', 400, { field: 'name' });
    if (password.length < 8) return err('Mot de passe : au moins 8 caractères.', 400, { field: 'password' });
    if (await env.DB.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first()) return err('Ce pseudo est déjà pris.', 409, { field: 'username' });
    const user = await env.DB.prepare('INSERT INTO users(username, name, pass, created) VALUES (?,?,?,?) RETURNING id, username, name')
      .bind(username, name, await hashPassword(password), now()).first();
    return json({ user }, 200, { 'set-cookie': await sessionCookie(env, req, user.id) });
  }

  if (path === '/api/login' && req.method === 'POST') {
    if (throttled(ip)) return err('Trop d’essais. Réessaie dans quelques minutes.', 429);
    const username = String(body.username || '').trim().replace(/^@/, '');
    const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
    if (!u || !(await checkPassword(String(body.password || ''), u.pass))) return err('Pseudo ou mot de passe incorrect.', 401);
    return json({ user: publicUser(u) }, 200, { 'set-cookie': await sessionCookie(env, req, u.id) });
  }

  const me = await userFromRequest(env, req);
  if (!me) return err('Connecte-toi pour continuer.', 401);

  if (path === '/api/logout' && req.method === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(me.token).run();
    return json({ ok: true }, 200, { 'set-cookie': 'clik_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });
  }

  if (path === '/api/me') return json({ user: publicUser(me) });

  if (path === '/api/config') {
    const iceServers = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
    if (env.TURN_URL) iceServers.push({ urls: env.TURN_URL.split(',').map(s => s.trim()), username: env.TURN_USERNAME, credential: env.TURN_PASSWORD });
    return json({ iceServers });
  }

  if (path === '/api/users') {
    const term = String(url.searchParams.get('q') || '').trim().replace(/^@/, '').replace(/[%_]/g, '');
    if (!term) return json({ users: [] });
    const { results } = await env.DB.prepare(`SELECT id, username, name FROM users
      WHERE id != ? AND (username LIKE ? OR name LIKE ?) ORDER BY username LIMIT 20`).bind(me.id, term + '%', '%' + term + '%').all();
    return json({ users: results });
  }

  if (path === '/api/conversations') {
    const { results } = await env.DB.prepare(`
      WITH p AS (
        SELECT CASE WHEN sender = ?1 THEN recipient ELSE sender END AS pid, MAX(id) AS last_id
        FROM messages WHERE sender = ?1 OR recipient = ?1 GROUP BY pid)
      SELECT p.pid, u.username, u.name, m.id, m.sender, m.recipient, m.kind, m.body, m.created, m.read,
        (SELECT COUNT(*) FROM messages WHERE sender = p.pid AND recipient = ?1 AND read = 0) AS unread
      FROM p JOIN users u ON u.id = p.pid JOIN messages m ON m.id = p.last_id
      ORDER BY p.last_id DESC`).bind(me.id).all();
    return json({
      conversations: results.map(r => ({
        user: { id: r.pid, username: r.username, name: r.name },
        last: { id: r.id, sender: r.sender, recipient: r.recipient, kind: r.kind, body: r.body, created: r.created, read: r.read },
        unread: r.unread,
      })),
    });
  }

  const m = path.match(/^\/api\/messages\/(\d+)$/);
  if (m) {
    const other = Number(m[1]);
    const user = await env.DB.prepare('SELECT id, username, name FROM users WHERE id = ?').bind(other).first();
    if (!user) return err('Utilisateur introuvable.', 404);
    const before = Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
    const { results } = await env.DB.prepare(`SELECT * FROM messages
      WHERE ((sender = ?1 AND recipient = ?2) OR (sender = ?2 AND recipient = ?1)) AND id < ?3
      ORDER BY id DESC LIMIT 60`).bind(me.id, other, before).all();
    const upd = await env.DB.prepare('UPDATE messages SET read = 1 WHERE sender = ? AND recipient = ? AND read = 0').bind(other, me.id).run();
    if (upd.meta.changes) await hub(env).notify(other, 'msg:read', { by: me.id });
    return json({ messages: results.reverse(), user });
  }

  return err('Introuvable.', 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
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

/* ---------- temps réel ---------- */
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // répond aux « ping » du navigateur sans réveiller l’objet
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(req) {
    const user = JSON.parse(req.headers.get('x-clik-user'));
    const { 0: client, 1: server } = new WebSocketPair();
    const wasOnline = this.ctx.getWebSockets('u:' + user.id).length > 0;
    this.ctx.acceptWebSocket(server, ['u:' + user.id]);
    server.serializeAttachment({ user });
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
  // appelé par le Worker (ex. « Lu »)
  async notify(uid, t, d) { this.sendTo(uid, t, d); }

  async user(id) { return this.env.DB.prepare('SELECT id, username, name FROM users WHERE id = ?').bind(id).first(); }

  async saveMessage(sender, recipient, kind, body) {
    const msg = await this.env.DB.prepare('INSERT INTO messages(sender, recipient, kind, body, created) VALUES (?,?,?,?,?) RETURNING *')
      .bind(sender, recipient, kind, body, now()).first();
    const payload = { ...msg, from: await this.user(sender), to: await this.user(recipient) };
    this.sendTo(sender, 'msg:new', payload);
    if (recipient !== sender) this.sendTo(recipient, 'msg:new', payload);
    return msg;
  }

  /* appels — gardés dans le stockage de l’objet pour survivre à la mise en veille */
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

  async handle(me, ws, t, d, ack) {
    switch (t) {
      case 'msg:send': {
        const text = String(d.body || '').trim().slice(0, 2000);
        const to = Number(d.to);
        if (!text || to === me.id || !(await this.user(to))) return ack({ error: 'Message non envoyé.' });
        const msg = await this.saveMessage(me.id, to, 'text', text);
        return ack({ ok: true, id: msg.id });
      }
      case 'msg:read': {
        const from = Number(d.from);
        const r = await this.env.DB.prepare('UPDATE messages SET read = 1 WHERE sender = ? AND recipient = ? AND read = 0').bind(from, me.id).run();
        if (r.meta.changes) this.sendTo(from, 'msg:read', { by: me.id });
        return;
      }
      case 'typing':
        return this.sendTo(Number(d.to), 'typing', { from: me.id });

      case 'call:invite': {
        const to = Number(d.to);
        const kind = d.kind === 'video' ? 'video' : 'audio';
        if (to === me.id || !(await this.user(to))) return ack({ error: 'Utilisateur introuvable.' });
        const busy = (await this.calls()).some(c => [c.from, c.to].includes(to) || [c.from, c.to].includes(me.id));
        if (busy) return ack({ error: 'Déjà en appel.' });
        const callId = crypto.randomUUID();
        await this.ctx.storage.put('call:' + callId, { from: me.id, to, kind, created: now(), started: null });
        const alarm = await this.ctx.storage.getAlarm();
        if (!alarm || alarm > now() + RING_MS) await this.ctx.storage.setAlarm(now() + RING_MS);
        this.sendTo(to, 'call:incoming', { callId, kind, from: me });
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
    for (const c of await this.calls()) if (c.from === user.id || c.to === user.id) await this.finishCall(c.id, c.from === user.id ? 'cancelled' : 'missed');
  }
}
