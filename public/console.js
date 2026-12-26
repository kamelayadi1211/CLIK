(() => {
  const $ = id => document.getElementById(id);
  const out = $('out'), inp = $('in'), ps = $('ps'), term = $('term');
  const LOCAL = ['help', 'status', 'stats', 'online', 'users', 'find', 'user', 'verify', 'unverify', 'suspend', 'unsuspend', 'kick', 'reports', 'log', 'announce', 'whoami', 'version', 'report', 'ip', 'metrics', 'db', 'watch', 'clear', 'history', 'theme', 'login', 'logout', 'exit'];
  let me = null, hist = [], hi = 0, busy = false, askPass = null;
  try { hist = JSON.parse(sessionStorage.getItem('clik-console-hist') || '[]'); hi = hist.length; } catch {}
  try { document.body.dataset.theme = localStorage.getItem('clik-console-theme') || 'cmd'; } catch {}

  const print = (text = '', cls = '') => { const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = text; out.append(d); term.scrollTop = term.scrollHeight; return d; };
  const printServer = (lines, into) => { for (const l of lines) { const m = /^\[(ok|err|warn|dim|h)\]/.exec(l), r = /^\[run:([^\]]+)\]/.exec(l); const d = print(r ? l.slice(r[0].length) : m ? l.slice(m[0].length) : l, r ? 'run' : m ? m[1] : ''); if (r) { d.dataset.c = r[1]; d.tabIndex = 0; d.setAttribute('role', 'button'); } } };
  const prompt = () => { ps.textContent = 'C:\\Clik' + (me ? '\\' + me.username : '') + '>'; inp.type = 'text'; inp.classList.remove('pw'); };
  const api = async (path, body) => {
    const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'Erreur ' + r.status), { status: r.status });
    return j;
  };

  async function whoami() {
    try { const j = await api('/api/me?_=' + Date.now()); me = j.admin ? j.user : null; if (j.user && !j.admin) print('This account (@' + j.user.username + ') is not staff. Type logout, then login with a staff account.', 'err'); } catch { me = null; }
  }

  function banner() {
    print('Clik Console [Version ' + '10.0.2026]');
    print('(c) Clik. Staff only. Type help for the list of commands.');
    print('');
  }

  async function run(line) {
    const [c, ...rest] = line.trim().split(/\s+/); const cmd = c.toLowerCase();
    if (cmd === 'clear' || cmd === 'cls') { out.replaceChildren(); return; }
    if (cmd === 'exit' || cmd === 'quit') { print('Closing…', 'dim'); setTimeout(() => { window.close(); }, 200); return; }
    if (cmd === 'history') { hist.slice(-20).forEach((h, i) => print(String(i + 1).padStart(3) + '  ' + h)); return; }
    if (cmd === 'theme') {
      const t = (rest[0] || '').toLowerCase();
      if (!['cmd', 'green', 'white', 'amber', 'blue'].includes(t)) { print('Choose: cmd, green, white, amber or blue.', 'warn'); return; }
      document.body.dataset.theme = t; try { localStorage.setItem('clik-console-theme', t); } catch {} print('Theme: ' + t, 'ok'); return;
    }
    if (cmd === 'logout') { try { await api('/api/logout', {}); } catch {} me = null; print('Logged out.', 'ok'); return; }
    if (cmd === 'login') {
      const user = (rest[0] || '').replace(/^@/, '');
      if (!user) { print('Type: login <username>', 'warn'); return; }
      askPass = user; ps.textContent = 'Password for @' + user + ': '; inp.classList.add('pw'); inp.type = 'password'; return;
    }
    if (!me) { print('You are not logged in. Type: login <username>', 'warn'); return; }
    if (cmd === 'watch') { const sub = rest.join(' '); if (!sub) { print('Type: watch <command>   (e.g. watch status)', 'warn'); return; } return startWatch(sub); }
    try { const r = await api('/api/admin/cmd', { line }); printServer(r.out || []); }
    catch (e) { if (e.status === 401 || e.status === 403) { me = null; print('Session expired or access denied. Type: login <username>', 'err'); } else print(e.message, 'err'); }
  }

  let watcher = null;
  function stopWatch(msg) { if (watcher) { clearInterval(watcher.t); watcher = null; if (msg) print(msg, 'dim'); prompt(); } }
  async function startWatch(sub) {
    const box = document.createElement('div'); box.className = 'watchbox'; out.append(box);
    const tick = async () => {
      try { const r = await api('/api/admin/cmd', { line: sub }); box.replaceChildren(); for (const l of r.out || []) { const m = /^\[(ok|err|warn|dim|h)\]/.exec(l), d = document.createElement('div'); if (m) d.className = m[1]; d.textContent = m ? l.slice(m[0].length) : l; box.append(d); } const f = document.createElement('div'); f.className = 'dim'; f.textContent = '— refreshed ' + new Date().toLocaleTimeString() + ' · Ctrl+C to stop —'; box.append(f); term.scrollTop = term.scrollHeight; }
      catch (e) { stopWatch(e.message); }
    };
    await tick(); watcher = { t: setInterval(tick, 5000) }; ps.textContent = '';
  }

  async function submit(e) {
    e.preventDefault(); if (busy) return;
    const v = inp.value; inp.value = '';
    if (watcher) { stopWatch(); }
    if (askPass !== null) {
      const user = askPass; askPass = null; busy = true; print('Password for @' + user + ': ' + '•'.repeat(Math.min(v.length, 12)), 'dim');
      try { const j = await api('/api/login', { username: user, password: v }); await whoami(); if (me) print('Logged in: @' + me.username); else { await api('/api/logout', {}).catch(() => {}); print('This account has no access to the console.', 'err'); } }
      catch (er) { print(er.message, 'err'); }
      busy = false; prompt(); return;
    }
    const echo = print('', 'echo'); const p = document.createElement('span'); p.className = 'p'; p.textContent = ps.textContent; echo.append(p, document.createTextNode(v));
    if (!v.trim()) return;
    hist.push(v); hist = hist.slice(-100); hi = hist.length; try { sessionStorage.setItem('clik-console-hist', JSON.stringify(hist)); } catch {}
    busy = true; await run(v); busy = false; prompt(); term.scrollTop = term.scrollHeight;
  }

  $('line').addEventListener('submit', submit);
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') { e.preventDefault(); if (hi > 0) inp.value = hist[--hi]; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); inp.value = hi < hist.length - 1 ? hist[++hi] : (hi = hist.length, ''); }
    else if (e.key === 'Tab') { e.preventDefault(); const w = inp.value; if (w && !w.includes(' ')) { const m = LOCAL.filter(c => c.startsWith(w.toLowerCase())); if (m.length === 1) inp.value = m[0] + ' '; else if (m.length > 1) print(m.join('   '), 'dim'); } }
    else if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); out.replaceChildren(); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'c') { e.preventDefault(); if (watcher) stopWatch('^C'); else if (askPass !== null) { askPass = null; print('^C', 'dim'); prompt(); } inp.value = ''; }
  });
  term.addEventListener('click', () => { if (!getSelection().toString()) inp.focus(); });

  out.addEventListener('click', e => { const d = e.target.closest('.run'); if (!d || busy || getSelection().toString()) return; if (watcher) stopWatch(); inp.value = d.dataset.c; $('line').requestSubmit(); });
  (async () => {
    banner(); await whoami();
    if (!me) { print('Not logged in. Type: login <username>'); print(''); }
    prompt(); inp.focus();
    
  })();
})();
