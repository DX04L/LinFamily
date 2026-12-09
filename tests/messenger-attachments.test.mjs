import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachmentMeta,handleAttachment} from '../functions/_lib/messenger-attachments.mjs';
import {MessengerQuota} from '../services/messenger-storage/worker.mjs';
const id='A'.repeat(20),id2='B'.repeat(20),uid='test-user',meta={name:'家庭文件.pdf',mime:'application/pdf',size:3};
const auth='Bearer x.'+Buffer.from(JSON.stringify({sub:uid})).toString('base64url')+'.x';
const response=(fields={})=>Response.json({fields});
function fixture(cap=6){
  const state=new Map(),blobs=new Map();
  const storage={get:k=>state.get(k),put:async(k,v)=>{if(typeof k==='string')state.set(k,v);else Object.entries(k).forEach(([a,b])=>state.set(a,b));}};
  const bucket={put:async(k,b)=>blobs.set(k,b),get:async k=>blobs.has(k)?{body:blobs.get(k)}:null};
  const quota=new MessengerQuota({storage},{MESSENGER_FILES:bucket,MESSENGER_MAX_BYTES:String(cap)});
  const env={MESSENGER_STORAGE_ENABLED:'1',MESSENGER_QUOTA:{idFromName:x=>x,get:()=>quota}};
  let member=true,recall=false,missing=false,wrongOwner=false;
  const fetcher=async(url,{headers})=>{assert.equal(headers.Authorization,auth);if(!member)return new Response('',{status:403});if(url.endsWith('?pageSize=1'))return response();if(missing)return new Response('',{status:404});return response({uid:{stringValue:wrongOwner?'other':uid},unsent:{booleanValue:recall},attachment:{mapValue:{fields:{id:{stringValue:id},name:{stringValue:meta.name},mime:{stringValue:meta.mime},size:{integerValue:'3'}}}}});};
  const req=(op,which=id,data='abc')=>new Request('https://test/api?op='+op+'&id='+which,{method:op==='upload'?'POST':'GET',headers:{Authorization:auth,'X-Attachment-Name':encodeURIComponent(meta.name),'X-Attachment-Size':'3','Content-Type':meta.mime},...(op==='upload'?{body:data}:{})});
  return {state,env,fetcher,req,quota,deny:()=>member=false,recall:()=>recall=true,missing:()=>missing=true,wrongOwner:()=>wrongOwner=true};
}
test('metadata rejects oversize and unsafe media types',()=>{assert.equal(attachmentMeta('x','text/html',1),null);assert.equal(attachmentMeta('x','audio/webm',9*1024*1024),null);assert.deepEqual(attachmentMeta(meta.name,meta.mime,3),meta);});
test('disabled and unauthorized never access storage',async()=>{const f=fixture();assert.equal((await handleAttachment(f.req('upload'),{},f.fetcher)).status,503);f.deny();assert.equal((await handleAttachment(f.req('upload'),f.env,f.fetcher)).status,403);assert.equal(f.state.size,0);});
test('retry is idempotent, conflict rejected, quota enforced',async()=>{const f=fixture(3);const go=(...a)=>handleAttachment(f.req(...a),f.env,f.fetcher);assert.equal((await go('upload')).status,200);assert.equal((await go('upload')).status,200);assert.equal(f.state.get('used'),3);assert.equal((await go('upload',id,'xyz')).status,409);assert.equal((await go('upload',id2)).status,507);});
test('download requires live message, matching owner and member',async()=>{const f=fixture();const go=(...a)=>handleAttachment(f.req(...a),f.env,f.fetcher);await go('upload');const d=await go('download');assert.equal(await d.text(),'abc');assert.equal(d.headers.get('Cache-Control'),'no-store');f.wrongOwner();assert.equal((await go('download')).status,404);f.recall();assert.equal((await go('download')).status,404);f.deny();assert.equal((await go('download')).status,403);});
test('truncated upload rejected before quota reservation',async()=>{const f=fixture();assert.equal((await handleAttachment(f.req('upload',id,'a'),f.env,f.fetcher)).status,400);assert.equal(f.state.size,0);});
