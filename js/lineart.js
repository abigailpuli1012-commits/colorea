/* Colorea · generadores de dibujos de líneas y conversión de imágenes */
(function () {
  'use strict';
  const DW = 1280, DH = 900;
  const LW = 3.4;

  function mulberry(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeRnd(seed) {
    const u = mulberry(seed);
    return {
      u,
      f: (a, b) => a + u() * (b - a),
      i: (a, b) => Math.floor(a + u() * (b - a + 1)),
      pick: (arr) => arr[Math.floor(u() * arr.length)],
      chance: (p) => u() < p
    };
  }

  function setup(ctx) {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = LW;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
  }
  function fs(ctx) { ctx.fill(); ctx.stroke(); }
  function circle(ctx, x, y, r, stroke = true) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (stroke) fs(ctx); else ctx.fill();
  }
  function P(cx, cy, a, r) { return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }

  /* ---------- Mandala ---------- */
  function petal(ctx, r0, r1, w) {
    const d = r1 - r0;
    ctx.beginPath();
    ctx.moveTo(r0, 0);
    ctx.bezierCurveTo(r0 + d * 0.3, -w, r0 + d * 0.8, -w * 0.8, r1, 0);
    ctx.bezierCurveTo(r0 + d * 0.8, w * 0.8, r0 + d * 0.3, w, r0, 0);
    fs(ctx);
  }

  /* lv: 1 = fácil (pocas capas grandes), 2 = media, 3 = difícil (muchas capas finas y detalle) */
  function mandala(ctx, r, lv) {
    lv = lv || 2;
    const cx = DW / 2, cy = DH / 2;
    const n = lv === 1 ? r.pick([6, 8, 8]) : lv === 3 ? r.pick([16, 20, 24, 24]) : r.pick([8, 10, 12, 12, 16]);
    const step = (Math.PI * 2) / n;
    let R = 425;
    if (lv === 1) ctx.lineWidth = 4.6; else if (lv === 3) ctx.lineWidth = 2.6;
    const minR = lv === 1 ? 190 : lv === 3 ? 80 : 120;
    const thMin = lv === 1 ? 85 : lv === 3 ? 26 : 52, thMax = lv === 1 ? 125 : lv === 3 ? 50 : 96;
    // borde exterior
    circle(ctx, cx, cy, R + 16);
    if (lv !== 1) circle(ctx, cx, cy, R + 4);
    const types = lv === 1 ? ['petal', 'scallop', 'dots', 'tri', 'ring'] : ['petal', 'scallop', 'dots', 'tri', 'leaf', 'ring'];
    let last = '';
    let rad = R;
    while (rad > minR) {
      let t; do { t = r.pick(types); } while (t === last);
      last = t;
      const th = Math.min(rad - (minR - 20), r.f(thMin, thMax));
      const r1 = rad, r0 = rad - th, mid = (r0 + r1) / 2;
      const s = Math.sin(Math.PI / n);
      ctx.save(); ctx.translate(cx, cy);
      if (t === 'petal' || t === 'leaf') {
        const wide = t === 'leaf' ? 1.1 : 0.78;
        for (let j = 0; j < n; j++) {
          ctx.save(); ctx.rotate(j * step);
          petal(ctx, r0, r1, Math.max(14, mid * s * wide));
          if (lv !== 1) petal(ctx, r0 + th * 0.2, r1 - th * 0.2, Math.max(7, mid * s * wide * 0.42));
          if (lv === 3) petal(ctx, r0 + th * 0.4, r1 - th * 0.4, Math.max(4, mid * s * wide * 0.16));
          if (t === 'leaf') { ctx.beginPath(); ctx.moveTo(r0 + th * 0.2, 0); ctx.lineTo(r1 - th * 0.22, 0); ctx.stroke(); }
          ctx.restore();
        }
      } else if (t === 'scallop') {
        const rr = Math.max(10, mid * s * 0.98);
        const cr = Math.max(rr * 0.5, Math.min(mid, r1 - rr)); // que no se salga del dibujo
        for (let j = 0; j < n; j++) {
          const [x, y] = P(0, 0, j * step, cr);
          circle(ctx, x, y, rr);
          if (lv !== 1) circle(ctx, x, y, rr * 0.45);
          if (lv === 3) circle(ctx, x, y, rr * 0.18);
        }
      } else if (t === 'dots') {
        circle(ctx, 0, 0, r1);
        circle(ctx, 0, 0, r0);
        const rr = Math.max(9, Math.min(th * 0.34, mid * s * 0.7));
        for (let j = 0; j < n; j++) {
          const [x, y] = P(0, 0, (j + 0.5) * step, mid);
          circle(ctx, x, y, rr);
          if (lv !== 1) circle(ctx, x, y, rr * 0.4);
          if (lv === 3) circle(ctx, x, y, rr * 0.15);
        }
      } else if (t === 'tri') {
        for (let j = 0; j < n; j++) {
          const a = j * step;
          const A = P(0, 0, a - step * 0.5, r0), B = P(0, 0, a + step * 0.5, r0), C = P(0, 0, a, r1);
          ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.closePath(); fs(ctx);
          const A2 = P(0, 0, a - step * 0.2, r0 + th * 0.18), B2 = P(0, 0, a + step * 0.2, r0 + th * 0.18), C2 = P(0, 0, a, r1 - th * 0.28);
          if (lv !== 1) { ctx.beginPath(); ctx.moveTo(A2[0], A2[1]); ctx.lineTo(B2[0], B2[1]); ctx.lineTo(C2[0], C2[1]); ctx.closePath(); fs(ctx); }
          if (lv === 3) {
            const [dx, dy] = P(0, 0, a + step * 0.5, r0 + th * 0.35);
            circle(ctx, dx, dy, Math.max(3, th * 0.1));
          }
        }
      } else { // ring
        circle(ctx, 0, 0, r1);
        circle(ctx, 0, 0, r0);
        if (lv !== 1) {
          circle(ctx, 0, 0, (r0 + r1) / 2 + th * 0.18, true);
          circle(ctx, 0, 0, (r0 + r1) / 2 - th * 0.18, true);
        }
        if (lv === 3) {
          const m = n * 2;
          for (let j = 0; j < m; j++) {
            const a = (j / m) * Math.PI * 2, A = P(0, 0, a, r0), B = P(0, 0, a, r1);
            ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
          }
        }
      }
      ctx.restore();
      rad = r0 - 6;
    }
    // centro
    ctx.save(); ctx.translate(cx, cy);
    circle(ctx, 0, 0, rad + 8);
    for (let j = 0; j < n; j++) {
      ctx.save(); ctx.rotate(j * step);
      petal(ctx, 16, rad - 6, Math.max(lv === 3 ? 6 : 12, rad * s0(n) * 0.8));
      if (lv === 3) petal(ctx, 30, rad - 20, Math.max(3, rad * s0(n) * 0.3));
      ctx.restore();
    }
    circle(ctx, 0, 0, 34);
    if (lv !== 1) circle(ctx, 0, 0, 16);
    ctx.restore();
  }
  function s0(n) { return Math.sin(Math.PI / n); }

  /* ---------- Jardín ---------- */
  function leaf(ctx, x, y, len, ang) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -len * 0.3, len, 0);
    ctx.quadraticCurveTo(len * 0.5, len * 0.3, 0, 0); fs(ctx);
    ctx.beginPath(); ctx.moveTo(len * 0.06, 0); ctx.lineTo(len * 0.8, 0); ctx.stroke();
    ctx.restore();
  }
  function flowerDaisy(ctx, x, y, s, r) {
    const n = r.i(9, 13);
    for (let i = 0; i < n; i++) {
      ctx.save(); ctx.translate(x, y); ctx.rotate((i / n) * Math.PI * 2);
      ctx.beginPath(); ctx.ellipse(s * 0.72, 0, s * 0.42, s * 0.2, 0, 0, Math.PI * 2); fs(ctx);
      ctx.beginPath(); ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.95, 0); ctx.stroke();
      ctx.restore();
    }
    circle(ctx, x, y, s * 0.36);
    circle(ctx, x, y, s * 0.18);
  }
  function flowerTulip(ctx, x, y, s) {
    [-1, 1].forEach((m) => {
      ctx.beginPath();
      ctx.moveTo(x + m * s * 0.15, y + s * 0.55);
      ctx.bezierCurveTo(x + m * s * 0.85, y + s * 0.3, x + m * s * 0.9, y - s * 0.5, x + m * s * 0.45, y - s * 0.85);
      ctx.bezierCurveTo(x + m * s * 0.3, y - s * 0.4, x + m * s * 0.1, y - s * 0.1, x + m * s * 0.15, y + s * 0.55);
      fs(ctx);
    });
    ctx.beginPath();
    ctx.moveTo(x, y - s * 1.05);
    ctx.bezierCurveTo(x + s * 0.6, y - s * 0.6, x + s * 0.5, y + s * 0.35, x, y + s * 0.6);
    ctx.bezierCurveTo(x - s * 0.5, y + s * 0.35, x - s * 0.6, y - s * 0.6, x, y - s * 1.05);
    fs(ctx);
    ctx.beginPath(); ctx.moveTo(x, y - s * 0.85); ctx.quadraticCurveTo(x + s * 0.1, y - s * 0.2, x, y + s * 0.4); ctx.stroke();
  }
  function flowerRound(ctx, x, y, s, r) {
    const n1 = r.i(6, 8);
    for (let i = 0; i < n1; i++) { const [px, py] = P(x, y, (i / n1) * Math.PI * 2, s * 0.62); circle(ctx, px, py, s * 0.4); }
    const n2 = r.i(5, 6);
    for (let i = 0; i < n2; i++) { const [px, py] = P(x, y, (i / n2) * Math.PI * 2 + 0.4, s * 0.34); circle(ctx, px, py, s * 0.3); }
    circle(ctx, x, y, s * 0.24);
    circle(ctx, x, y, s * 0.1);
  }
  function butterfly(ctx, x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    [-1, 1].forEach((m) => {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.05);
      ctx.bezierCurveTo(m * s * 0.9, -s * 1.1, m * s * 1.3, -s * 0.2, m * s * 0.15, s * 0.05); fs(ctx);
      ctx.beginPath();
      ctx.moveTo(0, s * 0.05);
      ctx.bezierCurveTo(m * s * 1.0, s * 0.15, m * s * 0.9, s * 0.95, m * s * 0.05, s * 0.4); fs(ctx);
      circle(ctx, m * s * 0.62, -s * 0.38, s * 0.18);
      circle(ctx, m * s * 0.45, s * 0.35, s * 0.1);
    });
    ctx.beginPath(); ctx.ellipse(0, s * 0.1, s * 0.07, s * 0.5, 0, 0, Math.PI * 2); fs(ctx);
    ctx.beginPath(); ctx.moveTo(0, -s * 0.35); ctx.quadraticCurveTo(-s * 0.2, -s * 0.8, -s * 0.4, -s * 0.85);
    ctx.moveTo(0, -s * 0.35); ctx.quadraticCurveTo(s * 0.2, -s * 0.8, s * 0.4, -s * 0.85); ctx.stroke();
    ctx.restore();
  }
  function bez(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
    ];
  }
  function cloud(ctx, x, y, s) {
    const parts = [[0, 0, 0.5], [0.55, -0.15, 0.62], [1.2, 0, 0.5], [0.6, 0.18, 0.5]];
    ctx.lineWidth = LW * 2;
    parts.forEach(([dx, dy, rr]) => { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, rr * s * 0.6, 0, Math.PI * 2); ctx.stroke(); });
    parts.forEach(([dx, dy, rr]) => { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, rr * s * 0.6, 0, Math.PI * 2); ctx.fill(); });
    ctx.lineWidth = LW;
  }
  function sun(ctx, x, y, rr, r) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const A = P(x, y, a - 0.11, rr * 1.2), B = P(x, y, a + 0.11, rr * 1.2), C = P(x, y, a, rr * 1.8);
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(B[0], B[1]); ctx.closePath(); fs(ctx);
    }
    circle(ctx, x, y, rr * 1.2);
    circle(ctx, x, y, rr * 0.7);
  }

  function garden(ctx, r) {
    sun(ctx, r.pick([150, 1130]), 130, 44, r);
    cloud(ctx, r.f(420, 560), 120, 70);
    cloud(ctx, r.f(760, 900), 190, 60);
    const count = r.i(7, 9);
    const fl = [];
    let tries = 0;
    while (fl.length < count && tries++ < 400) {
      const s = r.f(58, 100);
      const x = r.f(110, 1170), y = r.f(300, 600);
      if (fl.every((o) => Math.hypot(o.x - x, o.y - y) > (o.s + s) * 1.05)) {
        fl.push({ x, y, s, t: r.pick(['daisy', 'tulip', 'round', 'daisy', 'round']) });
      }
    }
    fl.sort((a, b) => a.y - b.y);
    // tallos y hojas
    fl.forEach((f) => {
      const bx = Math.max(40, Math.min(1240, f.x + r.f(-90, 90)));
      const p0 = [f.x, f.y + f.s * 0.4], p3 = [bx, DH + 20];
      const p1 = [f.x + r.f(-60, 60), f.y + (DH - f.y) * 0.35], p2 = [bx + r.f(-70, 70), f.y + (DH - f.y) * 0.7];
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
      ctx.lineWidth = 13; ctx.strokeStyle = '#111'; ctx.lineCap = 'butt'; ctx.stroke();
      ctx.lineWidth = 6.6; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.lineCap = 'round'; ctx.strokeStyle = '#111'; ctx.lineWidth = LW;
      const nl = r.i(1, 2);
      for (let k = 0; k < nl; k++) {
        const t = r.f(0.35, 0.8), pt = bez(p0, p1, p2, p3, t);
        const side = r.chance(0.5) ? 1 : -1;
        leaf(ctx, pt[0], pt[1], r.f(70, 120), side > 0 ? -0.5 + r.f(-0.2, 0.2) : Math.PI + 0.5 + r.f(-0.2, 0.2));
      }
    });
    fl.forEach((f) => {
      if (f.t === 'daisy') flowerDaisy(ctx, f.x, f.y, f.s, r);
      else if (f.t === 'tulip') flowerTulip(ctx, f.x, f.y, f.s);
      else flowerRound(ctx, f.x, f.y, f.s, r);
    });
    for (let i = 0; i < 2; i++) butterfly(ctx, r.f(120, 1160), r.f(90, 280), r.f(30, 46), r.f(-0.5, 0.5));
  }

  /* ---------- Vidriera (Voronoi) ---------- */
  function clipPoly(poly, a, b, c) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c;
      if (dp <= 0) out.push(p);
      if ((dp <= 0) !== (dq <= 0)) {
        const t = dp / (dp - dq);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    return out;
  }
  function cellOf(i, pts, box) {
    let poly = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]];
    const p = pts[i];
    for (let j = 0; j < pts.length && poly.length; j++) {
      if (j === i) continue;
      const q = pts[j];
      poly = clipPoly(poly, 2 * (q[0] - p[0]), 2 * (q[1] - p[1]), q[0] * q[0] + q[1] * q[1] - p[0] * p[0] - p[1] * p[1]);
    }
    return poly;
  }
  function centroid(poly) {
    let x = 0, y = 0, a = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const c = p[0] * q[1] - q[0] * p[1];
      a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c;
    }
    if (Math.abs(a) < 1e-6) return poly[0] || [0, 0];
    return [x / (3 * a), y / (3 * a)];
  }
  function area(poly) {
    let a = 0;
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return Math.abs(a) / 2;
  }

  function stained(ctx, r) {
    const oval = r.chance(0.5);
    const box = [70, 60, 1210, 840];
    const n = r.i(26, 44);
    let pts = [];
    while (pts.length < n) {
      const x = r.f(box[0], box[2]), y = r.f(box[1], box[3]);
      if (oval) { const dx = (x - 640) / 570, dy = (y - 450) / 390; if (dx * dx + dy * dy > 1) continue; }
      pts.push([x, y]);
    }
    for (let it = 0; it < 2; it++) {
      pts = pts.map((_, i) => {
        const c = centroid(cellOf(i, pts, box));
        if (oval) { const dx = (c[0] - 640) / 570, dy = (c[1] - 450) / 390; if (dx * dx + dy * dy > 0.9) return pts[i]; }
        return c;
      });
    }
    ctx.save();
    if (oval) { ctx.beginPath(); ctx.ellipse(640, 450, 570, 390, 0, 0, Math.PI * 2); ctx.clip(); }
    const cells = pts.map((_, i) => cellOf(i, pts, box));
    cells.forEach((poly) => {
      if (poly.length < 3) return;
      ctx.beginPath(); poly.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); fs(ctx);
    });
    cells.forEach((poly) => {
      if (poly.length < 3 || area(poly) < 5200) return;
      const c = centroid(poly), k = 0.58;
      ctx.beginPath(); poly.forEach((p, i) => { const x = c[0] + (p[0] - c[0]) * k, y = c[1] + (p[1] - c[1]) * k; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.closePath(); ctx.lineWidth = LW * 0.85; fs(ctx); ctx.lineWidth = LW;
    });
    ctx.restore();
    ctx.lineWidth = LW * 2;
    ctx.beginPath();
    if (oval) ctx.ellipse(640, 450, 570, 390, 0, 0, Math.PI * 2); else ctx.roundRect ? ctx.roundRect(box[0], box[1], box[2] - box[0], box[3] - box[1], 26) : ctx.rect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    ctx.stroke(); ctx.lineWidth = LW;
  }

  /* ---------- Pueblo ---------- */
  function star4(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.closePath(); fs(ctx);
  }
  function snowCap(ctx, pts, depth, bump) {
    // pts: polilínea del borde superior (izq → der). Dibuja una capa de nieve con borde inferior ondulado.
    const low = pts.map((p) => [p[0], p[1] + depth]).reverse();
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    // borde inferior ondulado
    const samples = [];
    const m = Math.max(4, Math.round(Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]) / 26));
    for (let i = 0; i <= m; i++) {
      const t = i / m, idx = t * (low.length - 1), i0 = Math.floor(idx), i1 = Math.min(low.length - 1, i0 + 1), f = idx - i0;
      samples.push([low[i0][0] + (low[i1][0] - low[i0][0]) * f, low[i0][1] + (low[i1][1] - low[i0][1]) * f]);
    }
    ctx.lineTo(samples[0][0], samples[0][1]);
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1], b = samples[i];
      ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + bump, b[0], b[1]);
    }
    ctx.closePath(); fs(ctx);
  }
  function windowRect(ctx, x, y, w, h, kind) {
    if (kind === 'arch') {
      ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2); ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath(); fs(ctx);
    } else {
      ctx.beginPath(); ctx.rect(x, y, w, h); fs(ctx);
      ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.lineWidth = LW * 0.7; ctx.stroke(); ctx.lineWidth = LW;
    }
  }
  function house(ctx, x, base, w, h, r, front) {
    const top = base - h;
    const roof = r.pick(['gable', 'gable', 'flat', 'gable']);
    // chimenea
    if (roof === 'gable' && r.chance(0.55)) {
      const cx = x + w * r.f(0.15, 0.3), ch = 70;
      ctx.beginPath(); ctx.rect(cx, top - ch * 0.9 - w * 0.12, 20, ch); fs(ctx);
    }
    // cuerpo
    ctx.beginPath(); ctx.rect(x, top, w, h); fs(ctx);
    if (roof === 'gable') {
      const rh = Math.min(w * 0.55, 100), ov = 10;
      ctx.beginPath(); ctx.moveTo(x - ov, top + 2); ctx.lineTo(x + w / 2, top - rh); ctx.lineTo(x + w + ov, top + 2); ctx.closePath(); fs(ctx);
      snowCap(ctx, [[x - ov, top + 2], [x + w / 2, top - rh], [x + w + ov, top + 2]].reduce((acc, p, i, a) => {
        if (i === 0) acc.push(p); else { const q = a[i - 1]; for (let k = 1; k <= 4; k++) acc.push([q[0] + (p[0] - q[0]) * k / 4, q[1] + (p[1] - q[1]) * k / 4]); }
        return acc;
      }, []), 15, 9);
      // buhardilla
      if (rh > 60 && r.chance(0.7)) windowRect(ctx, x + w / 2 - 10, top - rh * 0.55, 20, 30, 'arch');
    } else {
      ctx.beginPath(); ctx.rect(x - 8, top - 16, w + 16, 20); fs(ctx);
      const pts = []; for (let k = 0; k <= 8; k++) pts.push([x - 8 + (w + 16) * k / 8, top - 16]);
      snowCap(ctx, pts, 18, 10);
    }
    // ventanas
    const cols = Math.max(1, Math.floor((w - 16) / 44)), rows = Math.max(1, Math.floor((h - (front ? 70 : 20)) / 62));
    const ww = Math.min(24, (w - 16) / cols - 14), wh = 32;
    for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) {
      const wx = x + 8 + (w - 16) * (c + 0.5) / cols - ww / 2;
      const wy = top + 18 + rr * 62;
      if (wy + wh > base - (front ? 52 : 10)) continue;
      windowRect(ctx, wx, wy, ww, wh, rr === 0 && r.chance(0.3) ? 'arch' : 'rect');
    }
    if (front && h > 110) {
      const dx = x + w * r.f(0.3, 0.55);
      windowRect(ctx, dx, base - 50, 26, 50, 'arch');
    }
  }
  function tree(ctx, x, base, s, r) {
    ctx.beginPath(); ctx.rect(x - 5, base - s * 0.6, 10, s * 0.6); fs(ctx);
    ctx.beginPath(); ctx.ellipse(x, base - s * 1.0, s * 0.38, s * 0.5, 0, 0, Math.PI * 2); fs(ctx);
    ctx.beginPath(); ctx.moveTo(x, base - s * 0.62); ctx.lineTo(x, base - s * 1.1); ctx.moveTo(x, base - s * 0.8); ctx.lineTo(x - s * 0.15, base - s * 0.95); ctx.moveTo(x, base - s * 0.92); ctx.lineTo(x + s * 0.15, base - s * 1.05); ctx.stroke();
  }
  function pine(ctx, x, base, s) {
    ctx.beginPath(); ctx.rect(x - 5, base - s * 0.2, 10, s * 0.2); fs(ctx);
    for (let k = 0; k < 3; k++) {
      const w = s * (0.5 - k * 0.1), y0 = base - s * 0.2 - k * s * 0.3, y1 = y0 - s * 0.42;
      ctx.beginPath(); ctx.moveTo(x - w, y0); ctx.lineTo(x, y1); ctx.lineTo(x + w, y0); ctx.closePath(); fs(ctx);
    }
  }
  function lamp(ctx, x, base) {
    ctx.beginPath(); ctx.rect(x - 3, base - 62, 6, 62); fs(ctx);
    ctx.beginPath(); ctx.rect(x - 9, base - 84, 18, 22); fs(ctx);
    ctx.beginPath(); ctx.moveTo(x - 11, base - 84); ctx.lineTo(x, base - 96); ctx.lineTo(x + 11, base - 84); ctx.closePath(); fs(ctx);
  }

  function town(ctx, r) {
    // cielo
    for (let i = 0; i < 6; i++) star4(ctx, r.f(80, 1200), r.f(50, 330), r.f(10, 20));
    for (let i = 0; i < 16; i++) circle(ctx, r.f(60, 1220), r.f(40, 420), r.f(4, 9));
    if (r.chance(0.6)) { circle(ctx, r.f(160, 400), r.f(110, 190), 52); circle(ctx, r.f(160, 400) + 10, 150, 0, false); }
    // fila trasera
    let x = 150;
    const baseBack = 600;
    while (x < 1130) {
      const w = r.f(90, 150), h = r.f(160, 300);
      house(ctx, x, baseBack, w, h, r, false);
      x += w + r.f(-18, 6);
    }
    // torre del reloj
    const tx = r.f(540, 700);
    ctx.beginPath(); ctx.rect(tx, baseBack - 340, 92, 340); fs(ctx);
    ctx.beginPath(); ctx.moveTo(tx - 10, baseBack - 338); ctx.lineTo(tx + 46, baseBack - 440); ctx.lineTo(tx + 102, baseBack - 338); ctx.closePath(); fs(ctx);
    snowCap(ctx, [[tx - 10, baseBack - 338], [tx + 18, baseBack - 389], [tx + 46, baseBack - 440], [tx + 74, baseBack - 389], [tx + 102, baseBack - 338]], 15, 9);
    circle(ctx, tx + 46, baseBack - 270, 24); circle(ctx, tx + 46, baseBack - 270, 17);
    ctx.beginPath(); ctx.moveTo(tx + 46, baseBack - 270); ctx.lineTo(tx + 46, baseBack - 284); ctx.moveTo(tx + 46, baseBack - 270); ctx.lineTo(tx + 56, baseBack - 266); ctx.stroke();
    windowRect(ctx, tx + 30, baseBack - 215, 32, 60, 'arch');
    // isla
    ctx.beginPath(); ctx.ellipse(640, 745, 590, 150, 0, 0, Math.PI * 2); fs(ctx);
    ctx.beginPath(); ctx.ellipse(640, 770, 520, 108, 0, 0.12, Math.PI - 0.12); ctx.stroke();
    // fila delantera
    x = 120;
    const fronts = [];
    while (x < 1100) {
      const w = r.f(100, 165), h = r.f(130, 215);
      fronts.push([x, w, h]);
      x += w + r.f(14, 60);
    }
    fronts.forEach(([fx, w, h]) => house(ctx, fx, 705, w, h, r, true));
    // árboles y farolas
    const items = [];
    for (let i = 0; i < 9; i++) items.push([r.f(110, 1170), r.f(715, 790), r.pick(['tree', 'pine', 'lamp', 'tree'])]);
    items.sort((a, b) => a[1] - b[1]);
    items.forEach(([ix, iy, k]) => {
      if (k === 'tree') tree(ctx, ix, iy, r.f(90, 140), r);
      else if (k === 'pine') pine(ctx, ix, iy, r.f(90, 140));
      else lamp(ctx, ix, iy);
    });
  }

  /* ---------- Paisaje ---------- */
  function jag(ctx, px, py, w, depth) {
    ctx.beginPath(); ctx.moveTo(px, py);
    const pts = [[px - w, py + depth], [px - w * 0.55, py + depth * 0.55], [px - w * 0.25, py + depth * 0.95], [px + w * 0.1, py + depth * 0.5], [px + w * 0.5, py + depth * 1.0], [px + w * 0.8, py + depth * 0.7], [px + w * 1.0, py + depth]];
    // ajusta al contorno de la montaña (triángulo simétrico) comparando pendiente
    pts.forEach((p) => ctx.lineTo(p[0], p[1])); ctx.closePath(); fs(ctx);
  }
  function mountains(ctx, r, base, hMin, hMax, snow) {
    const pk = []; let x = -60;
    while (x < 1340) { pk.push([x, base - r.f(hMin, hMax)]); x += r.f(220, 360); }
    ctx.beginPath(); ctx.moveTo(-60, base + 4);
    pk.forEach((p, i) => {
      if (i > 0) ctx.lineTo((pk[i - 1][0] + p[0]) / 2, base - r.f(10, 50));
      ctx.lineTo(p[0], p[1]);
    });
    ctx.lineTo(1340, base + 4); ctx.lineTo(1340, 900); ctx.lineTo(-60, 900); ctx.closePath(); fs(ctx);
    if (snow) pk.forEach((p) => {
      const d = (base - p[1]) * 0.28, w = d * 1.15;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      ctx.lineTo(p[0] - w, p[1] + d); ctx.lineTo(p[0] - w * 0.55, p[1] + d * 0.7); ctx.lineTo(p[0] - w * 0.2, p[1] + d * 1.05);
      ctx.lineTo(p[0] + w * 0.15, p[1] + d * 0.7); ctx.lineTo(p[0] + w * 0.55, p[1] + d * 1.0); ctx.lineTo(p[0] + w, p[1] + d); ctx.closePath(); fs(ctx);
    });
  }
  function landscape(ctx, r) {
    sun(ctx, r.f(200, 1080), r.f(110, 170), 46, r);
    cloud(ctx, r.f(80, 400), r.f(80, 200), 70); cloud(ctx, r.f(700, 1000), r.f(220, 300), 58);
    mountains(ctx, r, 520, 260, 400, true);
    mountains(ctx, r, 590, 140, 250, false);
    for (let i = 0; i < 14; i++) pine(ctx, r.f(0, 1280), 640 + r.f(-8, 8), r.f(60, 95));
    // lago
    ctx.beginPath(); ctx.moveTo(-10, 640);
    for (let x = 0; x <= 1290; x += 80) ctx.quadraticCurveTo(x + 40, 640 + r.f(-10, 10), x + 80, 640);
    ctx.lineTo(1290, 900); ctx.lineTo(-10, 900); ctx.closePath(); fs(ctx);
    for (let i = 0; i < 14; i++) {
      const x = r.f(80, 1100), y = r.f(670, 820), w = r.f(60, 150);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w / 4, y - 9, x + w / 2, y); ctx.quadraticCurveTo(x + w * 0.75, y + 9, x + w, y); ctx.stroke();
    }
    // barca
    const bx = r.f(450, 800), by = 730;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 120, by); ctx.lineTo(bx + 95, by + 34); ctx.lineTo(bx + 25, by + 34); ctx.closePath(); fs(ctx);
    ctx.beginPath(); ctx.moveTo(bx + 60, by); ctx.lineTo(bx + 60, by - 100); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + 64, by - 98); ctx.lineTo(bx + 112, by - 14); ctx.lineTo(bx + 64, by - 14); ctx.closePath(); fs(ctx);
    ctx.beginPath(); ctx.moveTo(bx + 56, by - 90); ctx.lineTo(bx + 18, by - 14); ctx.lineTo(bx + 56, by - 14); ctx.closePath(); fs(ctx);
    // primer plano
    pine(ctx, r.f(60, 140), 920, r.f(330, 400)); pine(ctx, r.f(1140, 1230), 925, r.f(300, 380));
    pine(ctx, r.f(200, 270), 925, r.f(200, 260));
  }

  /* ---------- API ---------- */
  const KINDS = {
    mandala1: { label: 'Mandala fácil', fn: (c, r) => mandala(c, r, 1) },
    mandala2: { label: 'Mandala media', fn: (c, r) => mandala(c, r, 2) },
    mandala3: { label: 'Mandala difícil', fn: (c, r) => mandala(c, r, 3) },
    mandala: { label: 'Mandala media', fn: (c, r) => mandala(c, r, 2) },
    garden: { label: 'Jardín', fn: garden },
    stained: { label: 'Vidrieras', fn: stained },
    town: { label: 'Pueblos', fn: town },
    landscape: { label: 'Paisajes', fn: landscape }
  };
  const ORDER = ['mandala1', 'mandala2', 'mandala3', 'garden', 'stained', 'town', 'landscape'];

  function generate(kind, seed, w) {
    const k = KINDS[kind] || KINDS.mandala;
    const s = w ? w / DW : 1;
    const c = document.createElement('canvas');
    c.width = Math.round(DW * s); c.height = Math.round(DH * s);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(s, s);
    setup(ctx);
    k.fn(ctx, makeRnd(seed));
    return c;
  }

  /* ---------- Imágenes del usuario ---------- */
  function fitCanvas(img, cover) {
    const c = document.createElement('canvas'); c.width = DW; c.height = DH;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, DW, DH);
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const sc = cover ? Math.max(DW / iw, DH / ih) : Math.min(DW / iw, DH / ih);
    const w = iw * sc, h = ih * sc;
    x.drawImage(img, (DW - w) / 2, (DH - h) / 2, w, h);
    return c;
  }
  function boxBlur(src, w, h, rad) {
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
    const d = rad * 2 + 1;
    for (let y = 0; y < h; y++) {
      let acc = 0; const o = y * w;
      for (let x = -rad; x <= rad; x++) acc += src[o + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        tmp[o + x] = acc / d;
        acc += src[o + Math.min(w - 1, x + rad + 1)] - src[o + Math.max(0, x - rad)];
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -rad; y <= rad; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = acc / d;
        acc += tmp[Math.min(h - 1, y + rad + 1) * w + x] - tmp[Math.max(0, y - rad) * w + x];
      }
    }
    return out;
  }
  // Prepara una foto una sola vez; render(detalle 0..1) saca el dibujo de líneas.
  function photoPrepare(img) {
    const base = fitCanvas(img, true);
    const w = DW, h = DH;
    const d = base.getContext('2d').getImageData(0, 0, w, h).data;
    let g = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    g = boxBlur(boxBlur(boxBlur(g, w, h, 1), w, h, 1), w, h, 1);
    const mag = new Float32Array(w * h);
    let mx = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = -g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1] + g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1];
      const gy = -g[i - w - 1] - 2 * g[i - w] - g[i - w + 1] + g[i + w - 1] + 2 * g[i + w] + g[i + w + 1];
      const m = Math.sqrt(gx * gx + gy * gy); mag[i] = m; if (m > mx) mx = m;
    }
    const sc = 1023 / (mx || 1);
    const hist = new Uint32Array(1024);
    for (let i = 0; i < w * h; i++) hist[Math.min(1023, (mag[i] * sc) | 0)]++;
    const stack = new Int32Array(w * h);
    return {
      render(detail) {
        const keep = 0.03 + detail * 0.15;
        let acc = 0, thr = 0; const target = w * h * (1 - keep);
        for (let b = 0; b < 1024; b++) { acc += hist[b]; if (acc >= target) { thr = b / sc; break; } }
        thr = Math.max(thr, 14);
        const ink = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) ink[i] = mag[i] >= thr ? 1 : 0;
        // quitar motas sueltas (componentes pequeños)
        const seen = new Uint8Array(w * h), minSize = 70;
        for (let i = 0; i < w * h; i++) {
          if (!ink[i] || seen[i]) continue;
          let sp = 0, n = 0; stack[sp++] = i; seen[i] = 1;
          const members = [];
          while (sp) {
            const p = stack[--sp]; n++; if (n <= minSize) members.push(p);
            const x = p % w, y = (p / w) | 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
              if (!dx && !dy) continue;
              const xx = x + dx, yy = y + dy;
              if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
              const q = yy * w + xx;
              if (ink[q] && !seen[q]) { seen[q] = 1; stack[sp++] = q; }
            }
          }
          if (n < minSize) members.forEach((m) => { ink[m] = 0; });
        }
        // engrosar y cerrar huecos pequeños
        let cur = ink;
        for (let pass = 0; pass < 2; pass++) {
          const nx = new Uint8Array(w * h);
          for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
            const i = y * w + x;
            if (cur[i] || cur[i - 1] || cur[i + 1] || cur[i - w] || cur[i + w]) nx[i] = 1;
          }
          cur = nx;
        }
        const out = new ImageData(w, h);
        for (let i = 0; i < w * h; i++) { const v = cur[i] ? 20 : 255; out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = v; out.data[i * 4 + 3] = 255; }
        const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(out, 0, 0);
        return c;
      }
    };
  }
  function photoToDrawing(img) { return photoPrepare(img).render(0.5); }
  function drawingFromImage(img) { return fitCanvas(img); }

  // Convierte un canvas "tinta sobre papel" en una capa de líneas (alpha) con tinta oscura.
  function toLineData(canvas) {
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext('2d');
    const src = ctx.getImageData(0, 0, w, h);
    const d = src.data;
    // nivel de papel = percentil 85 de luminancia
    const hist = new Uint32Array(256);
    for (let i = 0; i < w * h; i++) hist[(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) | 0]++;
    let acc = 0, paper = 255; const target = w * h * 0.5;
    for (let b = 255; b >= 0; b--) { acc += hist[b]; if (acc >= target) { paper = b; break; } }
    paper = Math.max(120, paper);
    const out = new ImageData(w, h);
    const o = out.data;
    for (let i = 0; i < w * h; i++) {
      const lum = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
      let a = (paper - lum) / (paper * 0.6);
      a = a < 0.04 ? 0 : a > 1 ? 1 : a;
      o[i * 4] = 24; o[i * 4 + 1] = 22; o[i * 4 + 2] = 30; o[i * 4 + 3] = (a * 255) | 0;
    }
    return out;
  }

  window.LineArt = { DW, DH, KINDS, ORDER, generate, photoPrepare, photoToDrawing, drawingFromImage, toLineData, makeRnd };
})();
