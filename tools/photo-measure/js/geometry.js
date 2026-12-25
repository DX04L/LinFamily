/* Photo Measure geometry: pure functions, no DOM. Works in the browser (window.PMGeometry) and in Node (require). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PMGeometry = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function dist(a, b) { return Math.hypot(b.x - a.x, b.y - a.y); }

  /* Line reference: millimetres per image pixel. Returns null when unusable. */
  function scaleFromLine(a, b, lengthMm) {
    const px = dist(a, b);
    if (!(px > 0) || !(lengthMm > 0)) return null;
    return lengthMm / px;
  }

  /* Solve an n x n linear system in place with partial pivoting. Returns null if singular. */
  function solveLinear(A, b) {
    const n = b.length;
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-12) return null;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      for (let r = c + 1; r < n; r++) {
        const f = A[r][c] / A[c][c];
        for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
    }
    const x = new Array(n);
    for (let r = n - 1; r >= 0; r--) {
      let s = b[r];
      for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
      x[r] = s / A[r][r];
    }
    return x;
  }

  /* Homography from 4 source points to 4 destination points (DLT with h33 = 1).
     Points are normalised first so 4000 px photos stay numerically stable. */
  function homography(src, dst) {
    if (!src || !dst || src.length !== 4 || dst.length !== 4) return null;
    const norm = pts => {
      const cx = pts.reduce((s, p) => s + p.x, 0) / 4, cy = pts.reduce((s, p) => s + p.y, 0) / 4;
      const d = pts.reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / 4 || 1;
      const k = Math.SQRT2 / d;
      return { T: [k, 0, -k * cx, 0, k, -k * cy, 0, 0, 1], pts: pts.map(p => ({ x: k * (p.x - cx), y: k * (p.y - cy) })) };
    };
    const s = norm(src), d = norm(dst);
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const { x, y } = s.pts[i], { x: u, y: v } = d.pts[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    const h = solveLinear(A, b);
    if (!h) return null;
    const Hn = [...h, 1];
    // H = inv(Td) * Hn * Ts
    const H = mul3(inv3(d.T), mul3(Hn, s.T));
    if (!H || !H.every(Number.isFinite)) return null;
    const k = H[8];
    return Math.abs(k) < 1e-15 ? H : H.map(v => v / k);
  }

  function mul3(a, b) {
    const r = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
      r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
    return r;
  }

  function inv3(m) {
    const [a, b, c, d, e, f, g, h, i] = m;
    const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
    const det = a * A + b * B + c * C;
    if (Math.abs(det) < 1e-15) return null;
    return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map(v => v / det);
  }

  function applyH(H, p) {
    const w = H[6] * p.x + H[7] * p.y + H[8];
    return { x: (H[0] * p.x + H[1] * p.y + H[2]) / w, y: (H[3] * p.x + H[4] * p.y + H[5]) / w };
  }

  /* Order 4 taps as top-left, top-right, bottom-right, bottom-left (screen orientation),
     so the user may tap the corners in any order. */
  function orderCorners(pts) {
    if (!pts || pts.length !== 4) return null;
    const cx = pts.reduce((s, p) => s + p.x, 0) / 4, cy = pts.reduce((s, p) => s + p.y, 0) / 4;
    const byAngle = pts.slice().sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx));
    // Angles run clockwise on screen (y down). Start from the point with the smallest x + y (top-left).
    let start = 0;
    byAngle.forEach((p, i) => { if (p.x + p.y < byAngle[start].x + byAngle[start].y) start = i; });
    return [0, 1, 2, 3].map(i => byAngle[(start + i) % 4]);
  }

  function isConvexQuad(q) {
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
      const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      if (Math.abs(z) < 1e-9) return false;
      if (!sign) sign = Math.sign(z); else if (Math.sign(z) !== sign) return false;
    }
    return true;
  }

  function inQuad(q, p) {
    const side = i => { const a = q[i], b = q[(i + 1) % 4]; return Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)); };
    return Math.abs(side(0) + side(1) + side(2) + side(3)) === 4;
  }

  /* Rectangle reference: maps image pixels onto the reference plane in millimetres. */
  function planeFromRect(taps, widthMm, heightMm) {
    if (!(widthMm > 0) || !(heightMm > 0)) return null;
    const q = orderCorners(taps);
    if (!q || !isConvexQuad(q)) return null;
    const H = homography(q, [{ x: 0, y: 0 }, { x: widthMm, y: 0 }, { x: widthMm, y: heightMm }, { x: 0, y: heightMm }]);
    return H ? { H, corners: q } : null;
  }

  /* Line reference: ~95 % error in mm from tap error alone (it cannot see camera tilt). */
  function lineError(ref, a, b, mm) {
    const rel = (p, q) => Math.hypot(p.s || 3, q.s || 3) / dist(p, q);
    return 2 * mm * Math.hypot(rel(ref[0], ref[1]), rel(a, b));
  }

  /* Real distance in millimetres between two image points under a calibration. */
  function measure(cal, a, b) {
    if (!cal) return null;
    if (cal.type === 'line') return dist(a, b) * cal.mmPerPx;
    if (cal.type === 'rect') return dist(applyH(cal.H, a), applyH(cal.H, b));
    return null;
  }

  function formatLength(mm, unit) {
    if (!Number.isFinite(mm)) return '—';
    if (unit === 'in') return (mm / 25.4).toFixed(2) + ' in';
    if (unit === 'mm') return Math.round(mm) + ' mm';
    if (unit === 'm') return (Math.round(mm) / 1000).toFixed(3) + ' m';
    return (Math.round(mm) / 10).toFixed(1) + ' cm';
  }

  return { dist, scaleFromLine, homography, applyH, orderCorners, isConvexQuad, inQuad, planeFromRect, measure, lineError, formatLength };
});
