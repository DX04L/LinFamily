import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../functions/api/brain-dump-text.js',import.meta.url));
const {relayNativeLFText}=await import('data:text/javascript;base64,'+source.toString('base64'));
const origin='https://linfamily.pages.dev', url=origin+'/api/brain-dump-text';
const fixture='fixture.synthetic.token';
const probe={idToken:fixture,probe:true};
const captureId='6bf1e9c2-9b3e-46c1-83bd-bb9a3e3d2a10';
const note={idToken:fixture,text:'synthetic text',captureId,tag:''};
const env={BRAIN_DUMP_NATIVE_LF:'text-v1'};
function req({address=url,source=origin,metadata,referrer,payload=probe}={}){
  const headers={'Content-Type':'application/json'};
  if(source!==false)headers.Origin=source;
  if(metadata!==undefined)headers['Sec-Fetch-Site']=metadata;
  if(referrer!==undefined)headers.Referer=referrer;
  return new Request(address,{method:'POST',headers,body:JSON.stringify(payload)});
}
const never=()=>assert.fail('No request should reach the personal Worker');
const outcome=mode=>async (target,config)=>{
  assert.equal(target,'https://brain-dump-native-lf.darren710404.workers.dev/api/dump/text-v1');
  assert.deepEqual(JSON.parse(config.body),probe);
  return Response.json({ok:true,mode,raw:'not forwarded back'});
};
test('same-origin request is accepted with referrer path, origin only, or no referrer',async()=>{
  for(const referrer of [origin+'/brain-dump/',origin+'/',undefined]){
    const r=await relayNativeLFText(req({referrer,metadata:'same-origin'}),env,outcome('text-v1'));
    assert.deepEqual(await r.json(),{ok:true,mode:'text-v1'});
  }
});
test('missing, null or other origin, cross-origin browser metadata and preview/alternate routes never forward',async()=>{
 for(const x of [{source:false},{source:'null'},{source:'https://clc-dx04.pages.dev'},{metadata:'cross-site'},{metadata:'same-site'},{metadata:'none'},{address:'https://native-preview.invalid/api/brain-dump-text'},{address:url+'?alt=1'}]){
  const r=await relayNativeLFText(req(x),env,never);assert.ok(r.status===403||r.status===404);
 }
});
test('unknown or unset phase is closed; both stages must allow writes; malformed and non-text payloads do not leave LF',async()=>{
 assert.equal((await relayNativeLFText(req(),{BRAIN_DUMP_NATIVE_LF:'1'},never)).status,503);
 assert.equal((await relayNativeLFText(req(),{},never)).status,503);
 const authOnly={BRAIN_DUMP_NATIVE_LF:'probe-only'};
 const probeReply=await relayNativeLFText(req(),authOnly,outcome('text-v1'));assert.equal((await probeReply.json()).mode,'probe-only');
 const workerOff=await relayNativeLFText(req(),env,outcome('probe-only'));assert.equal((await workerOff.json()).mode,'probe-only');
 const r=await relayNativeLFText(req({payload:note}),authOnly,never);assert.deepEqual(await r.json(),{ok:false,error:'write_disabled'});
 assert.equal((await relayNativeLFText(req({payload:{...probe,audio:'fixture'}}),env,never)).status,400);
 const mismatch=await relayNativeLFText(req({payload:note}),env,async()=>Response.json({ok:true,captureId:'wrong'}));
 assert.deepEqual(await mismatch.json(),{ok:false,error:'receipt_unconfirmed'});
});
