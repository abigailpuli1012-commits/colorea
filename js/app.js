/* Colorea · aplicación */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const DW = LineArt.DW, DH = LineArt.DH, S = 2, CW = DW * S, CH = DH * S;
  const KIND_LABEL = { mandala: 'Mandala', mandala1: 'Mandala fácil', mandala2: 'Mandala media', mandala3: 'Mandala difícil', garden: 'Jardín', stained: 'Vidriera', town: 'Pueblo', landscape: 'Paisaje', upload: 'Mi dibujo', photo: 'Mi foto' };

  /* ---------- Ajustes ---------- */
  const DEFAULTS = { clip: 'auto', hide: false, flip: false, two: true, pen: false, vol: true, paper: true, lines: true, brushKey: 'brush', size: 34, opacity: 100, color: '#e8563f', palette: 0, favs: [], recents: ['brush', 'pencil'], colors: [] };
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
  const feed = { filter: 'all', n: 0, queue: [], busy: false, max: 120 }; // tope: cada tarjeta es un lienzo en memoria y 400 hacían que la tablet se colgara

  function buildChips() {
    const wrap = $('chips'); wrap.innerHTML = '';
    const add = (key, label) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = label;
      b.setAttribute('aria-pressed', String(feed.filter === key));
      b.addEventListener('click', () => { feed.filter = key; buildChips(); resetFeed(); });
      wrap.appendChild(b);
    };
    add('all', 'Todo');
    LineArt.ORDER.forEach((k) => add(k, LineArt.KINDS[k].label));
  }
  function resetFeed() { grid.innerHTML = ''; feed.n = 0; feed.queue.length = 0; addCards(8); }
  function addCards(count) {
    for (let i = 0; i < count && feed.n < feed.max; i++) {
      const kind = feed.filter === 'all' ? LineArt.ORDER[feed.n % LineArt.ORDER.length] : feed.filter;
      const seed = (Math.random() * 1e9) | 0;
      feed.n++;
      const card = document.createElement('button'); card.type = 'button'; card.className = 'card skeleton';
      card.setAttribute('aria-label', 'Colorear ' + KIND_LABEL[kind]);
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = LineArt.KINDS[kind].label;
      card.appendChild(tag); grid.appendChild(card);
      card.addEventListener('click', () => openEditor({ kind, seed }));
      feed.queue.push({ card, kind, seed });
    }
    pump();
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

  /* ---------- Buscar fotos libres ---------- */
  const SUGGEST = ['gato', 'perro', 'mariposa', 'caballo', 'flores', 'faro', 'velero', 'pájaro', 'tigre', 'casa de campo', 'montañas', 'elefante'];
  (function () { const w = $('suggest'); SUGGEST.forEach((q) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = q; b.addEventListener('click', () => { $('searchInput').value = q; runSearch(q); }); w.appendChild(b); }); })();
  $('btnSearch').addEventListener('click', () => { openSheet('searchSheet'); if (!$('results').children.length) setTimeout(() => $('searchInput').focus(), 80); });
  $('searchForm').addEventListener('submit', (e) => { e.preventDefault(); const q = $('searchInput').value.trim(); if (q) runSearch(q); });
  const stripTags = (h) => String(h || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  async function wikiSearch(q) {
    const base = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=30&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960&iiextmetadatafilter=Artist|LicenseShortName&gsrsearch=';
    let items = [];
    for (const extra of [' incategory:"Quality images" filemime:image/jpeg', ' filemime:image/jpeg']) {
      const r = await fetch(base + encodeURIComponent(q + extra)); if (!r.ok) throw new Error('wiki');
      const j = await r.json(); const pages = Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index);
      items = pages.filter((pg) => pg.imageinfo && pg.imageinfo[0] && pg.imageinfo[0].thumburl).map((pg) => {
        const ii = pg.imageinfo[0], m = ii.extmetadata || {};
        return { full: ii.thumburl, thumb: ii.thumburl.replace(/\/\d+px-/, '/330px-'), credit: [stripTags(m.Artist && m.Artist.value), stripTags(m.LicenseShortName && m.LicenseShortName.value), 'Wikimedia Commons'].filter(Boolean).join(' · ') };
      });
      if (items.length >= 8) break;
    }
    return items;
  }
  async function openverseSearch(q) {
    const r = await fetch('https://api.openverse.org/v1/images/?page_size=20&mature=false&extension=jpg&category=photograph&q=' + encodeURIComponent(q)); if (!r.ok) throw new Error('ov');
    const j = await r.json();
    return (j.results || []).filter((x) => x.thumbnail).map((x) => ({ full: x.thumbnail, thumb: x.thumbnail, credit: [x.creator, (x.license || '').toUpperCase() + (x.license_version ? ' ' + x.license_version : ''), 'Openverse'].filter(Boolean).join(' · ') }));
  }
  async function runSearch(q) {
    const msg = $('searchMsg'), res = $('results'); msg.textContent = 'Buscando…'; res.innerHTML = '';
    const got = await Promise.allSettled([wikiSearch(q), openverseSearch(q)]);
    const a = got[0].status === 'fulfilled' ? got[0].value : [], b = got[1].status === 'fulfilled' ? got[1].value : [];
    if (got[0].status === 'rejected' && got[1].status === 'rejected') { msg.textContent = 'No he podido conectar. Comprueba tu conexión. Esta búsqueda no funciona dentro de Claude: usa la versión instalada.'; return; }
    const all = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) all.push(a[i]); if (b[i]) all.push(b[i]); }
    if (!all.length) { msg.textContent = 'No he encontrado fotos para “' + q + '”. Prueba con otra palabra, mejor en inglés si no sale nada.'; return; }
    msg.textContent = all.length + ' fotos. Toca una para convertirla en dibujo.';
    all.slice(0, 48).forEach((it) => {
      const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'res'; b2.setAttribute('aria-label', 'Usar foto: ' + it.credit);
      const im = new Image(); im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.src = it.thumb; im.onerror = () => b2.remove();
      const sp = document.createElement('span'); sp.textContent = it.credit; b2.appendChild(im); b2.appendChild(sp);
      b2.addEventListener('click', async () => {
        toast('Cargando foto…');
        try {
          const full = await loadRemote(it.full);
          openPhotoSheet(full, it.credit);
        } catch (err) {
          try { const full = await loadRemote(it.thumb); openPhotoSheet(full, it.credit); } catch (e2) { toast('Esa foto no se puede usar. Prueba con otra.'); }
        }
      });
      res.appendChild(b2);
    });
  }
  function loadRemote(url) {
    return new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; im.onload = () => res(im); im.onerror = () => rej(new Error('img')); im.src = url; });
  }

  /* ====================== EDITOR ====================== */
  const editor = $('editor'), viewport = $('viewport'), stage = $('stage');
  const cColor = $('cColor'), cStroke = $('cStroke'), cLines = $('cLines');
  [cColor, cStroke, cLines].forEach((c) => { c.width = CW; c.height = CH; });
  const xColor = cColor.getContext('2d'), xStroke = cStroke.getContext('2d'), xLines = cLines.getContext('2d');
  const maskC = document.createElement('canvas');
  const preC = document.createElement('canvas'); preC.width = CW; preC.height = CH; const xPre = preC.getContext('2d');
  let reg = null, work = null, linesBlob = null, dirty = false, saveT = 0, opening = false;
  const view = { tx: 0, ty: 0, s: 1, fit: 1, touched: false };
  let tool = 'brush', prevTool = 'brush';

  // grano de papel
  (function () {
    const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'), id = x.createImageData(200, 200);
    for (let i = 0; i < 200 * 200; i++) { const v = 238 + Math.random() * 17; id.data[i * 4] = v; id.data[i * 4 + 1] = v - 1; id.data[i * 4 + 2] = v - 4; id.data[i * 4 + 3] = 255; }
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
  const undoS = [], redoS = []; let budget = 0; const MAXPX = 60e6;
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
  function markDirty() { dirty = true; clearTimeout(saveT); saveT = setTimeout(saveWork, 2500); }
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
        work = { id: uid(), name: KIND_LABEL[spec.kind] + ' ' + n, kind: spec.kind, created: Date.now() };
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
  $('toolBrush').addEventListener('click', () => { if (tool === 'brush') openBrushSheet(); else setTool('brush'); });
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
  function openSheet(id) { closeSheets(); $('scrim').hidden = false; $(id).hidden = false; }
  function closeSheets() { $('scrim').hidden = true; sheets.forEach((s) => { $(s).hidden = true; }); }
  $('scrim').addEventListener('click', closeSheets);
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeSheets));

  /* ---- biblioteca de pinceles ---- */
  const CATS = [['recientes', 'Recientes'], ['favoritos', 'Favoritos'], ['dibujo', 'Dibujo'], ['pintura', 'Pintura'], ['texturas', 'Texturas'], ['efectos', 'Efectos'], ['mezcla', 'Mezcla']];
  let brushCat = 'recientes';
  function openBrushSheet() { $('brushSearch').value = ''; if (!st.recents.length && brushCat === 'recientes') brushCat = 'pintura'; renderBrushes(); openSheet('brushSheet'); }
  function renderBrushes() {
    const cats = $('brushCats'); cats.innerHTML = '';
    CATS.forEach(([k, label]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', String(k === brushCat)); b.addEventListener('click', () => { brushCat = k; $('brushSearch').value = ''; renderBrushes(); }); cats.appendChild(b); });
    const q = $('brushSearch').value.trim().toLowerCase();
    let list = Brushes.LIST;
    if (q) list = list.filter((b) => b.name.toLowerCase().includes(q));
    else if (brushCat === 'recientes') list = st.recents.map((k) => Brushes.LIST.find((b) => b.key === k)).filter(Boolean);
    else if (brushCat === 'favoritos') list = list.filter((b) => st.favs.includes(b.key));
    else list = list.filter((b) => b.cat === brushCat);
    const wrap = $('brushList'); wrap.innerHTML = '';
    if (!list.length) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = brushCat === 'favoritos' && !q ? 'Marca con la estrella los pinceles que más uses.' : 'No hay pinceles aquí todavía.'; wrap.appendChild(p); return; }
    list.forEach((b) => {
      const row = document.createElement('div'); row.className = 'brush-item'; row.setAttribute('role', 'button'); row.tabIndex = 0; row.setAttribute('aria-pressed', String(b.key === st.brushKey && tool !== 'erase'));
      const name = document.createElement('b'); name.textContent = b.name;
      const cv = document.createElement('canvas'); cv.width = 300; cv.height = 80; cv.setAttribute('aria-hidden', 'true');
      const star = document.createElement('button'); star.type = 'button'; star.className = 'star'; star.setAttribute('aria-label', 'Favorito'); star.setAttribute('aria-pressed', String(st.favs.includes(b.key)));
      star.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3l2.700 5.600 6.100.8-4.500 4.200 1.200 6L12 16.700 6.500 19.600l1.200-6L3.200 9.400l6.100-.8z"/></svg>';
      star.addEventListener('click', (e) => { e.stopPropagation(); const i = st.favs.indexOf(b.key); if (i >= 0) st.favs.splice(i, 1); else st.favs.push(b.key); saveSettings(); renderBrushes(); });
      const pick = () => { st.brushKey = b.key; st.recents = [b.key].concat(st.recents.filter((k) => k !== b.key)).slice(0, 6); saveSettings(); setTool('brush'); closeSheets(); };
      row.addEventListener('click', pick); row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      row.appendChild(name); row.appendChild(cv); row.appendChild(star); wrap.appendChild(row);
      try { Brushes.preview(cv, b.key, previewColor(), 26 * 1.0); } catch (err) { /* sin vista previa */ }
    });
  }
  function previewColor() { const l = hexToHsl(st.color)[2]; return l < 0.18 ? '#f4eee8' : st.color; }
  $('brushSearch').addEventListener('input', renderBrushes);

  /* ---- ajustes ---- */
  function applySettings() {
    editor.classList.toggle('nochrome', !!st.hide); editor.classList.toggle('flip', !!st.flip); editor.classList.toggle('no-paper', !st.paper);
    $('btnShowUI').hidden = !st.hide; cLines.style.display = st.lines ? '' : 'none'; $('btnLines').setAttribute('aria-pressed', String(!!st.lines));
    document.querySelectorAll('#clipRadios button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === st.clip)));
    [['setHide', 'hide'], ['setFlip', 'flip'], ['setTwo', 'two'], ['setPen', 'pen'], ['setVol', 'vol'], ['setPaper', 'paper'], ['setLines', 'lines']].forEach(([id, k]) => { $(id).checked = !!st[k]; });
    layoutSliders();
  }
  document.querySelectorAll('#clipRadios button').forEach((b) => b.addEventListener('click', () => { st.clip = b.dataset.v; saveSettings(); applySettings(); }));
  [['setHide', 'hide'], ['setFlip', 'flip'], ['setTwo', 'two'], ['setPen', 'pen'], ['setVol', 'vol'], ['setPaper', 'paper'], ['setLines', 'lines']].forEach(([id, k]) => {
    $(id).addEventListener('change', (e) => { st[k] = e.target.checked; saveSettings(); applySettings(); if (k === 'hide' && st.hide) closeSheets(); });
  });
  $('btnSettings').addEventListener('click', () => { applySettings(); openSheet('settingsSheet'); });
  $('btnShowUI').addEventListener('click', () => { st.hide = false; saveSettings(); applySettings(); });

  function syncAll() { setTool('brush'); setColor(st.color); layoutSliders(); syncHistory(); renderSwatches(); }

  /* ---- Lápiz y dedo en botones y menús: el "click" sintético a veces no llega en el iPad, así que se dispara a mano al levantar ---- */
  (function penTaps() {
    let down = null, swallow = null, swallowAt = 0;
    const hit = (t) => t && t.closest && t.closest('button, label, [role="button"], summary, a');
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      const el = hit(e.target); down = el ? { el, x: e.clientX, y: e.clientY } : null;
    }, true);
    document.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' || !down) return;
      const d = down; down = null;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) return; // fue un arrastre (por ejemplo, desplazar la lista), no un toque
      const up = document.elementFromPoint(e.clientX, e.clientY), el = hit(up);
      if (el !== d.el || d.el.disabled) return;
      swallow = el; swallowAt = performance.now();
      el.click();
    }, true);
    document.addEventListener('pointercancel', () => { down = null; }, true);
    document.addEventListener('click', (e) => {
      if (swallow && performance.now() - swallowAt < 600 && e.isTrusted && hit(e.target) === swallow) { e.stopImmediatePropagation(); e.preventDefault(); swallow = null; }
    }, true);
  })();

  /* ====================== TRAZOS Y GESTOS ====================== */
  const pointers = new Map();
  let strokePointer = null, penActive = false, penUpAt = 0, lastSeen = 0;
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
    const o = { key, color: st.color, size, target: direct ? xColor : xStroke, op: key === 'eraser' ? 'destination-out' : 'source-over', alpha: direct ? op : 1, mask: null, reg, regionMode: null };
    if (key !== 'eraser' && st.clip !== 'free') {
      if (st.clip === 'auto') { const lab = Regions.labelAt(reg, pt.x, pt.y); if (lab) { Regions.maskCanvas(reg, lab, maskC); o.mask = maskC; } }
      else o.regionMode = 'adv';
    }
    if (direct) { xPre.globalCompositeOperation = 'copy'; xPre.drawImage(cColor, 0, 0); xPre.globalCompositeOperation = 'source-over'; }
    else cStroke.style.opacity = String(op);
    stroke = new Brushes.Stroke(o); stroke.begin(pt.x, pt.y, p);
    smooth = { x: pt.x, y: pt.y }; strokePointer = e ? e.pointerId : null;
    mode = 'stroke';
  }
  function endStroke() {
    if (!stroke) return;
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
    cStroke.style.opacity = '1'; void s;
  }
  function cancelStroke() {
    if (pending) { clearTimeout(pending.t); pending = null; }
    if (!stroke) return;
    const bb = stroke.bb; stroke = null; mode = 'none';
    if (bb) { const b = bbClamp(bb); if (direct) restore(grab(preC, b)); else xStroke.clearRect(b.x, b.y, b.w, b.h); }
    cStroke.style.opacity = '1';
  }
  function feedStroke(e) {
    const list = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    const evs = list.length ? list : [e];
    evs.forEach((ev) => {
      const pt = toCanvas(ev), p = pressureOf(ev);
      if (ev.pointerType === 'pen') stroke.move(pt.x, pt.y, p);
      else { smooth.x += (pt.x - smooth.x) * 0.6; smooth.y += (pt.y - smooth.y) * 0.6; stroke.move(smooth.x, smooth.y, p); }
    });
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
      penActive = true;
      [...pointers.entries()].forEach(([id, r]) => { if (r.pointerType !== 'pen') pointers.delete(id); });
      resetGestures();
    } else if (e.pointerType === 'touch' && (penActive || now - penUpAt < 350)) {
      return; // palma apoyada mientras se dibuja
    }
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
    if (e.pointerType === 'pen') { penActive = false; penUpAt = performance.now(); }
    if (!rec) return;
    lastSeen = performance.now();
    const wasMode = mode;
    if (wasMode === 'pending' && pending) { clearTimeout(pending.t); const q = pending; pending = null; startStroke(toCanvas(q.e), 1, q.e); if (stroke) endStroke(); }
    else if (wasMode === 'stroke' && stroke && e.pointerId === strokePointer) { if (e.type !== 'pointercancel') feedStroke(e); endStroke(); strokePointer = null; }
    else if (wasMode === 'fill' && e.type === 'pointerup' && rec.moved < 14) doFill(toCanvas(e));
    else if (wasMode === 'pick') { if (tool === 'pick') setTool(prevTool); }
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      if (twoTap && twoTap.ok && st.two && performance.now() - twoTap.t < 380 && e.type === 'pointerup') undo();
      twoTap = null; pinch = null; pan = null; mode = 'none';
    } else if (wasMode === 'pinch' && touches().length < 2) { mode = 'ignore'; pinch = null; }
  }
  viewport.addEventListener('pointerup', onUp); viewport.addEventListener('pointercancel', onUp);
  viewport.addEventListener('contextmenu', (e) => e.preventDefault());
  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = viewport.getBoundingClientRect(), cx = e.clientX - r.left, cy = e.clientY - r.top;
    const zoomy = e.ctrlKey || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY));
    if (zoomy) zoomAt(cx, cy, view.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0018)));
    else { view.tx -= e.deltaX; view.ty -= e.deltaY; view.touched = true; clampView(); applyView(); }
  }, { passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
  document.addEventListener('touchmove', (e) => { if (!editor.classList.contains('hidden') && e.target.closest && !e.target.closest('.sheet')) e.preventDefault(); }, { passive: false });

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
  buildChips(); addCards(8); loadMine(); renderSwatches(); setColor(st.color);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && window.top === window.self) { navigator.serviceWorker.register('sw.js').catch(() => { /* sin modo sin conexión aquí */ }); }
  window.__colorea = { openEditor, st };
})();
