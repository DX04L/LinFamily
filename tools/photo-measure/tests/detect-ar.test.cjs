// Unit tests for reference detection and AR maths. Run: node tools/photo-measure/tests/detect-ar.test.cjs
'use strict';
const assert = require('assert');
const D = require('../js/detect.js'), Pose = require('../js/pose.js'), A = require('../js/ar-math.js');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b} ± ${tol}, got ${a}`);
let seed = 3;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

/* A picture of flat objects on a textured table. objects: { x, y, w, h, r, color } in mm. */
const W = 1200, H = 900, CAM = { cx: W / 2, cy: H / 2, f: 900, sf: 0.06 };
function scene(objects, z, tilt) {
  const M = Pose.planeToImage([0.2, tilt, 0.15, 0, 0, Math.log(z), Math.log(CAM.f)]);
  const [a, b, c, d, e, f, g, h, i] = M, inv = [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
  const rgba = new Uint8ClampedArray(W * H * 4), px = z / CAM.f;
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
    const x = u - CAM.cx, y = v - CAM.cy, q = inv[6] * x + inv[7] * y + inv[8];
    const X = (inv[0] * x + inv[1] * y + inv[2]) / q, Y = (inv[3] * x + inv[4] * y + inv[5]) / q, wood = 110 + 12 * Math.sin(Y / 9 + Math.sin(X / 50));
    let col = [wood, wood * 0.8, wood * 0.6];
    for (const o of objects) {
      const dx = Math.abs(X - o.x) - o.w / 2 + o.r, dy = Math.abs(Y - o.y) - o.h / 2 + o.r;
      const s = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - o.r, k = Math.max(0, Math.min(1, 0.5 - s / px));
      col = col.map((c0, j) => c0 * (1 - k) + o.color[j] * k);
    }
    for (let j = 0; j < 3; j++) rgba[4 * (v * W + u) + j] = col[j] + 8 * (rnd() - 0.5);
    rgba[4 * (v * W + u) + 3] = 255;
  }
  const at = (X, Y) => { const q = g * X + h * Y + i; return { x: CAM.cx + (a * X + b * Y + c) / q, y: CAM.cy + (d * X + e * Y + f) / q }; };
  return { rgba, corners: o => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => at(o.x + p * o.w / 2, o.y + q * o.h / 2)) };
}
const matches = (f, want) => want.every(p => f.corners.some(q => Math.hypot(p.x - q.x, p.y - q.y) < 1.5));

t('finds an A4 sheet and a blue card in one picture, with the right names', () => {
  const a4 = { x: -120, y: 0, w: 210, h: 297, r: 0, color: [225, 224, 218] }, card = { x: 100, y: 20, w: 85.6, h: 53.98, r: 3.18, color: [40, 80, 160] };
  const s = scene([a4, card], 700, 0.4), found = D.find(s.rgba, W, H, CAM);
  assert.ok(found.some(f => f.type === 'a4' && matches(f, s.corners(a4))), 'A4');
  assert.ok(found.some(f => f.type === 'card' && matches(f, s.corners(card))), 'card');
});

t('does not offer a square tile or an empty table', () => {
  const s = scene([{ x: 0, y: 0, w: 200, h: 200, r: 0, color: [225, 224, 218] }], 700, 0.3);
  assert.deepStrictEqual(D.find(s.rgba, W, H, CAM), []);
  assert.deepStrictEqual(D.find(scene([], 700, 0.3).rgba, W, H, CAM), []);
});

/* A phone 1.2 m above the floor, looking down and forward. */
const P = [2.4, 0, 0, 0, 0, 1.2, 0, 0, 0.02, -0.03, -1, -1, 0, 0, -0.1, 0];
const c = Math.cos(-0.9), s = Math.sin(-0.9);
const pose = [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 1.2, 0, 1];
const inverse = [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, -1.2 * c, 1.2 * s, 1];
const floor = { p: { x: 0, y: 0, z: 0 }, n: { x: 0, y: 1, z: 0 } };

t('projecting a point and casting a ray through it are inverse', () => {
  const p = { x: 0.2, y: 0, z: -0.9 }, v = A.project(P, inverse, p);
  const q = A.hitPlane(A.ray(P, pose, v.x, v.y), floor);
  near(A.dist(p, q), 0, 1e-6);
});

t('height along a vertical line', () => {
  const base = { x: 0.1, y: 0, z: -1 }, v = A.project(P, inverse, { x: 0.1, y: 0.75, z: -1 });
  near(A.hitVertical(A.ray(P, pose, v.x, v.y), base).y, 0.75, 1e-6);
});

t('averaging ignores a jump and reports the spread', () => {
  const list = Array.from({ length: 24 }, () => ({ x: 1 + 0.004 * (rnd() - 0.5), y: 0, z: -1 }));
  list[5] = { x: 1.3, y: 0, z: -1 };
  const r = A.average(list);
  near(r.p.x, 1, 0.002); assert.ok(r.spread < 0.003);
});

t('a reference on the floor corrects a wrong AR scale, whichever way up the camera picture is', () => {
  const k = 0.95; // AR world 5 % too small
  const sheet = [[-0.1, -0.8], [0.197, -0.8], [0.197, -1.01], [-0.1, -1.01]].map(([x, z]) => A.project(P, inverse, { x: x * k, y: 0, z: z * k }));
  for (const flip of [false, true]) {
    const r = A.scaleEitherWayUp(sheet.map(q => (flip ? { x: q.x, y: 1 - q.y } : q)), [0.21, 0.297], P, pose, floor);
    near(r.scale, 1 / k, 1e-4); assert.ok(r.misfit < 1e-4);
  }
  const card = A.scaleFromReference(sheet, [0.0856, 0.05398], P, pose, floor);
  assert.ok(card.misfit > 0.02, 'a sheet does not pass for a card');
});

console.log(`\n${n} tests passed`);
