// Unit tests for camera pose, EXIF and edge snapping. Run: node tools/photo-measure/tests/calibration.test.cjs
'use strict';
const assert = require('assert');
const Pose = require('../js/pose.js'), Exif = require('../js/exif.js'), Refine = require('../js/refine.js'), G = require('../js/geometry.js');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b} ± ${tol}, got ${a}`);

let seed = 7;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const CAM = { cx: 2016, cy: 1134, f: 3028, sf: 0.06 };
const DEG = Math.PI / 180;

/* A phone photo of a flat surface: (mm on the plane) -> photo px, tilted 20 degrees sideways. */
function shot(distance, f = CAM.f, tilt = 20) {
  const M = Pose.planeToImage([0.1, tilt * DEG, 0.05, 0, 0, Math.log(distance), Math.log(f)]);
  return (X, Y, s = 0) => {
    const q = M[6] * X + M[7] * Y + M[8];
    return { x: CAM.cx + (M[0] * X + M[1] * Y + M[2]) / q + s * gauss(), y: CAM.cy + (M[3] * X + M[4] * Y + M[5]) / q + s * gauss(), s: s || 1 };
  };
}
const rect = (at, x, y, w, h, s) => [at(x, y, s), at(x + w, y, s), at(x + w, y + h, s), at(x, y + h, s)];

t('exact corners give the exact length', () => {
  const at = shot(1500), cal = Pose.calibrate(rect(at, -500, 0, 297, 210), 297, 210, CAM, false);
  near(Pose.measure(cal, at(-500, 250), at(500, 250)).mm, 1000, 0.05);
  assert.ok(!cal.swapped && !cal.mismatch);
});

t('a wrong focal length in the photo data is absorbed', () => {
  const at = shot(1500, CAM.f * 1.07), cal = Pose.calibrate(rect(at, -500, 0, 297, 210), 297, 210, CAM, false);
  near(Pose.measure(cal, at(-500, 250), at(500, 250)).mm, 1000, 10);
});

t('swapped width and height are detected, and presets need no orientation', () => {
  const at = shot(1000), c = rect(at, -300, 0, 297, 210, 2);
  for (const anyWay of [false, true]) {
    const cal = Pose.calibrate(c, 210, 297, CAM, anyWay);
    assert.ok(cal.swapped);
    near(Pose.measure(cal, at(-300, 250), at(300, 250)).mm, 600, 18);
  }
});

t('camera distance and tilt are reported, and a false reference gives a false distance', () => {
  const at = shot(1500), c = rect(at, -148.5, -105, 297, 210);
  const v = Pose.viewpoint(Pose.calibrate(c, 297, 210, CAM, true));
  near(v.distance, 1500, 15); near(v.tilt, 20.8, 1.5);
  // A wall panel of A4 shape but five times the size, taken for A4: the camera seems five times too close.
  const panel = rect(shot(2500), -742.5, -525, 1485, 1050);
  near(Pose.viewpoint(Pose.calibrate(panel, 297, 210, CAM, true)).distance, 500, 10);
});

t('wrong reference object is flagged', () => {
  const at = shot(600), c = rect(at, -150, 0, 297, 210, 1);
  assert.ok(Pose.calibrate(c, 297, 297, CAM, false).mismatch);
});

t('A4, 1 m target at 1.5 m, 2 px corners: within 3 %, and better than a free homography', () => {
  const now = [], old = []; let covered = 0;
  for (let i = 0; i < 200; i++) {
    const at = shot(1500), c = rect(at, -500, 0, 297, 210, 2), a = at(-500, 250, 2), b = at(500, 250, 2);
    const r = Pose.measure(Pose.calibrate(c, 297, 210, CAM, true), a, b);
    now.push(Math.abs(r.mm / 1000 - 1)); if (Math.abs(r.mm - 1000) <= r.err) covered++;
    old.push(Math.abs(G.measure({ type: 'rect', H: G.planeFromRect(c, 297, 210).H }, a, b) / 1000 - 1));
  }
  const p95 = v => v.sort((x, y) => x - y)[189];
  const p = p95(now), q = p95(old);
  assert.ok(p < 0.03, 'p95 ' + p); assert.ok(p < q / 2, `new ${p} old ${q}`);
  assert.ok(covered >= 180, 'the stated ± should cover the truth, covered ' + covered + '/200');
});

t('a card far away reports that it cannot be trusted', () => {
  const at = shot(2500), c = rect(at, -700, 0, 85.6, 53.98, 9);
  const r = Pose.measure(Pose.calibrate(c, 85.6, 53.98, CAM, true), at(-700, 100, 9), at(700, 100, 9));
  assert.ok(!(r.err / r.mm < 0.25), 'reported ' + r.err / r.mm);
});

t('EXIF: focal length is read in both byte orders, junk is ignored', () => {
  for (const le of [true, false]) {
    const b = new ArrayBuffer(120), v = new DataView(b), T = 12;
    v.setUint16(0, 0xffd8); v.setUint16(2, 0xffe1); v.setUint16(4, 110); v.setUint32(6, 0x45786966);
    v.setUint16(T, le ? 0x4949 : 0x4d4d); v.setUint16(T + 2, 42, le); v.setUint32(T + 4, 8, le);
    const entry = (o, tag, type, val) => { v.setUint16(o, tag, le); v.setUint16(o + 2, type, le); v.setUint32(o + 4, 1, le); type === 3 ? v.setUint16(o + 8, val, le) : v.setUint32(o + 8, val, le); };
    v.setUint16(T + 8, 1, le); entry(T + 10, 0x8769, 4, 26);
    v.setUint16(T + 26, 3, le); entry(T + 28, 0xa002, 4, 4032); entry(T + 40, 0xa003, 4, 2268); entry(T + 52, 0xa405, 3, 26);
    const e = Exif.parse(b);
    assert.deepStrictEqual(e, { f35: 26, zoom: 1, width: 4032, height: 2268 });
    near(Exif.camera(e, 2268, 4032).f, 3028, 1);
    assert.ok(Exif.camera(e, 2268, 4032).known);
    assert.ok(!Exif.camera(e, 2000, 2000).known, 'a cropped photo is not trusted');
  }
  assert.strictEqual(Exif.parse(new ArrayBuffer(10)), null);
  assert.strictEqual(Exif.camera(null, 4000, 3000).known, false);
});

/* Greyscale picture of a rounded card with noise; soft 1 px edges. */
function picture(quad, radius, fg = 200, bg = 110) {
  const w = 700, h = 500, g = new Float32Array(w * h), H = G.homography(quad, [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 190 }, { x: 0, y: 190 }]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = G.applyH(H, { x, y }), dx = Math.abs(p.x - 150) - 150 + radius, dy = Math.abs(p.y - 95) - 95 + radius;
    const d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius;
    const a = Math.max(0, Math.min(1, 0.5 - d));
    g[y * w + x] = bg + (fg - bg) * a + 4 * gauss();
  }
  return { g, w, h };
}

t('corner snapping turns 15 px taps into sub-pixel corners, rounded card included', () => {
  const quad = [{ x: 160, y: 120 }, { x: 520, y: 150 }, { x: 505, y: 360 }, { x: 150, y: 370 }];
  const { g, w, h } = picture(quad, 12);
  const off = [[12, -9], [-10, 11], [9, 12], [-13, -8]];
  const got = Refine.refineQuad(g, w, h, quad.map((p, i) => ({ x: p.x + off[i][0], y: p.y + off[i][1] })), 30);
  assert.ok(got, 'should find all four sides');
  got.forEach((p, i) => near(Math.hypot(p.x - quad[i].x, p.y - quad[i].y), 0, 1, 'corner ' + i));
});

t('corner snapping gives up on a blank wall', () => {
  const g = new Float32Array(300 * 300).map(() => 128 + 2 * gauss());
  assert.strictEqual(Refine.refineQuad(g, 300, 300, [{ x: 60, y: 60 }, { x: 240, y: 60 }, { x: 240, y: 240 }, { x: 60, y: 240 }], 20), null);
});

console.log(`\n${n} tests passed`);
