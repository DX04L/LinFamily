import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const relaySource=await readFile(new URL('../functions/api/brain-dump-auth.js',import.meta.url),'utf8');
const ui=await readFile(new URL('../js/lf-brain-dump-auth.js',import.meta.url),'utf8');
const main=await readFile(new URL('../index.html',import.meta.url),'utf8');
const {checkBrainDumpAuthorization}=await import('data:text/javascript;base64,'+Buffer.from(relaySource).toString('base64'));
const site='https://linfamily.pages.dev', route=site+'/api/brain-dump-auth', marker=site+'/?dump-auth=1';
const signed='synthetic.current.session';
const body=JSON.stringify({idToken:signed,probe:true});
const now=Date.parse('2026-12-15T09:15:00Z');
const open={BRAIN_DUMP_AUTH_WINDOW:'2026-12-15T09:00:00Z/2026-12-15T09:30:00Z'};
function req({url=route,method='POST',origin=site,referrer=marker,type='application/json',payload=body}={}){
 return new Request(url,{method,headers:{Origin:origin,Referer:referrer,'Content-Type':type},...(method==='POST'?{body:payload}:{})});
}
function syntheticUI(url=marker,{user=true,response=Response.json({ok:true,mode:'authorization-only'}),sessionChange=false}={}){
 const actor={uid:'synthetic-owner',getIdToken:async()=>signed};
 const auth={currentUser:user?actor:null};
 const hits=[],nodes=[];
 const mk=()=>({isConnected:true,style:{},children:[],textContent:'',disabled:false,
   setAttribute(){},append(...contents){this.children.push(...contents)},remove(){this.isConnected=false;}});
 const self=new URL(url);
 const ctx={URL,location:self,window:null,firebase:{auth:()=>auth},document:{createElement:mk,body:{appendChild:x=>nodes.push(x)}},
 fetch:async(path,opts)=>{hits.push([path,opts]); if(sessionChange)auth.currentUser={uid:'different-actor'};return response;}};
 ctx.window=ctx;vm.runInNewContext(ui,ctx);
 return {hits,nodes};
}
test('strict relay only forwards synthetic token/probe and returns metadata only',async()=>{
 let hits=0;
 const r=await checkBrainDumpAuthorization(req(),open,(url,o)=>{
   hits++;assert.equal(url,'https://brain-dump.darren710404.workers.dev/api/dump');
   assert.equal(o.method,'POST'); assert.equal(o.redirect,'error');
   assert.deepEqual(o.headers,{Origin:site,'Content-Type':'application/json'});
   assert.deepEqual(JSON.parse(o.body),{idToken:signed,probe:true});
   return Response.json({ok:true,irrelevant:'not-propagated'});
 },now);
 assert.equal(hits,1);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(await r.json(),{ok:true,mode:'authorization-only'});assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);
});
test('a standard page, DX-mounted proxy, preview and other methods cannot trigger the relay',async()=>{
 let hits=0;const net=()=>{hits++;return Response.json({ok:true});};
 for(const [opts,status] of [
   [{url:'https://preview.linfamily.pages.dev/api/brain-dump-auth'},404],
   [{url:route+'?anything'},404],[{origin:'https://clc-dx04.pages.dev'},403],
   [{referrer:'https://clc-dx04.pages.dev/lf/?dump-auth=1'},403],[{referrer:site+'/'},403],
   [{referrer:''},403],[{method:'GET'},405],[{method:'OPTIONS'},405]
 ]) assert.equal((await checkBrainDumpAuthorization(req(opts),open,net,now)).status,status);
 assert.equal(hits,0);
});
test('window is off by default and malformed, future, expired or overlong ranges remain closed',async()=>{
 let hits=0;const net=()=>{hits++;return Response.json({ok:true});};
 for(const e of [
   {},{BRAIN_DUMP_AUTH_WINDOW:'2026-12-15T09:20:00Z/2026-12-15T09:50:00Z'},
   {BRAIN_DUMP_AUTH_WINDOW:'2026-12-15T08:45:00Z/2026-12-15T09:15:00Z'},
   {BRAIN_DUMP_AUTH_WINDOW:'2026-12-15T09:00:00Z/2026-12-15T09:30:01Z'},
   {BRAIN_DUMP_AUTH_WINDOW:'2026-12-15T09:00:00Z/invalid'},
   {BRAIN_DUMP_AUTH_WINDOW:'2026-12-15T09:00:00Z/2026-12-15T09:30:00Z/extra'}
 ]) assert.equal((await checkBrainDumpAuthorization(req(),e,net,now)).status,503);
 assert.equal(hits,0);
});
test('no note, no recording, no non-JSON or malformed tokens can cross the relay',async()=>{
 let hits=0;const net=()=>{hits++;return Response.json({ok:true});};
 for(const value of [{idToken:signed,probe:true,text:'sample'},{idToken:signed,probe:true,audio:'sample'},{idToken:signed,probe:'true'},{idToken:'not-a-token',probe:true}]){
   assert.equal((await checkBrainDumpAuthorization(req({payload:JSON.stringify(value)}),open,net,now)).status,400);
 }
 assert.equal((await checkBrainDumpAuthorization(req({type:'text/plain'}),open,net,now)).status,415);
 assert.equal((await checkBrainDumpAuthorization(req({payload:' '.repeat(21*1024)}),open,net,now)).status,413);
 assert.equal(hits,0);
});
test('upstream denial, redirects, and nonconfirmation stay fail-closed without raw details',async()=>{
 for(const [upstream,status] of [
   [Response.json({example:'not shared'},{status:403}),403],
   [Response.redirect('https://elsewhere.test/'),502],
   [Response.json({ok:false}),502],
   [new Response('not json'),502]
 ]){
   const r=await checkBrainDumpAuthorization(req(),open,()=>upstream,now);
   assert.equal(r.status,status);
   assert.equal((await r.json()).ok,false);
 }
});
test('ordinary LF and DX pages do not load the diagnostic script or replace existing Brain Dump entry',()=>{
 assert.match(main,/js\/lf-dump\.js\?v=20261213-reminder-candidate/);
 const loader=main.match(/<!-- Temporary LF-owned authorization diagnostic[^]*?<script>([^]*?)<\/script>/)?.[1];
 assert.ok(loader);
 for(const [url,count] of [[site+'/',0],[site+'/?dump=1',0],['https://clc-dx04.pages.dev/lf/?dump-auth=1',0],[marker,1]]){
   const location=new URL(url),src=[];
   const document={createElement:()=>({}),body:{appendChild(node){src.push(node.src)}}};
   vm.runInNewContext(loader,{URL,location,document});
   assert.equal(src.length,count);if(count)assert.equal(src[0],'/js/lf-brain-dump-auth.js?v=1');
   assert.equal(syntheticUI(url).nodes.length,count);
 }
});
test('opt-in UI checks the current signed-in session only after an explicit click',async()=>{
 const h=syntheticUI();assert.equal(h.hits.length,0);
 const panel=h.nodes[0];await panel.children[2].onclick();
 assert.equal(h.hits.length,1);const [path,o]=h.hits[0];
 assert.equal(path,'/api/brain-dump-auth');assert.equal(o.referrer,marker);
 assert.deepEqual(JSON.parse(o.body),{idToken:signed,probe:true});
 assert.match(panel.children[1].textContent,/通過.*權限檢查/);
 assert.match(panel.children[1].textContent,/沒有錄音或寫入/);
});
test('no session, changed session, and a closed window do not produce a false success',async()=>{
 const loggedOut=syntheticUI(marker,{user:false});await loggedOut.nodes[0].children[2].onclick();assert.equal(loggedOut.hits.length,0);
 const changed=syntheticUI(marker,{sessionChange:true});await changed.nodes[0].children[2].onclick();assert.match(changed.nodes[0].children[1].textContent,/登入帳號已變更/);
 const closed=syntheticUI(marker,{response:Response.json({ok:false,error:'window_closed'},{status:503})});
 await closed.nodes[0].children[2].onclick();assert.match(closed.nodes[0].children[1].textContent,/不在開放的權限檢查時段/);
});
