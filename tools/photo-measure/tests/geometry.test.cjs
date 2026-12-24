// Unit tests for Photo Measure geometry. Run: node tools/photo-measure/tests/geometry.test.cjs
'use strict';
const assert = require('assert');
const G = require('../js/geometry.js');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b}, got ${a}`);

t('line reference scale and measure', () => {
  const mmPerPx = G.scaleFromLine({ x: 100, y: 100 }, { x: 400, y: 100 }, 856); // 300 px = 85.6 cm
  near(mmPerPx, 856 / 300, 1e-12);
  near(G.measure({ type: 'line', mmPerPx }, { x: 0, y: 0 }, { x: 0, y: 150 }), 428, 1e-9);
});

t('line reference rejects zero length and bad input', () => {
  assert.strictEqual(G.scaleFromLine({ x: 1, y: 1 }, { x: 1, y: 1 }, 100), null);
  assert.strictEqual(G.scaleFromLine({ x: 1, y: 1 }, { x: 5, y: 1 }, 0), null);
  assert.strictEqual(G.scaleFromLine({ x: 1, y: 1 }, { x: 5, y: 1 }, NaN), null);
});

t('corner ordering accepts any tap order', () => {
  const tl = { x: 10, y: 10 }, tr = { x: 90, y: 12 }, br = { x: 95, y: 80 }, bl = { x: 5, y: 85 };
  for (const order of [[tl, tr, br, bl], [br, tl, bl, tr], [bl, br, tr, tl]]) {
    assert.deepStrictEqual(G.orderCorners(order), [tl, tr, br, bl]);
  }
});

t('degenerate quad is rejected', () => {
  const line = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }];
  assert.strictEqual(G.planeFromRect(line, 100, 100), null);
  assert.strictEqual(G.planeFromRect([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], 0, 100), null);
});

// Synthetic camera: plane (mm) -> image (px) with a strong perspective homography,
// at the scale of a 4032 x 2268 phone photo.
const P = [3.2, 0.45, 900, -0.25, 2.9, 400, 0.00035, 0.00012, 1];
const toImage = p => G.applyH(P, p);

t('rectangle reference recovers true lengths under perspective', () => {
  const W = 1200, H = 900; // e.g. a 120 x 90 cm window frame
  const corners = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }].map(toImage);
  const shuffled = [corners[2], corners[0], corners[3], corners[1]];
  const plane = G.planeFromRect(shuffled, W, H);
  assert.ok(plane, 'plane should solve');
  const cal = { type: 'rect', H: plane.H };
  // Diagonal of the reference and an arbitrary segment inside the plane.
  near(G.measure(cal, corners[0], corners[2]), Math.hypot(W, H), 1e-6, 'diagonal');
  near(G.measure(cal, toImage({ x: 200, y: 150 }), toImage({ x: 650, y: 750 })), Math.hypot(450, 600), 1e-6, 'inner segment');
  // A segment beyond the reference rectangle (same plane) is still correct.
  near(G.measure(cal, toImage({ x: -300, y: 1000 }), toImage({ x: 1500, y: 1000 })), 1800, 1e-6, 'outside segment');
});

t('naive line scale is wrong under the same perspective (why rect mode exists)', () => {
  const a = toImage({ x: 0, y: 0 }), b = toImage({ x: 1200, y: 0 });
  const cal = { type: 'line', mmPerPx: G.scaleFromLine(a, b, 1200) };
  const err = Math.abs(G.measure(cal, toImage({ x: 0, y: 900 }), toImage({ x: 1200, y: 900 })) - 1200) / 1200;
  assert.ok(err > 0.02, 'expected noticeable perspective error, got ' + err);
});

t('1 px tap noise on a large reference stays under 1 %', () => {
  const W = 1200, H = 900;
  const corners = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }].map(toImage);
  const noisy = corners.map((p, i) => ({ x: p.x + (i % 2 ? 1 : -1), y: p.y + (i < 2 ? 1 : -1) }));
  const cal = { type: 'rect', H: G.planeFromRect(noisy, W, H).H };
  const got = G.measure(cal, toImage({ x: 0, y: 450 }), toImage({ x: 1200, y: 450 }));
  assert.ok(Math.abs(got - 1200) / 1200 < 0.01, 'got ' + got);
});

t('format length in cm, mm, inch and m', () => {
  assert.strictEqual(G.formatLength(1234.5, 'cm'), '123.5 cm');
  assert.strictEqual(G.formatLength(1234.5, 'mm'), '1235 mm');
  assert.strictEqual(G.formatLength(1234.5, 'm'), '1.235 m');
  assert.strictEqual(G.formatLength(254, 'in'), '10.00 in');
  assert.strictEqual(G.formatLength(NaN, 'cm'), '—');
});

console.log(`\n${n} tests passed`);
