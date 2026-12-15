import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const base=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,base),'utf8');
const routeSource=await read('functions/api/brain-dump.js');
const ui=await read('js/lf-brain-dump-probe.js');
const {relayDump}=await import('data:text/javascript;base64,'+Buffer.from(routeSource).toString('base64'));
const lf='https://linfamily.pages.dev', route=lf+'/api/brain-dump', marker=lf+'/?dump=probe';
const now=Date.parse('2026-12-15T09:15:00Z');
const windowValue='2026-12-15T09:00:00Z/2026-12-15T09:30:00Z';
const open={BRAIN_DUMP_LF_PROBE_WINDOW:windowValue};
const exact={idToken:'fixture.signed.token',probe:true};
function req({url=route,origin=lf,referrer=marker,value=exact,method='POST',type='application/json',raw=false}={}){
 return new Request(url,{method,headers:{Origin:origin,Referer:referrer,'Content-Type':type},...(method==='POST'?{body:raw?value:JSON.stringify(value)}:{})});
}
const bomb=()=>assert.fail('Unexpected upstream call');
test('missing, old write alias, old diagnostic flag, expiry or overlong window always fail closed',async()=>{
 for(const [setting,at] of [[{},now],[{BRAIN_DUMP_ENABLED:'1'},now],[{BRAIN_DUMP_ENABLED:'probe'},now],[{BRAIN_DUMP_AUTH_WINDOW:windowValue},now],[open,Date.parse('2026-12-15T09:30:00Z')],[open,Date.parse('2026-12-15T08:59:00Z')],[{BRAIN_DUMP_LF_PROBE_WINDOW:'2026-12-15T09:00:00Z/2026-12-15T09:30:01Z'},now],[{BRAIN_DUMP_LF_PROBE_WINDOW:'bad'},now]]){
  const actual=await relayDump(req(),setting,bomb,at);assert.equal(actual.status,503);assert.equal((await actual.json()).error,'window_closed');
 }
});
test('fail closed for preview, noncanonical path, mounted DX Referer and GET',async()=>{
 for(const [options,code] of [[{url:'https://fixture.pages.dev/api/brain-dump'},404],[{url:route+'?x=1'},404],[{referrer:'https://clc-dx04.pages.dev/lf/?dump=probe'},403],[{referrer:lf+'/?dump-auth=1'},403],[{method:'GET'},405],[{type:'text/plain'},415]]){
  const actual=await relayDump(req(options),open,bomb,now);assert.equal(actual.status,code);
 }
});
test('missing, malformed or capture-shaped payload never contacts personal Worker',async()=>{
 for(const value of [{},{probe:true},{idToken:'not-a-jwt',probe:true},{...exact,text:'fixture'},{...exact,audio:'fixture'},{...exact,captureId:'fixture'},{...exact,reminder:true},{...exact,probe:false},null,[]]){
  const actual=await relayDump(req({value}),open,bomb,now);assert.equal(actual.status,400);
 }
 assert.equal((await relayDump(req({value:'{',raw:true}),open,bomb,now)).status,400);
 assert.equal((await relayDump(req({value:'x'.repeat(20*1024+1),raw:true}),open,bomb,now)).status,413);
});
test('fixed personal upstream receives only signed-session fixture and probe flag; return envelope is minimal',async()=>{
 let hits=0;
 const r=await relayDump(req(),open,async (target,options)=>{
  hits++;assert.equal(target,'https://brain-dump.darren710404.workers.dev/api/dump');
  assert.equal(options.redirect,'error');assert.equal(options.method,'POST');assert.equal(options.headers.Origin,lf);
  assert.deepEqual(JSON.parse(options.body),exact);
  return Response.json({ok:true,internal:'omit'});
 },now);
 assert.equal(hits,1);assert.deepEqual(await r.json(),{ok:true,mode:'authorization-only'});
});
test('upstream denial and unhealthy/malformed upstream never become authorization',async()=>{
 for(const [upstream,code] of [[Response.json({ok:false},{status:403}),403],[Response.json({ok:false},{status:500}),502],[Response.json({ok:false}),502],[new Response('not JSON'),502]]){
  assert.equal((await relayDump(req(),open,async()=>upstream,now)).status,code);
 }
});
test('slow request crossing the closing instant never starts upstream',async()=>{
 const expires=Date.parse('2026-12-15T09:30:00Z');
 let current=expires-1;
 const request=req();
 const late={
   url:request.url,method:request.method,headers:request.headers,
   get body(){current=expires;return request.body}
 };
 const r=await relayDump(late,open,bomb,()=>current);
 assert.equal(r.status,503);assert.equal((await r.json()).error,'window_closed');
});
test('stalled upstream aborts at the remaining window limit and never reports authorization',async()=>{
 let aborts=0;
 const r=await relayDump(req(),open,(_url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>{aborts++;reject(signal.reason)},{once:true})),Date.parse('2026-12-15T09:30:00Z')-20);
 assert.equal(aborts,1);assert.equal(r.status,503);assert.equal((await r.json()).error,'unavailable');
});
async function uiFixture(url,{user=true,call='ok',install=true}={}){
 const nodes=[],hits=[],ticks=[];
 const actor={uid:'fixture',getIdToken:async()=>new Promise(resolve=>setTimeout(()=>resolve(exact.idToken),3))};
 const auth={currentUser:user?actor:null,onAuthStateChanged(cb){cb(this.currentUser)}};
 const mock={URL,AbortController,location:{href:url},document:{body:{prepend(el){nodes.push(el)}},createElement(){const attrs={};return{attrs,setAttribute(k,v){attrs[k]=v}}}},
  clearTimeout,setTimeout(cb,ms){const n=setTimeout(cb,ms>=1000?15:ms);ticks.push(n);return n;},
  firebase:install?{apps:[1],auth:()=>auth}:undefined,
  async fetch(path,options){hits.push([path,options]);if(call==='timeout')return new Promise(()=>{});
   return call==='closed'?Response.json({ok:false,error:'window_closed'},{status:503}):Response.json({ok:true,mode:'authorization-only'});}
 };
 mock.window=mock;vm.runInNewContext(ui,mock);await new Promise(res=>setTimeout(res,33));
 ticks.forEach(clearTimeout); return {nodes,hits};
}
test('explicit native LF entry paints accessible inline result, never renders buttons or capture',async()=>{
 const r=await uiFixture(marker);
 assert.equal(r.nodes.length,1);assert.deepEqual(r.nodes[0].attrs,{role:'status','aria-live':'polite'});
 assert.match(r.nodes[0].textContent,/已通過.*沒有錄音、送出文字或寫入/);
 assert.equal(r.hits.length,1); const [path,options]=r.hits[0];
 assert.equal(path,'/api/brain-dump');assert.equal(options.referrer,marker);
 assert.deepEqual(JSON.parse(options.body),exact);
 assert.doesNotMatch(ui,/getUserMedia|localStorage|captureId|LFReceiptDump|CLCDump/);
});
test('signed-out, no SDK, closed gate and transport timeout produce an inline outcome without capture',async()=>{
 for(const [cfg,pattern,count] of [[{user:false},/請先登入/,0],[{install:false},/無法及時取得/,0],[{call:'closed'},/不在權限驗證時段/,1],[{call:'timeout'},/未收到/,1]]){
  const r=await uiFixture(marker,cfg);assert.equal(r.hits.length,count);assert.match(r.nodes[0].textContent,pattern);
 }
});
test('ordinary LF/DX, alternate old route, and mixed query never load the client flow',async()=>{
 for(const url of [lf+'/',lf+'/?dump=1',lf+'/?dump-auth=1',lf+'/?dump=probe&extra=1','https://clc-dx04.pages.dev/lf/?dump=probe']){
  const r=await uiFixture(url);assert.equal(r.nodes.length,0);assert.equal(r.hits.length,0);
 }
 const index=await read('index.html');assert.match(index,/js\/lf-dump\.js\?v=20261213-reminder-candidate/);assert.match(index,/location\.search === '\?dump=probe'/);
});
