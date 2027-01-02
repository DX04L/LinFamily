// Made-up numbers only. The Nexus side here is a small stand-in; its real rules are tested in second-brain-nexus/nexus.
import test from 'node:test';
import assert from 'node:assert/strict';
import {toRecords, stamp, applyRecords} from '../vital-x/js/sync-model.js';
import {nexusSync} from '../vital-x/js/nexus-sync.js';
import {FORMAT, validRecord} from '../vital-x/vendor/health-records.v1.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {complete} from '../vital-x/js/schema.js';
import {onRequestPost} from '../functions/api/vital-sync.js';
const D = '2030-01-10', at = '2030-01-10T01:00:00.000Z';
const data = (day = {}) => complete({coach: {}, days: {[D]: day}});
const row = {id: 'a1', time: '08:00', sys: 111, dia: 71, pulse: 60, src: 'ble'};
const edit = (before, fn) => { const after = structuredClone(before); fn(after.days[D], after); return [stamp(before, after, at), after]; };
test('adding, noting and deleting a reading are marked; other changes are not', () => {
  const [a, one] = edit(data(), d => { d.bp = [row]; }); assert.equal(a, true); assert.deepEqual(toRecords(one), [{id: 'bp:a1', kind: 'bp', fields: {date: D, time: '08:00', sys: 111, dia: 71, pulse: 60, src: 'ble'}, at, deleted: false}]);
  assert.equal(edit(one, d => { d.meals = []; })[0], false); assert.equal(edit(one, d => { d.bp[0].note = 'x'; })[0], true);
  const gone = edit(one, d => { d.bp = []; })[1], r = toRecords(complete(gone)); assert.equal(r.length, 1); assert.equal(r[0].deleted, true); });
test('an old daily weight keeps one identity when it becomes a list', () => {
  const old = data({values: {weight: 50}}), before = toRecords(old); assert.equal(before[0].id, 'weight:legacy-' + D);
  const [, next] = edit(old, d => { d.weights = [{id: 'legacy', kg: 50, time: null, src: 'legacy'}, {id: 'w2', kg: 51, time: '08:00:00', src: 'manual'}]; }); assert.deepEqual(toRecords(next).map(r => r.id), [before[0].id, 'weight:w2']); });
test('records from Nexus are added, moved, deleted and brought back; the daily weight follows', () => {
  const d = data({bp: [row]}), put = (...r) => { assert.equal(applyRecords(d, r, toRecords(d)), true); assert.deepEqual(toRecords(complete(d)).find(x => x.id === r[0].id), r[0]); };
  const w = {id: 'weight:n1', kind: 'weight', fields: {date: '2030-01-09', kg: 52, time: '07:00:00', src: 'manual'}, at, deleted: false}; put(w); assert.equal(d.days['2030-01-09'].values.weight, 52);
  const b = toRecords(d).find(r => r.kind === 'bp'); put({...b, at, deleted: true}); assert.equal(d.days[D].bp.length, 0); put({...b, at}); assert.equal(d.days[D].bp.length, 1); put({...b, at, fields: {...b.fields, date: '2030-01-08'}}); assert.equal(d.days[D].bp.length, 0); });
test('an answer is refused when the record was edited meanwhile, and bad records never get in', () => {
  const d = data({bp: [row]}), sent = toRecords(d); d.days[D].bp[0].note = 'new'; assert.equal(applyRecords(d, [{...sent[0], deleted: true}], sent), false); assert.equal(d.days[D].bp.length, 1);
  for (const f of [{sys: 9}, {date: '<b>'}, {time: '8'}]) assert.throws(() => applyRecords(d, [{...sent[0], fields: {...sent[0].fields, ...f}}], toRecords(d))); });
test('the client saves, then confirms; starts over after an edit; stays quiet when not connected', async () => {
  const app = {mode: 'cloud', owner: true, data: data({bp: [row]})}, seen = []; let edits = 1;
  const nexusRow = {id: 'bp:n1', kind: 'bp', fields: {date: D, time: '09:00', sys: 112, dia: 72, pulse: null, src: 'manual'}, at, deleted: false};
  const reply = o => new Response(JSON.stringify(o), {status: o.ok ? 200 : 503});
  const sync = nexusSync({app, token: async () => 't', fetch: async (u, o) => { const b = JSON.parse(o.body); assert.equal(b.format, FORMAT); seen.push(b.confirm ? 'confirm' : 'records'); return reply(b.confirm ? {ok: true} : {ok: true, token: 'k', save: b.records.some(r => r.id === 'bp:n1') ? [] : [nexusRow]}); },
    save: async fn => { if (edits-- > 0) return false; const next = structuredClone(app.data); if (!fn(next)) return false; app.data = next; return true; }});
  await sync.run(); assert.deepEqual(seen, ['records', 'records', 'confirm']); assert.equal(app.data.days[D].bp.length, 2);
  let calls = 0; const none = nexusSync({app, token: async () => 't', save: async () => assert.fail(), fetch: async () => { calls++; return reply({ok: false, why: 'unconfigured'}); }}); await none.run(); await none.run(); assert.equal(calls, 1);
  const other = nexusSync({app: {...app, owner: false}, token: async () => 't', fetch: () => assert.fail()}); await other.run(); });
test('the server refuses requests without a valid sign-in', async () => {
  const ask = h => onRequestPost({request: new Request('https://x.test/api/vital-sync', {method: 'POST', headers: h, body: '{}'}), env: {NEXUS_HEALTH: {fetch: () => assert.fail()}}});
  assert.equal((await ask({})).status, 401); assert.equal((await ask({Authorization: 'Bearer a.b.c'})).status, 401); });
test('the shared format is an exact copy, and everything Vital-X keeps fits it', () => {
  const at = new URL('../vital-x/vendor/', import.meta.url), file = readFileSync(new URL('health-records.v1.mjs', at)), {blob} = JSON.parse(readFileSync(new URL('health-records.SOURCE.json', at)));
  assert.equal(createHash('sha1').update('blob ' + file.length + '\0').update(file).digest('hex'), blob, 'change the format in Shared Engines, then copy it');
  const kept = complete({coach: {}, days: {[D]: {values: {weight: 50}, bp: [row, {...row, id: 'a2', note: ' a  b ', src: 'x', extra: 1}, {...row, id: 'a3', sys: 20}]}, '2030-01-11': {weights: [{id: 'w', kg: 50, time: '08:00', src: 'zz'}, {id: 'y', kg: 5, time: null}]}}});
  const all = toRecords(kept); assert.equal(all.length, 4); for (const r of all) assert.equal(validRecord(r), true, JSON.stringify(r)); });
