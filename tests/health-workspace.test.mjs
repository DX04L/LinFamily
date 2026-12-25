// Pure logic for the AI board, blood pressure, checkups and cloud documents. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOps, cleanBoard, cleanOps, toggleGoal, GOALS } from '../health/js/board.js';
import { connect, level, parseMeasurement, sfloat, support, week722 } from '../health/js/bp.js';
import { cleanReport, compare, followUps, search } from '../health/js/reports.js';
import { changes, createCloud, join, split, Conflict } from '../health/js/cloud.js';

const note = (id, t = 'x') => ({ id, type: 'note', title: id, text: t });

test('every goal yields a valid starter board, and unticking removes only its own blocks', () => {
  for (const tab of ['diet', 'move']) for (const goal of Object.keys(GOALS[tab])) {
    const on = toggleGoal(tab, goal, [note('mine')], []);
    assert.deepEqual(on.goals, [goal]);
    assert.ok(on.board.length >= 2, goal);
    assert.deepEqual(cleanBoard(on.board), on.board);
    assert.deepEqual(toggleGoal(tab, goal, on.board, on.goals), { goals: [], board: [note('mine')] });
  }
});
test('AI operations are whitelisted, stripped of markup, and cannot damage unrelated blocks', () => {
  const ops = cleanOps('diet', [
    { op: 'put', after: 'a', block: { id: 'n', type: 'checklist', title: '<b>早餐</b>', items: [{ text: '蛋' }, { text: '' }, null], onclick: 'x' } },
    { op: 'put', block: { id: 'BAD ID', type: 'note', text: 'x' } }, { op: 'put', block: { id: 'h', type: 'html', text: 'x' } },
    { op: 'remove', id: 'missing' }, { op: 'plan', items: [{ name: '跑步' }] }, { op: 'eval' }, null, { op: 'goals', goals: ['glucose', '__proto__', 'baduan'] },
    { op: 'order', ids: ['b'] }]);
  assert.deepEqual(ops.map(o => o.op), ['put', 'remove', 'goals', 'order']);
  assert.doesNotMatch(JSON.stringify(ops), /[<>]|onclick/);
  const before = [note('a'), note('b')], out = applyOps(before, [], ops);
  assert.deepEqual(out.board.map(b => b.id), ['b', 'a', 'n']);
  assert.deepEqual(out.goals, ['glucose']);
  assert.equal(out.changed, 3); // removing a missing id is not a change
  assert.deepEqual(before.map(b => b.id), ['a', 'b']);
});

// flags, sys, dia, map, [y,m,d,h,mi,s], pulse, user
function packet({ flags = 0x0e, sys = 134, dia = 86, when = [2026, 12, 20, 7, 5, 0], pulse = 72, user = 1 } = {}) {
  const v = new DataView(new ArrayBuffer(19));
  v.setUint8(0, flags); v.setUint16(1, sys, true); v.setUint16(3, dia, true); v.setUint16(5, 100, true);
  v.setUint16(7, when[0], true); when.slice(1).forEach((n, i) => v.setUint8(9 + i, n));
  v.setUint16(14, pulse, true); v.setUint8(16, user);
  return v;
}
const NOW = Date.parse('2026-12-25T04:00:00Z');
test('Bluetooth measurement packets', () => {
  assert.equal(Math.round(sfloat(0xF551) * 10), 1361); assert.equal(sfloat(0x07ff), null); assert.equal(sfloat(0x0800), null);
  assert.deepEqual(parseMeasurement(packet(), NOW), { date: '2026-12-20', time: '07:05', sys: 134, dia: 86, pulse: 72, user: 1, dated: true });
  const unset = parseMeasurement(packet({ when: [2099, 1, 1, 0, 0, 0] }), NOW);
  assert.deepEqual([unset.date, unset.time, unset.dated], ['2026-12-25', '12:00', false]);
  assert.equal(parseMeasurement(packet({ when: [2026, 2, 31, 7, 0, 0] }), NOW).dated, false);
  assert.equal(parseMeasurement(packet({ sys: 0x07ff }), NOW), null);
  assert.equal(parseMeasurement(packet({ sys: 80, dia: 90 }), NOW), null);
  assert.equal(parseMeasurement(new DataView(new ArrayBuffer(3)), NOW), null);
  // kPa: 17.9 / 11.5
  assert.deepEqual((({ sys, dia }) => [sys, dia])(parseMeasurement(packet({ flags: 0x0f, sys: 0xF0B3, dia: 0xF073 }), NOW)), [134, 86]);
});
test('connect uses the standard service, forwards readings and explains unsupported devices', async () => {
  const seen = [], states = []; let listener, closed = 0;
  const channel = { addEventListener: (_, f) => { listener = f; }, startNotifications: async () => listener({ target: { value: packet() } }) };
  const device = missing => ({ addEventListener() {}, removeEventListener() {}, gatt: { connected: true, disconnect() { closed++; }, connect: async () => ({ getPrimaryService: async id => {
    assert.equal(id, 0x1810); if (missing) throw Error('x'); return { getCharacteristic: async c => { assert.equal(c, 0x2A35); return channel; } }; } }) } });
  const stop = await connect({ onReading: r => seen.push(r), onState: s => states.push(s), bluetooth: { requestDevice: async () => device() } });
  assert.equal(seen[0].sys, 134); stop(); assert.equal(closed, 1);
  await assert.rejects(connect({ onReading() {}, onState() {}, bluetooth: { requestDevice: async () => device(true) } }), /標準血壓服務/);
  assert.equal(closed, 2);
  assert.match(support({ platform: 'MacIntel', maxTouchPoints: 5 }), /iPhone/); assert.equal(support({ bluetooth: { requestDevice() {} } }), '');
});
test('722 average and levels', () => {
  const r = (time, sys, dia) => ({ id: time.replace(':', ''), time, sys, dia, pulse: null });
  const w = week722({ '2026-12-10': { bp: [r('07:00', 200, 120)] }, '2026-12-20': { bp: [r('07:00', 130, 80), r('07:02', 140, 90), r('21:00', 120, 76)] } }, '2026-12-25');
  assert.deepEqual(w, { all: { sys: 130, dia: 82, count: 3 }, morning: { sys: 135, dia: 85, count: 2 }, evening: { sys: 120, dia: 76, count: 1 }, sessions: 1 });
  assert.deepEqual([level({ sys: 129, dia: 79 }), level({ sys: 120, dia: 80 }), level({ sys: 180, dia: 90 }), level({ sys: null })], ['ok', 'high', 'severe', '']);
});

const report = (date, ldl, extra = {}) => ({ date, items: [{ key: 'ldl', value: ldl, unit: 'mg/dL', flag: 'H' }, { key: 'urine-protein', name: '尿蛋白', text: 'NEGATIVE' }], ...extra });
test('reports drop unknown fields, compare years and keep follow-ups', () => {
  const a = cleanReport({ ...report('2025-01-02', 100), patient: 'SECRET' }), b = cleanReport(report('2026-01-02', 90.5, { findings: [{ title: '追蹤項目', level: 1, due: '2026-04-02' }] }));
  assert.doesNotMatch(JSON.stringify(a), /SECRET/);
  assert.equal(cleanReport({ date: '2026-13-40', items: a.items }), null); assert.equal(cleanReport({ date: '2026-01-01', items: [] }), null);
  const c = compare({ [a.id]: a, [b.id]: b });
  assert.equal(c.lines[0].delta, -9.5); assert.equal(c.lines[1].delta, null);
  const other = compare({ a, b: { ...b, items: [{ ...b.items[0], unit: 'mmol/L' }] } });
  assert.equal(other.lines[0].delta, null);
  assert.equal(followUps({ a, b })[0].title, '追蹤項目');
  assert.deepEqual(search({ a, b }, '2026 異常').map(r => [r.items.length, r.findings.length]), [[1, 1]]);
  assert.equal(search({ a, b }, ' '), null); assert.deepEqual(search({ a, b }, '沒有這項'), []);
});
test('comparison signs survive cleaning without leaving markup', () => {
  const r = cleanReport({ date: '2026-01-01', items: [{ key: 'cea', text: '< 1.73', ref: '<= 5.0' }] });
  assert.deepEqual([r.items[0].text, r.items[0].ref], ['＜ 1.73', '＜= 5.0']);
});
test('a blank or null reading is missing, never zero', () => {
  const r = cleanReport({ date: '2026-01-01', items: [{ key: 'ldl', value: null }, { key: 'hdl', value: '' }, { key: 'tg', value: 0 }, { key: 'tc', value: null, text: '未測' }] });
  assert.deepEqual(r.items.map(x => [x.key, x.value]), [['tg', 0], ['tc', null]]);
});

// Minimal transaction semantics over a Map: enough to prove stale writers are rejected.
function fakeDb(store) {
  const ref = (path, id) => ({ id, key: path + '/' + id });
  const snap = r => ({ id: r.id, exists: store.has(r.key), data: () => store.get(r.key) });
  const collection = path => ({ doc: id => ({ ...ref(path, id), collection: n => collection(`${path}/${id}/${n}`), get: async () => snap(ref(path, id)), set: async v => store.set(path + '/' + id, v), delete: async () => store.delete(path + '/' + id) }),
    get: async () => { const l = [...store.keys()].filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/')).map(k => snap(ref(path, k.slice(path.length + 1)))); return { empty: !l.length, forEach: f => l.forEach(f) }; } });
  return { collection, runTransaction: async fn => fn({ get: async r => snap(r), set: (r, v) => store.set(r.key, v), delete: r => store.delete(r.key) }) };
}
test('cloud documents round-trip, write only what changed and reject stale devices', async () => {
  globalThis.window = { firebase: { firestore: { FieldValue: { serverTimestamp: () => 'now' }, Blob: { fromUint8Array: b => ({ toUint8Array: () => b }) } } } };
  const store = new Map(), one = createCloud(async () => fakeDb(store)), two = createCloud(async () => fakeDb(store));
  const empty = (await one.load()).data;
  const v1 = { ...empty, days: { '2026-11-30': { values: { weight: 80 } }, '2026-12-01': { values: { weight: 79 } } }, checkups: { 'r-1': cleanReport(report('2026-01-02', 90), 'r-1') } };
  assert.deepEqual(join(split(v1)), v1);
  await one.save(empty, v1);
  assert.deepEqual([...store.keys()].sort(), ['c-r-1', 'm-2026-11', 'm-2026-12'].map(k => 'users/darren/health/' + k));
  const seen = (await two.load()).data;
  assert.deepEqual(seen, v1);
  const v2 = structuredClone(v1); v2.days['2026-12-01'].values.weight = 78;
  assert.deepEqual(Object.keys(changes(v1, v2)), ['m-2026-12']);
  await one.save(v1, v2);
  const stale = structuredClone(seen); stale.days['2026-12-01'].values.weight = 99;
  await assert.rejects(two.save(seen, stale), Conflict);
  assert.equal(store.get('users/darren/health/m-2026-12').body.days['2026-12-01'].values.weight, 78);
  const v3 = structuredClone(v2); delete v3.checkups['r-1'];
  await one.save(v2, v3); assert.ok(!store.has('users/darren/health/c-r-1'));
  const bytes = new Uint8Array(1900000).map((_, i) => i % 251), meta = await one.addFile(new File([bytes], 'a.pdf', { type: 'application/pdf' }));
  assert.equal(meta.parts, 3);
  assert.deepEqual(new Uint8Array(await (await one.getFile(meta)).arrayBuffer()), bytes);
  store.delete(`users/darren/health_files/${meta.key}_1`);
  await assert.rejects(one.getFile(meta), /不完整/);
});
