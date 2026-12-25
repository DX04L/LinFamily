/* Photo Measure pose: camera pose from a rectangle of known size, using the focal length as a prior.
   Four taps give 8 numbers; a free homography uses all 8 and magnifies tap error, while a real camera
   has only 6 (pose) plus a focal length that the photo already tells us. No DOM; also loads in Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PMPose = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const N = 7; // rotation vector (3), tx/z, ty/z, log z, log f

  function rotation(a, b, c) {
    const t = Math.hypot(a, b, c);
    if (t < 1e-9) return [1, -c, b, c, 1, -a, -b, a, 1];
    const x = a / t, y = b / t, z = c / t, s = Math.sin(t), k = 1 - Math.cos(t);
    return [1 - k * (y * y + z * z), k * x * y - s * z, k * x * z + s * y,
      k * x * y + s * z, 1 - k * (x * x + z * z), k * y * z - s * x,
      k * x * z - s * y, k * y * z + s * x, 1 - k * (x * x + y * y)];
  }

  /* Plane (mm, origin at the centre of the reference) -> pixels relative to the photo centre. */
  function planeToImage(p) {
    const R = rotation(p[0], p[1], p[2]), z = Math.exp(p[5]), f = Math.exp(p[6]);
    return [f * R[0], f * R[1], f * p[3] * z, f * R[3], f * R[4], f * p[4] * z, R[6], R[7], z];
  }

  function imageToPlane(M, x, y) {
    // Solve M * (X, Y, 1) ~ (x, y, 1) for X, Y.
    const a = M[0] - x * M[6], b = M[1] - x * M[7], c = x * M[8] - M[2];
    const d = M[3] - y * M[6], e = M[4] - y * M[7], g = y * M[8] - M[5];
    const det = a * e - b * d;
    if (Math.abs(det) < 1e-12) return null;
    const X = (c * e - b * g) / det, Y = (a * g - c * d) / det;
    return M[6] * X + M[7] * Y + M[8] > 0 ? { x: X, y: Y } : null; // behind the camera: beyond the horizon
  }

  function invert(A) {
    const n = A.length, M = A.map((r, i) => [...r, ...r.map((_, j) => (i === j ? 1 : 0))]);
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (!(Math.abs(M[p][c]) > 1e-14)) return null;
      [M[c], M[p]] = [M[p], M[c]];
      const d = M[c][c];
      for (let k = 0; k < 2 * n; k++) M[c][k] /= d;
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; for (let k = 0; k < 2 * n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map(r => r.slice(n));
  }

  function solveFrom(start, residual) {
    let p = start.slice(), r = residual(p), cost = dot(r, r), lam = 1e-3, A = null;
    const normal = () => {
      const J = p.map((_, i) => { const q = p.slice(); q[i] += 1e-6; return residual(q).map((v, k) => (v - r[k]) / 1e-6); });
      return { A: J.map(a => J.map(b => dot(a, b))), g: J.map(a => dot(a, r)) };
    };
    for (let it = 0; it < 40; it++) {
      const e = normal(); A = e.A;
      let improved = false;
      for (let tries = 0; tries < 8 && !improved; tries++) {
        const inv = invert(A.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lam) + 1e-9 : v))));
        if (!inv) { lam *= 10; continue; }
        const q = p.map((v, i) => v - dot(inv[i], e.g)), rq = residual(q), cq = dot(rq, rq);
        if (cq < cost) {
          improved = cost - cq > 1e-9 * (1 + cost);
          p = q; r = rq; cost = cq; lam = Math.max(lam / 8, 1e-9);
          if (!improved) return { p, cost, cov: invert(normal().A) };
        } else lam *= 6;
      }
      if (!improved) break;
    }
    return { p, cost, cov: invert(normal().A) };
  }
  function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }

  /* corners: 4 image points in order TL, TR, BR, BL; each may carry .s = tap uncertainty in photo px.
     cam: { cx, cy, f, sf } photo centre, focal length in px, and its relative uncertainty.
     Returns pose solutions, best first (two tilts can explain a small rectangle equally well). */
  function fitRect(corners, w, h, cam) {
    const P = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    const obs = corners.map(c => ({ x: c.x - cam.cx, y: c.y - cam.cy, s: c.s || 3 }));
    const lf = Math.log(cam.f);
    const residual = p => {
      const M = planeToImage(p), out = [];
      for (let i = 0; i < 4; i++) {
        const [X, Y] = P[i], q = Math.max(M[6] * X + M[7] * Y + M[8], 1e-3);
        out.push(((M[0] * X + M[1] * Y + M[2]) / q - obs[i].x) / obs[i].s, ((M[3] * X + M[4] * Y + M[5]) / q - obs[i].y) / obs[i].s);
      }
      out.push((p[6] - lf) / cam.sf);
      return out;
    };
    const len = (i, j) => Math.hypot(obs[i].x - obs[j].x, obs[i].y - obs[j].y);
    const px = Math.max(len(0, 1) / w, len(1, 2) / h, len(2, 3) / w, len(3, 0) / h);
    const mx = obs.reduce((s, o) => s + o.x, 0) / 4 / cam.f, my = obs.reduce((s, o) => s + o.y, 0) / 4 / cam.f;
    const roll = Math.atan2(obs[1].y - obs[0].y + obs[2].y - obs[3].y, obs[1].x - obs[0].x + obs[2].x - obs[3].x);
    const found = [];
    for (const [a, b] of [[0.02, 0.02], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) {
      const s = solveFrom([a, b, roll, mx, my, Math.log(cam.f / px), lf], residual);
      if (!s.cov || !Number.isFinite(s.cost)) continue;
      if (!found.some(o => Math.hypot(o.p[0] - s.p[0], o.p[1] - s.p[1], o.p[2] - s.p[2]) < 0.02)) found.push(s);
    }
    found.sort((a, b) => a.cost - b.cost);
    return found.map(s => ({ ...s, cx: cam.cx, cy: cam.cy }));
  }

  function lengthOf(p, a, b, cx, cy) {
    const M = planeToImage(p), A = imageToPlane(M, a.x - cx, a.y - cy), B = imageToPlane(M, b.x - cx, b.y - cy);
    return A && B ? Math.hypot(A.x - B.x, A.y - B.y) : NaN;
  }

  /* Length in mm and its ~95 % uncertainty from tap and focal-length error only. */
  function measure(cal, a, b) {
    const s = cal.solutions[0], L = lengthOf(s.p, a, b, s.cx, s.cy);
    if (!Number.isFinite(L)) return { mm: NaN, err: Infinity };
    const g = s.p.map((_, i) => { const q = s.p.slice(); q[i] += 1e-5; return (lengthOf(q, a, b, s.cx, s.cy) - L) / 1e-5; });
    let v = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) v += g[i] * s.cov[i][j] * g[j];
    for (const [p, o] of [[a, b], [b, a]]) for (const k of ['x', 'y']) {
      const d = (lengthOf(s.p, { ...p, [k]: p[k] + 0.5 }, o, s.cx, s.cy) - L) / 0.5;
      v += (d * (p.s || 3)) ** 2;
    }
    let err = 2 * Math.sqrt(Math.max(v, 0));
    for (const alt of cal.solutions.slice(1)) {
      if (alt.cost - s.cost > 9) continue;
      const M = lengthOf(alt.p, a, b, alt.cx, alt.cy);
      err = Math.max(err, Number.isFinite(M) ? Math.abs(M - L) : Infinity);
    }
    return { mm: L, err: Number.isFinite(err) ? err : Infinity };
  }

  /* Calibrate, working out whether the reference lies landscape or portrait in the photo.
     anyWay = true: the size came from a preset, so neither orientation is assumed. */
  function calibrate(corners, w, h, cam, anyWay) {
    const asIs = fitRect(corners, w, h, cam), turned = fitRect(corners, h, w, cam);
    if (!asIs.length && !turned.length) return null;
    const c0 = asIs.length ? asIs[0].cost : Infinity, c1 = turned.length ? turned[0].cost : Infinity;
    const swapped = anyWay ? c1 < c0 : c1 < c0 - 9;
    const main = swapped ? turned : asIs, other = swapped ? asIs : turned;
    const unsure = Math.abs(w - h) > 0.02 * w && Math.abs(c0 - c1) < 9;
    const solutions = anyWay && unsure ? [main[0], ...main.slice(1), ...other] : main;
    return { type: 'pose', solutions, swapped, unsure: anyWay && unsure, mismatch: main[0].cost > 30 };
  }

  /* How the photo was taken: camera distance to the reference (mm) and tilt away from square-on (degrees). */
  function viewpoint(cal) {
    const p = cal.solutions[0].p, R = rotation(p[0], p[1], p[2]);
    return { distance: Math.exp(p[5]), tilt: Math.acos(Math.min(1, Math.abs(R[8]))) * 180 / Math.PI };
  }

  return { viewpoint, fitRect, calibrate, measure, planeToImage };
});
