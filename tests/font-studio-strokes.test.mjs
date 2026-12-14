import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onRequestPost } from '../functions/api/font-studio-strokes.js';

const fixture = {style:'起端厚，末端尖',strokes:[{family:'horizontal',id:1,evidence:'observed',detail:'先粗後細'}]};
const header = Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,64,0,0,0,32,8,2,0,0,0,0,0,0,0]);
const data = bytes => JSON.stringify({crops:[Buffer.from(bytes).toString('base64')]});
const env = { GEMINI_API_KEY:'test', AI_MODELS:'never-use-this-model' };
const token = 'header.' + Buffer.from(JSON.stringify({auth_time:1710000000})).toString('base64url') + '.signature';
const request = (options = {}) => new Request('https://example.test/api/font-studio-strokes', {
  method:'POST', body:options.body ?? data(header),
  headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json', 'X-Font-Studio-Consent':'google-crop-v1', ...options.headers }
});
const json = (value, status = 200) => Response.json(value,{status});
let ai, role, models, responses;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  if (url.includes('identitytoolkit')) return json({users:[{email:'member@example.test', localId:'u',emailVerified:true}]});
  if (url.includes('firestore')) return json({fields:{role:{stringValue:role}}});
  assert.ok(url.includes('generativelanguage.googleapis.com'));
  models.push(url.split('/models/')[1].split(':')[0]);
  ai = JSON.parse(init.body);
  const next = responses.shift();
  return next instanceof Response ? next : json({candidates:[{content:{parts:[{text:JSON.stringify(next)}]}}]});
};

async function run(options = {}, environment = env) {
  const response = await onRequestPost({request:request(options),env:environment});
  return [response.status, await response.json()];
}
function setup() { ai=undefined;models=[];role='user';responses=[fixture]; }
test('rejects missing bearer token and missing image consent', async () => {
  setup();
  assert.equal((await run({headers:{Authorization:''}}))[0],401);
  assert.equal((await run({headers:{'X-Font-Studio-Consent':''}}))[0],400);
  assert.equal(models.length,0);
});
test('rejects nonmembers and reports missing Gateway configuration', async () => {
  setup();
  role='visitor'; assert.equal((await run())[0],403);
  role='user'; assert.deepEqual(await run({}, {}), [503,{why:'not_configured'}]);
  assert.equal(models.length,0);
});
test('rejects wrong type, oversized streamed data and invalid dimensions', async () => {
  setup();
  assert.equal((await run({headers:{'Content-Type':'image/jpeg'}}))[0],415);
  assert.equal((await run({body:new Uint8Array(1024*1024+1)}))[0],400);
  const wide = header.slice(); new DataView(wide.buffer).setUint32(16,1025);
  assert.equal((await run({body:data(wide)}))[0],400);
  assert.equal(models.length,0);
});
test('checks limiter before Gemini', async () => {
  setup();
  assert.equal((await run({}, {...env,FONT_STUDIO_AI_LIMITER:{limit:async ({key})=>({success:key!=='u'})}}))[0],429);
  assert.equal(models.length,0);
});
test('serializes image through Gateway and returns model, schema and stable IDs', async () => {
  setup();
  const [status,value] = await run();
  assert.equal(status,200);
  assert.deepEqual(value.analysis,{schema:2,strokes:fixture.strokes});
  assert.deepEqual(ai.contents[0].parts[1],{inlineData:{mimeType:'image/png',data:Buffer.from(header).toString('base64')}});
  assert.equal(ai.generationConfig.responseMimeType,'application/json');
  assert.deepEqual(models,['gemini-3.5-flash-lite']);
});
test('uses approved fallback on quota and rejects unknown model IDs', async () => {
  setup();
  responses = [json({},429),fixture];
  assert.equal((await run())[0],200);
  assert.deepEqual(models,['gemini-3.5-flash-lite','gemini-3.8-flash']);
  responses = [fixture,fixture].map(() => ({...fixture,strokes:[{...fixture.strokes[0],id:2}]}));
  assert.deepEqual(await run(),[502,{why:'bad_output'}]);
});
test('reviews numbered proof glyphs with source images only and rejects duplicate review IDs', async () => {
  setup();
  const crops=[Buffer.from(header).toString('base64'),Buffer.from(header).toString('base64')];
  const glyphs=[{id:1,decision:'pass',detail:'原稿粗細保留'},{id:2,decision:'revise',detail:'橫筆太接近'}];
  responses=[{glyphs}];
  const [status,value]=await run({body:JSON.stringify({crops,review:'一二'})});
  assert.equal(status,200);
  assert.deepEqual(value.analysis,{schema:1,glyphs});
  assert.ok(ai.contents[0].parts[0].text.includes('1:一 2:二'));
  responses=[{glyphs:[glyphs[0],glyphs[0]]},{glyphs:[glyphs[0],glyphs[0]]}];
  assert.deepEqual(await run({body:JSON.stringify({crops,review:'一二'})}),[502,{why:'bad_output'}]);
  const before=models.length;
  assert.equal((await run({body:JSON.stringify({crops,review:'一月'})}))[0],400);
  assert.equal(models.length,before);
});

test.after(() => {globalThis.fetch=realFetch;});
