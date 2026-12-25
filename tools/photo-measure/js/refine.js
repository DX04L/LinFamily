/* Photo Measure refine: moves four roughly tapped corners onto the real edges of the reference.
   Fits a straight line to each side and intersects neighbours, so rounded card corners work too.
   Works on a greyscale array; no DOM; also loads in Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PMRefine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SAMPLES = 64, PEAKS = 3, MIN_CONTRAST = 5;

  function sampler(g, w, h) {
    return (x, y) => {
      x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(h - 1.001, y));
      const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * w + i;
      return (g[o] * (1 - u) + g[o + 1] * u) * (1 - v) + (g[o + w] * (1 - u) + g[o + w + 1] * u) * v;
    };
  }

  /* Strongest brightness steps across the side at each sample: { t, d, m } along, across, signed step. */
  function edgePeaks(at, a, b, range) {
    const L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, nx = -uy, ny = ux;
    const R = Math.ceil(range), out = [];
    for (let i = 0; i < SAMPLES; i++) {
      const t = L * (0.12 + 0.76 * i / (SAMPLES - 1)), prof = [];
      for (let d = -R - 3; d <= R + 3; d++) {
        let s = 0;
        for (const k of [-2, 0, 2]) s += at(a.x + ux * (t + k) + nx * d, a.y + uy * (t + k) + ny * d);
        prof.push(s / 3);
      }
      const step = [];
      for (let k = 2; k < prof.length - 2; k++) step.push((prof[k + 2] + prof[k + 1] - prof[k - 1] - prof[k - 2]) / 2);
      const peaks = [];
      for (let k = 1; k < step.length - 1; k++) {
        const m = Math.abs(step[k]), l = Math.abs(step[k - 1]), r = Math.abs(step[k + 1]);
        if (m < MIN_CONTRAST || m < l || m <= r) continue;
        const den = l - 2 * m + r;
        peaks.push({ i, t, d: k - R - 1 + (den ? 0.5 * (l - r) / den : 0), m: step[k] });
      }
      out.push(...peaks.sort((p, q) => Math.abs(q.m) - Math.abs(p.m)).slice(0, PEAKS));
    }
    return { peaks: out, a, ux, uy, nx, ny, L };
  }

  function fitSide(at, a, b, range) {
    const e = edgePeaks(at, a, b, range), pk = e.peaks;
    if (pk.length < SAMPLES * 0.5) return null;
    let seed = 1, best = null;
    const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let it = 0; it < 400; it++) {
      const p = pk[rnd(pk.length)], q = pk[rnd(pk.length)];
      if (Math.abs(p.t - q.t) < e.L * 0.2 || Math.sign(p.m) !== Math.sign(q.m)) continue;
      const k = (q.d - p.d) / (q.t - p.t), c = p.d - k * p.t;
      if (Math.abs(c) > range || Math.abs(c + k * e.L) > range) continue;
      let score = 0;
      const hits = new Map();
      for (const s of pk) if (Math.sign(s.m) === Math.sign(p.m) && Math.abs(s.d - c - k * s.t) < 1.6 && !hits.has(s.i)) {
        hits.set(s.i, s); score += Math.min(Math.abs(s.m), 40);
      }
      score *= 1 - 0.4 * Math.abs(c + k * e.L / 2) / range; // between equal edges prefer the tapped one
      if (!best || score > best.score) best = { score, hits };
    }
    if (!best || best.hits.size < SAMPLES * 0.5) return null;
    const h = [...best.hits.values()], n = h.length;
    const mt = h.reduce((s, p) => s + p.t, 0) / n, md = h.reduce((s, p) => s + p.d, 0) / n;
    const k = h.reduce((s, p) => s + (p.t - mt) * (p.d - md), 0) / h.reduce((s, p) => s + (p.t - mt) ** 2, 0);
    const pt = t => { const d = md + k * (t - mt); return { x: a.x + e.ux * t + e.nx * d, y: a.y + e.uy * t + e.ny * d }; };
    return [pt(0), pt(e.L)];
  }

  function cross(l, m) {
    const [a, b] = l, [c, d] = m, rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, k = rx * sy - ry * sx;
    if (Math.abs(k) < 1e-9) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / k;
    return { x: a.x + t * rx, y: a.y + t * ry };
  }

  /* quad: TL, TR, BR, BL in array pixels. Returns four corners, or null unless all four sides were found. */
  function refineQuad(gray, w, h, quad, range) {
    const at = sampler(gray, w, h), sides = [];
    for (let i = 0; i < 4; i++) {
      const s = fitSide(at, quad[i], quad[(i + 1) % 4], range);
      if (!s) return null;
      sides.push(s);
    }
    const out = [0, 1, 2, 3].map(i => cross(sides[(i + 3) % 4], sides[i]));
    return out.every((p, i) => p && Math.hypot(p.x - quad[i].x, p.y - quad[i].y) <= range * 1.6) ? out : null;
  }

  return { refineQuad };
});
