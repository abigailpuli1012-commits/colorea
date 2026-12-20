/* Colorea · regiones, pinceles y relleno */
(function () {
  'use strict';

  /* ================= Regiones ================= */
  const Regions = {
    build(alpha, W, H) {
      const N = W * H;
      const wall = new Uint8Array(N);
      for (let i = 0; i < N; i++) wall[i] = alpha[i] >= 90 ? 1 : 0;
      const labels = new Int32Array(N);
      const stack = new Int32Array(N);
      let cur = 0;
      const boxes = [0, 0, 0, 0, 0]; // por región: x0, y0, x1, y1 (para no recorrer toda la imagen al pintar)
      for (let i = 0; i < N; i++) {
        if (wall[i] || labels[i]) continue;
        cur++;
        let sp = 0; stack[sp++] = i; labels[i] = cur;
        let bx0 = W, by0 = H, bx1 = 0, by1 = 0;
        while (sp) {
          const p = stack[--sp];
          const x = p % W, yy = (p - x) / W;
          if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (yy < by0) by0 = yy; if (yy > by1) by1 = yy;
          let q;
          if (x > 0) { q = p - 1; if (!wall[q] && !labels[q]) { labels[q] = cur; stack[sp++] = q; } }
          if (x < W - 1) { q = p + 1; if (!wall[q] && !labels[q]) { labels[q] = cur; stack[sp++] = q; } }
          if (p >= W) { q = p - W; if (!wall[q] && !labels[q]) { labels[q] = cur; stack[sp++] = q; } }
          if (p < N - W) { q = p + W; if (!wall[q] && !labels[q]) { labels[q] = cur; stack[sp++] = q; } }
        }
        boxes.push(bx0, by0, bx1, by1);
      }
      return { labels, wall, W, H, count: cur, boxes };
    },
    labelAt(reg, x, y) {
      x = Math.round(x); y = Math.round(y);
      const { labels, W, H } = reg;
      if (x < 0 || y < 0 || x >= W || y >= H) return 0;
      const l = labels[y * W + x];
      if (l) return l;
      for (let r = 1; r <= 9; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const v = labels[yy * W + xx];
          if (v) return v;
        }
      }
      return 0;
    },
    // Máscara (alpha) de una región, dilatada 1px sobre las líneas. Escribe en `canvas` y devuelve su caja.
    maskCanvas(reg, label, canvas) {
      const { labels, wall, W, H } = reg;
      // misma región que la última vez en este lienzo: ya está dibujada (el trazo siguiente empieza al instante)
      if (canvas._reg === reg && canvas._label === label && canvas._box && canvas.width === W) return canvas._box;
      if (canvas.width !== W) canvas.width = W;
      if (canvas.height !== H) canvas.height = H;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      // solo se recorre la caja de la región (+1 px por la dilatación), no los 4,6 millones de píxeles
      const bb = reg.boxes ? reg.boxes.slice(label * 4 + 1, label * 4 + 5) : [0, 0, W - 1, H - 1];
      const rx0 = Math.max(0, bb[0] - 1), ry0 = Math.max(0, bb[1] - 1), rx1 = Math.min(W - 1, bb[2] + 1), ry1 = Math.min(H - 1, bb[3] + 1);
      const bw = rx1 - rx0 + 1, bh = ry1 - ry0 + 1;
      if (!Regions._id || Regions._id.width !== bw || Regions._id.height !== bh) Regions._id = ctx.createImageData(bw, bh);
      else Regions._id.data.fill(0);
      const id = Regions._id;
      const o = id.data;
      let x0 = W, y0 = H, x1 = 0, y1 = 0;
      for (let y = ry0; y <= ry1; y++) {
        const row = y * W;
        for (let x = rx0; x <= rx1; x++) {
          const i = row + x;
          let on = labels[i] === label;
          if (!on && wall[i]) {
            on = (x > 0 && labels[i - 1] === label) || (x < W - 1 && labels[i + 1] === label) ||
              (y > 0 && labels[i - W] === label) || (y < H - 1 && labels[i + W] === label) ||
              (x > 0 && y > 0 && labels[i - W - 1] === label) || (x < W - 1 && y > 0 && labels[i - W + 1] === label) ||
              (x > 0 && y < H - 1 && labels[i + W - 1] === label) || (x < W - 1 && y < H - 1 && labels[i + W + 1] === label);
          }
          if (on) {
            o[((y - ry0) * bw + (x - rx0)) * 4 + 3] = 255;
            if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
        }
      }
      ctx.putImageData(id, rx0, ry0);
      const box = { x0, y0, x1, y1 };
      canvas._reg = reg; canvas._label = label; canvas._box = box;
      return box;
    },
    // Máscara de una región solo dentro de un rectángulo (para el modo avanzado).
    maskCrop(reg, label, rx, ry, w, h, canvas) {
      const { labels, wall, W, H } = reg;
      if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
      const ctx = canvas.getContext('2d');
      const id = ctx.createImageData(w, h);
      const o = id.data;
      for (let y = 0; y < h; y++) {
        const yy = ry + y; if (yy < 0 || yy >= H) continue;
        for (let x = 0; x < w; x++) {
          const xx = rx + x; if (xx < 0 || xx >= W) continue;
          const i = yy * W + xx;
          let on = labels[i] === label;
          if (!on && wall[i]) {
            on = (xx > 0 && labels[i - 1] === label) || (xx < W - 1 && labels[i + 1] === label) ||
              (yy > 0 && labels[i - W] === label) || (yy < H - 1 && labels[i + W] === label);
          }
          if (on) o[(y * w + x) * 4 + 3] = 255;
        }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.putImageData(id, 0, 0);
    }
  };

  /* ================= Utilidades de color ================= */
  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a < 0 ? 0 : a > 1 ? 1 : a).toFixed(3) + ')'; }
  function shade(c, f) {
    if (f >= 0) return [c[0] + (255 - c[0]) * f, c[1] + (255 - c[1]) * f, c[2] + (255 - c[2]) * f];
    return [c[0] * (1 + f), c[1] * (1 + f), c[2] * (1 + f)];
  }
  function soft(c, x, y, rad, hard, rgb, a) {
    if (rad < 0.6) rad = 0.6;
    const g = c.createRadialGradient(x, y, Math.max(0, rad * hard - 0.001), x, y, rad);
    g.addColorStop(0, rgba(rgb, a)); g.addColorStop(1, rgba(rgb, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, 6.2832); c.fill();
  }

  /* ================= Texturas de grano ================= */
  const tiles = {};
  function tile(kind) {
    if (TEX[kind]) return texTiles(kind).mask;
    if (tiles[kind]) return tiles[kind];
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), id = x.createImageData(S, S), d = id.data;
    const coarse = new Float32Array(S * S);
    const cell = kind === 'charcoal' ? 3 : 2;
    const cw = Math.ceil(S / cell), grid = new Float32Array(cw * cw);
    for (let i = 0; i < grid.length; i++) grid[i] = Math.random();
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) {
      const gx = xx / cell, gy = yy / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      const a = grid[(y0 % cw) * cw + (x0 % cw)], b = grid[(y0 % cw) * cw + ((x0 + 1) % cw)];
      const c2 = grid[((y0 + 1) % cw) * cw + (x0 % cw)], e = grid[((y0 + 1) % cw) * cw + ((x0 + 1) % cw)];
      coarse[yy * S + xx] = (a * (1 - fx) + b * fx) * (1 - fy) + (c2 * (1 - fx) + e * fx) * fy;
    }
    for (let i = 0; i < S * S; i++) {
      const r = Math.random(), v = coarse[i];
      let a;
      if (kind === 'pencil') { const m = 0.55 * v + 0.45 * r; a = m < 0.3 ? 0.18 + m * 0.6 : 0.62 + (m - 0.3) * 0.55; }
      else if (kind === 'charcoal') { const m = 0.6 * v + 0.4 * r; a = Math.min(1, Math.max(0, (m - 0.28) / 0.38)); a = 0.05 + a * 0.95; }
      else { const m = 0.5 * v + 0.5 * r; a = 0.72 + m * 0.28; } // paper
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; d[i * 4 + 3] = Math.min(255, a * 255);
    }
    x.putImageData(id, 0, 0);
    tiles[kind] = x.createPattern(c, 'repeat');
    return tiles[kind];
  }

  /* ================= Definición de pinceles ================= */
  function star5(c, x, y, r, rot) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot + (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
      i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath(); c.fill();
  }

  /* ================= Texturas generadas (máscara de grano + tinte claro/oscuro) ================= */
  const TS = 256, TAU = 6.2832, rnd = Math.random;
  function pn(cx, cy, seed) { // ruido periódico 0..1; cx, cy = tamaño de celda en px (potencias de 2)
    const nx = Math.max(1, TS / cx), ny = Math.max(1, TS / cy), g = new Float32Array(nx * ny);
    let s = (Math.imul(seed, 2654435761) >>> 0) || 1; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < g.length; i++) g[i] = r();
    const out = new Float32Array(TS * TS);
    for (let y = 0; y < TS; y++) {
      const gy = (y / TS) * ny, y0 = Math.floor(gy), fy = gy - y0, sy = fy * fy * (3 - 2 * fy), ya = (y0 % ny) * nx, yb = ((y0 + 1) % ny) * nx;
      for (let x = 0; x < TS; x++) {
        const gx = (x / TS) * nx, x0 = Math.floor(gx), fx = gx - x0, sx = fx * fx * (3 - 2 * fx), xa = x0 % nx, xb = (x0 + 1) % nx;
        const top = g[ya + xa] + (g[ya + xb] - g[ya + xa]) * sx, bot = g[yb + xa] + (g[yb + xb] - g[yb + xa]) * sx;
        out[y * TS + x] = top + (bot - top) * sy;
      }
    }
    return out;
  }
  const sst = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // cada textura devuelve [opacidad 0..1, tinte -1..1] (negativo = más oscuro, positivo = más claro)
  const TEX = {
    steel(i, x, y, N) { const sc = N.s[i]; return [0.55 + 0.45 * sst(0.3, 0.7, N.b[i] * 0.6 + N.a[i] * 0.4), -(N.c[i] - 0.4) * 0.9 + (sc > 0.82 ? 0.6 : 0) - (sc < 0.1 ? 0.5 : 0)]; },
    brushed(i, x, y, N) { return [0.88 + 0.12 * N.t[i], (N.t[i] - 0.5) * 1.3 + (rnd() - 0.5) * 0.15]; },
    crumple(i, x, y, N) { const ridge = 1 - sst(0, 0.05, Math.min(Math.abs(N.b[i] - 0.5), Math.abs(N.m[i] - 0.5))); return [0.93, -ridge * 0.75 + (N.b[i] - 0.5) * 0.35]; },
    geo(i, x, y) { const u = (x + y) % 16, v = (x - y + 256) % 16, par = (((x + y) >> 4) + ((x - y + 256) >> 4)) & 1; return [1, (u < 1.6 || v < 1.6) ? -0.65 : (par ? 0.18 : -0.06)]; },
    graphite(i, x, y, N) { const m = 0.5 * N.a[i] + 0.5 * rnd(); return [0.3 + 0.7 * sst(0.2, 0.8, m), (N.s[i] - 0.5) * 0.55]; },
    concrete(i, x, y, N) { const pore = (N.a[i] * 0.6 + rnd() * 0.4) > 0.8; return [pore ? 0.12 : 0.93, pore ? -0.6 : (N.b[i] - 0.5) * 0.5 + (N.c[i] - 0.5) * 0.4]; },
    wood(i, x, y, N) { const rg = N.c[i] * 5 + (y / TS) * 22, v = Math.abs(rg - Math.floor(rg) - 0.5) * 2; return [1, -sst(0.72, 1, v) * 0.75 + (N.b[i] - 0.5) * 0.3]; },
    planks(i, x, y, N) {
      const row = y >> 5, ly = y & 31, h = ((Math.imul(row + 3, 2654435761) >>> 0) / 4294967296), jx = Math.floor(h * 256);
      const rg = N.c[i] * 4 + (y / TS) * 18 + h * 3, v = Math.abs(rg - Math.floor(rg) - 0.5) * 2;
      if (ly < 2) return [1, -0.9];
      if (Math.abs(x - jx) < 2) return [1, -0.8];
      return [1, (h - 0.5) * 0.4 - sst(0.75, 1, v) * 0.35];
    },
    modern(i, x) { const m = x & 15; return [1, (m < 2 ? -0.75 : (m < 9 ? 0.14 : -0.06)) + (rnd() - 0.5) * 0.05]; },
    snake(i, x, y) {
      const j0 = Math.floor(y / 16); let best = 1e9, by = 0;
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const off = (j & 1) * 16, i0 = Math.floor((x - off) / 32);
        for (let k = i0 - 1; k <= i0 + 1; k++) { const dx = x - (k * 32 + off), dy = y - j * 16, dd = dx * dx + dy * dy; if (dd < best) { best = dd; by = dy; } }
      }
      const dn = Math.sqrt(best) / 18;
      return [1, -0.7 * sst(0.72, 1, dn) + 0.35 * (1 - Math.min(1, dn)) - 0.1 + by / 18 * 0.12];
    },
    weave(i, x, y) { const par = ((x >> 3) + (y >> 3)) & 1, l = par ? (y & 7) : (x & 7), prof = Math.sin(Math.PI * (l + 0.5) / 8); return [1, (prof - 0.5) * 0.9 + (rnd() - 0.5) * 0.06]; },
    chalk(i, x, y, N) { const m = 0.5 * N.a[i] + 0.5 * rnd(); return [0.1 + 0.9 * sst(0.35, 0.7, m) * 0.9, (N.s[i] - 0.5) * 0.3]; },
    burnt(i, x, y, N) { const m = 0.45 * N.b[i] + 0.25 * N.a[i] + 0.3 * rnd(); return [m > 0.52 ? 0.95 : 0.08, (rnd() - 0.5) * 0.5]; }
  };
  const texCache = {};
  function texTiles(kind) {
    if (texCache[kind]) return texCache[kind];
    const N = { a: pn(4, 4, 11), b: pn(16, 16, 12), c: pn(64, 64, 13), m: pn(32, 32, 14), s: pn(64, 2, 15), t: pn(128, 1, 16) };
    const mc = document.createElement('canvas'), tc = document.createElement('canvas');
    mc.width = mc.height = tc.width = tc.height = TS;
    const mx = mc.getContext('2d'), tx = tc.getContext('2d'), mi = mx.createImageData(TS, TS), ti = tx.createImageData(TS, TS), md = mi.data, td = ti.data, fn = TEX[kind];
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const i = y * TS + x, p = i * 4, r = fn(i, x, y, N), k = r[1];
      md[p + 3] = Math.min(1, Math.max(0, r[0])) * 255;
      td[p] = td[p + 1] = td[p + 2] = k > 0 ? 255 : 0; td[p + 3] = Math.min(1, Math.abs(k)) * 255 * 0.85;
    }
    mx.putImageData(mi, 0, 0); tx.putImageData(ti, 0, 0);
    texCache[kind] = { mask: mx.createPattern(mc, 'repeat'), tint: tx.createPattern(tc, 'repeat') };
    return texCache[kind];
  }

  /* ================= Utilidades para los pinceles nuevos ================= */
  function dot(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  function hueRot(c, deg) {
    const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    let h = 0, s = 0;
    if (mx !== mn) { const dd = mx - mn; s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn); h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h /= 6; }
    if (!s) return [l * 255, l * 255, l * 255];
    h = (h + deg / 360 + 1) % 1;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }
  // Rejilla anclada al lienzo: cada celda se dibuja una sola vez por trazo (para patrones y puntadas).
  function cellsIn(st, X, Y, R, cell, stagger, fn) {
    const rh = stagger ? cell * 0.866 : cell * 0.82, j0 = Math.floor((Y - R) / rh), j1 = Math.ceil((Y + R) / rh);
    if (!st.done) st.done = new Set();
    for (let j = j0; j <= j1; j++) {
      const off = stagger ? (j & 1) * cell / 2 : 0, cy = j * rh, i0 = Math.floor((X - R - off) / cell), i1 = Math.ceil((X + R - off) / cell);
      for (let i = i0; i <= i1; i++) {
        const cx = i * cell + off, dx = cx - X, dy = cy - Y;
        if (dx * dx + dy * dy > R * R) continue;
        const key = (i + 5000) * 20011 + (j + 5000);
        if (st.done.has(key)) continue; st.done.add(key);
        fn(cx - st.ox, cy - st.oy, i, j);
      }
    }
  }
  function shell(c, cx, cy, s, fill, line, flip) {
    c.save(); c.translate(cx, cy); if (flip) c.rotate(Math.PI);
    const lobes = 5, ap = s * 0.5, pts = [];
    for (let i = 0; i <= lobes; i++) { const a = (-170 + i * (160 / lobes)) * Math.PI / 180; pts.push([Math.cos(a) * s, Math.sin(a) * s + ap, a]); }
    c.beginPath(); c.moveTo(0, ap); c.lineTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < lobes; i++) { const am = (pts[i][2] + pts[i + 1][2]) / 2; c.quadraticCurveTo(Math.cos(am) * s * 1.22, Math.sin(am) * s * 1.22 + ap, pts[i + 1][0], pts[i + 1][1]); }
    c.closePath(); c.fillStyle = fill; c.fill();
    c.fillRect(-s * 0.17, ap, s * 0.34, s * 0.16);
    c.strokeStyle = line; c.lineWidth = Math.max(0.7, s * 0.06); c.lineCap = 'round';
    for (let i = 0; i <= lobes; i++) { c.beginPath(); c.moveTo(0, ap); c.lineTo(pts[i][0] * 0.94, pts[i][1] * 0.94 + ap * 0.06); c.stroke(); }
    c.restore();
  }
  const texBrush = (name, grain, extra) => Object.assign({
    name, cat: 'texturas', sizeMul: 1.2, spacing: 0.08, flow: 1, grain, pSize: true, margin: 0.6,
    draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.88, rgb, f); }
  }, extra || {});
  const patBegin = (st, d) => { st.cell = Math.max(15, d * 0.4); st.done = new Set(); };

  const DEFS = {
    /* ---- Boceto ---- */
    pen: {
      name: 'Bolígrafo', cat: 'boceto', sizeMul: 0.28, spacing: 0.05, flow: 1, pSize: false, margin: 0.6,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.92, rgb, f); }
    },
    sketch: {
      name: 'Lápiz de boceto', cat: 'boceto', sizeMul: 0.45, spacing: 0.06, flow: 0.7, grain: 'pencil', pSize: true, pFlow: true, margin: 0.8,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.8, rgb, f * 0.75); const j = d * 0.45; soft(c, x + (rnd() - 0.5) * j, y + (rnd() - 0.5) * j, d / 2.3, 0.8, rgb, f * 0.45); }
    },
    pencil: {
      name: 'Lápiz de color', cat: 'boceto', sizeMul: 0.55, spacing: 0.07, flow: 0.95, grain: 'pencil', pSize: true, pFlow: true, margin: 0.6,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.82, rgb, f); }
    },
    ink: {
      name: 'Pluma de tinta', cat: 'boceto', sizeMul: 0.65, spacing: 0.04, flow: 1, pSize: true, margin: 0.6,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.95, rgb, f); }
    },
    marker: {
      name: 'Rotulador', cat: 'boceto', sizeMul: 0.8, spacing: 0.06, flow: 1, pSize: false, margin: 0.6,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.93, rgb, f); }
    },
    /* ---- Charcoal ---- */
    compressed: {
      name: 'Barra de Carbón Comprimido', cat: 'charcoal', isNew: true, sizeMul: 1.15, spacing: 0.06, flow: 1, grain: 'charcoal', pSize: true, pFlow: true, margin: 0.7,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.62, rgb, f); }
    },
    burnt: {
      name: 'Carbón de Madera Quemada', cat: 'charcoal', isNew: true, sizeMul: 1, spacing: 0.09, flow: 0.9, grain: 'burnt', pSize: true, margin: 0.8,
      draw(c, x, y, d, f, rgb) {
        const j = d * 0.18; soft(c, x + (rnd() - 0.5) * j, y + (rnd() - 0.5) * j, d / 2, 0.35, rgb, f);
        for (let i = 0; i < 4; i++) { const a = rnd() * TAU, r = d * (0.45 + rnd() * 0.15); dot(c, x + Math.cos(a) * r, y + Math.sin(a) * r, Math.max(0.6, d * 0.025), rgba(rgb, f * 0.7)); }
      }
    },
    redearth: {
      name: 'Carbón de Tierra Roja', cat: 'charcoal', isNew: true, sizeMul: 1.1, spacing: 0.07, flow: 0.9, grain: 'chalk', pSize: true, pFlow: true, margin: 0.7,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.7, rgb, f); }
    },
    charcoal: {
      name: 'Carbón de vid', cat: 'charcoal', sizeMul: 1, spacing: 0.08, flow: 0.8, grain: 'charcoal', pSize: true, pFlow: true, margin: 0.7,
      draw(c, x, y, d, f, rgb) { const j = d * 0.12; soft(c, x + (rnd() - 0.5) * j, y + (rnd() - 0.5) * j, d / 2, 0.4, rgb, f); }
    },
    /* ---- Pintura ---- */
    watercolor: {
      name: 'Acuarela', cat: 'pintura', sizeMul: 1.5, spacing: 0.1, flow: 0.2, grain: 'paper', pSize: true, pFlow: true, margin: 0.7,
      draw(c, x, y, d, f, rgb) {
        const g = c.createRadialGradient(x, y, 0, x, y, d / 2);
        g.addColorStop(0, rgba(rgb, f * 0.6)); g.addColorStop(0.75, rgba(rgb, f * 0.95)); g.addColorStop(1, rgba(rgb, 0));
        c.fillStyle = g; c.beginPath(); c.arc(x, y, d / 2, 0, TAU); c.fill();
      }
    },
    airbrush: {
      name: 'Aerógrafo', cat: 'pintura', sizeMul: 1.7, spacing: 0.05, flow: 0.1, pSize: true, pFlow: true, margin: 0.55,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0, rgb, f); }
    },
    circle: {
      name: 'Círculo', cat: 'pintura', sizeMul: 1, spacing: 0.28, flow: 1, pSize: true, margin: 0.7,
      draw(c, x, y, d, f, rgb) { c.strokeStyle = rgba(rgb, f); c.lineWidth = Math.max(1, d * 0.08); c.beginPath(); c.arc(x, y, d * 0.36, 0, TAU); c.stroke(); }
    },
    square: {
      name: 'Cuadrado', cat: 'pintura', sizeMul: 0.9, spacing: 0.05, flow: 1, pSize: true, margin: 0.8,
      draw(c, x, y, d, f, rgb) { c.fillStyle = rgba(rgb, f); const h = d * 0.4; c.fillRect(x - h, y - h, h * 2, h * 2); }
    },
    oil: {
      name: 'Óleo', cat: 'pintura', sizeMul: 1.1, spacing: 0.1, flow: 0.95, pSize: true, margin: 0.75,
      begin(st, d) {
        const n = Math.max(7, Math.min(26, Math.round(d / 3.2))); st.bristles = [];
        for (let i = 0; i < n; i++) {
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * d * 0.42;
          st.bristles.push({ ox: Math.cos(a) * r, oy: Math.sin(a) * r, r: d * (0.07 + rnd() * 0.05), l: (rnd() - 0.5) * 0.42 });
        }
      },
      draw(c, x, y, d, f, rgb, st) {
        soft(c, x, y, d * 0.4, 0.9, rgb, f * 0.4);
        (st.bristles || []).forEach((b) => { c.fillStyle = rgba(shade(rgb, b.l), f); c.beginPath(); c.arc(x + b.ox, y + b.oy, b.r, 0, TAU); c.fill(); });
      }
    },
    brush: {
      name: 'Pincel', cat: 'pintura', sizeMul: 1, spacing: 0.06, flow: 0.9, pSize: true, pFlow: false, margin: 0.6,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.72, rgb, f); }
    },
    spray: {
      name: 'Pintura en aerosol', cat: 'pintura', sizeMul: 1.5, spacing: 0.12, flow: 1, pSize: true, margin: 0.7,
      draw(c, x, y, d, f, rgb) {
        const n = Math.min(260, Math.floor(d * d / 38) + 14), k = Math.max(0.55, d / 90);
        for (let i = 0; i < n; i++) {
          const a = rnd() * TAU, r = Math.pow(rnd(), 0.75) * d / 2;
          dot(c, x + Math.cos(a) * r, y + Math.sin(a) * r, (0.5 + rnd() * 0.9) * k, rgba(rgb, f * (0.5 + rnd() * 0.5)));
        }
      }
    },
    /* ---- Mezcla ---- */
    smudge: {
      name: 'Difuminado', cat: 'mezcla', sizeMul: 1.2, spacing: 0.08, flow: 1, pSize: true, margin: 0.6, smudge: true,
      draw() {}
    },
    mixer: {
      name: 'Mezclador', cat: 'mezcla', sizeMul: 1, spacing: 0.06, flow: 1, pSize: true, margin: 0.6, smudge: true, smudgeAmt: 0.85, smudgePick: 0.12,
      draw() {}
    },
    /* ---- Pelo / Pelaje ---- */
    hair: {
      name: 'Cabello liso', cat: 'pelo', sizeMul: 1.2, spacing: 0.12, flow: 0.95, pSize: true, margin: 1.3,
      draw(c, x, y, d, f, rgb, st) {
        const n = Math.max(6, Math.floor(d * 0.5)), base = st.ang || 0, px = Math.cos(base + 1.5708), py = Math.sin(base + 1.5708);
        c.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const off = ((i + rnd()) / n - 0.5) * d * 0.95, sx = x + px * off, sy = y + py * off, len = d * (0.6 + rnd() * 0.55), bend = (rnd() - 0.5) * 0.35;
          c.strokeStyle = rgba(shade(rgb, (rnd() - 0.5) * 0.3), f * (0.55 + rnd() * 0.45));
          c.lineWidth = Math.max(0.7, Math.min(1.6, d / 34)) * (0.7 + rnd() * 0.6);
          c.beginPath(); c.moveTo(sx, sy);
          c.quadraticCurveTo(sx + Math.cos(base) * len * 0.5 + px * bend * len * 0.5, sy + Math.sin(base) * len * 0.5 + py * bend * len * 0.5, sx + Math.cos(base + bend) * len, sy + Math.sin(base + bend) * len);
          c.stroke();
        }
      }
    },
    cozy: {
      name: 'Pelaje Acogedor', cat: 'pelo', sizeMul: 1.2, spacing: 0.14, flow: 0.95, pSize: true, margin: 0.8,
      draw(c, x, y, d, f, rgb) {
        soft(c, x, y, d * 0.42, 0.35, rgb, f * 0.5);
        const n = Math.max(8, Math.floor(d * 0.8)); c.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * d * 0.42, sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r, len = d * (0.12 + rnd() * 0.2), b = a + (rnd() - 0.5) * 1.2;
          c.strokeStyle = rgba(shade(rgb, (rnd() - 0.35) * 0.5), f * (0.45 + rnd() * 0.5)); c.lineWidth = Math.max(0.8, d / 20) * (0.5 + rnd() * 0.6);
          c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(b) * len, sy + Math.sin(b) * len); c.stroke();
        }
      }
    },
    fur: {
      name: 'Pelaje Peludo', cat: 'pelo', sizeMul: 1.2, spacing: 0.16, flow: 0.9, pSize: true, margin: 1.0,
      draw(c, x, y, d, f, rgb, st) {
        const n = Math.max(6, Math.floor(d * 0.55)), base = st.ang || 0;
        c.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const a = base + (rnd() - 0.5) * 1.5, off = (rnd() - 0.5) * d * 0.6;
          const sx = x + Math.cos(base + 1.57) * off, sy = y + Math.sin(base + 1.57) * off;
          const len = d * (0.3 + rnd() * 0.6);
          c.strokeStyle = rgba(shade(rgb, (rnd() - 0.5) * 0.35), f * (0.5 + rnd() * 0.5));
          c.lineWidth = Math.max(0.6, Math.min(1.8, d / 28)) * (0.6 + rnd() * 0.8);
          c.beginPath(); c.moveTo(sx, sy);
          c.quadraticCurveTo(sx + Math.cos(a + 0.4) * len * 0.55, sy + Math.sin(a + 0.4) * len * 0.55, sx + Math.cos(a) * len, sy + Math.sin(a) * len);
          c.stroke();
        }
      }
    },
    /* ---- Efectos ---- */
    sand: {
      name: 'Arena', cat: 'efectos', sizeMul: 1.3, spacing: 0.18, flow: 1, pSize: true, margin: 0.65,
      draw(c, x, y, d, f, rgb) {
        const n = Math.min(140, Math.floor(d * d / 85) + 6), k = Math.max(0.6, d / 70);
        for (let i = 0; i < n; i++) {
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * d / 2;
          c.fillStyle = rgba(shade(rgb, (rnd() - 0.5) * 0.3), f * (0.55 + rnd() * 0.45));
          c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, (0.5 + rnd() * 1.3) * k, 0, TAU); c.fill();
        }
      }
    },
    glitter: {
      name: 'Diamantina', cat: 'efectos', sizeMul: 1.4, spacing: 0.22, flow: 1, pSize: true, margin: 0.75,
      draw(c, x, y, d, f, rgb) {
        const n = Math.min(110, Math.floor(d * d / 90) + 5), k = Math.max(1, d / 42);
        for (let i = 0; i < n; i++) {
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * d / 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
          const col = hueRot(shade(rgb, (rnd() - 0.3) * 0.8), (rnd() - 0.5) * 50);
          if (rnd() < 0.3) {
            const s = (2 + rnd() * 3) * k; c.fillStyle = rgba(shade(col, 0.7), f);
            c.beginPath(); c.moveTo(px, py - s); c.quadraticCurveTo(px, py, px + s, py); c.quadraticCurveTo(px, py, px, py + s); c.quadraticCurveTo(px, py, px - s, py); c.quadraticCurveTo(px, py, px, py - s); c.fill();
          } else dot(c, px, py, (0.5 + rnd() * 1.1) * k, rgba(col, f * (0.6 + rnd() * 0.4)));
        }
      }
    },
    stars: {
      name: 'Estrellas', cat: 'efectos', sizeMul: 1.4, spacing: 0.45, flow: 1, pSize: true, margin: 0.9,
      draw(c, x, y, d, f, rgb) {
        const k = 1 + Math.floor(rnd() * 2);
        for (let i = 0; i < k; i++) {
          const a = rnd() * TAU, r = rnd() * d * 0.5;
          c.fillStyle = rgba(shade(rgb, (rnd() - 0.4) * 0.5), f);
          star5(c, x + Math.cos(a) * r, y + Math.sin(a) * r, d * (0.1 + rnd() * 0.17), rnd() * 1.2);
        }
      }
    },
    laser: {
      name: 'Láser', cat: 'efectos', sizeMul: 0.55, spacing: 0.04, flow: 1, pSize: true, margin: 1.7,
      draw(c, x, y, d, f, rgb, st) {
        const a = (st.ang || 0) + 1.5708, j = (rnd() - 0.5) * d * 0.35; x += Math.cos(a) * j; y += Math.sin(a) * j;
        soft(c, x, y, d * 0.6, 0, rgb, f * 0.45); soft(c, x, y, d * 0.26, 0.6, shade(rgb, 0.55), f); soft(c, x, y, d * 0.11, 0.7, [255, 255, 255], f);
      }
    },
    nebula: {
      name: 'Nebulosa', cat: 'efectos', sizeMul: 1.6, spacing: 0.16, flow: 1, pSize: true, margin: 1.0,
      draw(c, x, y, d, f, rgb) {
        for (let i = 0; i < 3; i++) {
          const a = rnd() * TAU, r = rnd() * d * 0.28, col = hueRot(rgb, (i - 1) * 38 + (rnd() - 0.5) * 14);
          soft(c, x + Math.cos(a) * r, y + Math.sin(a) * r, d * (0.32 + rnd() * 0.2), 0, col, f * 0.3);
        }
        if (rnd() < 0.5) { const a = rnd() * TAU, r = rnd() * d * 0.45; dot(c, x + Math.cos(a) * r, y + Math.sin(a) * r, Math.max(0.6, d * 0.012 + rnd()), rgba([255, 255, 255], f * 0.9)); }
      }
    },
    neon: {
      name: 'Neón', cat: 'efectos', sizeMul: 0.9, spacing: 0.07, flow: 0.8, pSize: true, margin: 1.4,
      draw(c, x, y, d, f, rgb) {
        const R = d * 0.9, g = c.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, rgba([255, 255, 255], f)); g.addColorStop(0.22, rgba(shade(rgb, 0.35), f * 0.95));
        g.addColorStop(0.55, rgba(rgb, f * 0.35)); g.addColorStop(1, rgba(rgb, 0));
        c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
      }
    },
    plasma: {
      name: 'Plasma', cat: 'efectos', sizeMul: 1.1, spacing: 0.07, flow: 1, pSize: true, margin: 1.3,
      draw(c, x, y, d, f, rgb, st) {
        soft(c, x, y, d * 0.75, 0.1, rgb, f * 0.28);
        const base = st.ang || 0, px = Math.cos(base + 1.5708), py = Math.sin(base + 1.5708); c.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const ph = rnd() * 6.28, amp = d * (0.18 + rnd() * 0.2), w = d * (0.9 + rnd() * 0.6);
          c.strokeStyle = rgba(shade(rgb, 0.4 + rnd() * 0.4), f * (0.6 + rnd() * 0.4)); c.lineWidth = Math.max(0.7, d / 26); c.beginPath();
          for (let s = 0; s <= 10; s++) {
            const t = s / 10 - 0.5, along = t * w, perp = Math.sin(t * 9 + ph) * amp * (1 - Math.abs(t) * 1.2);
            const X = x + Math.cos(base) * along + px * perp, Y = y + Math.sin(base) * along + py * perp; s ? c.lineTo(X, Y) : c.moveTo(X, Y);
          }
          c.stroke();
        }
        soft(c, x, y, d * 0.14, 0.5, [255, 255, 255], f * 0.8);
      }
    },
    metal: {
      name: 'Retoque metálico', cat: 'efectos', sizeMul: 1, spacing: 0.05, flow: 1, pSize: true, margin: 0.6,
      draw(c, x, y, d, f, rgb) {
        const r = d / 2; c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
        const g = c.createLinearGradient(x, y - r, x, y + r);
        g.addColorStop(0, rgba(shade(rgb, -0.5), f)); g.addColorStop(0.3, rgba(shade(rgb, 0.15), f)); g.addColorStop(0.42, rgba(shade(rgb, 0.85), f));
        g.addColorStop(0.55, rgba(shade(rgb, -0.05), f)); g.addColorStop(1, rgba(shade(rgb, -0.55), f));
        c.fillStyle = g; c.fillRect(x - r, y - r, d, d); c.restore();
      }
    },
    splatter: {
      name: 'Salpicadura', cat: 'efectos', sizeMul: 1.3, spacing: 0.55, flow: 1, pSize: true, margin: 1.1,
      draw(c, x, y, d, f, rgb) {
        const n = 3 + Math.floor(d / 12);
        for (let i = 0; i < n; i++) {
          const a = rnd() * TAU, r = Math.sqrt(rnd()) * d * 0.5, s = Math.max(0.7, d * (0.015 + rnd() * rnd() * 0.11)), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
          dot(c, px, py, s, rgba(shade(rgb, (rnd() - 0.5) * 0.2), f));
          if (s > d * 0.06) for (let k = 0; k < 3; k++) { const b = a + (rnd() - 0.5) * 0.8, rr = s * (1.3 + rnd() * 1.5); dot(c, px + Math.cos(b) * rr, py + Math.sin(b) * rr, s * 0.25, rgba(rgb, f)); }
        }
      }
    },
    halftone: {
      name: 'Semitono', cat: 'efectos', sizeMul: 1.5, spacing: 0.1, flow: 1, pSize: true, margin: 0.65,
      begin(st, d) { st.cell = Math.max(5, d * 0.16); },
      draw(c, x, y, d, f, rgb, st) {
        const cell = st.cell || 8, R = d / 2, X = x + st.ox, Y = y + st.oy, rh = cell * 0.866;
        for (let j = Math.floor((Y - R) / rh); j <= Math.ceil((Y + R) / rh); j++) {
          const off = (j & 1) * cell / 2, cy = j * rh;
          for (let i = Math.floor((X - R - off) / cell); i <= Math.ceil((X + R - off) / cell); i++) {
            const cx = i * cell + off, dist = Math.hypot(cx - X, cy - Y); if (dist > R) continue;
            const rr = cell * 0.55 * Math.pow(1 - dist / R, 0.7); if (rr < 0.4) continue;
            dot(c, cx - st.ox, cy - st.oy, rr, rgba(rgb, f));
          }
        }
      }
    },
    knit: {
      name: 'Tejido', cat: 'efectos', sizeMul: 1.3, spacing: 0.1, flow: 1, pSize: true, margin: 1.0,
      begin(st, d) { st.cell = Math.max(12, d * 0.34); st.done = new Set(); },
      draw(c, x, y, d, f, rgb, st) {
        const cell = st.cell || 14;
        cellsIn(st, x + st.ox, y + st.oy, d / 2, cell, false, (px, py, i, j) => {
          const w = cell * 0.46, h = cell * 0.5, tone = (((i * 7 + j * 3) % 5) - 2) * 0.05;
          c.lineCap = 'round'; c.lineJoin = 'round';
          c.lineWidth = cell * 0.3; c.strokeStyle = rgba(shade(rgb, -0.18 + tone), f);
          c.beginPath(); c.moveTo(px - w, py - h); c.lineTo(px, py + h * 0.7); c.lineTo(px + w, py - h); c.stroke();
          c.lineWidth = cell * 0.1; c.strokeStyle = rgba(shade(rgb, 0.4 + tone), f * 0.9);
          c.beginPath(); c.moveTo(px - w, py - h); c.lineTo(px, py + h * 0.7); c.lineTo(px + w, py - h); c.stroke();
        });
      }
    },
    /* ---- Texturas ---- */
    steel: texBrush('Acero sucio', 'steel'),
    brushed: texBrush('Aluminio', 'brushed'),
    crumple: texBrush('Arrugado', 'crumple'),
    geo: texBrush('Geométrico', 'geo'),
    graphite: texBrush('Grafito', 'graphite', { sizeMul: 1, flow: 0.9 }),
    concrete: texBrush('Hormigón', 'concrete'),
    wood: texBrush('Madera', 'wood'),
    modern: texBrush('Moderno', 'modern'),
    planks: texBrush('Paneles de madera', 'planks'),
    snake: texBrush('Serpentino', 'snake'),
    weave: texBrush('Tela', 'weave'),
    /* ---- Patrones ---- */
    shells: {
      name: 'Conchas', cat: 'patrones', sizeMul: 1.8, spacing: 0.1, flow: 1, pSize: true, margin: 1.0, begin: patBegin,
      draw(c, x, y, d, f, rgb, st) {
        const cell = st.cell || 20;
        cellsIn(st, x + st.ox, y + st.oy, d / 2 + cell * 0.18, cell, true, (px, py) => shell(c, px, py, cell * 0.5, rgba(shade(rgb, 0.12), f), rgba(shade(rgb, -0.4), f), false));
      }
    },
    shellsInv: {
      name: 'Conchas invertidas', cat: 'patrones', sizeMul: 1.8, spacing: 0.1, flow: 1, pSize: true, margin: 1.0, begin: patBegin,
      draw(c, x, y, d, f, rgb, st) {
        const cell = st.cell || 20;
        cellsIn(st, x + st.ox, y + st.oy, d / 2 + cell * 0.18, cell, true, (px, py) => {
          dot(c, px, py, cell * 0.5, rgba(shade(rgb, -0.1), f * 0.55));
          shell(c, px, py, cell * 0.44, rgba(shade(rgb, -0.3), f), rgba(shade(rgb, 0.55), f), true);
        });
      }
    },
    sea: {
      name: 'Dibujo marino', cat: 'patrones', sizeMul: 1.8, spacing: 0.1, flow: 1, pSize: true, margin: 1.0, begin: patBegin,
      draw(c, x, y, d, f, rgb, st) {
        const cell = st.cell || 20;
        cellsIn(st, x + st.ox, y + st.oy, d / 2 + cell * 0.18, cell, true, (px, py, i, j) => {
          const s = cell * 0.48, kind = (((i * 7 + j * 13) % 3) + 3) % 3, fl = (i + j) & 1 ? -1 : 1;
          c.save(); c.translate(px, py); c.scale(fl, 1); c.lineCap = 'round';
          if (kind === 0) {
            c.fillStyle = rgba(shade(rgb, 0.1), f); c.beginPath(); c.ellipse(0, 0, s * 0.62, s * 0.34, 0, 0, TAU); c.fill();
            c.beginPath(); c.moveTo(s * 0.5, 0); c.lineTo(s * 0.95, -s * 0.32); c.lineTo(s * 0.95, s * 0.32); c.closePath(); c.fill();
            dot(c, -s * 0.32, -s * 0.06, Math.max(0.8, s * 0.07), rgba(shade(rgb, -0.6), f));
          } else if (kind === 1) {
            c.strokeStyle = rgba(shade(rgb, -0.2), f); c.lineWidth = Math.max(1, s * 0.13);
            for (let k = 0; k < 2; k++) { c.beginPath(); for (let u = 0; u <= 12; u++) { const xx = (u / 12 - 0.5) * s * 1.7, yy = (k - 0.5) * s * 0.55 + Math.sin(u / 12 * 6.28 * 1.5) * s * 0.14; u ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); }
          } else {
            c.fillStyle = rgba(shade(rgb, 0.25), f); star5(c, 0, 0, s * 0.62, 0.2); dot(c, 0, 0, Math.max(0.8, s * 0.1), rgba(shade(rgb, -0.4), f));
          }
          c.restore();
        });
      }
    },
    floral: {
      name: 'Floral', cat: 'patrones', sizeMul: 1.8, spacing: 0.1, flow: 1, pSize: true, margin: 1.0, begin: patBegin,
      draw(c, x, y, d, f, rgb, st) {
        const cell = st.cell || 20;
        cellsIn(st, x + st.ox, y + st.oy, d / 2 + cell * 0.18, cell, true, (px, py, i, j) => {
          const s = cell * 0.5;
          if (((i + j) & 1) === 0) {
            c.fillStyle = rgba(shade(rgb, -0.45), f);
            for (let k = 0; k < 2; k++) { c.beginPath(); c.ellipse(px + (k ? 1 : -1) * s * 0.5, py + s * 0.45, s * 0.32, s * 0.14, (k ? -1 : 1) * 0.5, 0, TAU); c.fill(); }
          }
          c.fillStyle = rgba(shade(rgb, 0.18), f);
          for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.5708; c.beginPath(); c.ellipse(px + Math.cos(a) * s * 0.4, py + Math.sin(a) * s * 0.4, s * 0.3, s * 0.16, a, 0, TAU); c.fill(); }
          dot(c, px, py, s * 0.2, rgba(shade(rgb, -0.4), f));
        });
      }
    },
    eraser: {
      name: 'Goma', cat: 'oculto', sizeMul: 1.2, spacing: 0.05, flow: 1, pSize: true, margin: 0.6,
      draw(c, x, y, d, f) { soft(c, x, y, d / 2, 0.8, [0, 0, 0], f); }
    }
  };
  const LIST = Object.keys(DEFS).map((k) => Object.assign({ key: k }, DEFS[k])).filter((b) => b.cat !== 'oculto');

  /* ================= Trazo ================= */
  const scratch = document.createElement('canvas'); scratch.width = scratch.height = 256;
  const sctx = scratch.getContext('2d');
  const snap = document.createElement('canvas'); const snapCtx = snap.getContext('2d');
  const cropC = document.createElement('canvas'); cropC.width = cropC.height = 256;

  function ensureScratch(w, h) {
    if (scratch.width < w || scratch.height < h) { scratch.width = Math.max(scratch.width, w); scratch.height = Math.max(scratch.height, h); }
  }

  /* Un pincel es "cacheable" si cada sello sale idéntico (sin azar y sin depender del ángulo ni de la posición):
     entonces se dibuja una vez y se estampa la imagen, que es mucho más rápido que repetir el degradado en cada sello. */
  function isCacheable(key) {
    const D = DEFS[key]; if (D._same !== undefined) return D._same;
    if (D.begin || D.smudge) return (D._same = false);
    let same = false;
    try {
      const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 200; return c; };
      const a = mk(), z = mk(), ca = a.getContext('2d'), cz = z.getContext('2d');
      D.draw(ca, 100.3, 100.7, 40, 0.8, [200, 80, 60], { ang: 0, ox: 0, oy: 0 });
      D.draw(cz, 100.3, 100.7, 40, 0.8, [200, 80, 60], { ang: 1.1, ox: 37, oy: 91 });
      const da = ca.getImageData(0, 0, 200, 200).data, dz = cz.getImageData(0, 0, 200, 200).data;
      same = true; for (let i = 0; i < da.length; i++) if (da[i] !== dz[i]) { same = false; break; }
    } catch (e) { same = false; }
    return (D._same = same);
  }

  /* Pinceles con azar (pelo, pelaje, aerosol, brillos…): se guardan varias versiones de cada sello y se elige una al azar.
     Así siguen viéndose irregulares, pero ya no hay que dibujar decenas de pelos en cada sello. */
  const POOL = new Map();
  const NV = 4, NA = 8;
  let POOLPX = 0; // píxeles guardados en POOL: se limita para no gastar la memoria de dibujo del iPad
  /* Los lienzos pequeños se reutilizan: crear y soltar cientos hace que el iPad se quede sin memoria de dibujo y deje de pintar. */
  const FREE = new Map();
  function getCanvas(w) {
    const a = FREE.get(w);
    if (a && a.length) { const c = a.pop(); c.getContext('2d').clearRect(0, 0, w, w); return c; }
    const c = document.createElement('canvas'); c.width = c.height = w; return c;
  }
  function freeCanvases(list) {
    list.forEach((e) => { const w = e.c.width; let a = FREE.get(w); if (!a) FREE.set(w, a = []); if (a.length < 24) a.push(e.c); });
    // (los lienzos que no caben en la reserva se sueltan solos)
  }
  const stampSize = (dq, margin) => Math.ceil((Math.ceil(dq * margin) + 4) * 2 / 16) * 16;

  class Stroke {
    /* opts: key,color,size,target,op,alpha,mask(canvas|null),reg,regionMode('auto'|'adv'|null),label,W,H */
    constructor(o) {
      this.def = DEFS[o.key]; this.o = o;
      this.rgb = hexToRgb(o.color);
      this.size = o.size;
      this.t = o.target; this.op = o.op || 'source-over'; this.alpha = o.alpha == null ? 1 : o.alpha;
      this.mask = o.mask || null;
      this.st = { ang: 0 };
      this.carry = 0; this.started = false; this.bb = null;
      this.minStep = o.minStep || 0.7; // en tablet se separan un poco más las pinceladas: menos trabajo, mismo aspecto
      this.stepMul = 1; // la app lo sube si la tablet va justa, para que nunca se atasque
      this.same = isCacheable(o.key); this.pool = !this.same && !this.def.begin && !this.def.smudge; this.angDep = /\.ang\b/.test(String(this.def.draw)); this.sc = new Map(); this.scpx = 0; this.hit = 0; this.miss = 0; this.dirty = null;
    }
    // sello ya dibujado para este tamaño, flujo y posición (a cuartos de píxel, así los bordes salen igual de nítidos)
    cached(d, f, x, y) {
      const D = this.def, dq = d < 12 ? Math.round(d * 4) / 4 : Math.round(d * 2) / 2, fq = Math.round(f * 24) / 24, Q = dq < 8 ? 4 : (dq < 24 ? 2 : 1);
      let ix = Math.floor(x), iy = Math.floor(y), qx = Math.round((x - ix) * Q), qy = Math.round((y - iy) * Q);
      if (qx === Q) { qx = 0; ix++; } if (qy === Q) { qy = 0; iy++; }
      const k = dq + '|' + fq + '|' + qx + '|' + qy;
      let e = this.sc.get(k);
      if (e) this.hit++;
      else {
        this.miss++;
        const w = stampSize(dq, D.margin), m = w / 2, c = getCanvas(w);
        D.draw(c.getContext('2d'), m + qx / Q, m + qy / Q, dq, fq, this.rgb, { ang: 0, ox: 0, oy: 0 });
        if (this.sc.size >= 160 || this.scpx > 3e6) { freeCanvases([...this.sc.values()]); this.sc.clear(); this.scpx = 0; }
        e = { c, m }; this.sc.set(k, e); this.scpx += w * w;
      }
      return { c: e.c, dx: ix - e.m, dy: iy - e.m };
    }
    pooled(d, f, x, y) {
      const D = this.def, dq = d < 12 ? Math.round(d) : Math.round(d / 2) * 2, fq = Math.round(f * 12) / 12;
      const ab = this.angDep ? ((Math.round((this.st.ang || 0) / (TAU / NA)) % NA) + NA) % NA : 0, v = (Math.random() * NV) | 0;
      const k = this.o.key + '|' + this.o.color + '|' + dq + '|' + fq + '|' + ab + '|' + v;
      let e = POOL.get(k);
      if (e) this.hit++;
      else {
        this.miss++;
        const w = stampSize(dq, D.margin), m = w / 2, c = getCanvas(w);
        D.draw(c.getContext('2d'), m, m, dq, fq, this.rgb, { ang: ab * TAU / NA, ox: 0, oy: 0 });
        if (POOL.size >= 400 || POOLPX > 6e6) { freeCanvases([...POOL.values()]); POOL.clear(); POOLPX = 0; }
        e = { c, m }; POOL.set(k, e); POOLPX += w * w;
      }
      return { c: e.c, dx: Math.round(x) - e.m, dy: Math.round(y) - e.m };
    }
    /* Punta adelantada: unos sellos más allá del último punto real, en una capa aparte que se borra en cada movimiento.
       Solo sirve para que la tinta se vea pegada a la punta del lápiz; lo que queda dibujado es siempre lo real. */
    ghost(ctx, x1, y1, p) {
      if (!this.started || !(this.same || this.pool) || this.def.grain || this.def.smudge || this.o.regionMode === 'adv') return null;
      const dx = x1 - this.lx, dy = y1 - this.ly, dist = Math.hypot(dx, dy); if (dist < 1) return null;
      const D = this.def; let s = this.carry, n = 0, bb = null;
      ctx.globalAlpha = this.alpha; ctx.globalCompositeOperation = 'source-over';
      while (s <= dist && n < 16) {
        const t = s / dist, pp = this.lp + (p - this.lp) * t, pq = Math.round(pp * 16) / 16, d = this.diam(pq);
        const f = Math.min(1, D.flow * (D.pFlow ? 0.35 + 0.65 * pq : 1)), x = this.lx + dx * t, y = this.ly + dy * t;
        const cs = this.same ? this.cached(d, f, x, y) : this.pooled(d, f, x, y);
        ctx.drawImage(cs.c, cs.dx, cs.dy);
        const w = cs.c.width;
        if (!bb) bb = { x0: cs.dx, y0: cs.dy, x1: cs.dx + w, y1: cs.dy + w };
        else { if (cs.dx < bb.x0) bb.x0 = cs.dx; if (cs.dy < bb.y0) bb.y0 = cs.dy; if (cs.dx + w > bb.x1) bb.x1 = cs.dx + w; if (cs.dy + w > bb.y1) bb.y1 = cs.dy + w; }
        s += Math.max(this.minStep, this.diam(pp) * D.spacing) * this.stepMul; n++;
      }
      ctx.globalAlpha = 1;
      const mk = this.mask;
      if (bb && mk) { // la punta también respeta la zona de color
        const sx = Math.max(0, bb.x0), sy = Math.max(0, bb.y0), ex = Math.min(mk.width, bb.x1), ey = Math.min(mk.height, bb.y1);
        if (ex > sx && ey > sy) {
          ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, ex - sx, ey - sy); ctx.clip();
          ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(mk, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy); ctx.restore();
        } else { ctx.clearRect(bb.x0, bb.y0, bb.x1 - bb.x0, bb.y1 - bb.y0); }
      }
      return bb;
    }
    release() { freeCanvases([...this.sc.values()]); this.sc.clear(); this.scpx = 0; }
    // recorta lo pintado a la zona de color de una sola vez (la máscara es de todo o nada, así que repetirlo no daña nada)
    flush() {
      const dr = this.dirty; if (!dr) return; this.dirty = null;
      const mk = this.mask; if (!mk) return;
      const sx = Math.max(0, dr.x0), sy = Math.max(0, dr.y0), ex = Math.min(mk.width, dr.x1), ey = Math.min(mk.height, dr.y1);
      if (ex <= sx || ey <= sy) return;
      const t = this.t;
      t.save(); t.beginPath(); t.rect(sx, sy, ex - sx, ey - sy); t.clip();
      t.globalAlpha = 1; t.globalCompositeOperation = 'destination-in';
      t.drawImage(mk, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
      t.restore();
    }
    note(x0, y0, w, h) {
      const b = this.bb;
      if (!b) this.bb = { x0, y0, x1: x0 + w, y1: y0 + h };
      else { if (x0 < b.x0) b.x0 = x0; if (y0 < b.y0) b.y0 = y0; if (x0 + w > b.x1) b.x1 = x0 + w; if (y0 + h > b.y1) b.y1 = y0 + h; }
    }
    diam(p) { return Math.max(1, this.size * this.def.sizeMul * (this.def.pSize ? 0.3 + 0.7 * p : 1)); }
    begin(x, y, p) {
      this.started = true; this.lx = x; this.ly = y; this.lp = p; this.carry = 0;
      this.st.ox = 0; this.st.oy = 0;
      if (this.def.begin) this.def.begin(this.st, this.diam(p));
      if (this.def.smudge) this.initSmudge(x, y, p);
      else this.stamp(x, y, p);
      this.carry = this.diam(p) * this.def.spacing;
      this.flush();
    }
    move(x, y, p) {
      if (!this.started) return this.begin(x, y, p);
      const dx = x - this.lx, dy = y - this.ly, dist = Math.hypot(dx, dy);
      if (dist < 0.05) return;
      this.st.ang = Math.atan2(dy, dx);
      // un salto muy largo entre dos eventos (tablet atascada) no puede costar cientos de sellos de golpe
      const g = Math.max(1, dist / (220 * Math.max(this.minStep, this.diam(this.lp) * this.def.spacing) * this.stepMul));
      let s = this.carry;
      while (s <= dist) {
        const t = s / dist, pp = this.lp + (p - this.lp) * t;
        this.stamp(this.lx + dx * t, this.ly + dy * t, pp);
        s += Math.max(this.minStep, this.diam(pp) * this.def.spacing) * this.stepMul * g;
      }
      this.carry = s - dist; this.lx = x; this.ly = y; this.lp = p;
      this.flush();
    }
    stamp(x, y, p) {
      const D = this.def;
      if (D.smudge) return this.smudgeStamp(x, y, this.diam(p));
      // con el Apple Pencil la presión cambia sin parar: si cada sello tuviera su tamaño exacto, nunca se repetirían y no habría sellos guardados.
      // Se reparte en escalones de 1/16 (apenas se nota) y así casi todos los sellos se reutilizan.
      if (this.same || this.pool) p = Math.round(p * 16) / 16;
      const d = this.diam(p);
      const f = Math.min(1, D.flow * (D.pFlow ? 0.35 + 0.65 * p : 1));
      const m = Math.ceil(d * D.margin) + 4, w = m * 2, x0 = Math.floor(x - m), y0 = Math.floor(y - m);
      // si casi nunca se repite el mismo sello (la presión cambia sin parar), guardar sellos sale más caro que dibujarlos
      if ((this.same || this.pool) && this.hit + this.miss > 240 && this.miss > (this.hit + this.miss) * 0.75) { this.same = false; this.pool = false; }
      const cs = this.same ? this.cached(d, f, x, y) : (this.pool ? this.pooled(d, f, x, y) : null);
      if (cs && !D.grain && this.o.regionMode !== 'adv') {
        // vía rápida: un solo dibujo por sello; el recorte a la zona se hace después, una vez por movimiento
        const px = cs.dx, py = cs.dy, t = this.t, cw = cs.c.width;
        t.globalAlpha = this.alpha; t.globalCompositeOperation = this.op;
        t.drawImage(cs.c, px, py);
        t.globalAlpha = 1; t.globalCompositeOperation = 'source-over';
        const bx0 = px - 1, by0 = py - 1, bx1 = px + cw + 1, by1 = py + cw + 1;
        this.note(bx0, by0, bx1 - bx0, by1 - by0);
        const dr = this.dirty;
        if (!dr) this.dirty = { x0: bx0, y0: by0, x1: bx1, y1: by1 };
        else { if (bx0 < dr.x0) dr.x0 = bx0; if (by0 < dr.y0) dr.y0 = by0; if (bx1 > dr.x1) dr.x1 = bx1; if (by1 > dr.y1) dr.y1 = by1; }
        return;
      }
      ensureScratch(w, w);
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.globalCompositeOperation = 'source-over'; sctx.globalAlpha = 1;
      sctx.clearRect(0, 0, w, w);
      this.st.ox = x0; this.st.oy = y0;
      if (cs) sctx.drawImage(cs.c, cs.dx - x0, cs.dy - y0); else D.draw(sctx, x - x0, y - y0, d, f, this.rgb, this.st);
      if (D.grain) {
        sctx.globalCompositeOperation = 'destination-in';
        sctx.setTransform(1, 0, 0, 1, -x0, -y0);
        sctx.fillStyle = tile(D.grain);
        sctx.fillRect(x0, y0, w, w);
        if (TEX[D.grain]) { sctx.globalCompositeOperation = 'source-atop'; sctx.fillStyle = texTiles(D.grain).tint; sctx.fillRect(x0, y0, w, w); }
        sctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      // con recorte por zona automático, se recorta una sola vez por movimiento (flush) en vez de en cada sello
      if (this.mask && this.o.regionMode !== 'adv') {
        const dr = this.dirty, ex = x0 + w, ey = y0 + w;
        if (!dr) this.dirty = { x0, y0, x1: ex, y1: ey };
        else { if (x0 < dr.x0) dr.x0 = x0; if (y0 < dr.y0) dr.y0 = y0; if (ex > dr.x1) dr.x1 = ex; if (ey > dr.y1) dr.y1 = ey; }
      } else this.clipTo(x, y, x0, y0, w, w);
      this.note(x0, y0, w, w);
      const t = this.t;
      t.globalAlpha = this.alpha; t.globalCompositeOperation = this.op;
      t.drawImage(scratch, 0, 0, w, w, x0, y0, w, w);
      t.globalAlpha = 1; t.globalCompositeOperation = 'source-over';
    }
    clipTo(x, y, x0, y0, w, h) {
      const o = this.o;
      if (this.mask) {
        sctx.globalCompositeOperation = 'destination-in';
        // recorte manual del origen para evitar problemas fuera de límites
        const sx = Math.max(0, x0), sy = Math.max(0, y0), ex = Math.min(this.mask.width, x0 + w), ey = Math.min(this.mask.height, y0 + h);
        if (ex > sx && ey > sy) {
          // destination-in borra todo lo que no cubra la fuente: pintamos máscara completa en cuadro vacío
          const tmpAlpha = sctx.globalAlpha;
          sctx.drawImage(this.mask, sx, sy, ex - sx, ey - sy, sx - x0, sy - y0, ex - sx, ey - sy);
          sctx.globalAlpha = tmpAlpha;
        } else { sctx.clearRect(0, 0, w, h); }
        sctx.globalCompositeOperation = 'source-over';
      } else if (o.regionMode === 'adv' && o.reg) {
        const lab = Regions.labelAt(o.reg, x, y);
        if (!lab) { sctx.clearRect(0, 0, w, h); return; }
        Regions.maskCrop(o.reg, lab, x0, y0, w, h, cropC);
        sctx.globalCompositeOperation = 'destination-in';
        sctx.drawImage(cropC, 0, 0, w, h, 0, 0, w, h);
        sctx.globalCompositeOperation = 'source-over';
      }
    }
    /* ---- difuminar ---- */
    initSmudge(x, y, p) {
      const d = this.diam(p), s = Math.ceil(d) + 8;
      this.sm = { s, buf: document.createElement('canvas') };
      this.sm.buf.width = this.sm.buf.height = s;
      const b = this.sm.buf.getContext('2d');
      b.drawImage(this.t.canvas, Math.round(x - s / 2), Math.round(y - s / 2), s, s, 0, 0, s, s);
      if (snap.width < s) { snap.width = snap.height = s; }
    }
    smudgeStamp(x, y, d) {
      const sm = this.sm; if (!sm) return;
      const s = sm.s, x0 = Math.round(x - s / 2), y0 = Math.round(y - s / 2);
      ensureScratch(s, s);
      snapCtx.setTransform(1, 0, 0, 1, 0, 0); snapCtx.clearRect(0, 0, s, s);
      snapCtx.drawImage(this.t.canvas, x0, y0, s, s, 0, 0, s, s);
      sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.globalCompositeOperation = 'source-over'; sctx.globalAlpha = 1;
      sctx.clearRect(0, 0, s, s);
      sctx.drawImage(sm.buf, 0, 0);
      sctx.globalCompositeOperation = 'destination-in';
      const g = sctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, d / 2);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g; sctx.fillRect(0, 0, s, s);
      this.clipTo(x, y, x0, y0, s, s);
      this.note(x0, y0, s, s);
      const t = this.t; t.globalAlpha = Math.min(1, (this.def.smudgeAmt || 0.55) * this.alpha + 0.1); t.globalCompositeOperation = 'source-over';
      t.drawImage(scratch, 0, 0, s, s, x0, y0, s, s);
      t.globalAlpha = 1;
      const b = sm.buf.getContext('2d'); b.globalAlpha = this.def.smudgePick || 0.4; b.drawImage(snap, 0, 0, s, s, 0, 0, s, s); b.globalAlpha = 1;
    }
  }

  /* ================= Relleno (cubo) ================= */
  const fillMaskC = document.createElement('canvas');
  const fillTmpC = document.createElement('canvas');
  function fillRegion(target, reg, label, color, opacity, volume, onBox) {
    const bb = Regions.maskCanvas(reg, label, fillMaskC);
    if (bb.x1 < bb.x0) return;
    if (onBox) onBox({ x0: bb.x0, y0: bb.y0, x1: bb.x1 + 1, y1: bb.y1 + 1 });
    if (fillTmpC.width !== reg.W) { fillTmpC.width = reg.W; fillTmpC.height = reg.H; }
    const c = fillTmpC.getContext('2d');
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.clearRect(0, 0, reg.W, reg.H);
    c.drawImage(fillMaskC, 0, 0);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, reg.W, reg.H);
    if (volume) {
      c.globalCompositeOperation = 'source-atop';
      const g = c.createLinearGradient(0, bb.y0, 0, bb.y1 + 1);
      g.addColorStop(0, 'rgba(255,255,255,0.20)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.20)');
      c.fillStyle = g; c.fillRect(bb.x0, bb.y0, bb.x1 - bb.x0 + 1, bb.y1 - bb.y0 + 1);
      const cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2, rr = Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0) * 0.62 + 1;
      const rg = c.createRadialGradient(cx, cy, rr * 0.35, cx, cy, rr);
      rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.16)');
      c.fillStyle = rg; c.fillRect(bb.x0, bb.y0, bb.x1 - bb.x0 + 1, bb.y1 - bb.y0 + 1);
    }
    c.globalCompositeOperation = 'source-over';
    target.globalAlpha = opacity; target.globalCompositeOperation = 'source-over';
    target.drawImage(fillTmpC, 0, 0);
    target.globalAlpha = 1;
  }

  /* ================= Vista previa de pincel ================= */
  function smudgeBg(tc, key, color, w, h) {
    if (!DEFS[key] || !DEFS[key].smudge) return;
    const rgb = hexToRgb(color);
    tc.fillStyle = rgba(rgb, 1); tc.fillRect(0, 0, w, h / 2);
    tc.fillStyle = rgba(shade(hueRot(rgb, 48), 0.2), 1); tc.fillRect(0, h / 2, w, h / 2);
  }
  function preview(canvas, key, color, size) {
    const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    const tc = tmp.getContext('2d'); smudgeBg(tc, key, color, w, h);
    const s = new Stroke({ key, color, size, target: tc, alpha: 1 });
    const n = 60;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = 12 + t * (w - 24), y = h / 2 + Math.sin(t * Math.PI * 2) * h * 0.18;
      const p = 0.35 + 0.65 * Math.sin(t * Math.PI);
      i ? s.move(x, y, p) : s.begin(x, y, p);
    }
    ctx.drawImage(tmp, 0, 0);
  }

  // Icono pequeño del pincel: un trazo corto en diagonal.
  function tip(canvas, key, color, size) {
    const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    smudgeBg(tmp.getContext('2d'), key, color, w, h);
    const s = new Stroke({ key, color, size, target: tmp.getContext('2d'), alpha: 1 });
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = w * 0.2 + t * w * 0.6, y = h * 0.72 - t * h * 0.44, p = 0.45 + 0.55 * Math.sin(t * Math.PI);
      i ? s.move(x, y, p) : s.begin(x, y, p);
    }
    ctx.drawImage(tmp, 0, 0);
  }

  window.Regions = Regions;
  window.Brushes = { DEFS, LIST, Stroke, fillRegion, preview, tip, hexToRgb };
})();
