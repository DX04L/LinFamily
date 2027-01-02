// Pure logic for the AI board, blood pressure, checkups and cloud documents. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyOps, cleanBoard, cleanOps, toggleGoal, GOALS } from '../vital-x/js/board.js';
import { connect, glance, level, parseMeasurement, sfloat, support, week722 } from '../vital-x/js/bp.js';
import { cleanEvents, cleanReport, compare, followUps, partDate, putEvent, search, timeline } from '../vital-x/js/reports.js';
import { changes, createCloud, join, recordOf, split, Conflict } from '../vital-x/js/cloud.js';
import { complete } from '../vital-x/js/schema.js';
import { aiContext } from '../vital-x/js/workspace.js';
import { roomForThumb } from '../vital-x/js/plate.js';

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
  await assert.rejects(one.load(), /請先登入/);
  for (const c of [one, two]) c.use(recordOf('any-uid', true));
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
test('status updates sit beside the report, link to a finding and never edit its text', () => {
  const r = cleanReport(report('2026-01-02', 90, { findings: [{ id: 'aa', title: '項目甲', advice: '建議甲' }, { id: 'bb', title: '項目乙' }] }));
  const data = { events: [], checkups: { [r.id]: r } }, base = { kind: 'surgery', title: '示範手術', added: '2026-12-01' };
  Object.assign(data, putEvent(data, { ...base, id: 'e1', date: '2026-03', report: r.id, finding: 'aa' }, 'done'));
  Object.assign(data, putEvent(data, { ...base, id: 'e2', date: '', title: '沒有連結的更新' }, 'done'));
  assert.deepEqual(data.checkups[r.id].findings.map(f => [f.title, f.advice, f.status]), [['項目甲', '建議甲', 'done'], ['項目乙', '', 'open']]);
  assert.deepEqual(r.findings.map(f => f.status), ['open', 'open']);
  Object.assign(data, putEvent(data, { ...data.events[0], title: '改過' }, undefined));
  assert.deepEqual(timeline(data.events).map(e => e.title), ['沒有連結的更新', '改過']);
  assert.equal(data.checkups[r.id].findings[0].status, 'done');
  assert.deepEqual(['2026', '2026-12', '2026-12-10', '2026-13', '12/2026', null].map(partDate), ['2026', '2026-12', '2026-12-10', '', '', '']);
  assert.deepEqual(cleanEvents([{ id: 'x', title: '<b>', kind: '__proto__' }, { id: 'x', title: '重複' }, { title: '沒有 id' }]).map(e => [e.title, e.kind]), [['＜b＞', 'other']]);
  const kept = complete({ coach: {}, days: {}, events: data.events, checkups: data.checkups });
  assert.deepEqual(join(split(kept)).events, data.events);
  assert.deepEqual(complete({ coach: {}, days: {} }).events, []);
  const seen = aiContext({ ...kept, events: [{ ...data.events[0], note: '某醫院' }] }, '2026-12-25', 'move');
  assert.deepEqual(seen.updatesAfterCheckup, [{ date: '2026-03', kind: '手術', title: '改過', about: '項目甲' }]);
  assert.deepEqual(seen.checkup.openFollowUps, ['項目乙']);
});
test('each account reads and writes only its own record', async () => {
  globalThis.window = { firebase: { firestore: { FieldValue: { serverTimestamp: () => 'now' } } } };
  assert.deepEqual([recordOf('a', false), recordOf('b', false), recordOf('a', true), recordOf('b', true)], ['a', 'b', 'darren', 'darren']);
  const store = new Map(), open = async id => { const c = createCloud(async () => fakeDb(store)); c.use(id); return [c, (await c.load()).data]; };
  const [a, blank] = await open('a');
  await a.save(blank, { ...blank, days: { '2026-12-01': { values: { weight: 70 } } } });
  assert.deepEqual([...store.keys()], ['users/a/health/m-2026-12']);
  assert.deepEqual((await open('b'))[1].days, {}); assert.deepEqual((await open('darren'))[1].days, {});
  assert.equal((await open('a'))[1].days['2026-12-01'].values.weight, 70);
});

test('meal thumbnails survive a reload only as small JPEGs, and never crowd out a month', () => {
  const meal = { id: 'a', name: '便當', source: 'AI', time: '12:00', kcal: 1, fat: 0, carbs: 0, sugar: null, tags: [] };
  const thumbs = ['data:image/jpeg;base64,/9j/4AAQ', 'https://x.test/a.jpg', 'data:image/svg+xml;base64,AAAA', 'data:image/jpeg;base64,' + 'A'.repeat(20000)];
  const out = complete({ coach: {}, days: { '2026-12-27': { meals: thumbs.map(thumb => ({ ...meal, thumb })) } } });
  assert.deepEqual(out.days['2026-12-27'].meals.map(m => m.thumb), [thumbs[0], undefined, undefined, undefined]);
  assert.equal(out.days['2026-12-27'].meals.length, 4);
  const full = { '2026-12-01': { meals: [{ ...meal, thumb: 'A'.repeat(700000) }] } };
  assert.equal(roomForThumb(full, '2026-12-27'), false);
  assert.equal(roomForThumb(full, '2027-01-01'), true);
});
test('overview shows the latest reading and falls back to the last one that has a pulse', () => {
  const r = (time, sys, dia, pulse) => ({ id: time, time, sys, dia, pulse, src: 'manual' });
  const days = { '2026-12-10': { bp: [r('07:00', 150, 95, 90)] }, '2026-12-24': { bp: [r('07:00', 130, 80, 70)] }, '2026-12-25': { bp: [r('21:00', 124, 78, null), r('07:00', 128, 82, 74)] }, '2026-12-26': { bp: [r('07:00', 190, 120, 99)] } };
  const g = glance(days, '2026-12-25');
  assert.equal(g.last.sys, 124); assert.equal(g.pulse.pulse, 74); assert.equal(g.weekPulse, 72); assert.equal(g.week.count, 3);
  assert.deepEqual([glance({}, '2026-12-25').last, glance({}, '2026-12-25').pulse, glance({}, '2026-12-25').weekPulse], [null, null, null]);
});
