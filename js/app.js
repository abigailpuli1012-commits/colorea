/* Colorea · aplicación */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const VERSION = 'v12';
  // En iPad/iPhone el lienzo es más pequeño (menos memoria y menos tirones); en ordenador, a máxima calidad.
  const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /[?&]ios=1/.test(location.search);
  const DW = LineArt.DW, DH = LineArt.DH, S = IOS ? 1.5 : 2, CW = Math.round(DW * S), CH = Math.round(DH * S);
  // Datos técnicos (se ven si se activan en Ajustes): sirven para saber qué hace de verdad la tablet.
  const dbg = { log: [], on: false, pen: 0, touch: 0, mouse: 0, avg: 0, gap: 0 };
  function note(t) { dbg.log.push(t); if (dbg.log.length > 8) dbg.log.shift(); }
  const KIND_LABEL = { mandala: 'Mandala', mandala1: 'Mandala fácil', mandala2: 'Mandala media', mandala3: 'Mandala difícil', garden: 'Jardín', stained: 'Vidriera', town: 'Pueblo', landscape: 'Paisaje', upload: 'Mi dibujo', photo: 'Mi foto' };

  /* ---------- Ajustes ---------- */
  const DEFAULTS = { clip: 'auto', hide: false, flip: false, two: true, pen: false, vol: true, paper: true, lines: true, brushKey: 'brush', size: 34, opacity: 100, color: '#e8563f', palette: 0, favs: [], recents: ['brush', 'pencil'], colors: [], newGone: false, penAuto: false, hud: false, predict: true };
  const st = Object.assign({}, DEFAULTS);
  try { Object.assign(st, JSON.parse(localStorage.getItem('colorea.s1') || '{}')); } catch (e) { /* sin almacenamiento */ }
  function saveSettings() { try { localStorage.setItem('colorea.s1', JSON.stringify(st)); } catch (e) { /* nada */ } }

  const PALETTES = [
    { name: 'Clásica', c: ['#e63946', '#f4722b', '#f9c23c', '#8ac926', '#2a9d8f', '#1d9bd6', '#3a5ba0', '#7b4fb5', '#d6529b', '#ffffff', '#b8b8c0', '#6b6b78', '#2b2b33', '#111111', '#8d5a3b', '#d9a066'] },
    { name: 'Pastel', c: ['#ffd6e0', '#ffc8a8', '#fff1a8', '#d4f0b0', '#b5ead7', '#bde3f7', '#c9c6f5', '#e6c8f0', '#f7d6c4', '#fdf0e6', '#e8e4dc', '#cfd8dc'] },
    { name: 'Piel y pelo', c: ['#fbe3d3', '#f5cfb5', '#e9b896', '#d39a72', '#b87a54', '#8f5a3c', '#6a3f29', '#45291b', '#f1d38a', '#d9a441', '#a35c2a', '#7a2e1c', '#3d2418', '#1c1412', '#c9c9cf', '#8e8e98'] },
    { name: 'Atardecer', c: ['#2b1b4a', '#5b2a86', '#a23b72', '#e8505b', '#f6805a', '#ffb347', '#ffd97a', '#fff1c1', '#3b4a7a', '#7a8fc4'] },
    { name: 'Océano', c: ['#03254c', '#0b4f8a', '#1c7ed6', '#38b6e8', '#7fd8e8', '#bff0f0', '#0d8b8b', '#2db5a0', '#8fe0c0', '#f2e2b8', '#e8c88a', '#fff7e6'] },
    { name: 'Bosque', c: ['#10301e', '#1d5a34', '#2f8a46', '#6ab04c', '#a8d672', '#d8ecaa', '#5b4636', '#8a6a4a', '#b89268', '#e0c9a0', '#6b7a3a', '#c4803a'] },
    { name: 'Navidad', c: ['#b3131b', '#e63946', '#0b6b3a', '#2f9e5b', '#ffd36b', '#f0a830', '#fff6e6', '#ffffff', '#1b2a4a', '#4a6fa5', '#9fc5e8', '#7b3f1d'] },
    { name: 'Tierra', c: ['#3d2b1f', '#6b4423', '#9c6b3f', '#c9975b', '#e3c08d', '#f2e0b8', '#7a8450', '#4f5d2f', '#a63d2f', '#d9774a', '#d8cbb8', '#8a8478'] },
    { name: 'Dulce', c: ['#ff9ec4', '#ff6fa5', '#e0489a', '#b8a1ff', '#8f7bf0', '#7ee0c8', '#ffe27a', '#ffb870', '#fff', '#ffe0ec', '#c9f0ff', '#9de0ad'] }
  ];

  /* ---------- Utilidades ---------- */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function toBlob(c, type, q) { return new Promise((res) => c.toBlob((b) => res(b), type, q)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  let toastT = 0;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2200); }
  function hexToHsl(hex) {
    const [r, g, b] = Brushes.hexToRgb(hex).map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
    if (mx !== mn) {
      const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6;
    }
    return [h, s, l];
  }
  function hslToHex(h, s, l) {
    const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  }
  function hsvToHex(h, s, v) {
    const f = (n) => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return '#' + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
  }
  function hexToHsv(hex) {
    const [r, g, b] = Brushes.hexToRgb(hex).map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
    if (d) { h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    return [h, mx ? d / mx : 0, mx];
  }

  /* ---------- Almacenamiento (IndexedDB) ---------- */
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res) => {
      try {
        const rq = indexedDB.open('colorea', 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore('works', { keyPath: 'id' });
        rq.onsuccess = () => res(rq.result);
        rq.onerror = () => res(null);
      } catch (e) { res(null); }
    });
    return dbp;
  }
  async function idb(mode, fn) {
    const d = await db(); if (!d) return null;
    return new Promise((res) => {
      try {
        const tx = d.transaction('works', mode), store = tx.objectStore('works'), rq = fn(store);
        tx.oncomplete = () => res(rq ? rq.result : true); tx.onerror = () => res(null); tx.onabort = () => res(null);
      } catch (e) { res(null); }
    });
  }
  const putWork = (w) => idb('readwrite', (s) => s.put(w));
  const getWork = (id) => idb('readonly', (s) => s.get(id));
  const allWorks = async () => (await idb('readonly', (s) => s.getAll())) || [];
  const delWork = (id) => idb('readwrite', (s) => s.delete(id));

  /* ====================== GALERÍA ====================== */
  const grid = $('grid'), sentinel = $('sentinel'), home = $('home');
  /* Categorías, dificultad (1 fácil · 2 media · 3 difícil) y estilo (i infantil · a adulto) */
  const GCATS = [['mandala', 'Mandalas'], ['bosque', 'Bosque'], ['animales', 'Animales'], ['flores', 'Flores e insectos'], ['mar', 'Mar'], ['personas', 'Personas'], ['fantasia', 'Fantasía'], ['escenas', 'Escenas'], ['fiestas', 'Fiestas'], ['objetos', 'Objetos'], ['vidrieras', 'Vidrieras']];
  const CAT_NAME = Object.fromEntries(GCATS);
  const DIFF_NAME = { 1: 'Fácil', 2: 'Media', 3: 'Difícil' };
  const KMETA = { mandala1: { c: 'mandala', d: 1, s: 'i' }, mandala2: { c: 'mandala', d: 2, s: 'a' }, mandala3: { c: 'mandala', d: 3, s: 'a' }, garden: { c: 'flores', d: 2, s: 'i' }, stained: { c: 'vidrieras', d: 2, s: 'a' }, town: { c: 'escenas', d: 3, s: 'a' }, landscape: { c: 'bosque', d: 2, s: 'i' } };
  const LIB = window.LIB || [];
  const feed = { filter: 'all', diff: 'all', style: 'all', n: 0, queue: [], busy: false, max: 120, lib: [], gen: [], turn: 0 }; // tope: cada tarjeta ocupa memoria y 400 hacían que la tablet se colgara
  const feedMatch = (m) => (feed.filter === 'all' || m.c === feed.filter) && (feed.diff === 'all' || m.d === feed.diff) && (feed.style === 'all' || m.s === feed.style);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function buildChips() {
    const row = (id, items, key) => {
      const wrap = $(id); wrap.innerHTML = '';
      items.forEach(([val, label]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = label;
        b.setAttribute('aria-pressed', String(feed[key] === val));
        b.addEventListener('click', () => { feed[key] = val; buildChips(); resetFeed(); });
        wrap.appendChild(b);
      });
    };
    row('chips', [['all', 'Todo']].concat(GCATS), 'filter');
    row('chipsD', [['all', 'Cualquier dificultad'], [1, 'Fácil'], [2, 'Media'], [3, 'Difícil']], 'diff');
    row('chipsS', [['all', 'Todos los estilos'], ['i', 'Infantil'], ['a', 'Adulto']], 'style');
  }
  function resetFeed() {
    grid.innerHTML = ''; feed.n = 0; feed.queue.length = 0; feed.turn = 0;
    const l = LIB.filter(feedMatch);
    feed.lib = feed.filter === 'all' ? shuffle(l) : l.sort((a, b) => a.d - b.d || a.n.localeCompare(b.n));
    feed.gen = LineArt.ORDER.filter((k) => feedMatch(KMETA[k]));
    const empty = !feed.lib.length && !feed.gen.length;
    $('feedEmpty').hidden = !empty; sentinel.hidden = empty;
    addCards(8);
  }
  function nextItem() {
    const haveLib = feed.lib.length > 0, haveGen = feed.gen.length > 0;
    if (!haveLib && !haveGen) return null;
    feed.turn++;
    if (haveGen && (!haveLib || feed.turn % 2 === 0)) return { kind: feed.gen[(feed.turn >> 1) % feed.gen.length], seed: (Math.random() * 1e9) | 0 };
    return { lib: feed.lib.shift() };
  }
  function addCards(count) {
    for (let i = 0; i < count && feed.n < feed.max; i++) {
      const it = nextItem(); if (!it) { sentinel.hidden = true; break; }
      feed.n++;
      const card = document.createElement('button'); card.type = 'button'; card.className = 'card';
      const tag = document.createElement('span'); tag.className = 'tag';
      if (it.lib) {
        const e = it.lib, im = new Image(); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.src = 'lib/thumb/' + e.i + '.jpg';
        card.appendChild(im); tag.textContent = e.n + ' · ' + DIFF_NAME[e.d];
        card.setAttribute('aria-label', 'Colorear ' + e.n + ', dificultad ' + DIFF_NAME[e.d].toLowerCase());
        card.addEventListener('click', () => openLib(e));
        card.appendChild(tag); grid.appendChild(card);
      } else {
        card.className = 'card skeleton'; const m = KMETA[it.kind];
        card.setAttribute('aria-label', 'Colorear ' + KIND_LABEL[it.kind]);
        tag.textContent = LineArt.KINDS[it.kind].label + ' · ' + DIFF_NAME[m.d];
        card.appendChild(tag); grid.appendChild(card);
        card.addEventListener('click', () => openEditor({ kind: it.kind, seed: it.seed }));
        feed.queue.push({ card, kind: it.kind, seed: it.seed });
      }
    }
    pump();
  }
  async function openLib(e) {
    if (opening) return;
    try { const im = await loadRemote('lib/full/' + e.i + '.png'); openEditor({ kind: 'lib', label: e.n, art: bigCanvas(im) }); }
    catch (err) { toast('Este dibujo aún no está guardado: ábrelo una vez con internet.'); }
  }
  async function pump() {
    if (feed.busy) return; feed.busy = true;
    while (feed.queue.length) {
      const it = feed.queue.shift();
      await nextFrame();
      try {
        const c = LineArt.generate(it.kind, it.seed, 400);
        c.setAttribute('aria-hidden', 'true');
        it.card.insertBefore(c, it.card.firstChild); it.card.classList.remove('skeleton');
      } catch (e) { it.card.remove(); }
    }
    feed.busy = false;
    checkSentinel();
  }
  function checkSentinel() {
    if (home.classList.contains('hidden')) return;
    const r = sentinel.getBoundingClientRect();
    if (r.top < window.innerHeight + 500 && feed.queue.length === 0 && feed.n < feed.max) addCards(6);
  }
  home.addEventListener('scroll', () => { if (!feed.busy) checkSentinel(); }, { passive: true });
  window.addEventListener('resize', () => { if (!feed.busy) checkSentinel(); });

  async function loadMine() {
    const list = (await allWorks()).sort((a, b) => b.updated - a.updated);
    const row = $('mineRow'); row.innerHTML = '';
    $('mineBlock').hidden = !list.length;
    list.forEach((w) => {
      const card = document.createElement('button'); card.type = 'button'; card.className = 'card';
      card.setAttribute('aria-label', 'Seguir con ' + w.name);
      if (w.thumb) { const im = new Image(); im.alt = ''; im.src = URL.createObjectURL(w.thumb); im.onload = () => URL.revokeObjectURL(im.src); card.appendChild(im); }
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = w.name; card.appendChild(tag);
      card.addEventListener('click', () => openEditor({ work: w }));
      row.appendChild(card);
    });
  }

  /* ---------- Subir dibujo / foto ---------- */
  function loadImageFile(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => { URL.revokeObjectURL(url); res(im); };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No se pudo leer la imagen')); };
      im.src = url;
    });
  }
  function bigCanvas(c1) { const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, CW, CH); x.imageSmoothingQuality = 'high'; x.drawImage(c1, 0, 0, CW, CH); return c; }
  $('btnUpload').addEventListener('click', () => $('fileLine').click());
  $('btnPhoto').addEventListener('click', () => $('filePhoto').click());
  $('fileLine').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const im = await loadImageFile(f); openEditor({ kind: 'upload', art: bigCanvas(LineArt.drawingFromImage(im)) }); } catch (err) { toast('No he podido abrir esa imagen'); }
  });
  $('filePhoto').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const im = await loadImageFile(f); openPhotoSheet(im, ''); } catch (err) { toast('No he podido abrir esa foto'); }
  });


  /* ---------- Foto a dibujo con vista previa ---------- */
  let photo = null, detailT = 0;
  function openPhotoSheet(img, credit) {
    toast('Preparando la foto…');
    setTimeout(() => {
      try { photo = { prep: LineArt.photoPrepare(img), credit: credit || '', art: null }; } catch (err) { return toast('No he podido leer esa foto'); }
      $('photoCredit').textContent = credit ? 'Foto: ' + credit : '';
      renderPhoto(); openSheet('photoSheet'); $('toast').hidden = true;
    }, 30);
  }
  function renderPhoto() {
    if (!photo) return;
    photo.art = photo.prep.render(+$('detail').value / 100);
    const x = $('photoPrev').getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(photo.art, 0, 0, 640, 450);
  }
  $('detail').addEventListener('input', () => { clearTimeout(detailT); detailT = setTimeout(renderPhoto, 90); });
  $('photoGo').addEventListener('click', () => { if (!photo) return; const art = photo.art; const cr = photo.credit; closeSheets(); openEditor({ kind: 'photo', art: bigCanvas(art) }); if (cr) setTimeout(() => toast('Foto: ' + cr), 1200); });
  $('photoOther').addEventListener('click', () => { photo = null; openSheet('searchSheet'); });

  /* ---------- Buscar dibujos en la biblioteca ---------- */
  const SUGGEST = ['mariposa', 'gato', 'caballo', 'búho', 'dragón', 'unicornio', 'navidad', 'flor', 'barco', 'tortuga', 'elefante', 'mandala'];
  (function () { const w = $('suggest'); SUGGEST.forEach((q) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = q; b.addEventListener('click', () => { $('searchInput').value = q; runSearch(q); }); w.appendChild(b); }); })();
  $('btnSearch').addEventListener('click', () => { openSheet('searchSheet'); if (!$('results').children.length) setTimeout(() => $('searchInput').focus(), 80); });
  $('searchForm').addEventListener('submit', (e) => { e.preventDefault(); const q = $('searchInput').value.trim(); if (q) runSearch(q); });
  const norm = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function runSearch(q) {
    const msg = $('searchMsg'), res = $('results'); res.innerHTML = '';
    const words = norm(q).split(/\s+/).filter(Boolean);
    const stem = (w) => (w.length > 4 ? w.replace(/(es|s)$/, '') : w);
    const hits = LIB.filter((e) => { const hay = norm(e.n + ' ' + (CAT_NAME[e.c] || '')); return words.every((w) => hay.includes(stem(w))); });
    const cat = GCATS.find(([k, l]) => words.length === 1 && (norm(l).startsWith(stem(words[0])) || k.startsWith(stem(words[0]))));
    if (!hits.length && cat) { feed.filter = cat[0]; buildChips(); resetFeed(); closeSheets(); home.scrollTo({ top: 0 }); return; }
    if (!hits.length) { msg.textContent = 'No tengo “' + q + '”. Prueba con otra palabra o mira las categorías de la galería.'; return; }
    msg.textContent = hits.length + (hits.length === 1 ? ' dibujo.' : ' dibujos.') + ' Toca uno para colorearlo.';
    hits.slice(0, 60).forEach((e) => {
      const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'res'; b2.setAttribute('aria-label', 'Colorear ' + e.n);
      const im = new Image(); im.alt = ''; im.loading = 'lazy'; im.src = 'lib/thumb/' + e.i + '.jpg';
      const sp = document.createElement('span'); sp.textContent = e.n + ' · ' + DIFF_NAME[e.d];
      b2.appendChild(im); b2.appendChild(sp);
      b2.addEventListener('click', () => { closeSheets(); openLib(e); });
      res.appendChild(b2);
    });
  }
  function loadRemote(url) {
    return new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; im.onload = () => res(im); im.onerror = () => rej(new Error('img')); im.src = url; });
  }

  /* ====================== EDITOR ====================== */
  const editor = $('editor'), viewport = $('viewport'), stage = $('stage');
  const cColor = $('cColor'), cStroke = $('cStroke'), cPred = $('cPred'), cLines = $('cLines');
  [cColor, cStroke, cPred, cLines].forEach((c) => { c.width = CW; c.height = CH; });
  const xColor = cColor.getContext('2d'), xStroke = cStroke.getContext('2d'), xPred = cPred.getContext('2d'), xLines = cLines.getContext('2d');
  const maskC = document.createElement('canvas');
  const preC = document.createElement('canvas'); preC.width = 1; preC.height = 1; const xPre = preC.getContext('2d'); // se agranda la primera vez que hace falta
  let reg = null, work = null, linesBlob = null, dirty = false, saveT = 0, opening = false;
  const view = { tx: 0, ty: 0, s: 1, fit: 1, touched: false };
  let tool = 'brush', prevTool = 'brush';

  // grano de papel
  (function () {
    const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'), id = x.createImageData(200, 200);
    for (let i = 0; i < 200 * 200; i++) { const v = 238 + Math.random() * 17; id.data[i * 4] = 70; id.data[i * 4 + 1] = 55; id.data[i * 4 + 2] = 35; id.data[i * 4 + 3] = (255 - v) * 0.5; } // sin mezcla de capas: mucho más ligero para la tablet
    x.putImageData(id, 0, 0); $('grain').style.backgroundImage = 'url(' + c.toDataURL('image/png') + ')'; $('grain').style.backgroundSize = '200px';
  })();

  /* ---- vista (zoom y desplazamiento) ---- */
  function applyView() { stage.style.transform = 'translate(' + view.tx + 'px,' + view.ty + 'px) scale(' + view.s + ')'; }
  function clampView() {
    const vw = viewport.clientWidth, vh = viewport.clientHeight, w = DW * view.s, h = DH * view.s, m = 90;
    view.tx = clamp(view.tx, m - w, vw - m); view.ty = clamp(view.ty, m - h, vh - m);
  }
  function fitView() {
    const vw = viewport.clientWidth, vh = viewport.clientHeight;
    const padL = vw > 700 ? 84 : 70, padR = 14, padT = 66, padB = vw > 700 ? 150 : 160;
    const s = Math.max(0.1, Math.min((vw - padL - padR) / DW, (vh - padT - padB) / DH));
    view.fit = s; view.s = s; view.tx = padL + (vw - padL - padR - DW * s) / 2; view.ty = padT + (vh - padT - padB - DH * s) / 2; view.touched = false; applyView();
  }
  function zoomAt(cx, cy, ns) {
    ns = clamp(ns, view.fit * 0.5, 10);
    view.tx = cx - (cx - view.tx) * (ns / view.s); view.ty = cy - (cy - view.ty) * (ns / view.s); view.s = ns; view.touched = true; clampView(); applyView();
  }
  let vrect = null; window.addEventListener('resize', () => { vrect = null; });
  function toCanvas(e) {
    const r = vrect || (vrect = viewport.getBoundingClientRect()); // sin recalcular el layout en cada punto del lápiz
    return { x: ((e.clientX - r.left - view.tx) / view.s) * S, y: ((e.clientY - r.top - view.ty) / view.s) * S };
  }
  window.addEventListener('resize', () => { if (!editor.classList.contains('hidden')) { if (!view.touched) fitView(); else { clampView(); applyView(); } layoutSliders(); renderSwatches(); } });

  /* ---- historial de deshacer ---- */
  const undoS = [], redoS = []; let budget = 0; const MAXPX = IOS ? 9e6 : 14e6;
  function bbClamp(bb) {
    const x0 = clamp(Math.floor(bb.x0) - 3, 0, CW - 1), y0 = clamp(Math.floor(bb.y0) - 3, 0, CH - 1);
    const x1 = clamp(Math.ceil(bb.x1) + 3, 1, CW), y1 = clamp(Math.ceil(bb.y1) + 3, 1, CH);
    return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
  }
  function grab(src, b) { const c = document.createElement('canvas'); c.width = b.w; c.height = b.h; c.getContext('2d').drawImage(src, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h); return { x: b.x, y: b.y, w: b.w, h: b.h, c }; }
  function restore(e) { xColor.save(); xColor.globalCompositeOperation = 'source-over'; xColor.globalAlpha = 1; xColor.clearRect(e.x, e.y, e.w, e.h); xColor.drawImage(e.c, 0, 0, e.w, e.h, e.x, e.y, e.w, e.h); xColor.restore(); }
  function pushUndo(e) {
    undoS.push(e); budget += e.w * e.h; redoS.length = 0;
    while (budget > MAXPX && undoS.length > 1) { const o = undoS.shift(); budget -= o.w * o.h; }
    syncHistory();
  }
  function undo() { const e = undoS.pop(); if (!e) return; budget -= e.w * e.h; redoS.push(grab(cColor, e)); restore(e); syncHistory(); markDirty(); }
  function redo() { const e = redoS.pop(); if (!e) return; undoS.push(grab(cColor, e)); budget += e.w * e.h; restore(e); syncHistory(); markDirty(); }
  function syncHistory() { $('btnUndo').disabled = !undoS.length; $('btnRedo').disabled = !redoS.length; }
  $('btnUndo').addEventListener('click', undo); $('btnRedo').addEventListener('click', redo);

  /* ---- guardado ---- */
  function markDirty() { dirty = true; clearTimeout(saveT); saveT = setTimeout(trySave, 15000); }
  // no se guarda mientras estás pintando: guardar congela unos instantes
  function trySave() { if (stroke || mode === 'stroke' || mode === 'pending' || mode === 'pinch') { saveT = setTimeout(trySave, 3000); return; } saveWork(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && dirty && work) saveWork(); });
  window.addEventListener('pagehide', () => { if (dirty && work) saveWork(); });
  async function saveWork() {
    clearTimeout(saveT); if (!dirty || !work) return; dirty = false;
    const th = document.createElement('canvas'); th.width = 520; th.height = Math.round(520 * DH / DW);
    const tx = th.getContext('2d'); tx.fillStyle = '#fffdf8'; tx.fillRect(0, 0, th.width, th.height);
    tx.imageSmoothingQuality = 'high'; tx.drawImage(cColor, 0, 0, th.width, th.height); tx.drawImage(cLines, 0, 0, th.width, th.height);
    const [colorB, thumbB] = await Promise.all([toBlob(cColor, 'image/png'), toBlob(th, 'image/jpeg', 0.82)]);
    if (!linesBlob) linesBlob = await toBlob(cLines, 'image/png');
    work.updated = Date.now();
    const ok = await putWork({ id: work.id, name: work.name, kind: work.kind, created: work.created, updated: work.updated, thumb: thumbB, lines: linesBlob, color: colorB });
    $('status').textContent = ok ? 'Guardado' : ''; setTimeout(() => { $('status').textContent = ''; }, 1600);
  }

  /* ---- apertura del editor ---- */
  function showEditor(on) { editor.classList.toggle('hidden', !on); home.classList.toggle('hidden', on); }
  async function openEditor(spec) {
    if (opening) return; opening = true;
    $('loading').hidden = false; showEditor(true); await nextFrame(); await wait(30);
    try {
      xColor.clearRect(0, 0, CW, CH); xStroke.clearRect(0, 0, CW, CH); xLines.clearRect(0, 0, CW, CH);
      undoS.length = 0; redoS.length = 0; budget = 0; syncHistory(); linesBlob = null; dirty = false;
      let alpha;
      if (spec.work) {
        const w = spec.work; work = { id: w.id, name: w.name, kind: w.kind, created: w.created };
        const li = await createImageBitmap(w.lines); xLines.drawImage(li, 0, 0, CW, CH); linesBlob = w.lines;
        if (w.color) { const ci = await createImageBitmap(w.color); xColor.drawImage(ci, 0, 0, CW, CH); }
        const d = xLines.getImageData(0, 0, CW, CH).data; alpha = new Uint8Array(CW * CH);
        for (let i = 0; i < alpha.length; i++) alpha[i] = d[i * 4 + 3];
      } else {
        const art = spec.art || LineArt.generate(spec.kind, spec.seed, CW);
        const id = LineArt.toLineData(art); xLines.putImageData(id, 0, 0);
        alpha = new Uint8Array(CW * CH); for (let i = 0; i < alpha.length; i++) alpha[i] = id.data[i * 4 + 3];
        const n = (await allWorks()).length + 1;
        work = { id: uid(), name: (spec.label || KIND_LABEL[spec.kind]) + ' ' + n, kind: spec.kind, created: Date.now() };
      }
      reg = Regions.build(alpha, CW, CH);
      applySettings(); fitView(); layoutSliders(); syncAll();
    } catch (err) {
      console.error(err); toast('No se pudo abrir el dibujo'); showEditor(false);
    }
    $('loading').hidden = true; opening = false;
  }
  async function closeEditor() {
    cancelStroke(); await saveWork(); showEditor(false); loadMine(); setTimeout(checkSentinel, 50);
  }
  $('btnClose').addEventListener('click', closeEditor);
  $('btnFit').addEventListener('click', () => fitView());

  /* ---- exportar ---- */
  async function saveFile(blob, name) {
    try {
      if (window.claude && window.claude.use) {
        const d = await window.claude.use('downloads');
        if (d) { await d.save({ filename: name, data: blob }); return true; }
      }
    } catch (e) { if (e && e.code) return false; }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true; } catch (e) { return false; }
  }
  $('btnExport').addEventListener('click', async () => {
    const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
    x.fillStyle = '#fffdf8'; x.fillRect(0, 0, CW, CH); x.drawImage(cColor, 0, 0); if (st.lines) x.drawImage(cLines, 0, 0);
    const b = await toBlob(c, 'image/png'); if (!b) return toast('No se pudo crear la imagen');
    const ok = await saveFile(b, (work ? work.name : 'dibujo').replace(/[^\p{L}\p{N} ._-]/gu, '') + '.png');
    toast(ok ? 'Imagen guardada' : 'No se pudo guardar');
  });
  $('btnLines').addEventListener('click', () => { st.lines = !st.lines; saveSettings(); applySettings(); });

  /* ---- herramientas ---- */
  function setTool(t) {
    tool = t;
    $('toolBrush').classList.toggle('active', t === 'brush'); $('toolFill').classList.toggle('active', t === 'fill'); $('toolErase').classList.toggle('active', t === 'erase');
    $('btnPick').setAttribute('aria-pressed', String(t === 'pick'));
    viewport.style.cursor = t === 'pick' ? 'copy' : 'crosshair';
  }
  $('toolBrush').addEventListener('click', () => { setTool('brush'); openBrushSheet(); });
  $('toolFill').addEventListener('click', () => setTool('fill'));
  $('toolErase').addEventListener('click', () => setTool('erase'));
  $('btnPick').addEventListener('click', () => { if (tool === 'pick') setTool(prevTool); else { prevTool = tool; setTool('pick'); } });

  /* ---- sliders ---- */
  const sliders = [];
  function makeSlider(el, vertical, get, set, onActive) {
    const thumb = el.querySelector('.thumb, .hthumb'), fill = el.querySelector('.fill');
    const o = { el, layout() {
      const v = get(), L = vertical ? el.clientHeight : el.clientWidth, pad = vertical ? 10 : 6;
      if (!L) return;
      const pos = pad + (vertical ? 1 - v : v) * (L - pad * 2);
      if (vertical) { thumb.style.top = pos + 'px'; thumb.style.left = '50%'; } else thumb.style.left = pos + 'px';
      if (fill) fill.style.height = v * 100 + '%';
      el.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    } };
    function fromEvent(e) {
      const r = el.getBoundingClientRect(), pad = vertical ? 10 : 6, L = vertical ? r.height : r.width;
      const p = (vertical ? e.clientY - r.top : e.clientX - r.left) - pad;
      let v = clamp(p / (L - pad * 2), 0, 1); if (vertical) v = 1 - v; set(v); o.layout();
    }
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); el._on = true; if (onActive) onActive(true); fromEvent(e); });
    el.addEventListener('pointermove', (e) => { if (el._on) { e.preventDefault(); fromEvent(e); } });
    const end = (e) => { if (!el._on) return; el._on = false; if (onActive) onActive(false); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    sliders.push(o); return o;
  }
  function layoutSliders() { sliders.forEach((s) => s.layout()); }
  const sizeToPage = (v) => 1.5 + Math.pow(v, 1.8) * 110; // diámetro en px de la página
  let bubble = null;
  function showBubble(on) {
    if (!bubble) { bubble = document.createElement('div'); bubble.className = 'size-bubble'; document.body.appendChild(bubble); }
    if (!on) { bubble.style.display = 'none'; return; }
    const vr = viewport.getBoundingClientRect(), d = Math.max(4, sizeToPage(st.size / 100) * view.s);
    bubble.style.display = 'block'; bubble.style.width = bubble.style.height = d + 'px'; bubble.style.left = vr.left + vr.width / 2 + 'px'; bubble.style.top = vr.top + vr.height / 2 + 'px';
  }
  makeSlider($('slSize'), true, () => st.size / 100, (v) => { st.size = Math.max(1, Math.round(v * 100)); showBubble(true); }, (a) => { if (!a) { showBubble(false); saveSettings(); } });
  makeSlider($('slOpacity'), true, () => st.opacity / 100, (v) => { st.opacity = Math.max(5, Math.round(v * 100)); }, (a) => { if (!a) saveSettings(); });

  /* ---- color ---- */
  let hs = hexToHsl(st.color);
  function setColor(hex, fromSlider) {
    st.color = hex.toLowerCase();
    if (!fromSlider) hs = hexToHsl(st.color);
    document.documentElement.style.setProperty('--cur', st.color);
    $('curColor').style.background = st.color; $('hexChip').style.background = st.color;
    if (document.activeElement !== $('hexInput')) $('hexInput').value = st.color.toUpperCase();
    renderSwatches(); if (!fromSlider) slLight.layout();
    if (colorSheetOpen()) drawPicker();
    saveSettings();
  }
  function noteColorUsed() {
    const i = st.colors.indexOf(st.color); if (i >= 0) st.colors.splice(i, 1);
    st.colors.unshift(st.color); st.colors.length = Math.min(st.colors.length, 12); saveSettings();
  }
  const slLight = makeSlider($('slLight'), false, () => clamp((hs[2] - 0.04) / 0.92, 0, 1), (v) => { setColor(hslToHex(hs[0], hs[1], 0.04 + v * 0.92), true); }, null);
  let palPage = 0;
  function visibleCount() { const w = Math.min(window.innerWidth, 900); return clamp(Math.floor((w - 24 - 46 * 3 - 28 * 2 - 40) / 48), 3, 12); }
  function renderSwatches() {
    const wrap = $('swatches'), cols = PALETTES[st.palette].c, n = visibleCount();
    palPage = clamp(palPage, 0, Math.max(0, Math.ceil(cols.length / n) - 1));
    wrap.innerHTML = '';
    cols.slice(palPage * n, palPage * n + n).forEach((c) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sw-c'; b.style.background = c; b.setAttribute('aria-label', 'Color ' + c);
      b.setAttribute('aria-pressed', String(c.toLowerCase() === st.color)); b.addEventListener('click', () => { setColor(c); if (tool === 'pick') setTool(prevTool); });
      wrap.appendChild(b);
    });
  }
  $('swPrev').addEventListener('click', () => { palPage--; renderSwatches(); });
  $('swNext').addEventListener('click', () => { palPage++; renderSwatches(); });

  /* ---- selector de color ---- */
  const sv = $('svBox'), hb = $('hueBar'); let pk = hexToHsv(st.color);
  const colorSheetOpen = () => !$('colorSheet').hidden;
  function drawPicker() {
    pk = hexToHsv(st.color);
    const x = sv.getContext('2d'), w = sv.width, h = sv.height;
    x.fillStyle = hsvToHex(pk[0], 1, 1); x.fillRect(0, 0, w, h);
    let g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(pk[1] * w, (1 - pk[2]) * h, 9, 0, 6.283); x.stroke(); x.strokeStyle = '#000'; x.lineWidth = 1; x.beginPath(); x.arc(pk[1] * w, (1 - pk[2]) * h, 10.5, 0, 6.283); x.stroke();
    const y = hb.getContext('2d'); const hg = y.createLinearGradient(0, 0, hb.width, 0);
    for (let i = 0; i <= 6; i++) hg.addColorStop(i / 6, hsvToHex(i / 6 % 1 || (i === 6 ? 0.999 : 0), 1, 1));
    y.fillStyle = hg; y.fillRect(0, 0, hb.width, hb.height);
    y.strokeStyle = '#fff'; y.lineWidth = 3; y.strokeRect(pk[0] * (hb.width - 6) + 1.5, 1.5, 3, hb.height - 3);
    const rc = $('recentColors'); rc.innerHTML = '';
    if (!st.colors.length) { const p = document.createElement('span'); p.className = 'hint'; p.textContent = 'Aquí aparecerán los colores que uses'; rc.appendChild(p); }
    st.colors.forEach((c) => { const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', 'Color ' + c); b.addEventListener('click', () => setColor(c)); rc.appendChild(b); });
  }
  function dragOn(el, fn) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); el._d = true; fn(e); });
    el.addEventListener('pointermove', (e) => { if (el._d) fn(e); });
    el.addEventListener('pointerup', () => { el._d = false; }); el.addEventListener('pointercancel', () => { el._d = false; });
  }
  dragOn(sv, (e) => { const r = sv.getBoundingClientRect(); pk[1] = clamp((e.clientX - r.left) / r.width, 0, 1); pk[2] = 1 - clamp((e.clientY - r.top) / r.height, 0, 1); const h = pk[0], s = pk[1], v = pk[2]; setColorKeep(hsvToHex(h, s, v), h); });
  dragOn(hb, (e) => { const r = hb.getBoundingClientRect(); pk[0] = clamp((e.clientX - r.left) / r.width, 0, 0.999); setColorKeep(hsvToHex(pk[0], pk[1], pk[2]), pk[0]); });
  function setColorKeep(hex, hue) { // mantiene el matiz elegido aunque el color sea gris
    st.color = hex; hs = hexToHsl(hex); document.documentElement.style.setProperty('--cur', hex);
    $('curColor').style.background = hex; $('hexChip').style.background = hex; $('hexInput').value = hex.toUpperCase(); renderSwatches(); slLight.layout();
    const x = sv.getContext('2d'), w = sv.width, h = sv.height;
    x.fillStyle = hsvToHex(hue, 1, 1); x.fillRect(0, 0, w, h);
    let g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(pk[1] * w, (1 - pk[2]) * h, 9, 0, 6.283); x.stroke(); x.strokeStyle = '#000'; x.lineWidth = 1; x.beginPath(); x.arc(pk[1] * w, (1 - pk[2]) * h, 10.5, 0, 6.283); x.stroke();
    const y = hb.getContext('2d'); y.clearRect(0, 0, hb.width, hb.height); const hg = y.createLinearGradient(0, 0, hb.width, 0);
    for (let i = 0; i <= 6; i++) hg.addColorStop(i / 6, hsvToHex(Math.min(0.999, i / 6), 1, 1));
    y.fillStyle = hg; y.fillRect(0, 0, hb.width, hb.height); y.strokeStyle = '#fff'; y.lineWidth = 3; y.strokeRect(pk[0] * (hb.width - 6) + 1.5, 1.5, 3, hb.height - 3);
    saveSettings();
  }
  $('hexInput').addEventListener('input', (e) => { let v = e.target.value.trim(); if (v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{6}$/i.test(v)) setColor(v); });
  $('btnColor').addEventListener('click', () => { openSheet('colorSheet'); drawPicker(); });

  /* ---- paletas ---- */
  function renderPalettes() {
    const wrap = $('paletteList'); wrap.innerHTML = '';
    PALETTES.forEach((p, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pal'; b.setAttribute('aria-pressed', String(i === st.palette));
      const t = document.createElement('b'); t.textContent = p.name; const strip = document.createElement('div'); strip.className = 'strip';
      p.c.forEach((c) => { const s = document.createElement('i'); s.style.background = c; strip.appendChild(s); });
      b.appendChild(t); b.appendChild(strip);
      b.addEventListener('click', () => { st.palette = i; palPage = 0; saveSettings(); renderSwatches(); closeSheets(); });
      wrap.appendChild(b);
    });
  }
  $('btnPalettes').addEventListener('click', () => { renderPalettes(); openSheet('paletteSheet'); });

  /* ---- paneles ---- */
  const sheets = ['brushSheet', 'settingsSheet', 'paletteSheet', 'colorSheet', 'searchSheet', 'photoSheet'];
  let sheetOpenedAt = 0;
  function openSheet(id) { closeSheets(); sheetOpenedAt = performance.now(); $('scrim').hidden = false; $(id).hidden = false; note('abre ' + id); }
  function closeSheets() { $('scrim').hidden = true; sheets.forEach((s) => { $(s).hidden = true; }); }
  $('scrim').addEventListener('click', () => { if (performance.now() - sheetOpenedAt < 600) { note('scrim ignorado (recién abierto)'); return; } note('scrim cierra'); closeSheets(); });
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeSheets));

  /* ---- biblioteca de pinceles ---- */
  const BVIEWS = [['recientes', 'Recientes'], ['favoritos', 'Favoritos'], ['nuevo', 'Nuevo']];
  const BCATS = [['boceto', 'Boceto'], ['charcoal', 'Charcoal'], ['pintura', 'Pintura'], ['mezcla', 'Mezcla'], ['pelo', 'Pelo/Pelaje'], ['efectos', 'Efectos'], ['texturas', 'Texturas'], ['patrones', 'Patrones']];
  const BICON = {
    recientes: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    favoritos: '<path d="M12 3l2.700 5.600 6.100.8-4.500 4.200 1.200 6L12 16.700 6.500 19.600l1.200-6L3.200 9.400l6.100-.8z"/>',
    nuevo: '<path d="M4 20l4-12 8 8z"/><path d="M13 4v2M20 8h-2M17 12l2 1M9 3l1 2"/>',
    boceto: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    charcoal: '<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-45 12 12)"/>',
    pintura: '<path d="M18 3l3 3-9 9-3-3zM9 12c-3 0-4 2-4 4 0 2-1 3-2 4 3 1 8 0 8-4"/>',
    mezcla: '<path d="M8 13V6a1.500 1.500 0 013 0v5M11 11V4.500a1.500 1.500 0 013 0V11M14 11V6.500a1.500 1.500 0 013 0V15c0 4-2 6-6 6s-5-2-6-5l-2-4a1.500 1.500 0 012.500-1.500L8 14"/>',
    pelo: '<path d="M3 7c3-3 6 3 9 0s6 3 9 0M3 12c3-3 6 3 9 0s6 3 9 0M3 17c3-3 6 3 9 0s6 3 9 0"/>',
    efectos: '<ellipse cx="12" cy="12" rx="9" ry="3.500"/><ellipse cx="12" cy="12" rx="9" ry="3.500" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.500" transform="rotate(120 12 12)"/>',
    texturas: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 10h18M3 15h18M9 5v5M15 10v5M9 15v4"/>',
    patrones: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16M4 4l8 8M12 12l8 8"/>'
  };
  let brushCat = 'recientes';
  const isBView = (k) => BVIEWS.some((v) => v[0] === k);
  function openBrushSheet() {
    $('brushSearch').value = '';
    if (!st.recents.length && brushCat === 'recientes') brushCat = 'pintura';
    openSheet('brushSheet'); renderBrushes();
  }
  /* Las vistas previas son imágenes ya hechas (lib/brush): abrir el menú no dibuja nada, solo las muestra. */
  const brushImg = (src, cls) => { const i = new Image(); i.className = cls; i.alt = ''; i.decoding = 'async'; i.loading = 'lazy'; i.draggable = false; i.setAttribute('aria-hidden', 'true'); i.src = src; i.addEventListener('error', () => { i.style.visibility = 'hidden'; }); return i; };
  const byName = (a, b) => a.name.localeCompare(b.name, 'es');
  function brushRow(b) {
    const row = document.createElement('div'); row.className = 'brush-item'; row.setAttribute('role', 'button'); row.tabIndex = 0; row.setAttribute('aria-pressed', String(b.key === st.brushKey && tool !== 'erase'));
    const box = document.createElement('span'); box.className = 'tipbox';
    box.appendChild(brushImg('lib/brush/' + b.key + '-t.png', 'tip'));
    if (b.isNew && !st.newGone) { const n = document.createElement('i'); n.className = 'newtag'; n.textContent = 'Nuevo'; box.appendChild(n); }
    const name = document.createElement('b'); name.textContent = b.name;
    const cv = brushImg('lib/brush/' + b.key + '.png', 'prev');
    const star = document.createElement('button'); star.type = 'button'; star.className = 'star'; star.setAttribute('aria-label', 'Favorito'); star.setAttribute('aria-pressed', String(st.favs.includes(b.key)));
    star.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3l2.700 5.600 6.100.8-4.500 4.200 1.200 6L12 16.700 6.500 19.600l1.200-6L3.200 9.400l6.100-.8z"/></svg>';
    star.addEventListener('click', (e) => {
      e.stopPropagation(); const i = st.favs.indexOf(b.key); if (i >= 0) st.favs.splice(i, 1); else st.favs.push(b.key);
      saveSettings(); star.setAttribute('aria-pressed', String(st.favs.includes(b.key))); if (brushCat === 'favoritos' && !$('brushSearch').value.trim()) renderBrushes();
    });
    const pick = () => { st.brushKey = b.key; st.recents = [b.key].concat(st.recents.filter((k) => k !== b.key)).slice(0, 6); saveSettings(); setTool('brush'); closeSheets(); };
    row.addEventListener('click', pick); row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    row.appendChild(box); row.appendChild(name); row.appendChild(cv); row.appendChild(star);
    return row;
  }
  function brushSection(label, id, action) {
    const h = document.createElement('h5'); h.className = 'bsec'; h.id = id; const t = document.createElement('span'); t.textContent = label; h.appendChild(t);
    if (action) { const a = document.createElement('button'); a.type = 'button'; a.textContent = action[0]; a.addEventListener('click', action[1]); h.appendChild(a); }
    return h;
  }
  function brushEmpty(title, text) {
    const d = document.createElement('div'); d.className = 'bempty';
    d.innerHTML = '<svg viewBox="0 0 120 90" aria-hidden="true"><path d="M20 20l3 7 7 1-6 5 2 8-6-4-7 4 2-8-6-5 7-1z"/><path d="M60 10l5 11 12 2-9 8 3 12-11-7-11 7 3-12-9-8 12-2z"/><path d="M98 30l3 6 6 1-5 4 1 6-5-3-6 3 1-6-5-4 6-1z"/><path d="M30 78c18-18 42-26 74-24M34 82c18-16 40-24 70-21" /></svg><h3></h3><p></p>';
    d.querySelector('h3').textContent = title; d.querySelector('p').textContent = text; return d;
  }
  function markTabs() {
    document.querySelectorAll('#brushCats button').forEach((b) => b.setAttribute('aria-pressed', String(!$('brushSearch').value.trim() && b.dataset.k === brushCat)));
  }
  function scrollToSec(k, smooth) {
    const wrap = $('brushList'), el = $('bsec-' + k); if (!el) return;
    const top = el.getBoundingClientRect().top - wrap.getBoundingClientRect().top + wrap.scrollTop - 6;
    wrap.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  }
  function renderBrushes() {
    const q = $('brushSearch').value.trim().toLowerCase(), wrap = $('brushList'), all = Brushes.LIST;
    const showNew = !st.newGone && all.some((b) => b.isNew);
    if (brushCat === 'nuevo' && !showNew) brushCat = 'pintura';
    // pestañas
    const tabs = $('brushCats'); tabs.innerHTML = '';
    BVIEWS.filter(([k]) => k !== 'nuevo' || showNew).concat([['_sep', '']], BCATS).forEach(([k, label]) => {
      if (k === '_sep') { const s = document.createElement('div'); s.className = 'tabsep'; tabs.appendChild(s); return; }
      const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.className = isBView(k) ? 'view' : 'cat';
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + BICON[k] + '</svg><span></span>'; b.querySelector('span').textContent = label;
      b.addEventListener('click', () => {
        const inList = !isBView(brushCat) && !$('brushSearch').value.trim();
        $('brushSearch').value = '';
        if (!isBView(k) && inList) { brushCat = k; markTabs(); scrollToSec(k, true); return; }
        brushCat = k; renderBrushes();
      });
      tabs.appendChild(b);
    });
    wrap.innerHTML = ''; wrap.scrollTop = 0;
    const rows = [];
    const add = (b) => { const r = brushRow(b); rows.push(r); wrap.appendChild(r); };
    if (q) {
      all.filter((b) => b.name.toLowerCase().includes(q)).sort(byName).forEach(add);
      if (!rows.length) wrap.appendChild(brushEmpty('Nada con ese nombre', 'Prueba con otra palabra: carbón, pelo, madera…'));
    } else if (brushCat === 'recientes') {
      wrap.appendChild(brushSection('Recientes', 'bsec-recientes'));
      st.recents.map((k) => all.find((b) => b.key === k)).filter(Boolean).forEach(add);
      if (!rows.length) wrap.appendChild(brushEmpty('Aún no has usado ninguno', 'Aquí aparecerán los pinceles que uses.'));
    } else if (brushCat === 'favoritos') {
      wrap.appendChild(brushSection('Favoritos', 'bsec-favoritos'));
      all.filter((b) => st.favs.includes(b.key)).sort(byName).forEach(add);
      if (!rows.length) wrap.appendChild(brushEmpty('Guarda tus pinceles favoritos', 'Toca la ★ en cualquier pincel para añadirlo aquí.'));
    } else if (brushCat === 'nuevo') {
      wrap.appendChild(brushSection('Nuevo', 'bsec-nuevo', ['Descartar', () => { st.newGone = true; saveSettings(); brushCat = 'pintura'; renderBrushes(); }]));
      all.filter((b) => b.isNew).sort(byName).forEach(add);
    } else {
      BCATS.forEach(([k, label]) => {
        wrap.appendChild(brushSection(label, 'bsec-' + k));
        all.filter((b) => b.cat === k).sort(byName).forEach(add);
      });
    }
    markTabs();
    if (!q && !isBView(brushCat)) requestAnimationFrame(() => scrollToSec(brushCat, false));
  }
  // el pestañero sigue a lo que se ve al desplazar la lista
  (function () {
    const wrap = $('brushList'); let busy = false;
    wrap.addEventListener('scroll', () => {
      if (busy || isBView(brushCat) || $('brushSearch').value.trim()) return; busy = true;
      requestAnimationFrame(() => {
        busy = false;
        const top = wrap.getBoundingClientRect().top + 24; let cur = BCATS[0][0];
        BCATS.forEach(([k]) => { const el = $('bsec-' + k); if (el && el.getBoundingClientRect().top <= top) cur = k; });
        if (wrap.scrollTop + wrap.clientHeight >= wrap.scrollHeight - 4) cur = BCATS[BCATS.length - 1][0];
        if (cur !== brushCat) { brushCat = cur; markTabs(); }
      });
    }, { passive: true });
  })();
  function previewColor() { const l = hexToHsl(st.color)[2]; return l < 0.18 ? '#f4eee8' : st.color; }
  $('brushSearch').addEventListener('input', renderBrushes);

  /* ---- ajustes ---- */
  function applySettings() {
    editor.classList.toggle('nochrome', !!st.hide); editor.classList.toggle('flip', !!st.flip); editor.classList.toggle('no-paper', !st.paper);
    $('btnShowUI').hidden = !st.hide; cLines.style.display = st.lines ? '' : 'none'; $('btnLines').setAttribute('aria-pressed', String(!!st.lines));
    document.querySelectorAll('#clipRadios button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === st.clip)));
    [['setHide', 'hide'], ['setFlip', 'flip'], ['setTwo', 'two'], ['setPen', 'pen'], ['setPredict', 'predict'], ['setVol', 'vol'], ['setPaper', 'paper'], ['setLines', 'lines'], ['setHud', 'hud']].forEach(([id, k]) => { $(id).checked = !!st[k]; });
    setHud(!!st.hud);
    layoutSliders();
  }
  document.querySelectorAll('#clipRadios button').forEach((b) => b.addEventListener('click', () => { st.clip = b.dataset.v; saveSettings(); applySettings(); }));
  [['setHide', 'hide'], ['setFlip', 'flip'], ['setTwo', 'two'], ['setPen', 'pen'], ['setPredict', 'predict'], ['setVol', 'vol'], ['setPaper', 'paper'], ['setLines', 'lines'], ['setHud', 'hud']].forEach(([id, k]) => {
    $(id).addEventListener('change', (e) => { st[k] = e.target.checked; saveSettings(); applySettings(); if (k === 'hide' && st.hide) closeSheets(); });
  });
  $('btnSettings').addEventListener('click', () => { applySettings(); openSheet('settingsSheet'); });
  $('btnShowUI').addEventListener('click', () => { st.hide = false; saveSettings(); applySettings(); });

  function syncAll() { setTool('brush'); setColor(st.color); layoutSliders(); syncHistory(); renderSwatches(); }

  /* ---- Lápiz y dedo en botones y menús: el "click" sintético a veces no llega en el iPad, así que se dispara a mano al levantar ---- */
  (function penTaps() {
    let down = null, armed = false, armedAt = 0, mine = false;
    const hit = (t) => t && t.closest && t.closest('button, label, [role="button"], summary, a');
    const nm = (t) => !t ? '-' : (t.id ? '#' + t.id : (typeof t.className === 'string' && t.className ? '.' + t.className.split(' ')[0] : (t.tagName || '?').toLowerCase()));
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') { dbg.mouse++; return; }
      if (e.pointerType === 'pen') dbg.pen++; else dbg.touch++;
      const el = hit(e.target); down = el ? { el, x: e.clientX, y: e.clientY } : null;
      note('toca ' + (e.pointerType === 'pen' ? 'lápiz' : 'dedo') + ' ' + nm(e.target));
    }, true);
    document.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' || !down) return;
      const d = down; down = null;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) return; // fue un arrastre (por ejemplo, desplazar la lista), no un toque
      const up = document.elementFromPoint(e.clientX, e.clientY), el = hit(up);
      if (el !== d.el || d.el.disabled) return;
      armed = true; armedAt = performance.now();
      note('levanta → pulso ' + nm(el));
      mine = true; try { el.click(); } finally { mine = false; }
    }, true);
    document.addEventListener('pointercancel', () => { down = null; note('toque cancelado'); }, true);
    // el "click" de verdad que llega después del mío se ignora, sea cual sea el sitio donde caiga (por ejemplo, el fondo del panel recién abierto)
    document.addEventListener('click', (e) => {
      if (!mine && armed && performance.now() - armedAt < 700) { armed = false; e.stopImmediatePropagation(); e.preventDefault(); note('click repetido ignorado en ' + nm(e.target)); return; }
      note((mine ? 'click-mío ' : 'click ') + nm(e.target));
    }, true);
  })();

  /* ====================== TRAZOS Y GESTOS ====================== */
  const pointers = new Map();
  let strokePointer = null, penActive = false, penUpAt = 0, lastSeen = 0, penSeenAt = -1e9;
  const palmLike = (e) => e.pointerType === 'touch' && Math.max(e.width || 0, e.height || 0) > 52;
  const touches = () => [...pointers.values()].filter((r) => r.pointerType === 'touch');
  function resetGestures() { cancelStroke(); pinch = null; pan = null; twoTap = null; mode = 'none'; }
  let stroke = null, strokeId = null, direct = false, pending = null, mode = 'none', pinch = null, twoTap = null, spaceDown = false, pan = null, smooth = null;

  // El Apple Pencil da presiones bajas con un trazo normal: se suaviza la curva para que no salga fino ni pálido.
  function pressureOf(e) { if (e.pointerType !== 'pen') return 1; const raw = clamp(e.pressure || 0.5, 0.02, 1); return clamp(0.4 + 0.6 * Math.pow(raw, 0.65), 0.4, 1); }
  function startStroke(pt, p, e) {
    if (!reg) return;
    const key = tool === 'erase' ? 'eraser' : st.brushKey, def = Brushes.DEFS[key];
    direct = key === 'eraser' || !!def.smudge;
    const size = sizeToPage(st.size / 100) * S;
    const op = st.opacity / 100;
    const o = { key, color: st.color, size, minStep: IOS ? 1.3 : 0.7, target: direct ? xColor : xStroke, op: key === 'eraser' ? 'destination-out' : 'source-over', alpha: direct ? op : 1, mask: null, reg, regionMode: null };
    if (key !== 'eraser' && st.clip !== 'free') {
      if (st.clip === 'auto') { const lab = Regions.labelAt(reg, pt.x, pt.y); if (lab) { Regions.maskCanvas(reg, lab, maskC); o.mask = maskC; } }
      else o.regionMode = 'adv';
    }
    if (direct && preC.width !== CW) { preC.width = CW; preC.height = CH; }
    if (direct) { xPre.globalCompositeOperation = 'copy'; xPre.drawImage(cColor, 0, 0); xPre.globalCompositeOperation = 'source-over'; }
    else { cStroke.style.opacity = String(op); cPred.style.opacity = String(op); }
    lagEma = 0; pSm = p; vx = vy = 0; lastPt = null; clearGhost(); stroke = new Brushes.Stroke(o); stroke.begin(pt.x, pt.y, p);
    smooth = { x: pt.x, y: pt.y }; strokePointer = e ? e.pointerId : null;
    mode = 'stroke';
  }
  function endStroke() {
    if (!stroke) return;
    clearGhost();
    const bb = stroke.bb; const s = stroke; stroke = null; mode = 'none';
    if (bb) {
      const b = bbClamp(bb);
      if (direct) { pushUndo(grab(preC, b)); }
      else {
        pushUndo(grab(cColor, b));
        xColor.globalAlpha = st.opacity / 100; xColor.drawImage(cStroke, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h); xColor.globalAlpha = 1;
        xStroke.clearRect(b.x, b.y, b.w, b.h);
      }
      noteColorUsed(); markDirty();
    }
    cStroke.style.opacity = '1'; cPred.style.opacity = '1'; s.release();
  }
  function cancelStroke() {
    if (pending) { clearTimeout(pending.t); pending = null; }
    clearGhost();
    if (!stroke) return;
    const bb = stroke.bb; stroke.release(); stroke = null; mode = 'none';
    if (bb) { const b = bbClamp(bb); if (direct) restore(grab(preC, b)); else xStroke.clearRect(b.x, b.y, b.w, b.h); }
    cStroke.style.opacity = '1'; cPred.style.opacity = '1';
  }
  let lagEma = 0, pSm = 1, vx = 0, vy = 0, lastPt = null, ghostBB = null, ghostT = 0;
  function clearGhost() { clearTimeout(ghostT); const b = ghostBB; ghostBB = null; if (b) xPred.clearRect(b.x0 - 2, b.y0 - 2, b.x1 - b.x0 + 4, b.y1 - b.y0 + 4); }
  function feedStroke(e, last) {
    const t0 = performance.now();
    clearGhost();
    const list = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    const evs = list.length ? list : [e];
    let pr = 1;
    evs.forEach((ev) => {
      const pt = toCanvas(ev);
      if (ev.pointerType === 'pen') {
        pSm += (pressureOf(ev) - pSm) * 0.5; pr = pSm; // la presión del lápiz tiembla un poco: se suaviza
        stroke.move(pt.x, pt.y, pr);
        // velocidad de la punta (píxeles de lienzo por milisegundo), para adelantarla
        if (lastPt) { const dt = ev.timeStamp - lastPt.t; if (dt > 0.4 && dt < 60) { vx = vx * 0.4 + ((pt.x - lastPt.x) / dt) * 0.6; vy = vy * 0.4 + ((pt.y - lastPt.y) / dt) * 0.6; } }
        lastPt = { x: pt.x, y: pt.y, t: ev.timeStamp };
      } else { pr = pressureOf(ev); smooth.x += (pt.x - smooth.x) * 0.6; smooth.y += (pt.y - smooth.y) * 0.6; stroke.move(smooth.x, smooth.y, pr); }
    });
    if (!last && st.predict && lastPt && e.pointerType === 'pen' && !direct) {
      let tx, ty;
      const pe = e.getPredictedEvents && e.getPredictedEvents();
      if (pe && pe.length) { const q = toCanvas(pe[pe.length - 1]); tx = q.x; ty = q.y; }
      else if (Math.hypot(vx, vy) > 0.06) { tx = lastPt.x + vx * 24; ty = lastPt.y + vy * 24; }
      if (tx !== undefined) {
        const L = Math.hypot(tx - lastPt.x, ty - lastPt.y), cap = 70;
        if (L > cap) { tx = lastPt.x + (tx - lastPt.x) * cap / L; ty = lastPt.y + (ty - lastPt.y) * cap / L; }
        ghostBB = stroke.ghost(xPred, tx, ty, pr);
        if (ghostBB) ghostT = setTimeout(clearGhost, 40);
      }
    }
    const cost = performance.now() - t0;
    dbg.avg = dbg.avg * 0.9 + cost * 0.1;
    // si la tablet va justa, las pinceladas se separan un poco para no atascarse; si va sobrada, vuelven a su sitio
    lagEma = lagEma * 0.8 + cost * 0.2;
    if (lagEma > 9) stroke.stepMul = Math.min(4, stroke.stepMul * 1.12);
    else if (lagEma < 3.5 && stroke.stepMul > 1) stroke.stepMul = Math.max(1, stroke.stepMul / 1.05);
    dbg.step = stroke.stepMul;
  }

  function doFill(pt) {
    if (!reg) return;
    const lab = Regions.labelAt(reg, pt.x, pt.y); if (!lab) return;
    Brushes.fillRegion(xColor, reg, lab, st.color, st.opacity / 100, !!st.vol, (bb) => { pushUndo(grab(cColor, bbClamp(bb))); });
    noteColorUsed(); markDirty();
  }
  function doPick(pt) {
    const x = clamp(Math.round(pt.x), 0, CW - 1), y = clamp(Math.round(pt.y), 0, CH - 1);
    const d = xColor.getImageData(x, y, 1, 1).data, a = d[3] / 255;
    const m = (v) => Math.round(v * a + 253 * (1 - a));
    const hex = '#' + [m(d[0]), m(d[1]), m(d[2])].map((v) => v.toString(16).padStart(2, '0')).join('');
    setColor(hex);
  }

  function lp(e) { const r = viewport.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function startPinch() {
    const ps = touches().slice(0, 2); if (ps.length < 2) return;
    const a = lp(ps[0]), b = lp(ps[1]);
    pinch = { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, tx: view.tx, ty: view.ty, s: view.s };
    mode = 'pinch';
  }
  function updatePinch() {
    const ps = touches().slice(0, 2); if (ps.length < 2 || !pinch) return;
    const a = lp(ps[0]), b = lp(ps[1]), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const ns = clamp(pinch.s * d / pinch.d, view.fit * 0.5, 10);
    view.tx = cx - (pinch.cx - pinch.tx) * (ns / pinch.s); view.ty = cy - (pinch.cy - pinch.ty) * (ns / pinch.s); view.s = ns; view.touched = true;
    clampView(); applyView();
    if (twoTap) { const mv = Math.hypot(cx - pinch.cx, cy - pinch.cy) + Math.abs(d - pinch.d); if (mv > 16) twoTap.ok = false; }
  }

  viewport.addEventListener('pointerdown', (e) => {
    vrect = null;
    if (opening) return;
    e.preventDefault();
    const now = performance.now();
    // punteros atascados (un pointerup que se perdió): se limpian para que el lápiz no se quede sin pintar
    if (pointers.size && now - lastSeen > 1500) { pointers.clear(); resetGestures(); penActive = false; }
    lastSeen = now;
    if (e.pointerType === 'pen') {
      // el lápiz manda: se ignoran dedos y palma
      penActive = true; penSeenAt = now;
      if (!st.penAuto) { st.penAuto = true; if (!st.pen) { st.pen = true; applySettings(); toast('Apple Pencil detectado: el dedo ahora solo mueve y hace zoom. Lo puedes cambiar en Ajustes.'); } saveSettings(); }
      [...pointers.entries()].forEach(([id, r]) => { if (r.pointerType !== 'pen') pointers.delete(id); });
      resetGestures();
    } else if (e.pointerType === 'touch' && (penActive || now - penUpAt < 350)) {
      return; // palma apoyada mientras se dibuja
    }
    // con el lápiz en uso, un solo dedo no hace nada (es la mano que descansa); dos dedos siguen sirviendo para zoom y mover
    pointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType, t: now, moved: 0 });
    try { viewport.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
    if (e.pointerType === 'touch' && touches().length >= 2) {
      cancelStroke(); if (mode !== 'pinch') startPinch();
      if (touches().length === 2 && !twoTap) twoTap = { t: now, ok: true };
      mode = 'pinch'; return;
    }
    if (pointers.size > 1 && e.pointerType !== 'pen') return;
    twoTap = null;
    const panWanted = e.button === 1 || e.button === 2 || spaceDown || (e.pointerType === 'touch' && st.pen);
    if (panWanted && e.pointerType === 'touch' && now - penSeenAt < 1500) { mode = 'ignore'; return; } // un dedo suelto justo después del lápiz es la mano; con dos dedos sí hay zoom
    if (panWanted) { pan = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty }; mode = 'pan'; return; }
    const pt = toCanvas(e), p = pressureOf(e);
    if (tool === 'pick') { mode = 'pick'; doPick(pt); return; }
    if (tool === 'fill') { mode = 'fill'; return; }
    if (e.pointerType === 'touch') {
      mode = 'pending';
      pending = { x: e.clientX, y: e.clientY, e, t: setTimeout(() => { if (mode === 'pending' && pending) { const q = pending; pending = null; startStroke(toCanvas(q.e), 1, q.e); } }, 70) };
    } else startStroke(pt, p, e);
  });

  viewport.addEventListener('pointermove', (e) => {
    const rec = pointers.get(e.pointerId); if (!rec) return;
    lastSeen = performance.now();
    rec.moved += Math.abs(e.clientX - rec.clientX) + Math.abs(e.clientY - rec.clientY); rec.clientX = e.clientX; rec.clientY = e.clientY;
    e.preventDefault();
    if (mode === 'pinch') return updatePinch();
    if (mode === 'pan' && pan) { view.tx = pan.tx + e.clientX - pan.x; view.ty = pan.ty + e.clientY - pan.y; view.touched = true; clampView(); applyView(); return; }
    if (mode === 'pick') return doPick(toCanvas(e));
    if (mode === 'pending' && pending) {
      if (Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > 3) { clearTimeout(pending.t); const q = pending; pending = null; startStroke(toCanvas(q.e), 1, q.e); if (stroke) feedStroke(e); }
      return;
    }
    if (mode === 'stroke' && stroke && e.pointerId === strokePointer) feedStroke(e);
  });

  function onUp(e) {
    const rec = pointers.get(e.pointerId);
    if (e.pointerType === 'pen') { penActive = false; penUpAt = penSeenAt = performance.now(); }
    if (!rec) return;
    lastSeen = performance.now();
    const wasMode = mode;
    if (wasMode === 'pending' && pending) { clearTimeout(pending.t); const q = pending; pending = null; startStroke(toCanvas(q.e), 1, q.e); if (stroke) endStroke(); }
    else if (wasMode === 'stroke' && stroke && e.pointerId === strokePointer) { if (e.type !== 'pointercancel') feedStroke(e, true); endStroke(); strokePointer = null; }
    else if (wasMode === 'fill' && e.type === 'pointerup' && rec.moved < 14) doFill(toCanvas(e));
    else if (wasMode === 'pan' && tool === 'fill' && e.pointerType === 'touch' && e.type === 'pointerup' && rec.moved < 14) doFill(toCanvas(e));
    else if (wasMode === 'pick') { if (tool === 'pick') setTool(prevTool); }
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      if (twoTap && twoTap.ok && st.two && performance.now() - twoTap.t < 380 && e.type === 'pointerup') undo();
      twoTap = null; pinch = null; pan = null; mode = 'none';
    } else if (wasMode === 'pinch' && touches().length < 2) { mode = 'ignore'; pinch = null; }
  }
  viewport.addEventListener('pointerup', onUp); viewport.addEventListener('pointercancel', onUp);
  // si el sistema le quita el lápiz al lienzo sin avisar (pasa con trazos muy rápidos), el trazo se cierra bien en vez de quedarse colgado
  viewport.addEventListener('lostpointercapture', (e) => { if (pointers.has(e.pointerId)) { note('captura perdida: cierro trazo'); onUp(e); } });
  viewport.addEventListener('contextmenu', (e) => e.preventDefault());
  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = viewport.getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top;
    const zoomy = e.ctrlKey || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY));
    if (zoomy) zoomAt(cx, cy, view.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0018)));
    else { view.tx -= e.deltaX; view.ty -= e.deltaY; view.touched = true; clampView(); applyView(); }
  }, { passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
  // el lienzo ya tiene touch-action:none: sin oyentes de touchmove encima, el iPad no tiene que esperar a la página en cada punto del lápiz.
  // Solo se vigila el resto de la pantalla (barras, fondo), para que no rebote ni se desplace.
  const noScroll = (e) => { if (e.target.closest && !e.target.closest('.sheet')) e.preventDefault(); };
  [...editor.children, $('scrim')].forEach((el) => { if (el !== viewport) el.addEventListener('touchmove', noScroll, { passive: false }); });

  document.addEventListener('keydown', (e) => {
    if (editor.classList.contains('hidden') || /INPUT|TEXTAREA/.test((e.target.tagName || ''))) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); }
    else if (k === ' ') { spaceDown = true; e.preventDefault(); }
    else if (k === 'b') setTool('brush'); else if (k === 'g') setTool('fill'); else if (k === 'e') setTool('erase'); else if (k === 'i') { prevTool = tool; setTool('pick'); }
    else if (k === '0') fitView(); else if (k === 'escape') closeSheets();
  });
  document.addEventListener('keyup', (e) => { if (e.key === ' ') spaceDown = false; });

  /* ====================== ARRANQUE ====================== */
  document.documentElement.style.setProperty('--cur', st.color);
  buildChips(); resetFeed(); loadMine(); renderSwatches(); setColor(st.color);
  /* ---- versión y datos técnicos ---- */
  $('ver').textContent = VERSION; $('verSet').textContent = 'Colorea ' + VERSION + (IOS ? ' · tablet' : ' · ordenador');
  let verTaps = [];
  $('ver').addEventListener('click', () => { const n = performance.now(); verTaps = verTaps.filter((t) => n - t < 3000); verTaps.push(n); if (verTaps.length >= 5) { verTaps = []; st.hud = !st.hud; saveSettings(); applySettings(); toast(st.hud ? 'Datos técnicos activados' : 'Datos técnicos desactivados'); } });
  if (/[?&]hud=1/.test(location.search)) { st.hud = true; saveSettings(); }
  let hudT = 0, hudRaf = 0, lastF = 0;
  function setHud(on) {
    dbg.on = on; $('hud').hidden = !on; clearInterval(hudT); cancelAnimationFrame(hudRaf);
    if (!on) return;
    lastF = performance.now();
    const loop = () => { const n = performance.now(); dbg.gap = Math.max(n - lastF, dbg.gap * 0.985); lastF = n; hudRaf = requestAnimationFrame(loop); }; loop();
    hudT = setInterval(() => {
      $('hud').textContent = 'Colorea ' + VERSION + ' · ' + (IOS ? 'iPad' : 'ordenador') + ' · lienzo ' + CW + '×' + CH + ' · pantalla x' + (window.devicePixelRatio || 1) + '\n' +
        'lápiz ' + dbg.pen + ' · dedo ' + dbg.touch + ' · ratón ' + dbg.mouse + ' · trazo ' + dbg.avg.toFixed(1) + ' ms/evento · mayor parada ' + Math.round(dbg.gap) + ' ms · separación x' + (dbg.step || 1).toFixed(1) + '\n' +
        'ajustes: solo lápiz=' + (st.pen ? 'sí' : 'no') + ' · recorte=' + st.clip + '\n' + dbg.log.join('\n');
    }, 400);
  }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.top === window.self) {
    const hadCtl = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadCtl || reloaded) return; reloaded = true;
      if (!opening && editor.classList.contains('hidden')) location.reload(); else toast('Hay una versión nueva: cierra la app y ábrela otra vez');
    });
    navigator.serviceWorker.register('sw.js').then((r) => {
      r.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
    }).catch(() => { /* sin modo sin conexión aquí */ });
  }
  window.__colorea = { openEditor, st };

  /* Guarda en segundo plano toda la biblioteca para que funcione sin conexión */
  function warmLibrary() {
    if (!navigator.onLine || !('caches' in window) || !LIB.length) return;
    const urls = []; Brushes.LIST.forEach((b) => { urls.push('lib/brush/' + b.key + '.png'); urls.push('lib/brush/' + b.key + '-t.png'); });
    LIB.forEach((e) => { urls.push('lib/thumb/' + e.i + '.jpg'); urls.push('lib/full/' + e.i + '.png'); });
    let k = 0;
    caches.open('colorea-lib').then(async (cache) => {
      while (k < urls.length) {
        // solo trabaja cuando estás en la galería y la app está a la vista: nunca mientras pintas
        if (document.hidden || !editor.classList.contains('hidden')) { await wait(5000); continue; }
        const u = urls[k++];
        try {
          if (await cache.match(u)) { if (k % 20 === 0) await wait(20); continue; }
          const r = await fetch(u); if (r.ok) await cache.put(u, r);
          await wait(250);
        } catch (e) { return; }
      }
    });
  }
  setTimeout(warmLibrary, 15000);
})();
