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

  const DEFS = {
    pencil: {
      name: 'Lápiz de color', cat: 'dibujo', sizeMul: 0.55, spacing: 0.07, flow: 0.95, grain: 'pencil', pSize: true, pFlow: true, margin: 0.6,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.82, rgb, f); }
    },
    marker: {
      name: 'Rotulador', cat: 'dibujo', sizeMul: 0.8, spacing: 0.06, flow: 1, pSize: false, margin: 0.6,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.93, rgb, f); }
    },
    charcoal: {
      name: 'Carbón de vid', cat: 'dibujo', sizeMul: 1, spacing: 0.08, flow: 0.8, grain: 'charcoal', pSize: true, pFlow: true, margin: 0.7,
      draw(c, x, y, d, f, rgb) { const j = d * 0.12; soft(c, x + (Math.random() - 0.5) * j, y + (Math.random() - 0.5) * j, d / 2, 0.4, rgb, f); }
    },
    brush: {
      name: 'Pincel', cat: 'pintura', sizeMul: 1, spacing: 0.06, flow: 0.9, pSize: true, pFlow: false, margin: 0.6,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0.72, rgb, f); }
    },
    oil: {
      name: 'Óleo', cat: 'pintura', sizeMul: 1.1, spacing: 0.1, flow: 0.95, pSize: true, margin: 0.75,
      begin(st, d) {
        const n = Math.max(7, Math.min(26, Math.round(d / 3.2))); st.bristles = [];
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * d * 0.42;
          st.bristles.push({ ox: Math.cos(a) * r, oy: Math.sin(a) * r, r: d * (0.07 + Math.random() * 0.05), l: (Math.random() - 0.5) * 0.42 });
        }
      },
      draw(c, x, y, d, f, rgb, st) {
        soft(c, x, y, d * 0.4, 0.9, rgb, f * 0.4);
        (st.bristles || []).forEach((b) => { c.fillStyle = rgba(shade(rgb, b.l), f); c.beginPath(); c.arc(x + b.ox, y + b.oy, b.r, 0, 6.2832); c.fill(); });
      }
    },
    watercolor: {
      name: 'Acuarela', cat: 'pintura', sizeMul: 1.5, spacing: 0.1, flow: 0.2, grain: 'paper', pSize: true, pFlow: true, margin: 0.7,
      draw(c, x, y, d, f, rgb) {
        const g = c.createRadialGradient(x, y, 0, x, y, d / 2);
        g.addColorStop(0, rgba(rgb, f * 0.6)); g.addColorStop(0.75, rgba(rgb, f * 0.95)); g.addColorStop(1, rgba(rgb, 0));
        c.fillStyle = g; c.beginPath(); c.arc(x, y, d / 2, 0, 6.2832); c.fill();
      }
    },
    airbrush: {
      name: 'Aerógrafo', cat: 'pintura', sizeMul: 1.7, spacing: 0.05, flow: 0.1, pSize: true, pFlow: true, margin: 0.55,
      draw(c, x, y, d, f, rgb) { soft(c, x, y, d / 2, 0, rgb, f); }
    },
    sand: {
      name: 'Arena', cat: 'texturas', sizeMul: 1.3, spacing: 0.18, flow: 1, pSize: true, margin: 0.65,
      draw(c, x, y, d, f, rgb) {
        const n = Math.min(140, Math.floor(d * d / 85) + 6), k = Math.max(0.6, d / 70);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * d / 2;
          c.fillStyle = rgba(shade(rgb, (Math.random() - 0.5) * 0.3), f * (0.55 + Math.random() * 0.45));
          c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, (0.5 + Math.random() * 1.3) * k, 0, 6.2832); c.fill();
        }
      }
    },
    fur: {
      name: 'Pelaje', cat: 'texturas', sizeMul: 1.2, spacing: 0.16, flow: 0.9, pSize: true, margin: 1.0,
      draw(c, x, y, d, f, rgb, st) {
        const n = Math.max(6, Math.floor(d * 0.55)), base = st.ang || 0;
        c.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const a = base + (Math.random() - 0.5) * 1.5, off = (Math.random() - 0.5) * d * 0.6;
          const sx = x + Math.cos(base + 1.57) * off, sy = y + Math.sin(base + 1.57) * off;
          const len = d * (0.3 + Math.random() * 0.6);
          c.strokeStyle = rgba(shade(rgb, (Math.random() - 0.5) * 0.35), f * (0.5 + Math.random() * 0.5));
          c.lineWidth = Math.max(0.6, Math.min(1.8, d / 28)) * (0.6 + Math.random() * 0.8);
          c.beginPath(); c.moveTo(sx, sy);
          c.quadraticCurveTo(sx + Math.cos(a + 0.4) * len * 0.55, sy + Math.sin(a + 0.4) * len * 0.55, sx + Math.cos(a) * len, sy + Math.sin(a) * len);
          c.stroke();
        }
      }
    },
    neon: {
      name: 'Neón', cat: 'efectos', sizeMul: 0.9, spacing: 0.07, flow: 0.8, pSize: true, margin: 1.4,
      draw(c, x, y, d, f, rgb) {
        const R = d * 0.9, g = c.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, rgba([255, 255, 255], f)); g.addColorStop(0.22, rgba(shade(rgb, 0.35), f * 0.95));
        g.addColorStop(0.55, rgba(rgb, f * 0.35)); g.addColorStop(1, rgba(rgb, 0));
        c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 6.2832); c.fill();
      }
    },
    stars: {
      name: 'Estrellas', cat: 'efectos', sizeMul: 1.4, spacing: 0.45, flow: 1, pSize: true, margin: 0.9,
      draw(c, x, y, d, f, rgb) {
        const k = 1 + Math.floor(Math.random() * 2);
        for (let i = 0; i < k; i++) {
          const a = Math.random() * 6.283, r = Math.random() * d * 0.5;
          c.fillStyle = rgba(shade(rgb, (Math.random() - 0.4) * 0.5), f);
          star5(c, x + Math.cos(a) * r, y + Math.sin(a) * r, d * (0.1 + Math.random() * 0.17), Math.random() * 1.2);
        }
      }
    },
    smudge: {
      name: 'Difuminar', cat: 'mezcla', sizeMul: 1.2, spacing: 0.08, flow: 1, pSize: true, margin: 0.6, smudge: true,
      draw() {}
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
    }
    note(x0, y0, w, h) {
      const b = this.bb;
      if (!b) this.bb = { x0, y0, x1: x0 + w, y1: y0 + h };
      else { if (x0 < b.x0) b.x0 = x0; if (y0 < b.y0) b.y0 = y0; if (x0 + w > b.x1) b.x1 = x0 + w; if (y0 + h > b.y1) b.y1 = y0 + h; }
    }
    diam(p) { return Math.max(1, this.size * this.def.sizeMul * (this.def.pSize ? 0.3 + 0.7 * p : 1)); }
    begin(x, y, p) {
      this.started = true; this.lx = x; this.ly = y; this.lp = p; this.carry = 0;
      if (this.def.begin) this.def.begin(this.st, this.diam(p));
      if (this.def.smudge) this.initSmudge(x, y, p);
      else this.stamp(x, y, p);
      this.carry = this.diam(p) * this.def.spacing;
    }
    move(x, y, p) {
      if (!this.started) return this.begin(x, y, p);
      const dx = x - this.lx, dy = y - this.ly, dist = Math.hypot(dx, dy);
      if (dist < 0.05) return;
      this.st.ang = Math.atan2(dy, dx);
      let s = this.carry;
      while (s <= dist) {
        const t = s / dist, pp = this.lp + (p - this.lp) * t;
        this.stamp(this.lx + dx * t, this.ly + dy * t, pp);
        s += Math.max(0.7, this.diam(pp) * this.def.spacing);
      }
      this.carry = s - dist; this.lx = x; this.ly = y; this.lp = p;
    }
    stamp(x, y, p) {
      const D = this.def, d = this.diam(p);
      if (D.smudge) return this.smudgeStamp(x, y, d);
      const f = Math.min(1, D.flow * (D.pFlow ? 0.35 + 0.65 * p : 1));
      const m = Math.ceil(d * D.margin) + 4, w = m * 2, x0 = Math.floor(x - m), y0 = Math.floor(y - m);
      ensureScratch(w, w);
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.globalCompositeOperation = 'source-over'; sctx.globalAlpha = 1;
      sctx.clearRect(0, 0, w, w);
      D.draw(sctx, x - x0, y - y0, d, f, this.rgb, this.st);
      if (D.grain) {
        sctx.globalCompositeOperation = 'destination-in';
        sctx.setTransform(1, 0, 0, 1, -x0, -y0);
        sctx.fillStyle = tile(D.grain);
        sctx.fillRect(x0, y0, w, w);
        sctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      this.clipTo(x, y, x0, y0, w, w);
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
      const t = this.t; t.globalAlpha = Math.min(1, 0.55 * this.alpha + 0.1); t.globalCompositeOperation = 'source-over';
      t.drawImage(scratch, 0, 0, s, s, x0, y0, s, s);
      t.globalAlpha = 1;
      const b = sm.buf.getContext('2d'); b.globalAlpha = 0.4; b.drawImage(snap, 0, 0, s, s, 0, 0, s, s); b.globalAlpha = 1;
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
  function preview(canvas, key, color, size) {
    const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    const tc = tmp.getContext('2d');
    const s = new Stroke({ key, color, size, target: tc, alpha: 1 });
    const n = 60;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = 12 + t * (w - 24), y = h / 2 + Math.sin(t * Math.PI * 2) * h * 0.18;
      const p = 0.35 + 0.65 * Math.sin(t * Math.PI);
      i ? s.move(x, y, p) : s.begin(x, y, p);
    }
    ctx.drawImage(tmp, 0, 0);
  }

  window.Regions = Regions;
  window.Brushes = { DEFS, LIST, Stroke, fillRegion, preview, hexToRgb };
})();
