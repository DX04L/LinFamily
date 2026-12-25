/* Photo Measure AR maths: rays, planes, averaging and reference scale. Metres in, metres out.
   Matrices are column-major 4x4 as WebXR gives them. No DOM; also loads in Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PMArMath = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const add = (a, b, k = 1) => ({ x: a.x + k * b.x, y: a.y + k * b.y, z: a.z + k * b.z });
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const len = a => Math.sqrt(dot(a, a));
  const dist = (a, b) => len(sub(a, b));

  /* World point -> { x, y } in 0..1 of the view (y down), or null when behind the camera. */
  function project(P, viewInverse, p) {
    const c = [0, 1, 2, 3].map(i => viewInverse[i] * p.x + viewInverse[i + 4] * p.y + viewInverse[i + 8] * p.z + viewInverse[i + 12]);
    if (c[2] > -0.01) return null;
    const w = -c[2]; // perspective matrix: clip w = -z
    return { x: ((P[0] * c[0] + P[8] * c[2]) / w + 1) / 2, y: (1 - (P[5] * c[1] + P[9] * c[2]) / w) / 2 };
  }

  /* Ray through view position (u, v) in 0..1, y down. pose = camera-to-world matrix. */
  function ray(P, pose, u, v) {
    const x = (2 * u - 1 + P[8]) / P[0], y = (1 - 2 * v + P[9]) / P[5];
    const d = { x: pose[0] * x + pose[4] * y - pose[8], y: pose[1] * x + pose[5] * y - pose[9], z: pose[2] * x + pose[6] * y - pose[10] };
    return { o: { x: pose[12], y: pose[13], z: pose[14] }, d: add({ x: 0, y: 0, z: 0 }, d, 1 / len(d)) };
  }

  function hitPlane(r, plane) {
    const k = dot(r.d, plane.n);
    if (Math.abs(k) < 0.03) return null; // grazing: the answer would be meaningless
    const t = dot(sub(plane.p, r.o), plane.n) / k;
    return t > 0.05 && t < 20 ? add(r.o, r.d, t) : null;
  }

  /* Point on the vertical line above base that is closest to the ray: height of upright things. */
  function hitVertical(r, base) {
    const b = r.d.y, w = sub(base, r.o), den = 1 - b * b;
    if (den < 0.02) return null; // looking straight up or down
    const t = (dot(w, r.d) - b * w.y) / den;
    return t > 0.05 ? { x: base.x, y: r.o.y + t * b, z: base.z } : null;
  }

  /* Steady average: median, drop outliers, mean. spread = how much the samples moved (1 sd, metres). */
  function average(samples) {
    const med = k => { const v = samples.map(s => s[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
    const m = { x: med('x'), y: med('y'), z: med('z') };
    const d = samples.map(s => dist(s, m)).sort((a, b) => a - b), cut = Math.max(0.002, 2.5 * d[d.length >> 1]);
    const keep = samples.filter(s => dist(s, m) <= cut);
    const p = { x: 0, y: 0, z: 0 };
    for (const s of keep) { p.x += s.x / keep.length; p.y += s.y / keep.length; p.z += s.z / keep.length; }
    return { p, spread: Math.sqrt(keep.reduce((s, q) => s + dist(q, p) ** 2, 0) / keep.length) };
  }

  /* Likely error of an AR length in metres. The fixed part and the scale part are assumptions,
     to be replaced by measured values once device tests exist. */
  function lengthError(L, spreadA, spreadB, calibrated) {
    return Math.hypot(2 * spreadA, 2 * spreadB, 0.01, (calibrated ? 0.015 : 0.04) * L);
  }

  /* Reference seen in the camera picture, laid onto the AR plane: how much must AR lengths be scaled?
     corners: 4 points in 0..1 of the view. size: real width and height in metres, either way round.
     Returns { scale, misfit } or null; misfit compares the sides with each other. */
  function scaleFromReference(corners, size, P, pose, plane) {
    const q = corners.map(c => hitPlane(ray(P, pose, c.x, c.y), plane));
    if (q.some(p => !p)) return null;
    const s = [0, 1, 2, 3].map(i => dist(q[i], q[(i + 1) % 4])), diag = [dist(q[0], q[2]), dist(q[1], q[3])];
    const long = Math.max(...size), short = Math.min(...size), D = Math.hypot(long, short), wide = s[0] + s[2] > s[1] + s[3];
    const r = [...s.map((v, i) => ((i % 2 === 0) === wide ? long : short) / v), ...diag.map(v => D / v)];
    const scale = r.reduce((a, b) => a + b, 0) / r.length;
    return { scale, misfit: Math.max(...r.map(v => Math.abs(v / scale - 1))) };
  }

  /* WebXR does not state which way up the camera texture is, so try both and keep the consistent one. */
  function scaleEitherWayUp(corners, size, P, pose, plane) {
    const all = [corners, corners.map(c => ({ x: c.x, y: 1 - c.y }))].map(c => scaleFromReference(c, size, P, pose, plane)).filter(Boolean);
    return all.sort((a, b) => a.misfit - b.misfit)[0] || null;
  }

  return { sub, add, dot, len, dist, project, ray, hitPlane, hitVertical, average, lengthError, scaleFromReference, scaleEitherWayUp };
});
