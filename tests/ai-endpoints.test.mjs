// 所有呼叫 AI 的功能（用假的 fetch）：確保抽出共用閘道前後，回應內容一致。
import assert from 'node:assert/strict';
import { onRequestPost as coach } from '../functions/api/learn-coach.js';
import { onRequestPost as ciquan } from '../functions/api/learn-ciquan.js';
import { onRequest as pinky } from '../functions/api/pinky.js';
import { generateReadingReply, transcribeReadingAudio } from '../functions/_lib/reading-ai.js';
const real = globalThis.fetch;
let who = 'darren710404@gmail.com', listed = 'any';
let gemini = []; const calls = [];
let lookupError = null, inactive = false, disabled = false, verified = true, jwk;
const webcrypto = globalThis.crypto;
const pair = await webcrypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
jwk = {...await webcrypto.subtle.exportKey('jwk',pair.publicKey),kid:'ciquan-test'};
const b64 = data => Buffer.from(JSON.stringify(data)).toString('base64url');
async function signed(change={}) { const now=Math.floor(Date.now()/1000);const input=b64({alg:'RS256',kid:jwk.kid})+'.'+b64({aud:'linfamily-31cb6',iss:'https://securetoken.google.com/linfamily-31cb6',sub:'u2',email:'kid@example.com',email_verified:true,iat:now,auth_time:now,exp:now+600,...change});return input+'.'+Buffer.from(await webcrypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(input))).toString('base64url'); }
const resp = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
const gem = text => resp({ candidates: [{ content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 7 } });
globalThis.fetch = async (url, init) => {
  url = String(url);
  if (url.includes('identitytoolkit')) return lookupError ? resp(lookupError.body,lookupError.status) : resp({ users: [{ email: who, emailVerified: verified, disabled, localId: 'u1' }] });
  if (url.includes('/service_accounts/v1/jwk/')) return resp({keys:[jwk]});
  if (url.includes('firestore.googleapis.com')) return listed && url.includes('/' + listed + '/') ? resp({ fields: inactive ? {active:{booleanValue:false}} : {}, documents: [] }) : listed === 'any' ? resp({ fields: inactive ? {active:{booleanValue:false}} : {}, documents: [] }) : resp({ error: 'nf' }, 404);
  if (url.includes('generativelanguage')) { calls.push(url.split('models/')[1].split(':')[0]); const n = gemini.shift(); if (n === 'abort') { const e = new Error('x'); e.name = 'AbortError'; throw e; } return n || resp({ error: { message: 'none' } }, 500); }
  throw new Error('unexpected fetch ' + url);
};
const env = { GEMINI_API_KEY: 'k' };
const req = (b, h = {}) => new Request('https://x/api', { method: 'POST', headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json', ...h }, body: JSON.stringify(b) });
const reset = (...q) => { gemini = q; calls.length = 0; };
const body = async r => ({ status: r.status, json: await r.json() });

// ── learn-coach：第一個模型 429、第二個回壞格式、第三個成功
reset(resp({}, 429), gem('{"nope":1}'), gem('{"message":" 加油！ ","skill":"ci","direction":"ease"}'));
let r = await body(await coach({ request: req({ kind: 'coach', lesson: 'l08', skills: [{ skill: 'ci', n: 4, wrong: 2 }] }), env }));
assert.equal(r.status, 200); assert.equal(r.json.ok, true); assert.equal(r.json.message, '加油！'); assert.equal(r.json.skill, 'ci'); assert.equal(r.json.direction, 'ease');
assert.equal(calls.length, 3);
reset(); r = await body(await coach({ request: req({ kind: 'coach', lesson: 'l08' }), env })); assert.deepEqual([r.status, r.json.ok, r.json.error], [502, false, 'unavailable']);
r = await body(await coach({ request: req({ kind: 'coach' }), env: {} })); assert.deepEqual([r.status, r.json.error], [503, 'not_configured']);

// ── learn-coach 的名單：學生只在 school_users 也能用；完全不在名單 403；AI 失敗時回報原因代碼
who = 'kid@example.com'; listed = 'school_users';
reset(gem('{"message":"加油"}')); r = await body(await coach({ request: req({ kind: 'coach', lesson: 'l08' }), env })); assert.equal(r.status, 200); assert.equal(r.json.ok, true);
listed = 'admin_users';
reset(gem('{"message":"加油"}')); r = await body(await coach({ request: req({ kind: 'coach', lesson: 'l08' }), env })); assert.equal(r.status, 200);
listed = 'none'; reset(); r = await body(await coach({ request: req({ kind: 'coach', lesson: 'l08' }), env })); assert.deepEqual([r.status, r.json.why], [403, 'forbidden']);
who = 'darren710404@gmail.com'; listed = 'any';
reset(resp({}, 429), resp({}, 429), resp({}, 429)); r = await body(await coach({ request: req({ kind: 'coach', lesson: 'l08' }), env })); assert.deepEqual([r.status, r.json.why], [502, 'quota']);
reset(resp({}, 403), resp({}, 403), resp({}, 403)); r = await body(await coach({ request: req({ kind: 'coach', lesson: 'l08' }), env })); assert.equal(r.json.why, 'key');

// ── learn-ciquan
const items = '{"items":[{"w":"圍巾","sent":"冬天我戴上[]。","mean":"圍巾保暖","h2":"有巾字"}]}';
reset(gem(items)); r = await body(await ciquan({ request: req({ lesson: 'l08', words: ['圍巾'] }), env }));
assert.equal(r.status, 200); assert.equal(r.json.items[0].mean, '○○保暖'); assert.deepEqual(r.json.missing, []);
reset(resp({}, 429), resp({}, 429), resp({}, 429)); r = await body(await ciquan({ request: req({ lesson: 'l08', words: ['圍巾'] }), env })); assert.deepEqual([r.status, r.json.why], [502, 'quota']);
reset(gem('壞掉'), gem('壞掉'), gem('壞掉')); r = await body(await ciquan({ request: req({ lesson: 'l08', words: ['圍巾'] }), env })); assert.deepEqual([r.status, r.json.why], [502, 'bad_output']);
r = await body(await ciquan({ request: req({ lesson: 'l08', words: ['圍巾'] }), env: {} })); assert.deepEqual([r.status, r.json.error], [503, 'not_configured']);


 // LF family and school-only accounts keep the same permission checks; body token covers the legacy proxy.
 who='kid@example.com'; listed='admin_users';
 const ciBody={lesson:'l10',words:['圍巾']};
 const noHeader=(token)=>new Request('https://x/api',{method:'POST',body:JSON.stringify({...ciBody,idToken:token})});
 reset(gem(items)); r=await body(await ciquan({request:noHeader('tok'),env})); assert.equal(r.status,200,'LF family body token');
 listed='school_users'; reset(gem(items)); r=await body(await ciquan({request:req(ciBody),env})); assert.equal(r.status,200);
 listed='none'; reset(); r=await body(await ciquan({request:req(ciBody),env})); assert.deepEqual([r.status,r.json.error,calls.length],[403,'not_member',0]);
 listed='admin_users'; inactive=true; r=await body(await ciquan({request:req(ciBody),env})); assert.equal(r.status,403); inactive=false;
 disabled=true; r=await body(await ciquan({request:req(ciBody),env})); assert.equal(r.status,403); disabled=false;
 // A browser key referrer error is not an account denial; verify a real signature and check live membership.
 lookupError={status:403,body:{error:{details:[{reason:'API_KEY_HTTP_REFERRER_BLOCKED'}]}}};
 reset(gem(items)); r=await body(await ciquan({request:noHeader(await signed()),env})); assert.equal(r.status,200,'verified LF member despite restricted browser key');
 listed='school_users'; reset(gem(items)); r=await body(await ciquan({request:noHeader(await signed()),env})); assert.equal(r.status,200);
 listed='none'; reset(); r=await body(await ciquan({request:noHeader(await signed()),env})); assert.equal(r.status,403);
 listed='admin_users'; inactive=true; r=await body(await ciquan({request:noHeader(await signed()),env})); assert.equal(r.status,403); inactive=false;
 r=await body(await ciquan({request:noHeader(await signed({email_verified:false})),env})); assert.equal(r.status,403);
 r=await body(await ciquan({request:noHeader(await signed({aud:'other'})),env})); assert.equal(r.status,401);
 r=await body(await ciquan({request:noHeader(await signed({exp:1})),env})); assert.equal(r.status,401);
 const good=await signed();r=await body(await ciquan({request:noHeader(good.slice(0,good.lastIndexOf('.')+1)+'AA'),env}));assert.equal(r.status,401);
 lookupError={status:403,body:{error:{status:'PERMISSION_DENIED'}}};
 reset(gem(items));r=await body(await ciquan({request:req(ciBody,{Authorization:'Bearer '+good}),env}));assert.equal(r.status,200,'direct LF header and generic lookup 403');
 listed='none';reset();r=await body(await ciquan({request:noHeader(good),env}));assert.equal(r.status,403);
 listed='admin_users';r=await body(await ciquan({request:noHeader('invalid'),env}));assert.equal(r.status,401);
 lookupError={status:403,body:{error:{message:'USER_DISABLED'}}};r=await body(await ciquan({request:noHeader(good),env}));assert.equal(r.status,403);assert.equal(calls.length,0);
 lookupError={status:400,body:{error:{message:'USER_DISABLED'}}};r=await body(await ciquan({request:noHeader(good),env}));assert.equal(r.status,401);assert.equal(calls.length,0);
 lookupError=null;who='darren710404@gmail.com';listed='any';

// ── pinky（留言板）
const preq = b => new Request('https://x/api/pinky', { method: 'POST', body: JSON.stringify(b) });
reset(gem(' 你好 ')); r = await body(await pinky({ request: preq({ idToken: 't', prompt: 'hi', name: 'A', history: [] }), env }));
assert.equal(r.status, 200); assert.equal(r.json.ok, true); assert.equal(r.json.text, '你好'); assert.ok(r.json.model.startsWith('gemini'));
reset(resp({ error: { message: 'busy' } }, 503), 'abort', gem('')); r = await body(await pinky({ request: preq({ idToken: 't', prompt: 'hi' }), env }));
assert.equal(r.status, 502); assert.equal(r.json.ok, false); assert.ok(r.json.error.includes('busy') && r.json.error.includes('逾時') && r.json.error.includes('空白'), r.json.error);
r = await body(await pinky({ request: preq({ idToken: 't', prompt: 'hi' }), env: {} })); assert.equal(r.status, 500);

// ── reading-ai（閱讀助理文字、語音轉文字）
reset(gem('{"message":" 這是答案 "}')); assert.equal(await generateReadingReply(env, { system: 's', context: { a: 1 } }), '這是答案');
reset(); assert.equal(await generateReadingReply(env, { system: 's', context: {} }), null);
assert.equal(await generateReadingReply({}, { system: 's', context: {} }), null);
reset(gem('{"message":""}')); assert.equal(await transcribeReadingAudio(env, { audio: 'AAA', mime: 'audio/webm' }), '');
reset(gem('{"message":" 你好嗎 "}')); assert.equal(await transcribeReadingAudio(env, { audio: 'AAA', mime: 'audio/webm' }), '你好嗎');
reset(); assert.equal(await transcribeReadingAudio(env, { audio: 'AAA', mime: 'audio/webm' }), null);
globalThis.fetch = real;
console.log('ai-endpoints ok');
