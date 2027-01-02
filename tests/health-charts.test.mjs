import test from 'node:test';
import assert from 'node:assert/strict';
import {curve, drawChart, lineChart} from '../vital-x/js/charts.js';

// Five readings within minutes, then single readings over the next days. Made-up numbers.
const when = ['01-01T20:00', '01-01T20:04', '01-01T20:08', '01-01T20:10', '01-01T20:11', '01-02T14:00', '01-03T07:00', '01-04T10:00', '01-04T10:05', '01-05T07:00'];
const points = base => when.map((w, i) => ({x: Date.parse('2026-' + w + 'Z'), label: w.slice(0, 5).replace('-', '/') + ' ' + w.slice(6), v: base + (i * 7) % 40}));
const spec = {series: [{name: 'A', points: points(110)}, {name: 'B', points: points(60)}], even: true, title: 't'};
const xs = svg => [...svg.matchAll(/class="pt[^"]*" data-x="([\d.]+)"/g)].map(m => +m[1]);

test('every reading in a burst gets its own visible node, on phone and desktop', () => {
  for (const width of [300, 990]) {
    const {svg, slots} = drawChart(spec, width), found = xs(svg), r = +svg.match(/class="pt[^"]*"[^>]* r="(\d)"/)[1];
    assert.equal(found.length, when.length * 2);
    const one = found.slice(0, when.length);
    for (let i = 1; i < one.length; i++) assert.ok(one[i] - one[i - 1] > r * 2, `${width}: nodes overlap`);
    assert.equal(slots.length, when.length);
  }
});
test('thirty readings, the most the page shows, still get separate nodes on a phone', () => {
  const many = Array.from({length: 30}, (_, i) => ({x: i, label: '01/01 00:00', v: 100 + i % 9}));
  const one = xs(drawChart({series: [{name: 'A', points: many}], even: true}, 300).svg);
  for (let i = 1; i < 30; i++) assert.ok(one[i] - one[i - 1] > 4);
});
test('each line is one unbroken path through its readings', () => {
  const lines = [...drawChart(spec, 990).svg.matchAll(/class="ln" d="([^"]+)"/g)].map(m => m[1]);
  assert.equal(lines.length, 2);
  for (const d of lines) { assert.equal(d.match(/M/g).length, 1); assert.equal(d.match(/C/g).length, when.length - 1); }
});
test('days are separated and named once', () => {
  const {svg} = drawChart(spec, 990);
  assert.equal(svg.match(/class="split"/g).length, 4);
  for (const day of ['01/01', '01/02', '01/03', '01/04', '01/05']) assert.equal(svg.split(`>${day}</text>`).length, 2, day);
});
test('the curve never bulges past the readings, and equal times stay finite', () => {
  const nums = curve([[0, 10], [10, 90], [20, 88], [20, 40], [30, 40]]).match(/-?[\d.]+,-?[\d.]+/g).map(p => +p.split(',')[1]);
  assert.ok(nums.every(y => y >= 10 && y <= 90));
});
test('time scale is kept when even is off, and names are escaped', () => {
  const p = [0, 1, 10].map(x => ({x, label: 'd' + x, v: x + 1}));
  const [a, b, c] = xs(drawChart({series: [{name: 'A', points: p}]}, 600).svg);
  assert.ok(Math.abs((c - a) / (b - a) - 10) < 0.1);
  assert.ok(!lineChart([{name: '<b>"', points: p}]).includes('<b>'));
  assert.equal(lineChart([{name: 'A', points: p.slice(0, 1)}]), '');
});
