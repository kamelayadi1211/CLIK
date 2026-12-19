/* Clik Studio — créer une publication ou une story avec des calques (texte, stickers, mèmes, images/GIF, lieu, citations, musique, filtres).
   Rien n'est « aplati » : la photo reste en qualité d'origine, et les calques sont rejoués par-dessus pour chaque spectateur. */
(() => {
const C = window.Clik;
const { h, ic, api, toast, avatar, uploadMedia, prepareImage, prepareVideo, renderFrame, layerEl, placeLayer, BGS, ICONSET, imageSize, videoType } = C;
const $$ = (el, sel) => el.querySelector(sel);

const LANG_EN = (() => { try { return (localStorage.getItem('clik-lang') || ((navigator.language || 'fr').slice(0, 2) === 'en' ? 'en' : 'fr')) === 'en'; } catch { return false; } })();
const FILTERS = [['none', 'Original'], ['chrome', 'Chrome'], ['cyber', 'Cyber'], ['polaroid', 'Polaroid'], ['noir', LANG_EN ? 'Mono' : 'Noir'], ['soft', LANG_EN ? 'Soft' : 'Doux'], ['vhs', 'VHS'], ['candy', 'Candy']];
const STYLES = [['plain', 'Simple'], ['bubble', 'Bulle'], ['neon', 'Néon'], ['chrome', 'Chrome'], ['mono', 'Mono'], ['outline', 'Contour']];
const SWATCHES = ['#ffffff', '#0b0b0f', '#2438ff', '#ff3b30', '#ffe14a', '#14a660', '#ff5fa2', '#00e1ff'];
const EMOJI = {
  Visages: '😀😃😄😁😆😅😂🤣🥲😊😇🙂😉😍🥰😘😋😛😜🤪😎🥳🤩🥹😭😢😤😡🤯😱😴🤔🫠🙄😬🤫🫡🤭😏😌🥵🥶🤢🤡👻💀👽🤖',
  Cœurs: '❤️🧡💛💚💙💜🖤🤍🤎💖💗💓💞💕💘💝💔✨⭐🌟💫🔥💥💯',
  Mains: '👍👎👏🙌🫶🤝🙏👋🤙✌️🤞🫰🤟🤘👌🤌💪👀👅',
  Fête: '🎉🎊🎈🎂🍾🥂🎁🎵🎶🎤🎧🎸🪩💃🕺🏆🥇⚽🏀🎮🕹️',
  Nature: '🌸🌹🌻🌈☀️🌙🌊🌴🍀🦋🐶🐱🐼🦄🐸🐙🐝🌵',
  Miam: '🍕🍔🍟🌮🍣🍜🍩🍪🍫🍓🍒🍑🍉🥑🍹☕🧋🍿',
};
const split = str => (window.Intl && Intl.Segmenter) ? [...new Intl.Segmenter('fr', { granularity: 'grapheme' }).segment(str)].map(x => x.segment) : Array.from(str);
const MEMES = ['POV :', 'BRUH', 'LOL', 'NO WAY', 'MOI :', 'MOOD', 'IYKYK', 'W', 'L', 'RIP', 'CAUGHT IN 4K', 'SKILL ISSUE'];
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const AUDIO_EXT = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac', webm: 'audio/webm' };
const audioType = f => { const t = (f.type || '').split(';')[0]; if (t.startsWith('audio/')) return t; return AUDIO_EXT[(f.name.split('.').pop() || '').toLowerCase()] || ''; };
let opened = false;

function open({ kind, onDone }) {
  if (opened) return; opened = true;
  const st = { kind, ar: kind === 'story' ? 9 / 16 : .8, fit: 'cover', filter: 'none', bg: 0, file: null, local: null, mediaKind: null, textOnly: false, natural: null, layers: [], music: null, sel: null, nid: 1, format: 'auto' };
  const nodes = new Map();
  let frame = null, layersBox = null, trash = null, preview = null;

  const root = h('div', { class: 'studio', role: 'dialog', 'aria-modal': 'true', 'aria-label': kind === 'story' ? 'Nouvelle story' : 'Nouvelle publication' });
  const stage = h('div', { class: 'st-stage' });
  const selBar = h('div', { class: 'st-sel' });
  const caption = h('input', { placeholder: kind === 'story' ? 'Légende (facultatif)' : 'Écris une légende…', maxlength: kind === 'story' ? 150 : 300, 'aria-label': 'Légende' });
  const toolsRow = h('div', { class: 'st-tools' });
  const sheet = h('div', { class: 'st-sheet', hidden: true });
  const qChip = h('button', { class: 'q-chip', title: 'Qualité des envois', onclick: () => { try { localStorage.setItem('clik-quality', C.quality() === 'max' ? 'normal' : 'max'); } catch {} paintQ(); toast(C.quality() === 'max' ? 'Qualité maximale : rien n’est compressé' : 'Qualité normale : envois plus légers'); } });
  let audience = 'all';
  const audChip = kind === 'story' ? h('button', { class: 'q-chip', onclick: () => { audience = audience === 'all' ? 'close' : 'all'; paintA(); toast(audience === 'close' ? 'Seuls tes amis proches verront cette story.' : 'Tous tes abonnés verront cette story.'); } }) : null;
  const paintA = () => { if (audChip) { audChip.textContent = audience === 'close' ? '★ Amis proches' : 'Tous'; audChip.classList.toggle('green', audience === 'close'); } };
  paintA();
  const paintQ = () => { const hq = C.quality() === 'max'; qChip.textContent = hq ? 'HD · MAX' : 'NORMAL'; qChip.setAttribute('aria-pressed', String(hq)); };
  const pubBtn = h('button', { class: 'btn-small primary', text: 'Publier', onclick: publish });
  root.append(
    h('div', { class: 'st-top' }, h('button', { class: 'icon-btn', 'aria-label': 'Fermer', onclick: tryClose }, ic('close', 22)), h('h2', { text: kind === 'story' ? 'Nouvelle story' : 'Nouvelle publication' }), audChip, qChip, pubBtn),
    stage,
    h('div', { class: 'st-bar' }, h('div', { class: 'st-caption' }, caption), selBar, toolsRow),
    sheet);
  document.body.append(root);
  paintQ();

  const byId = id => st.layers.find(l => l.id === id);
  const hasBase = () => !!st.file || st.textOnly;
  const dirty = () => !!(st.file || st.layers.length || st.music || st.textOnly);
  function tryClose() { if (dirty() && !confirm('Abandonner cette création ?')) return; close(); }
  function close() { stopCam(); stopPreview(); if (st.local) URL.revokeObjectURL(st.local); root.remove(); document.removeEventListener('keydown', onKey); opened = false; }
  const onKey = e => { if (e.key === 'Escape' && !root.querySelector('.text-edit')) { if (!sheet.hidden) closeSheet(); else tryClose(); } };
  document.addEventListener('keydown', onKey);

  /* ---------- étape 1 : choisir le fond ---------- */
  /* ---------- appareil photo intégré (comme Instagram) ---------- */
  let cam = null;   // { stream, facing, video, rec }
  function stopCam() { if (cam) { try { cam.rec && cam.rec.state === 'recording' && cam.rec.stop(); } catch {} cam.stream && cam.stream.getTracks().forEach(t => t.stop()); cam = null; } root.classList.remove('is-cam'); }
  async function startCam(facing) {
    const tryGet = async c => navigator.mediaDevices.getUserMedia(c);
    let stream;
    try { stream = await tryGet({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: kind === 'story' }); }
    catch { stream = await tryGet({ video: { facingMode: facing }, audio: false }); }
    return stream;
  }
  async function camStage() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    const gal = h('input', { type: 'file', accept: kind === 'story' ? 'image/*,video/*' : 'image/*', hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) { stopCam(); setBase(f); } } });
    const video = h('video', { class: 'cam-video', autoplay: '', muted: '', playsinline: '' }); video.muted = true;
    const ring = h('div', { class: 'cam-ring' }), shutter = h('button', { class: 'cam-shutter', 'aria-label': 'Prendre une photo' }, ring, h('i'));
    const flip = h('button', { class: 'cam-btn', 'aria-label': 'Changer de caméra' }, ic('flip', 24));
    const close_ = h('button', { class: 'cam-btn cam-x', 'aria-label': 'Fermer', onclick: tryClose }, ic('close', 24));
    const galBtn = h('button', { class: 'cam-gal', 'aria-label': 'Photo ou vidéo de la galerie', onclick: () => gal.click() }, ic('photo', 22));
    const aa = h('button', { class: 'cam-aa', 'aria-label': 'Texte seul', onclick: () => { stopCam(); st.textOnly = true; build(); } }, 'Aa');
    const hint = h('div', { class: 'cam-hint', text: kind === 'story' ? 'Touche pour une photo · maintiens pour une vidéo' : 'Touche pour prendre une photo' });
    const box = h('div', { class: 'st-cam' }, video, close_, flip, h('div', { class: 'cam-bottom' }, hint, h('div', { class: 'cam-row' }, galBtn, shutter, aa)), gal);
    stage.replaceChildren(box); root.classList.add('is-cam'); paintTools(); paintSel();
    cam = { facing: 'environment', stream: null, video, rec: null };
    const run = async facing => {
      if (cam && cam.stream) cam.stream.getTracks().forEach(t => t.stop());
      const stream = await startCam(facing);
      if (!cam) { stream.getTracks().forEach(t => t.stop()); return; }
      cam.stream = stream; cam.facing = facing; video.srcObject = stream; video.classList.toggle('mirror', facing === 'user');
      video.play().catch(() => {});
    };
    try { await run('environment'); } catch { stopCam(); return false; }
    flip.onclick = () => run(cam.facing === 'user' ? 'environment' : 'user').catch(() => toast('Micro ou caméra introuvable.'));
    // photo (toucher) ou vidéo (maintenir)
    let t0 = 0, timer = 0, recording = false, chunks = [], tick = 0;
    const MAX = 30;
    const snap = () => {
      const w = video.videoWidth, hh = video.videoHeight; if (!w) return;
      const c = document.createElement('canvas'); c.width = w; c.height = hh; c.getContext('2d').drawImage(video, 0, 0, w, hh);
      c.toBlob(b => { if (!b) return; stopCam(); setBase(new File([b], 'photo.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', .95);
    };
    const startRec = () => {
      if (kind !== 'story' || typeof MediaRecorder === 'undefined' || !cam || !cam.stream) return;
      const types = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mt = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
      try { cam.rec = new MediaRecorder(cam.stream, mt ? { mimeType: mt, videoBitsPerSecond: 8e6 } : {}); } catch { return; }
      chunks = []; recording = true; shutter.classList.add('rec'); const rec = cam.rec, begin = Date.now();
      rec.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        clearInterval(tick); const type = (rec.mimeType || mt || 'video/webm').split(';')[0], ext = type.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(chunks, { type }); if (!cam) return; if (Date.now() - begin < 600 || !blob.size) { recording = false; shutter.classList.remove('rec'); snap(); return; }
        stopCam(); setBase(new File([blob], 'video.' + ext, { type }));
      };
      rec.start(250);
      tick = setInterval(() => { const f = Math.min(1, (Date.now() - begin) / (MAX * 1000)); ring.style.setProperty('--p', f * 360 + 'deg'); if (f >= 1) stopRec(); }, 80);
    };
    const stopRec = () => { clearInterval(tick); try { cam && cam.rec && cam.rec.state === 'recording' && cam.rec.stop(); } catch {} };
    shutter.addEventListener('pointerdown', e => { e.preventDefault(); t0 = Date.now(); try { shutter.setPointerCapture(e.pointerId); } catch {} timer = setTimeout(startRec, 380); });
    const up = () => { clearTimeout(timer); if (recording) { recording = false; stopRec(); } else if (t0) snap(); t0 = 0; };
    shutter.addEventListener('pointerup', up);
    shutter.addEventListener('pointercancel', () => { clearTimeout(timer); t0 = 0; if (recording) { recording = false; stopRec(); } });
    return true;
  }

  function renderStage() {
    stage.replaceChildren();
    if (!hasBase()) {
      if (!st.camTried) { st.camTried = true; camStage().then(ok => { if (!ok && !hasBase()) renderStage(); }); return; }
      const file = h('input', { type: 'file', accept: kind === 'story' ? 'image/*,video/*' : 'image/*', hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) setBase(f); } });
      const cam = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) setBase(f); } });
      stage.append(h('div', { class: 'st-empty' },
        h('h3', { text: kind === 'story' ? 'Ta story, à ta façon' : 'Crée ta publication' }),
        h('p', { text: 'Choisis un fond, puis ajoute des mots, des stickers, des mèmes, des images, un lieu, des gens et de la musique.' }),
        h('button', { class: 'btn-wide', text: kind === 'story' ? 'Photo ou vidéo de la galerie' : 'Photo de la galerie', onclick: () => file.click() }),
        h('button', { class: 'btn-wide', text: 'Prendre une photo', onclick: () => cam.click() }),
        h('button', { class: 'btn-wide', text: 'Texte seul, sur un fond de couleur', onclick: () => { st.textOnly = true; st.ar = kind === 'story' ? 9 / 16 : .8; build(); } }),
        file, cam));
      paintTools(); paintSel();
      return;
    }
    build();
  }
  async function setBase(f) {
    const vt = videoType(f);
    if (vt && kind !== 'story') return toast('Pour une publication, choisis une photo. Les vidéos vont dans les stories et les reels.');
    if (!vt && !f.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(f.name)) return toast('Ce fichier n’est pas une photo ou une vidéo.');
    st.file = f; st.mediaKind = vt ? 'video' : 'image';
    if (st.local) URL.revokeObjectURL(st.local);
    st.local = URL.createObjectURL(f);
    if (!vt) {
      const d = await imageSize(f); st.natural = d.w && d.h ? d.w / d.h : null;
      if (kind === 'post') st.ar = clamp(st.natural || .8, .75, 1.5);
    }
    build();
  }

  /* ---------- le cadre d'édition ---------- */
  function build() {
    stopCam();
    stage.replaceChildren();
    nodes.clear();
    frame = renderFrame({ local: st.local, kind: st.mediaKind, meta: { ar: st.ar, fit: st.fit, filter: st.filter === 'none' ? undefined : st.filter, bg: st.bg, layers: [] } }, { edit: true });
    layersBox = $$(frame, '.layers');
    const wrap = h('div', { class: 'st-frame-wrap' }, frame);
    trash = h('div', { class: 'st-trash', 'aria-hidden': 'true' }, ic('trash', 22));
    wrap.append(trash);
    stage.append(wrap);
    const v = $$(frame, 'video'); if (v) { v.muted = true; v.loop = true; v.play().catch(() => {}); }
    st.layers.forEach(l => addNode(l));
    paintMusicPill(); paintTools(); paintSel();
    wireGestures(wrap);
  }
  function applyFrame() {
    if (!frame) return;
    frame.style.setProperty('--ar', st.ar);
    frame.classList.toggle('contain', st.fit === 'contain');
    FILTERS.forEach(([k]) => frame.classList.remove('f-' + k));
    if (st.filter !== 'none') frame.classList.add('f-' + st.filter);
    if (!st.file) frame.style.background = BGS[st.bg] || BGS[0];
  }
  function addNode(l) {
    const el = layerEl(l, { edit: true });
    if (l.t === 'text' || l.t === 'meme') el.ondblclick = () => editText({ layer: l });
    layersBox.append(el); nodes.set(l.id, el);
    el.classList.toggle('sel', st.sel === l.id);
    return el;
  }
  function addLayer(l) {
    l.id = st.nid++;
    st.layers.push(l);
    if (!frame) { build(); }
    addNode(l); select(l.id);
    return l;
  }
  function refreshNode(l) {
    const old = nodes.get(l.id), el = addNode(l);
    old?.replaceWith(el);   // le nouvel élément prend la place de l'ancien
    paintSel();
  }
  function select(id) {
    st.sel = id;
    nodes.forEach((el, k) => el.classList.toggle('sel', k === id));
    paintSel();
  }
  function removeLayer(id) {
    st.layers = st.layers.filter(l => l.id !== id);
    nodes.get(id)?.remove(); nodes.delete(id);
    if (st.sel === id) st.sel = null;
    paintSel();
  }

  /* ---------- barre de l'élément choisi ---------- */
  function paintSel() {
    const l = st.sel != null ? byId(st.sel) : null;
    selBar.replaceChildren();
    if (!l) {
      if (hasBase()) selBar.append(h('small', { style: 'color:var(--muted);font-size:12px;text-align:center', text: 'Touche un élément pour le déplacer. Pince avec deux doigts pour l’agrandir et le tourner.' }));
      return;
    }
    const b = (label, fn, extra = {}) => h('button', { ...extra, 'aria-label': extra.title || label, onclick: fn }, label);
    const upd = () => { placeLayer(nodes.get(l.id), l); };
    if (l.t === 'text' || l.t === 'meme') {
      selBar.append(b('Modifier', () => editText({ layer: l })));
      if (l.t === 'text') selBar.append(b('Style', () => { const i = STYLES.findIndex(s => s[0] === l.style); l.style = STYLES[(i + 1) % STYLES.length][0]; refreshNode(l); }, { title: 'Changer de style' }));
      selBar.append(h('input', { type: 'color', value: l.color || '#ffffff', 'aria-label': 'Couleur', oninput: e => { l.color = e.target.value; upd(); } }));
    }
    selBar.append(
      b('−', () => { l.s = clamp(l.s * .9, 2, 200); upd(); }, { title: 'Plus petit' }),
      b('+', () => { l.s = clamp(l.s * 1.1, 2, 200); upd(); }, { title: 'Plus grand' }),
      b('⟲', () => { l.r = (l.r - 15) % 360; upd(); }, { title: 'Tourner à gauche' }),
      b('⟳', () => { l.r = (l.r + 15) % 360; upd(); }, { title: 'Tourner à droite' }),
      b('⧉', () => { const c = { ...l, x: clamp(l.x + .05, 0, 1), y: clamp(l.y + .05, 0, 1) }; addLayer(c); }, { title: 'Dupliquer' }),
      b('▲', () => { layersBox.append(nodes.get(l.id)); st.layers = [...st.layers.filter(x => x.id !== l.id), l]; }, { title: 'Mettre devant' }),
      h('button', { 'aria-label': 'Supprimer', onclick: () => removeLayer(l.id) }, ic('trash', 17)));
  }

  /* ---------- déplacer, pincer, tourner ---------- */
  function wireGestures(wrap) {
    const pts = new Map(); let g = null;
    const start = l => {
      const rect = frame.getBoundingClientRect(), arr = [...pts.values()].map(p => ({ ...p }));
      g = { l, x0: l.x, y0: l.y, s0: l.s, r0: l.r, rect, p0: arr };
      if (arr.length >= 2) { g.d0 = Math.hypot(arr[1].x - arr[0].x, arr[1].y - arr[0].y) || 1; g.a0 = Math.atan2(arr[1].y - arr[0].y, arr[1].x - arr[0].x); }
      trash.classList.toggle('show', arr.length === 1);
    };
    wrap.addEventListener('pointerdown', e => {
      const el = e.target.closest('.layer');
      if (!el || !frame.contains(el)) {
        if (st.sel != null && g && pts.size === 1) { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); wrap.setPointerCapture?.(e.pointerId); start(byId(st.sel)); return; }
        if (e.target.closest('.frame')) select(null);
        return;
      }
      const l = byId(+el.dataset.lid); if (!l) return;
      if (st.sel !== l.id) select(l.id);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { wrap.setPointerCapture(e.pointerId); } catch {}
      start(l); e.preventDefault();
    });
    wrap.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId) || !g) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const arr = [...pts.values()], l = g.l;
      if (arr.length === 1) {
        l.x = clamp(g.x0 + (arr[0].x - g.p0[0].x) / g.rect.width, -.1, 1.1);
        l.y = clamp(g.y0 + (arr[0].y - g.p0[0].y) / g.rect.height, -.1, 1.1);
        const t = trash.getBoundingClientRect();
        trash.classList.toggle('hot', e.clientX > t.left - 16 && e.clientX < t.right + 16 && e.clientY > t.top - 16 && e.clientY < t.bottom + 16);
      } else {
        const d = Math.hypot(arr[1].x - arr[0].x, arr[1].y - arr[0].y), a = Math.atan2(arr[1].y - arr[0].y, arr[1].x - arr[0].x);
        l.s = clamp(g.s0 * d / g.d0, 2, 200); l.r = g.r0 + (a - g.a0) * 180 / Math.PI;
      }
      placeLayer(nodes.get(l.id), l);
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return;
      const hot = trash.classList.contains('hot') && pts.size === 1;
      pts.delete(e.pointerId);
      if (hot && g) { removeLayer(g.l.id); g = null; trash.classList.remove('show', 'hot'); return; }
      if (pts.size === 0) { g = null; trash.classList.remove('show', 'hot'); paintSel(); }
      else if (g) start(g.l);
    };
    wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
    wrap.addEventListener('wheel', e => {
      const l = st.sel != null && byId(st.sel); if (!l) return;
      e.preventDefault(); l.s = clamp(l.s * (e.deltaY < 0 ? 1.06 : .94), 2, 200); placeLayer(nodes.get(l.id), l);
    }, { passive: false });
  }

  /* ---------- éditeur de texte ---------- */
  function editText({ layer, type = 'text' }) {
    const meme = (layer ? layer.t : type) === 'meme';
    const cur = layer || { t: meme ? 'meme' : 'text', text: '', color: '#ffffff', style: meme ? '' : 'plain', s: meme ? 9 : 8, x: .5, y: meme ? .14 : .45, r: 0, pos: 'top' };
    let color = cur.color || '#ffffff', style = cur.style || 'plain', pos = cur.pos || 'top';
    const ta = h('textarea', { placeholder: meme ? 'TEXTE DU MÈME' : 'Écris ici…', maxlength: 200, rows: 3 }); ta.value = cur.text || ''; ta.style.setProperty('--te-c', color);
    const ov = h('div', { class: 'text-edit' + (meme ? ' meme' : '') });
    const sw = h('div', { class: 'row2' }, SWATCHES.map(c => h('button', { class: 'sw', style: `background:${c}`, 'aria-label': 'Couleur ' + c, onclick: () => { color = c; ta.style.setProperty('--te-c', c); } })));
    const styles = meme ? h('div', { class: 'row2' }, ['top', 'bottom'].map(p => h('button', { class: pos === p ? 'on' : '', text: p === 'top' ? 'En haut' : 'En bas', onclick: e => { pos = p; styles.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); } })))
      : h('div', { class: 'row2' }, STYLES.map(([k, l]) => h('button', { class: style === k ? 'on' : '', text: l, onclick: e => { style = k; styles.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); } })));
    const done = () => {
      const text = ta.value.trim(); ov.remove();
      if (!text) { if (layer) removeLayer(layer.id); return; }
      if (layer) { Object.assign(layer, { text, color, style: meme ? '' : style, pos }); if (meme && !layer.pos) layer.pos = pos; refreshNode(layer); select(layer.id); }
      else addLayer({ ...cur, text, color, style: meme ? '' : style, pos, y: meme ? (pos === 'top' ? .14 : .86) : .45 });
    };
    ov.append(ta, sw, styles, h('button', { class: 'btn-small primary', text: 'Terminé', onclick: done }));
    root.append(ov); ta.focus();
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); done(); } });
  }

  /* ---------- panneaux (stickers, mèmes, images, lieu, citations, son, filtres, cadre, fond) ---------- */
  function closeSheet() { stopPreview(); sheet.hidden = true; sheet.replaceChildren(); paintTools(); }
  function openSheet(id, title, body) {
    sheet.replaceChildren(h('header', {}, h('b', { text: title }), h('button', { class: 'btn-small', text: 'OK', onclick: closeSheet })), h('div', { class: 'body' }, body));
    sheet.hidden = false; sheet.dataset.tool = id; paintTools();
  }
  const seg = (items, cur, fn) => { const row = h('div', { class: 'seg-row' }); items.forEach(([k, l]) => row.append(h('button', { class: k === cur ? 'on' : '', text: l, onclick: e => { row.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); fn(k); } }))); return row; };

  const panels = {
    text() { closeSheet(); editText({ type: 'text' }); },
    stickers() {
      const box = h('div', {});
      const show = k => {
        const grid = k === 'Y2K'
          ? h('div', { class: 'icon-grid' }, Object.keys(ICONSET).map(name => { const b = h('button', { 'aria-label': 'Sticker ' + name, onclick: () => addLayer({ t: 'icon', name, x: .5, y: .45, s: name === 'y2k' ? 34 : 26, r: 0 }) }); b.innerHTML = ICONSET[name]; return b; }))
          : h('div', { class: 'emoji-grid' }, split(EMOJI[k]).map(e => h('button', { text: e, onclick: () => addLayer({ t: 'emoji', text: e, x: .5, y: .45, s: 20, r: 0 }) })));
        box.querySelector('.grid-slot')?.replaceChildren(grid);
      };
      box.append(seg([['Y2K', 'Y2K'], ...Object.keys(EMOJI).map(k => [k, k])], 'Y2K', show), h('div', { class: 'grid-slot' }));
      show('Y2K'); openSheet('stickers', 'Stickers', box);
    },
    memes() {
      const box = h('div', {},
        h('div', { class: 'seg-row' }, h('button', { text: 'Texte en haut', onclick: () => { closeSheet(); editText({ type: 'meme' }); } }), h('button', { text: 'Texte en bas', onclick: () => { closeSheet(); editText({ type: 'meme' }); } })),
        h('div', { class: 'meme-chips' }, MEMES.map(t => h('button', { text: t, onclick: () => addLayer({ t: 'meme', text: t, color: '#ffffff', pos: 'top', x: .5, y: .14 + (st.layers.filter(l => l.t === 'meme').length % 3) * .12, s: 9, r: 0 }) }))),
        h('p', { style: 'color:var(--muted);font-size:13px;margin:14px 0 6px', text: 'Réactions' }),
        h('div', { class: 'emoji-grid' }, split('😭💀🗿🤡🫠😤🤯🥹').map(e => h('button', { text: e, onclick: () => addLayer({ t: 'emoji', text: e, x: .5, y: .5, s: 34, r: 0 }) }))));
      openSheet('memes', 'Mèmes', box);
    },
    images() {
      const inp = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        const local = URL.createObjectURL(f);
        closeSheet(); addLayer({ t: 'img', file: f, local, x: .5, y: .5, s: 42, r: 0 });
      } });
      openSheet('images', 'Images et GIF', h('div', {},
        h('p', { style: 'margin:0 0 12px;color:var(--muted);font-size:14px', text: 'Ajoute une autre photo, un autocollant ou un GIF de ton appareil. Un GIF reste animé.' }),
        h('button', { class: 'btn-wide', text: 'Choisir une image ou un GIF', onclick: () => inp.click() }), inp));
    },
    poll() {
      const q = h('input', { class: 's-input', placeholder: 'Ta question', maxlength: 80 });
      const opts = [h('input', { class: 's-input', placeholder: 'Choix 1 (ex : Oui)', maxlength: 30 }), h('input', { class: 's-input', placeholder: 'Choix 2 (ex : Non)', maxlength: 30 }), h('input', { class: 's-input', placeholder: 'Choix 3 (facultatif)', maxlength: 30 }), h('input', { class: 's-input', placeholder: 'Choix 4 (facultatif)', maxlength: 30 })];
      const add = () => {
        const o = opts.map(x => x.value.trim()).filter(Boolean);
        if (!q.value.trim() || o.length < 2) return toast('Ajoute une question et au moins 2 choix.');
        if (st.layers.some(l => l.t === 'poll')) return toast('Un seul sondage par story.');
        closeSheet(); addLayer({ t: 'poll', text: q.value.trim(), o, x: .5, y: .55, s: 30, r: 0 });
      };
      openSheet('poll', 'Sondage', h('div', { style: 'display:grid;gap:8px' }, q, ...opts, h('div', { class: 'seg-row' }, h('button', { class: 'on', text: 'Ajouter', onclick: add }))));
      q.focus();
    },
    question() {
      const q = h('input', { class: 's-input', placeholder: 'Pose-moi une question', maxlength: 80, value: 'Pose-moi une question' });
      const add = () => { if (!q.value.trim()) return; if (st.layers.some(l => l.t === 'question')) return toast('Une seule question par story.'); closeSheet(); addLayer({ t: 'question', text: q.value.trim(), x: .5, y: .5, s: 30, r: 0 }); };
      q.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
      openSheet('question', 'Question', h('div', { style: 'display:grid;gap:8px' }, q, h('div', { class: 'seg-row' }, h('button', { class: 'on', text: 'Ajouter', onclick: add }))));
      q.focus(); q.select();
    },
    place() {
      const inp = h('input', { class: 's-input', placeholder: 'Nom du lieu (ex : Lagos, Victoria Island)', maxlength: 60 });
      const add = text => { text = (text || '').trim(); if (!text) return; closeSheet(); addLayer({ t: 'place', text, x: .5, y: .9, s: 5.2, r: 0 }); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') add(inp.value); });
      const gps = h('button', { class: 'btn-wide', text: 'Utiliser ma position' });
      gps.onclick = () => {
        if (!navigator.geolocation) return toast('Position indisponible sur cet appareil. Tape le nom du lieu.');
        gps.disabled = true; gps.textContent = 'Recherche du lieu…';
        navigator.geolocation.getCurrentPosition(async pos => {
          try {
            const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=fr&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
            const a = (await r.json()).address || {};
            const name = [a.suburb || a.neighbourhood || a.city_district, a.city || a.town || a.village || a.county, a.country].filter(Boolean).slice(0, 2).join(', ');
            if (!name) throw 0; add(name);
          } catch { toast('Lieu introuvable. Tape son nom.'); gps.disabled = false; gps.textContent = 'Utiliser ma position'; }
        }, () => { toast('Position refusée. Tape le nom du lieu.'); gps.disabled = false; gps.textContent = 'Utiliser ma position'; }, { timeout: 10000 });
      };
      openSheet('place', 'Lieu', h('div', {}, inp, h('div', { class: 'seg-row' }, h('button', { class: 'on', text: 'Ajouter', onclick: () => add(inp.value) })), gps));
      inp.focus();
    },
    mention() {
      const inp = h('input', { class: 's-input', placeholder: 'Chercher un pseudo ou un nom', 'aria-label': 'Chercher quelqu’un' });
      const res = h('div', { class: 'res-list' });
      let t, seq = 0;
      const load = async q => {
        const my = ++seq;
        try {
          const { users } = await api(q ? '/api/users?q=' + encodeURIComponent(q) : '/api/suggestions');
          if (my !== seq) return;
          res.replaceChildren(...(users.length ? users.map(u => h('button', { class: 'res', onclick: () => { closeSheet(); addLayer({ t: 'mention', uid: u.id, text: u.username, x: .5, y: .8, s: 5.2, r: 0 }); } },
            avatar(u, 40, false), h('div', { class: 'm' }, h('b', { text: u.name }), h('small', { text: '@' + u.username })))) : [h('p', { style: 'color:var(--muted)', text: 'Personne trouvé.' })]));
        } catch (ex) { res.replaceChildren(h('p', { style: 'color:var(--muted)', text: ex.message })); }
      };
      inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => load(inp.value.trim().replace(/^@/, '')), 200); });
      openSheet('mention', 'Citer quelqu’un', h('div', {}, inp, res)); load(''); inp.focus();
    },
    sound() {
      const cur = h('div', {});
      const paintCur = () => {
        cur.replaceChildren();
        if (!st.music) return;
        cur.append(h('div', { class: 'res', style: 'background:var(--hover);margin-bottom:10px' }, st.music.art ? h('img', { src: st.music.art, alt: '' }) : h('div', { class: 'pv' }, '♪'),
          h('div', { class: 'm' }, h('b', { text: st.music.title }), h('small', { text: st.music.artist })),
          h('button', { class: 'btn-small', text: 'Retirer', onclick: () => { st.music = null; stopPreview(); paintCur(); paintMusicPill(); } })));
      };
      const inp = h('input', { class: 's-input', placeholder: 'Chercher une chanson ou un artiste', 'aria-label': 'Chercher une chanson' });
      const res = h('div', { class: 'res-list' });
      const own = h('input', { type: 'file', accept: 'audio/*', hidden: true, onchange: e => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        if (!audioType(f)) return toast('Ce fichier audio n’est pas pris en charge.');
        st.music = { title: f.name.replace(/\.[^.]+$/, '').slice(0, 80), artist: 'Ma musique', file: f, local: URL.createObjectURL(f) };
        paintCur(); paintMusicPill(); toast('Musique ajoutée');
      } });
      let t, seq = 0;
      const search = async q => {
        const my = ++seq;
        if (!q) { res.replaceChildren(); return; }
        res.replaceChildren(h('p', { style: 'color:var(--muted)', text: 'Recherche…' }));
        try {
          const data = await window.Clik.api('/api/music?q=' + encodeURIComponent(q)); if (my !== seq) return;
          const list = (data.results || []).filter(x => x.previewUrl);
          res.replaceChildren(...(list.length ? list.map(x => {
            const art = (x.artworkUrl100 || '').replace('100x100', '200x200');
            const play = h('button', { class: 'pv', 'aria-label': 'Écouter', onclick: e => { e.stopPropagation(); togglePreview(x.previewUrl, play); } }, '▶');
            return h('div', { class: 'res', role: 'button', tabindex: '0', onclick: () => { st.music = { title: x.trackName, artist: x.artistName, art, url: x.previewUrl }; stopPreview(); paintCur(); paintMusicPill(); toast('Musique ajoutée'); } },
              h('img', { src: art, alt: '' }), h('div', { class: 'm' }, h('b', { text: x.trackName }), h('small', { text: x.artistName })), play);
          }) : [h('p', { style: 'color:var(--muted)', text: 'Aucun résultat.' })]));
        } catch { res.replaceChildren(h('p', { style: 'color:var(--muted)', text: 'Recherche indisponible pour le moment. Tu peux ajouter ta propre musique.' })); }
      };
      inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => search(inp.value.trim()), 350); });
      paintCur();
      openSheet('sound', 'Musique', h('div', {}, cur, h('button', { class: 'btn-wide', style: 'margin-bottom:12px', text: 'Ajouter ma propre musique (mp3, m4a…)', onclick: () => own.click() }), own, inp, res,
        h('p', { style: 'color:var(--muted);font-size:12px;margin:10px 0 0', text: 'Les chansons de la recherche sont des extraits de 30 secondes fournis par Apple Music.' })));
    },
    filters() {
      const row = h('div', { class: 'filters' }, FILTERS.map(([k, l]) => h('button', { 'aria-pressed': String(st.filter === k), onclick: e => { st.filter = k; applyFrame(); row.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } },
        h('div', { class: 'ph f-' + k }, st.mediaKind === 'image' ? h('img', { class: 'fm', src: st.local, alt: '', style: 'width:100%;height:100%;object-fit:cover;border-radius:10px' }) : null), l)));
      openSheet('filters', 'Filtres', row);
    },
    frame() {
      const box = h('div', {}, h('p', { style: 'margin:0 0 6px;color:var(--muted);font-size:13px', text: 'Cadrage' }),
        seg([['cover', 'Remplir'], ['contain', 'Ajuster (sans couper)']], st.fit, v => { st.fit = v; applyFrame(); }));
      if (kind === 'post') box.append(h('p', { style: 'margin:10px 0 6px;color:var(--muted);font-size:13px', text: 'Format' }),
        seg([['auto', 'Auto'], ['1', '1:1'], ['.8', '4:5'], ['.75', '3:4'], ['1.7778', '16:9']], st.format, v => { st.format = v; st.ar = v === 'auto' ? clamp(st.natural || .8, .75, 1.5) : +v; applyFrame(); }));
      openSheet('frame', 'Cadre', box);
    },
    background() {
      const grid = h('div', { class: 'bg-grid' }, BGS.map((g, i) => h('button', { style: `background:${g}`, 'aria-label': 'Fond ' + (i + 1), 'aria-pressed': String(st.bg === i), onclick: e => { st.bg = i; applyFrame(); grid.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } })));
      openSheet('background', 'Fond', grid);
    },
  };
  const TOOLS = [['text', 'Texte', 'Aa'], ['stickers', 'Stickers', '✦'], ['memes', 'Mèmes', '😂'], ['images', 'Images', '▣'], ['place', 'Lieu', '📍'], ['poll', 'Sondage', '📊', () => kind === 'story'], ['question', 'Question', '❓', () => kind === 'story'], ['mention', 'Citer', '@'], ['sound', 'Son', '♪'], ['filters', 'Filtres', '🎨', () => st.mediaKind === 'image'], ['frame', 'Cadre', '▢', () => !!st.file], ['background', 'Fond', '▨', () => !st.file]];
  function paintTools() {
    toolsRow.replaceChildren(...TOOLS.filter(t => hasBase() && (!t[3] || t[3]())).map(([id, label, glyph]) =>
      h('button', { 'aria-pressed': String(!sheet.hidden && sheet.dataset.tool === id), onclick: () => { if (!sheet.hidden && sheet.dataset.tool === id) closeSheet(); else panels[id](); } }, h('span', { class: 'i', text: glyph }), label)));
  }

  /* ---------- aperçu des chansons ---------- */
  function togglePreview(url, btn) {
    if (preview && preview.url === url) { stopPreview(); return; }
    stopPreview();
    const a = new Audio(url); a.play().catch(() => toast('Lecture impossible.')); preview = { a, url, btn };
    btn.textContent = '❚❚'; a.onended = stopPreview;
  }
  function stopPreview() { if (preview) { preview.a.pause(); preview.btn.textContent = '▶'; preview = null; } }

  function paintMusicPill() {
    stage.querySelector('.st-frame-wrap .music-chip')?.remove();
    const wrap = stage.querySelector('.st-frame-wrap'); if (!wrap || !st.music) return;
    const pill = h('div', { class: 'music-chip' }, st.music.art ? h('img', { src: st.music.art, alt: '' }) : h('span', { class: 'ph' }, '♪'),
      h('span', { class: 't', text: st.music.title }), h('button', { 'aria-label': 'Retirer la musique', onclick: () => { st.music = null; paintMusicPill(); } }, '✕'));
    wrap.append(pill);
  }

  /* ---------- publier ---------- */
  async function publish() {
    if (!hasBase()) return toast('Choisis d’abord une photo, une vidéo ou « Texte seul ».');
    if (st.textOnly && !st.layers.length) return toast('Ajoute du texte ou un sticker.');
    if (st.sel != null) select(null);
    const ov = h('div', { class: 'st-progress' }), label = h('div', { text: 'Préparation…' }), bar = h('b'), line = h('div', { class: 'progress-line' }, bar);
    ov.append(label, line); root.append(ov);
    pubBtn.disabled = true;
    const jobs = (st.file ? 1 : 0) + st.layers.filter(l => l.t === 'img').length + (st.music?.file ? 1 : 0);
    let doneJobs = 0;
    const setP = f => { bar.style.width = Math.round(((doneJobs + f) / Math.max(1, jobs)) * 100) + '%'; };
    try {
      let media = '', thumb = '';
      if (st.file) {
        label.textContent = st.mediaKind === 'video' ? 'Préparation de la vidéo…' : 'Préparation de la photo…';
        const blob = st.mediaKind === 'video' ? await prepareVideo(st.file, 60, p => setP(p * .3)) : (await prepareImage(st.file)).blob;
        label.textContent = 'Envoi' + (C.quality() === 'max' ? ' en qualité maximale…' : '…');
        media = (await uploadMedia(blob, p => setP(.3 + p * .7))).id; doneJobs++;
        if (kind !== 'story' && st.mediaKind !== 'video') {          // petite vignette (≈20 Ko) pour que les grilles s'affichent vite
          try {
            const bmp = await createImageBitmap(blob), k = Math.min(1, 360 / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas');
            cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
            const tb = await new Promise(r => cv.toBlob(r, 'image/jpeg', .72));
            if (tb) thumb = (await uploadMedia(tb)).id;
          } catch {}
        }
      }
      const layers = [];
      for (const l of st.layers) {
        const c = { t: l.t, x: +l.x.toFixed(4), y: +l.y.toFixed(4), s: +(+l.s).toFixed(2), r: Math.round(l.r) };
        for (const k of ['text', 'color', 'style', 'name', 'uid', 'pos', 'o']) if (l[k] != null && l[k] !== '') c[k] = l[k];
        if (l.t === 'img') {
          label.textContent = 'Envoi des images…';
          const p = await prepareImage(l.file);
          c.media = (await uploadMedia(p.blob, f => setP(f))).id; doneJobs++;
        }
        layers.push(c);
      }
      let music;
      if (st.music) {
        music = { title: st.music.title, artist: st.music.artist };
        if (st.music.file) {
          label.textContent = 'Envoi de la musique…';
          const type = audioType(st.music.file);
          music.media = (await uploadMedia(new Blob([st.music.file], { type }), f => setP(f))).id; doneJobs++;
        } else { music.url = st.music.url; if (st.music.art) music.art = st.music.art; }
      }
      label.textContent = 'Publication…'; bar.style.width = '100%';
      const meta = { ar: +st.ar.toFixed(4), fit: st.fit, filter: st.filter === 'none' ? undefined : st.filter, bg: st.file ? undefined : st.bg, layers, music };
      await api(kind === 'story' ? '/api/stories' : '/api/posts', { media, thumb, caption: caption.value, meta, audience });
      close(); onDone && onDone();
    } catch (ex) {
      ov.remove(); pubBtn.disabled = false;
      toast(ex.message === 'image' ? 'Photo illisible.' : (ex.message || 'Publication impossible.'));
    }
  }

  renderStage();
}

window.ClikStudio = { open };
})();
