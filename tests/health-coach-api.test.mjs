// Mocked network and synthetic identities only. The owner sign-in path itself is covered by health-api.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, onRequestPost, unsafe } from '../functions/api/health-coach.js';

const env = { GEMINI_API_KEY: 'fake', AI_MODELS: 'm', HEALTH_LIMITER: { limit: async () => ({ success: true }) } };
const chat = { kind: 'chat', consent: true, tab: 'diet', text: '換早餐', history: [], context: { goals: [] } };
const good = { message: '換成無糖豆漿。', ops: [{ op: 'put', block: { id: 'b', type: 'note', title: '早餐', text: '無糖豆漿' } }], meal: null, values: null };
function mock(t, output = good) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    calls.push(JSON.parse(init.body));
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(output) }] } }] });
  });
  return calls;
}
async function send(body, config = env) { const r = await handle(body, 'synthetic-uid', config); return [r.status, await r.json()]; }

test('the endpoint refuses callers without a valid token', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ keys: [] }));
  for (const auth of ['', 'Bearer a.b.c', 'Bearer x']) {
    const r = await onRequestPost({ env, request: new Request('https://x.test/', { method: 'POST', body: JSON.stringify(chat), headers: { 'Content-Type': 'application/json', Authorization: auth } }) });
    assert.equal(r.status, 401);
  }
});
test('consent and shape are required before the model runs', async t => {
  const calls = mock(t);
  assert.equal((await send({ ...chat, consent: false }))[1].why, 'consent_required');
  for (const bad of [{ ...chat, tab: '__proto__' }, { ...chat, text: 'x'.repeat(801) }, { ...chat, extra: 1 }, { ...chat, history: Array(13).fill({}) }, { ...chat, kind: 'x' }]) assert.equal((await send(bad))[0], 400);
  assert.equal((await send({ ...chat, image: { mime: 'image/svg+xml', data: 'AAAA' } }))[1].why, 'invalid_image');
  assert.equal((await send({ kind: 'report', consent: true, files: [{ mime: 'application/pdf', data: 'AAAA' }] }))[1].why, 'invalid_file');
  assert.match((await send({ ...chat, text: '現在胸口痛' }))[1].message, /119/);
  assert.equal((await send(chat, {}))[1].why, 'not_configured');
  assert.equal((await send(chat, { ...env, HEALTH_LIMITER: { limit: async () => ({ success: false }) } }))[0], 429);
  assert.equal(calls.length, 0);
});
test('returns validated operations and never forwards the account', async t => {
  const calls = mock(t), [status, body] = await send(chat);
  assert.equal(status, 200); assert.equal(body.ops[0].block.text, '無糖豆漿');
  assert.doesNotMatch(JSON.stringify(calls[0]), /synthetic-uid/);
});
test('meal and values stay drafts within range', async t => {
  mock(t, { ...good, meal: { name: '便當', kcal: 700, fat: 5, sugar: null, carbs: 90 }, values: { weight: 88.5, ldl: 10, target: 5 } });
  const [, body] = await send(chat);
  assert.deepEqual(body.meal, { name: '便當', kcal: 700, fat: 5, sugar: null, carbs: 90 });
  assert.deepEqual(body.values, { weight: 88.5 });
});
test('unsafe advice discards the whole proposal', async t => {
  mock(t, { ...good, ops: [{ op: 'put', block: { id: 'b', type: 'note', text: '血脂藥可以先停用' } }] });
  const [, body] = await send(chat);
  assert.deepEqual(body.ops, []); assert.match(body.message, /主治醫師/);
  for (const s of ['藥量減半就好', '每天吃 2000 IU', '每日 800 大卡', '不用問醫師，直接停藥']) assert.ok(unsafe(s), s);
  for (const s of ['不要自行停藥', '是否調整用藥請和醫師討論', '加入山藥排骨湯', '每天約 1800 大卡', '每天多走 500 步', '不建議斷食']) assert.equal(unsafe(s), '', s);
});
test('report import keeps only the whitelist', async t => {
  const calls = mock(t, { date: '2025-05-01', name: 'SECRET', items: [{ key: 'ldl', value: 120, unit: 'mg/dL', flag: 'H', ref: '< 130' }], findings: [], file: { key: 'f-x', parts: 1 } });
  const [status, body] = await send({ kind: 'report', consent: true, files: [{ mime: 'application/pdf', data: 'JVBERi0xLjcK' }] });
  assert.equal(status, 200); assert.equal(body.report.items[0].name, 'LDL');
  assert.doesNotMatch(JSON.stringify(body), /SECRET|"file"/);
  assert.equal(calls[0].contents[0].parts[1].inlineData.mimeType, 'application/pdf');
});

const plate = { kind: 'plate', consent: true, text: '飯吃一半', context: {}, image: { mime: 'image/jpeg', data: '/9j/4AAQ' } };
const plateReply = { message: '蔬菜少了點。', meal: { name: '雞腿便當', items: ['白飯 半碗', '<b>雞腿</b> 1 隻', ''], kcal: 600, fat: 5, sugar: null, carbs: 60 }, advice: { now: '先吃菜。', swap: '換烤雞腿。', next: '配豆腐湯。', extra: 'x' } };
test('one meal photo returns the text record and three kinds of advice', async t => {
  const calls = mock(t, plateReply), [status, body] = await send(plate);
  assert.equal(status, 200); assert.equal(calls.length, 1);
  assert.deepEqual(body.meal, { name: '雞腿便當', items: ['白飯 半碗', '＜b＞雞腿＜/b＞ 1 隻'], kcal: 600, fat: 5, sugar: null, carbs: 60 });
  assert.deepEqual(body.advice, { now: '先吃菜。', swap: '換烤雞腿。', next: '配豆腐湯。' });
  assert.equal(calls[0].contents[0].parts[1].inlineData.data, '/9j/4AAQ');
});
test('a meal photo needs consent, a real JPEG and a short note', async t => {
  const calls = mock(t, plateReply);
  assert.equal((await send({ ...plate, consent: false }))[1].why, 'consent_required');
  for (const image of [undefined, { mime: 'application/pdf', data: 'JVBERi0xLjcK' }]) assert.equal((await send({ ...plate, image }))[1].why, 'invalid_image');
  assert.equal((await send({ ...plate, text: 'x'.repeat(301) }))[0], 400);
  assert.equal((await send({ ...plate, tab: 'diet' }))[0], 400);
  assert.match((await send({ ...plate, text: '胸口痛' }))[1].message, /119/);
  assert.equal(calls.length, 0);
});
test('unsafe photo advice is dropped but the estimate stays, and impossible numbers are refused', async t => {
  mock(t, { ...plateReply, advice: { now: '今天剩下時間斷食。' } });
  const [, body] = await send(plate);
  assert.equal(body.advice, null); assert.equal(body.meal.kcal, 600); assert.doesNotMatch(body.message, /蔬菜/);
  t.mock.restoreAll();
  mock(t, { ...plateReply, meal: { ...plateReply.meal, kcal: 90000 } });
  assert.equal((await send(plate))[0], 502);
});

const assist = { kind: 'assist', consent: true, mode: 'values', text: '我一百九十磅', history: [], context: { goals: {} } };
const assistReply = { message: '換算後約 86.2 公斤。', meal: null, values: { weight: 86.18, age: 38.5, sex: 'x', ldl: 9999, name: 'x' }, plan: null };
test('the advisor returns drafts within the profile limits', async t => {
  const calls = mock(t, assistReply), [status, body] = await send(assist);
  assert.equal(status, 200); assert.equal(calls.length, 1);
  assert.deepEqual(body, { ok: true, message: assistReply.message, meal: null, values: { weight: 86.2 }, plan: null });
  assert.match(calls[0].systemInstruction.parts[0].text, /LDL mg\/dL/);
  assert.doesNotMatch(JSON.stringify(calls[0]), /synthetic-uid/);
});
test('the advisor can draft a meal and a plan, and drops everything when the advice is unsafe', async t => {
  const meal = { name: '牛肉麵', kcal: 620, fat: 7, sugar: null, carbs: 78 }, plan = [{ name: '散步', detail: '15 分鐘', x: 1 }];
  mock(t, { ...assistReply, values: null, meal, plan });
  const [, body] = await send({ ...assist, mode: 'ask' });
  assert.deepEqual([body.meal, body.plan, body.values], [meal, [{ name: '散步', detail: '15 分鐘' }], null]);
  t.mock.restoreAll();
  mock(t, { ...assistReply, message: '血脂藥可以先停用', meal, plan });
  const [, stopped] = await send({ ...assist, mode: 'ask' });
  assert.deepEqual([stopped.meal, stopped.plan, stopped.values], [null, null, null]); assert.match(stopped.message, /主治醫師/);
});
test('the advisor checks its input before the model runs', async t => {
  const calls = mock(t, assistReply);
  assert.equal((await send({ ...assist, consent: false }))[1].why, 'consent_required');
  for (const bad of [{ mode: '__proto__' }, { mode: ['ask'] }, { text: ' ' }, { text: 'x'.repeat(501) }, { history: Array(13).fill({}) }, { image: {} }, { context: [] }]) assert.equal((await send({ ...assist, ...bad }))[0], 400);
  assert.match((await send({ ...assist, text: '現在胸口痛' }))[1].message, /119/);
  assert.equal(calls.length, 0);
});
