// Xiaomi scale: record parsing, the simulated Bluetooth exchange and what gets stored. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOCK, HISTORY, SERVICE, WEIGHT, connect, parseRecord, receive, store } from '../vital-x/js/scale.js';
import { complete } from '../vital-x/js/schema.js';
import { join, split } from '../vital-x/js/cloud.js';

const NOW = Date.parse('2026-12-27T00:00:00Z'); // 08:00 in Taipei
const rec = (kg, [y, mo, d, h, mi, s = 0], status = 0x22, raw = Math.round(kg * 200)) => [status, raw & 255, raw >> 8, y & 255, y >> 8, mo, d, h, mi, s];
const view = bytes => new DataView(new Uint8Array(bytes).buffer);
const at = (kg, stamp, extra = {}) => ({ kg, stamp, live: false, dated: true, ...extra });
const data = (days, scale) => complete({ coach: {}, days, scale });

test('records decode in every unit, and unsteady or impossible ones are dropped', () => {
  assert.deepEqual(parseRecord(view(rec(86.2, [2026, 12, 27, 7, 59, 30]))), { stamp: '2026-12-27T07:59:30', kg: 86.2 });
  assert.equal(parseRecord(view(rec(0, [2026, 12, 27, 7, 59], 0x23, 19000))).kg, 86.18);
  assert.equal(parseRecord(view(rec(0, [2026, 12, 27, 7, 59], 0x32, 17240))).kg, 86.2);
  assert.equal(parseRecord(view(rec(86.2, [2026, 12, 27, 7, 59], 0x02))), null);
  assert.equal(parseRecord(view(rec(86.2, [2026, 12, 27, 7, 59], 0xA2))), null);
  assert.equal(parseRecord(view(rec(5, [2026, 12, 27, 7, 59]))), null);
  assert.equal(parseRecord(view(rec(86.2, [2026, 2, 31, 7, 59]))).stamp, '');
  assert.equal(parseRecord(view([1, 2, 3])), null);
});

// Behaves like the documented scale and, like Chrome, rejects overlapping operations.
function fakeScale({ clock = [2026, 12, 27, 8, 0, 0], past = [], service = true, noHistory = false } = {}) {
  const log = [], on = {}; let busy = false, drop;
  const op = async (name, fn) => { if (busy) throw Error('GATT operation already in progress.'); busy = true; await new Promise(r => setImmediate(r)); busy = false; log.push(name); return fn?.(); };
  const emit = (id, bytes) => on[id]?.({ target: { value: view(bytes) } });
  const channel = id => ({
    addEventListener: (_, f) => { on[id] = f; }, startNotifications: () => op('notify ' + id),
    readValue: () => op('read ' + id, () => view([clock[0] & 255, clock[0] >> 8, ...clock.slice(1), 0, 0, 0])),
    writeValueWithResponse: bytes => op('write ' + id + ' ' + [...bytes].join(','), () => {
      if (id !== HISTORY) return;
      if (bytes[0] === 1 && bytes[1] === 255) emit(id, [1, past.length, 255, 255, bytes[3], bytes[4]]);
      if (bytes[0] === 2) { for (let i = 0; i < past.length; i += 2) emit(id, past.slice(i, i + 2).flat()); emit(id, [3]); }
    })
  });
  const gatt = { connected: true, disconnect() { gatt.connected = false; }, connect: async () => ({ getPrimaryService: async id => {
    assert.equal(id, SERVICE); if (!service) throw Error('x');
    return { getCharacteristic: id => op('find ' + id, () => { if (noHistory && id === HISTORY) throw Error('x'); return channel(id); }) }; } }) };
  return { log, gatt, live: bytes => emit(WEIGHT, bytes), drop: () => drop(),
    bluetooth: { requestDevice: async () => ({ gatt, addEventListener: (_, f) => { drop = f; }, removeEventListener() {} }) } };
}
async function session(scale) {
  const got = { live: [], history: [], states: [], ended: 0 };
  got.stop = await connect({ bluetooth: scale.bluetooth, now: () => NOW, onLive: r => got.live.push(r), onHistory: l => got.history.push(...l), onState: s => got.states.push(s), onEnd: () => got.ended++ });
  await new Promise(r => setTimeout(r, 10));
  return got;
}
test('one connection gives live weight and stored records, and never marks them as received', async () => {
  const scale = fakeScale({ past: [rec(86.4, [2026, 12, 25, 7, 0]), rec(55, [2026, 12, 25, 7, 5]), rec(86.3, [2026, 12, 26, 7, 0]), rec(86, [2027, 5, 1, 7, 0])] });
  const got = await session(scale);
  assert.deepEqual(got.history.map(r => [r.kg, r.dated]), [[86.4, true], [55, true], [86.3, true]]);
  scale.live(rec(80, [2026, 12, 27, 8, 0], 0x02)); scale.live(rec(86.2, [2026, 12, 27, 8, 0, 5]));
  assert.deepEqual(got.live, [{ kg: 86.2, stamp: '2026-12-27T08:00:05', live: true, dated: true }]);
  const writes = scale.log.filter(x => x.startsWith('write ' + HISTORY)).map(x => x.split(' ')[2]);
  assert.deepEqual(writes, ['1,150,138,189,98', '1,255,255,86,88', '2', '3']);
  assert.ok(scale.log.includes(`write ${CLOCK} 234,7,12,27,8,0,0,0,0,1`));
  scale.drop(); assert.equal(got.ended, 1);
  got.stop(); assert.equal(scale.gatt.connected, false);
});
test('a wrong scale clock marks stored dates as doubtful but keeps live weight on today', async () => {
  const scale = fakeScale({ clock: [2020, 1, 1, 0, 0, 0], past: [rec(86.4, [2020, 1, 1, 0, 0])] }), got = await session(scale);
  assert.equal(got.history[0].dated, false);
  scale.live(rec(86.2, [2020, 1, 1, 0, 1]));
  assert.equal(got.live[0].stamp, '2026-12-27T08:00:00');
  got.stop();
});
test('live weight works without history, and other devices are explained', async () => {
  const scale = fakeScale({ noHistory: true }), got = await session(scale);
  scale.live(rec(86.2, [2026, 12, 27, 8, 0])); assert.equal(got.live.length, 1); got.stop();
  const other = fakeScale({ service: false });
  await assert.rejects(session(other), /體重服務/); assert.equal(other.gatt.connected, false);
});

test('only weights close to this account are ticked, and nobody is guessed without a record', () => {
  const list = [at(86.4, '2026-12-25T07:00:00'), at(55, '2026-12-25T07:05:00'), at(86.1, '2026-12-25T21:00:00'), at(86.3, '2026-12-26T07:00:00', { dated: false })];
  const mine = receive([], list, data({ '2026-12-20': { values: { weight: 86.5 } } }));
  assert.deepEqual(mine.map(r => [r.kg, r.pick]), [[86.3, false], [86.1, true], [55, false], [86.4, true]]);
  assert.ok(receive([], list, data({})).every(r => !r.pick));
  assert.equal(receive(mine, list, data({})).length, 4);
});
test('a new historical or live measurement keeps the legacy daily weight', () => {
  const own = data({ '2026-12-27': { values: { weight: 86.5, height: 175 } } });
  assert.equal(receive([], [at(86.2, '2026-12-27T07:00:00')], own)[0].pick, true);
  const inbox = receive([], [at(86.2, '2026-12-27T07:00:00', { live: true })], own);
  assert.equal(inbox[0].pick, true);
  assert.equal(store(own, inbox), 1);
  assert.deepEqual(own.days['2026-12-27'].values, { weight: 86.2, height: 175 });
  assert.deepEqual(own.days['2026-12-27'].weights.map(r => [r.kg, r.time]), [[86.5, null], [86.2, '07:00:00']]);
});
test('saving keeps all ticked weights and remembers what was offered', () => {
  const own = data({ '2026-12-20': { values: { weight: 86.5 } } });
  const list = [at(86.4, '2026-12-25T07:00:00'), at(86.1, '2026-12-25T21:00:00'), at(55, '2026-12-26T07:00:00')];
  const inbox = receive([], list, own); inbox.forEach(r => { r.pick = r.kg > 60; });
  assert.equal(store(own, inbox), 1);
  assert.equal(own.days['2026-12-25'].values.weight, 86.4);
  assert.deepEqual(own.days['2026-12-25'].weights.map(r => r.kg), [86.4, 86.1]);
  assert.equal(own.days['2026-12-26'], undefined);
  const again = complete(join(split(own)));
  assert.equal(again.scale.seen, '2026-12-26T07:00:00');
  const next = receive([], [...list, at(86, '2026-12-27T07:00:00')], again);
  assert.deepEqual(next.filter(r => !r.old).map(r => r.kg), [86]);
  assert.equal(complete({ coach: {}, days: {}, scale: { seen: '<b>' } }).scale.seen, '');
});
