import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {relayDump}=await import('data:text/javascript;base64,'+Buffer.from(await readFile(new URL('../functions/api/brain-dump.js',import.meta.url))).toString('base64'));
const host='https://linfamily.pages.dev';
const payload={idToken:'synthetic.jwt.token',text:'test',reminderRequestId:'same-id'};
const req=(over={})=>new Request(host+'/api/brain-dump',{method:'POST',headers:{Origin:host,'Content-Type':'application/json'},body:JSON.stringify(payload),...over});
const env={BRAIN_DUMP_ENABLED:'1'};
test('fixed personal upstream, exact request ID and token, no-store response',async()=>{let calls=0;const r=await relayDump(req(),env,async(url,opts)=>{calls++;assert.equal(url,'https://brain-dump.darren710404.workers.dev/api/dump');assert.equal(opts.redirect,'manual');assert.deepEqual(JSON.parse(opts.body),payload);return Response.json({ok:true})});assert.equal(r.status,200);assert.equal(calls,1);assert.equal(r.headers.get('Cache-Control'),'no-store')});
test('gate, origin, token and content type rejected before upstream',async()=>{const no=()=>{throw Error('must not call')};assert.equal((await relayDump(req(),{},no)).status,503);assert.equal((await relayDump(req({headers:{Origin:'https://evil.test','Content-Type':'application/json'}}),env,no)).status,403);assert.equal((await relayDump(req({body:'{}'}),env,no)).status,401);assert.equal((await relayDump(req({headers:{Origin:host,'Content-Type':'text/plain'}}),env,no)).status,415)});
test('upstream denial and outage never fall back to DX',async()=>{let n=0;const r=await relayDump(req(),env,async()=>{n++;return Response.json({ok:false}, {status:403})});assert.equal(r.status,403);assert.equal(n,1);assert.equal((await relayDump(req(),env,async()=>new Response('',{status:302,headers:{location:'https://evil.test'}}))).status,502);assert.equal((await relayDump(req(),env,async()=>{throw Error('offline')})).status,503)});

const probeEnv={BRAIN_DUMP_ENABLED:'probe'};
const token={idToken:'fixture.account.signature'};
test('readiness mode forwards only the non-writing probe to the fixed private Worker',async()=>{
 let received;
 const r=await relayDump(req({body:JSON.stringify({...token,probe:true})}),probeEnv,async(url,opts)=>{
   received={url,payload:JSON.parse(opts.body),redirect:opts.redirect};
   return Response.json({ok:true,routeSource:'fixture'});
 });
 assert.equal(r.status,200); assert.equal(r.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(await r.json(),{ok:true,mode:'authorization-only'});
 assert.deepEqual(received,{url:'https://brain-dump.darren710404.workers.dev/api/dump',payload:{...token,probe:true},redirect:'manual'});
});
test('readiness mode does not send capture, reminder, or unrecognized request fields',async()=>{
 let calls=0;
 const upstream=()=>{calls++;return Response.json({ok:true});};
 for(const body of [{...token,text:'fixture'}, {...token,probe:true,audio:'fixture'}, {...token,probe:true,reminderRequestId:'fixture'}, {...token,probe:'true'}, {...token,probe:true,unknown:true}]){
   assert.equal((await relayDump(req({body:JSON.stringify(body)}),probeEnv,upstream)).status,503);
 }
 assert.equal(calls,0);
});
test('readiness mode preserves private Worker denial and rejects oversized new requests',async()=>{
 const body=JSON.stringify({...token,probe:true});
 let calls=0;
 assert.equal((await relayDump(req({body}),probeEnv,async()=>{calls++;return Response.json({ok:false},{status:403});})).status,403);
 assert.equal((await relayDump(req({body:' '.repeat(33*1024)}),probeEnv,async()=>{calls++;return Response.json({ok:true});})).status,413);
 assert.equal(calls,1);
});

test('readiness mode fails closed when there is no explicit upstream authorization',async()=>{
 const body=JSON.stringify({...token,probe:true});
 for(const response of [Response.json({ok:false}),Response.json({mode:'authorization-only'}),Response.json({ok:true},{status:500})]){
   const r=await relayDump(req({body}),probeEnv,()=>response);
   assert.equal(r.status,502); assert.equal((await r.json()).ok,false);
 }
});
