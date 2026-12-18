import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handlePreview} from '../functions/_lib/messenger-preview.mjs';
const id='Abcde12345_',token='Bearer test.token.sig';
const req=(body={})=>new Request('https://example.test/api',{method:'POST',headers:{Authorization:token},body:JSON.stringify({provider:'youtube',id,op:'metadata',...body})});
test('only an authenticated member can request a fixed public video ID',async()=>{
  let calls=[];
  const mock=async(url,opt)=>{calls.push([url,opt]);return url.includes('firestore.googleapis.com')?Response.json({}):Response.json({title:'A title',author_name:'Channel',thumbnail_url:'http://127.0.0.1/secret',html:'<script>'});};
  const r=await handlePreview(req(),mock);assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,title:'A title',author:'Channel',provider:'YouTube'});
  assert.equal(calls.length,2);assert.equal(calls[0][1].headers.Authorization,token);
  assert.ok(calls[1][0].startsWith('https://www.youtube.com/oembed?'));assert.equal(calls[1][1].redirect,'error');assert.equal(calls[1][1].headers.Authorization,undefined);
});
test('bad IDs, arbitrary hosts and denied membership never reach provider',async()=>{
  let count=0;const mock=async()=>{count++;return new Response('',{status:403});};
  for(const bad of [{id:'http://127.0.0.1'},{provider:'other'},{op:'proxy'}])assert.equal((await handlePreview(req(bad),mock)).status,400);
  assert.equal(count,0);assert.equal((await handlePreview(req(),mock)).status,403);assert.equal(count,1);
});
test('thumbnail route uses fixed host, rejects non-JPEG and never follows redirects',async()=>{
  let target;
  const mock=async(url,opt)=>{if(url.includes('firestore.googleapis.com'))return Response.json({});target=url;assert.equal(opt.redirect,'error');return new Response('<svg/>',{headers:{'Content-Type':'image/svg+xml'}});};
  assert.equal((await handlePreview(req({op:'thumbnail'}),mock)).status,502);assert.equal(target,'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg');
});
test('oversized provider metadata is rejected',async()=>{
  const mock=async url=>url.includes('firestore.googleapis.com')?Response.json({}):Response.json({title:'x'.repeat(40000)});
  assert.equal((await handlePreview(req(),mock)).status,502);
});
