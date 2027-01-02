// Reconnecting to a remembered Bluetooth device, with and without Chrome's permission flag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { explainConnect, flagUrl, remember } from '../vital-x/js/remember.js';
import { connect } from '../vital-x/js/bp.js';

const memoryStore = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
function device(id, { hear = 5 } = {}) {
  const d = new EventTarget(); d.id = id; d.watching = 0;
  d.watchAdvertisements = async ({ signal }) => { d.watching++; signal.addEventListener('abort', () => d.watching--); if (hear) setTimeout(() => d.dispatchEvent(new Event('advertisementreceived')), hear); };
  return d;
}
const flagged = devices => () => ({ getDevices: async () => devices });
const plain = () => ({});

test('with the flag, a later visit finds the same device without the chooser', async () => {
  const store = memoryStore(), mine = device('b'), bluetooth = flagged([device('a'), mine]);
  let asked = 0; const ask = async () => { asked++; return mine; };
  const first = remember('scale', { store, bluetooth });
  assert.equal(first.known(), false); await first.find(ask); first.keep();
  const later = remember('scale', { store, bluetooth }); let waited = 0;
  assert.equal(later.known(), true);
  assert.equal(await later.find(ask, { onWait: () => waited++ }), mine);
  assert.deepEqual([asked, waited, mine.watching], [1, 1, 0]);
  assert.equal(remember('bp', { store, bluetooth }).known(), false);
  later.forget(); await later.find(ask); assert.equal(asked, 2);
});
test('without the flag, the device is remembered for this visit and a failure brings the chooser back', async () => {
  const store = memoryStore(), mine = new EventTarget(); mine.id = 'a'; let asked = 0; const ask = async () => { asked++; return mine; };
  const memory = remember('bp', { store, bluetooth: plain });
  await memory.find(ask); memory.keep(); await memory.find(ask); assert.equal(asked, 1);
  memory.failed(); await memory.find(ask); assert.equal(asked, 2);
  assert.equal(remember('bp', { store, bluetooth: plain }).known(), false);
});
test('a choice that never connected is not remembered, and a revoked one asks again', async () => {
  const store = memoryStore(), memory = remember('bp', { store, bluetooth: flagged([]) });
  await memory.find(async () => device('a')); assert.equal(memory.known(), false);
  store.setItem('vitalx_ble_bp', 'gone'); let asked = 0;
  await memory.find(async () => { asked++; return device('a'); }); assert.equal(asked, 1);
});
test('waiting stops on timeout or cancel and always stops listening', async () => {
  const store = memoryStore(), quiet = device('a', { hear: 0 }); store.setItem('vitalx_ble_bp', 'a');
  const memory = remember('bp', { store, bluetooth: flagged([quiet]), wait: 10 }), ask = () => assert.fail('chooser');
  await assert.rejects(memory.find(ask), { name: 'TimeoutError' }); assert.equal(quiet.watching, 0);
  const stop = new AbortController(), pending = remember('bp', { store, bluetooth: flagged([quiet]) }).find(ask, { signal: stop.signal });
  setTimeout(() => stop.abort(), 5);
  await assert.rejects(pending, { name: 'AbortError' }); assert.equal(quiet.watching, 0);
  assert.match(explainConnect({ name: 'TimeoutError' }, '血壓計', '請再量一次'), /記住的血壓計/);
  assert.match(flagUrl({ userAgent: 'Edg/1' }), /^edge:/);
});
test('the blood pressure connection reports when the monitor hangs up', async () => {
  let drop, ended = 0;
  const d = { addEventListener: (_, f) => { drop = f; }, removeEventListener() {}, gatt: { connected: true, disconnect() {}, connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => ({ addEventListener() {}, startNotifications: async () => {} }) }) }) } };
  await connect({ find: async () => d, bluetooth: { requestDevice: () => assert.fail('chooser') }, onReading() {}, onState() {}, onEnd: () => ended++ });
  drop(); assert.equal(ended, 1);
});
