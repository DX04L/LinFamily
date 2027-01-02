// Device list: known models, cleaning and storage. Synthetic data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODELS, cleanDevices, fromModel, known, label, ofKind, ownerDevices } from '../vital-x/js/devices.js';
import { complete } from '../vital-x/js/schema.js';
import { changes, join, split } from '../vital-x/js/cloud.js';

const base = devices => complete({ coach: {}, days: {}, devices });
test('every known model survives cleaning unchanged and is recognised however it is typed', () => {
  for (const id of Object.keys(MODELS)) {
    const d = fromModel(id);
    assert.deepEqual(cleanDevices([d]), [d]); assert.equal(known(d), MODELS[id]);
  }
  assert.deepEqual(ownerDevices().map(label), ['AOJ-33A', '小米 XMTZC01HM']);
  assert.equal(known({ model: ' aoj-33a ' }), MODELS['aoj-33a']); assert.equal(known({ model: 'constructor' }), null);
});
test('damaged, duplicate and unnamed devices are dropped and markup is neutralised', () => {
  const out = cleanDevices([{ id: 'a', model: '<b>X', kind: '__proto__', specs: '甲：1\n\n乙：2' }, { id: 'a', model: 'Y' }, { id: 'b', model: '' }, null, { model: 'Z' }]);
  assert.equal(out.length, 1); assert.equal(out[0].kind, 'other'); assert.ok(!out[0].model.includes('<')); assert.equal(out[0].specs, '甲：1\n乙：2');
});
test('the list round-trips, an emptied list stays empty and a missing one stays missing', () => {
  const data = base(ownerDevices());
  assert.deepEqual(complete(join(split(data))).devices, data.devices);
  assert.deepEqual(ofKind(data, 'scale').map(d => d.model), ['XMTZC01HM']);
  const emptied = { ...data, devices: [] };
  assert.deepEqual(Object.keys(changes(data, emptied)), ['main']);
  assert.deepEqual(complete(join(split(emptied))).devices, []);
  assert.equal('devices' in base(undefined), false);
});
