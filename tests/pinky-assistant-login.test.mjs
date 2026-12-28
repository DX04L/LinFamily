// 誰能用 Pinky-L 閱讀助手：LF 登入與 Cozy Reader 登入（用自己簽的 token 和假的 fetch）。
import assert from 'node:assert/strict';
import { onRequestPost } from '../functions/api/pinky-assistant.js';
const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const { publicKey, privateKey } = await crypto.subtle.generateKey({ ...RS256, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', publicKey), kid: 'k1' };
const b64 = data => Buffer.from(data).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const token = async (project, extra = {}) => {
  const claims = { aud: project, iss: 'https://securetoken.google.com/' + project, sub: 'u1', email: 'reader@example.com', email_verified: true, iat: now - 60, auth_time: now - 60, exp: now + 3600, ...extra };
  const content = b64(JSON.stringify({ alg: 'RS256', kid: 'k1' })) + '.' + b64(JSON.stringify(claims));
  return content + '.' + b64(await crypto.subtle.sign(RS256.name, privateKey, Buffer.from(content)));
};
const resp = (o, status = 200) => new Response(JSON.stringify(o), { status });
let person, answer, asked, prompt;
globalThis.fetch = async (url, init) => {
  url = String(url);
  if (url.includes('service_accounts')) return resp({ keys: [jwk] });
  if (url.includes('firestore')) { asked.push(url.split('/projects/')[1].replace('/databases/(default)/documents', '')); return person ? resp({ fields: person }) : resp({}, 404); }
  if (url.includes('generativelanguage')) { prompt = init.body; return resp({ candidates: [{ content: { parts: [{ text: JSON.stringify({ message: answer }) }] } }] }); }
  throw new Error('unexpected fetch ' + url);
};
const call = async (idToken, body = {}) => {
  asked = [];
  const r = await onRequestPost({ request: new Request('https://x/api', { method: 'POST', headers: { Authorization: 'Bearer ' + idToken }, body: JSON.stringify({ app: 'ebook', word: 'grace', ...body }) }), env: { GEMINI_API_KEY: 'k' } });
  return [r.status, (await r.json()).error];
};
const COZY = 'cozy-reader-4a402', LF = 'linfamily-31cb6', active = { active: { booleanValue: true } };
answer = '恩典';

person = active;
assert.deepEqual(await call(await token(COZY)), [200, undefined]);
assert.deepEqual(asked, ['cozy-reader-4a402/users/u1']);
// Cozy Reader 的登入只能用在電子書
assert.deepEqual(await call(await token(COZY), { app: 'desktop' }), [403, 'not_member']);
// 被停用、被強制登出、沒有帳號
person = { active: { booleanValue: false } }; assert.deepEqual(await call(await token(COZY)), [403, 'not_member']);
person = { ...active, forceLogoutAt: { timestampValue: new Date().toISOString() } }; assert.deepEqual(await call(await token(COZY)), [403, 'not_member']);
person = null; assert.deepEqual(await call(await token(COZY)), [403, 'not_member']);
// 其他專案、簽發者不符、信箱未驗證
person = active;
assert.deepEqual(await call(await token('someone-else')), [401, 'invalid_token']);
assert.deepEqual(await call(await token(COZY, { iss: 'https://securetoken.google.com/' + LF })), [401, 'invalid_token']);
assert.deepEqual(await call(await token(COZY, { email_verified: false })), [403, 'email_unverified']);
// LF 登入照舊查家人名單
person = { role: { stringValue: 'viewer' } };
assert.deepEqual(await call(await token(LF)), [200, undefined]);
assert.deepEqual(asked, ['linfamily-31cb6/admin_users/reader%40example.com']);
person = null; assert.deepEqual(await call(await token(LF)), [403, 'not_member']);
// 翻成中文，長譯文不截斷
person = active; answer = '字'.repeat(400);
const r = await onRequestPost({ request: new Request('https://x/api', { method: 'POST', body: JSON.stringify({ app: 'ebook', word: 'w', mode: 'translate', language: 'zh', idToken: await token(COZY) }) }), env: { GEMINI_API_KEY: 'k' } });
assert.equal((await r.json()).message.length, 400);
assert.match(prompt, /\\"language\\":\\"zh\\"/);
console.log('pinky-assistant-login ok');
