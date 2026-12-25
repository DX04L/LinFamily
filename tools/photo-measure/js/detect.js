/* Photo Measure detect: finds an A4 sheet or a bank card in a photo.
   Threshold the picture at many levels, keep regions whose outline is a four-sided shape, move their
   corners onto the real edges (refine.js), then keep only shapes that a real camera could see as an A4
   or a card (pose.js). Runs in detect-worker.js; no DOM; also loads in Node. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./geometry.js') : root.PMGeometry, node ? require('./pose.js') : root.PMPose, node ? require('./refine.js') : root.PMRefine);
  if (node) module.exports = api; else root.PMDetect = api;
})(typeof self !== 'undefined' ? self : this, function (G, Pose, Refine) {
  'use strict';
  const WORK = 900;     // long side used for region search
  const MAX_COST = 25;  // pose misfit above which the shape is not this reference
  const REFS = [
    { type: 'a4', w: 297, h: 210, near: 150, far: 5000 },
    { type: 'card', w: 85.6, h: 53.98, near: 70, far: 1300 }
  ];

  function shrink(rgba, w, h) {
    const k = Math.max(1, Math.max(w, h) / WORK), W = Math.floor(w / k), H = Math.floor(h / k);
    const ch = [0, 1, 2, 3].map(() => new Uint8Array(W * H)); // R, G, B, grey
    const n = Math.max(1, Math.round(k));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const x0 = Math.floor(x * k), y0 = Math.floor(y * k);
      let r = 0, g = 0, b = 0, c = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const o = 4 * (Math.min(h - 1, y0 + j) * w + Math.min(w - 1, x0 + i));
        r += rgba[o]; g += rgba[o + 1]; b += rgba[o + 2]; c++;
      }
      const o = y * W + x;
      ch[0][o] = r / c; ch[1][o] = g / c; ch[2][o] = b / c; ch[3][o] = (0.3 * r + 0.59 * g + 0.11 * b) / c;
    }
    return { ch, W, H, k };
  }

  /* Extra views for backgrounds of mixed brightness: colour differences, and edge strength
     (a flat object is a calm island inside its own outline, whatever lies behind it). */
  function views(ch, W, H) {
    const [r, g, b] = ch, blue = new Uint8ClampedArray(W * H), red = new Uint8ClampedArray(W * H), edge = new Uint8ClampedArray(W * H).fill(255);
    for (let o = 0; o < W * H; o++) { blue[o] = 128 + b[o] - (r[o] + g[o]) / 2; red[o] = 128 + r[o] - (g[o] + b[o]) / 2; }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const o = y * W + x; let m = 0;
      for (const c of [r, g, b]) {
        const gx = c[o - W + 1] + 2 * c[o + 1] + c[o + W + 1] - c[o - W - 1] - 2 * c[o - 1] - c[o + W - 1];
        const gy = c[o + W - 1] + 2 * c[o + W] + c[o + W + 1] - c[o - W - 1] - 2 * c[o - W] - c[o - W + 1];
        m = Math.max(m, Math.hypot(gx, gy) / 4);
      }
      edge[o] = m;
    }
    return { blue, red, edge };
  }

  /* Convex hull of a region from its leftmost and rightmost pixel in each row. */
  function hull(pts) {
    const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const half = list => { const s = []; for (const p of list) { while (s.length > 1 && cr(s[s.length - 2], s[s.length - 1], p) <= 0) s.pop(); s.push(p); } s.pop(); return s; };
    pts.sort((a, b) => a.x - b.x || a.y - b.y);
    return [...half(pts), ...half(pts.slice().reverse())];
  }
  function area(p) { let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; s += p[i].x * q.y - q.x * p[i].y; } return Math.abs(s) / 2; }

  /* Drop hull sides one by one, each time the one whose neighbours meet with the least extra area. */
  function toQuad(h) {
    const p = h.slice();
    while (p.length > 4) {
      let best = null;
      for (let i = 0; i < p.length; i++) {
        const n = p.length, a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n];
        const rx = b.x - a.x, ry = b.y - a.y, sx = c.x - d.x, sy = c.y - d.y, k = rx * sy - ry * sx;
        if (Math.abs(k) < 1e-9) continue;
        const t = ((d.x - a.x) * sy - (d.y - a.y) * sx) / k, u = ((d.x - a.x) * ry - (d.y - a.y) * rx) / k;
        if (t < 1 || u < 1) continue;
        const x = { x: a.x + t * rx, y: a.y + t * ry }, extra = area([b, x, c]);
        if (!best || extra < best.extra) best = { i, x, extra };
      }
      if (!best) return null;
      p[best.i] = best.x; p.splice((best.i + 1) % p.length, 1);
    }
    return p.length === 4 ? p : null;
  }

  /* Four-sided regions of one channel at one threshold, both brighter and darker than it. */
  function regions(c, W, H, thr, out) {
    const seen = new Uint8Array(W * H), stack = new Int32Array(W * H);
    const lo = new Int32Array(H), hi = new Int32Array(H), minSide = 22;
    for (let s = 0; s < W * H; s++) {
      if (seen[s]) continue;
      const on = c[s] > thr;
      let n = 0, count = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
      stack[n++] = s; seen[s] = 1;
      const top = (s / W) | 0; // scan order: no pixel of this region lies above its first one
      let used = top - 1;
      while (n) {
        const o = stack[--n], y = (o / W) | 0, x = o - y * W; count++;
        while (used < y) { used++; lo[used] = W; hi[used] = -1; }
        if (x < lo[y]) lo[y] = x; if (x > hi[y]) hi[y] = x;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && !seen[o - 1] && (c[o - 1] > thr) === on) { seen[o - 1] = 1; stack[n++] = o - 1; }
        if (x < W - 1 && !seen[o + 1] && (c[o + 1] > thr) === on) { seen[o + 1] = 1; stack[n++] = o + 1; }
        if (y > 0 && !seen[o - W] && (c[o - W] > thr) === on) { seen[o - W] = 1; stack[n++] = o - W; }
        if (y < H - 1 && !seen[o + W] && (c[o + W] > thr) === on) { seen[o + W] = 1; stack[n++] = o + W; }
      }
      if (x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1 || x1 - x0 < minSide || y1 - y0 < minSide || count < minSide * minSide * 0.5) continue;
      const pts = [];
      for (let y = y0; y <= y1; y++) pts.push({ x: lo[y], y }, { x: hi[y] + 1, y }, { x: lo[y], y: y + 1 }, { x: hi[y] + 1, y: y + 1 });
      const h = hull(pts), ha = area(h);
      if (count < ha * 0.55) continue;
      const q = toQuad(h);
      if (!q || ha < area(q) * 0.92 || !G.isConvexQuad(q)) continue;
      out.push(G.orderCorners(q));
    }
  }

  function levels(c) {
    const hist = new Uint32Array(256); for (const v of c) hist[v]++;
    const out = new Set(); let sum = 0, k = 1;
    for (let v = 0; v < 256; v++) { sum += hist[v]; while (k < 12 && sum >= c.length * k / 12) { out.add(v); k++; } }
    for (let v = 40; v < 256; v += 30) out.add(v);
    return [...out];
  }

  /* How paper-like the inside is: brightness and colourfulness, sampled on a grid. */
  function inside(rgba, w, q) {
    const H = G.homography([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], q), v = [];
    for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) {
      const p = G.applyH(H, { x: i / 10, y: j / 10 }), o = 4 * (Math.round(p.y) * w + Math.round(p.x));
      const hi = Math.max(rgba[o], rgba[o + 1], rgba[o + 2]), lo = Math.min(rgba[o], rgba[o + 1], rgba[o + 2]);
      v.push({ hi, sat: hi ? (hi - lo) / hi : 0 });
    }
    const mid = key => v.map(x => x[key]).sort((a, b) => a - b)[v.length >> 1];
    return { light: mid('hi'), sat: mid('sat') };
  }

  /* rgba: pixels, cam: camera for this picture size. Returns up to 12 candidates, best first:
     { type, corners (TL, TR, BR, BL), cost, costs: { a4?, card? }, score }. These are only shapes that could
     be the reference: walls and posters match too, so the user must say that one is there and confirm it. */
  function find(rgba, w, h, cam) {
    const { ch, W, H, k } = shrink(rgba, w, h), raw = [];
    for (const c of ch) for (const t of levels(c)) regions(c, W, H, t, raw);
    const extra = views(ch, W, H);
    for (const c of [extra.blue, extra.red]) for (const t of [96, 108, 118, 138, 148, 160, 180]) regions(c, W, H, t, raw);
    for (const t of [5, 7, 10, 14, 19, 26, 36]) regions(extra.edge, W, H, t, raw);
    const groups = [];
    for (const q of raw) {
      const g = groups.find(o => o.q.every((p, i) => G.dist(p, q[i]) < 5));
      if (g) g.votes++; else groups.push({ q, votes: 1 });
    }
    groups.sort((a, b) => b.votes * Math.sqrt(area(b.q)) - a.votes * Math.sqrt(area(a.q)));
    const grey = new Float32Array(w * h);
    for (let i = 0; i < grey.length; i++) grey[i] = 0.3 * rgba[4 * i] + 0.59 * rgba[4 * i + 1] + 0.11 * rgba[4 * i + 2];
    const found = [];
    for (const g of groups.slice(0, 120)) {
      const q = g.q.map(p => ({ x: p.x * k, y: p.y * k }));
      const side = Math.min(...q.map((p, i) => G.dist(p, q[(i + 1) % 4])));
      const r = Refine.refineQuad(grey, w, h, q, Math.min(4 * k + 4, side * 0.2));
      if (!r || !G.isConvexQuad(r) || r.some(p => p.x < 0 || p.y < 0 || p.x >= w || p.y >= h)) continue;
      if (found.some(o => o.corners.every((p, i) => G.dist(p, r[i]) < 6))) continue;
      const look = inside(rgba, w, r), corners = r.map(p => ({ ...p, s: 2.5 })), fits = [];
      for (const ref of REFS) {
        if (ref.type === 'a4' && (look.light < 90 || look.sat > 0.3)) continue; // paper is light and nearly colourless
        const cal = Pose.calibrate(corners, ref.w, ref.h, cam, true);
        if (!cal) continue;
        const s = cal.solutions[0], z = Math.exp(s.p[5]);
        if (s.cost < MAX_COST && z > ref.near && z < ref.far) fits.push({ type: ref.type, cost: s.cost });
      }
      if (!fits.length) continue;
      fits.sort((a, b) => a.cost - b.cost);
      // Similar misfit for both: decide by looks (plain light = paper).
      const paper = look.sat < 0.15 && look.light > 150;
      const best = fits.length > 1 && fits[1].cost - fits[0].cost < 6 ? fits.find(f => f.type === (paper ? 'a4' : 'card')) : fits[0];
      const costs = {}; for (const f of fits) costs[f.type] = f.cost;
      const score = 3 * Math.log(1 + g.votes) + Math.log(area(r) / (w * h) * 1000 + 1) - best.cost / 6 + (paper && best.type === 'a4' ? 2 : 0);
      found.push({ type: best.type, corners: r, cost: best.cost, costs, score });
    }
    // Printed frames inside a sheet, or its shadow outside: keep the better of two that share a centre.
    const mid = q => ({ x: q.reduce((s, p) => s + p.x, 0) / 4, y: q.reduce((s, p) => s + p.y, 0) / 4 });
    // When both fit well the outer one is the object and the inner one is only print on it.
    const twins = (a, b) => G.dist(mid(a.corners), mid(b.corners)) < Math.sqrt(Math.max(area(a.corners), area(b.corners))) * 0.15;
    const beats = (a, b) => (a.cost < 10 && b.cost < 10 ? area(a.corners) > area(b.corners) : a.score > b.score);
    return found.filter(f => !found.some(o => o !== f && twins(o, f) && beats(o, f))).sort((a, b) => b.score - a.score).slice(0, 12);
  }

  return { find, SIZES: { a4: [210, 297], card: [85.6, 53.98] }, NAMES: { a4: 'A4 紙', card: '信用卡' } };
});
