import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const lf=process.env.LF_NATIVE_ROOT||new URL('../',import.meta.url).pathname;
const core=process.env.CORE_NATIVE_ROOT;
if(!core)throw Error('Provide CORE_NATIVE_ROOT with the exact draft Brain Dump service directory');
const asModule=async path=>import('data:text/javascript;base64,'+readFileSync(path).toString('base64'));
const gate=await asModule(lf+'/functions/api/brain-dump-text.js');
const {createNativeWorker}=await import(pathToFileURL(core+'/native-worker.mjs').href);
const {appendTextCapture}=await import(pathToFileURL(core+'/inbox-write.mjs').href);
const site='https://linfamily.pages.dev', uri=site+'/brain-dump/';
const rootAssets={};
for(const path of ['index.html','pinky-auth.js','pinky-text.js','pinky-text.css','pinky-launcher.js'])rootAssets[path]=readFileSync(lf+'/brain-dump/'+path);
const aliases=['holder-a','holder-b','holder-c'];
const allow=JSON.stringify(aliases.map(uid=>({uid,email:uid+'@example.invalid'})));
const env={BRAIN_DUMP_NATIVE_LF:'text-v1',BRAIN_DUMP_LF_OWNER_BINDINGS:allow,GH_CORE_AI_TOKEN:'synthetic-only'};
const maskedConfig='const lfFirebaseConfig={projectId:"linfamily-31cb6"};';
const app='window.firebase={apps:[],initializeApp:function(config){this.apps.push(config)}};';
const auth='window.firebase.auth=function(){const user=window.fixtureActor;return {currentUser:user,onAuthStateChanged:function(cb){cb(user)}}};';
const bank=()=>({text:'# Synthetic only\n\n## 待整理\n',rev:0,puts:0});
const verify=async idToken=>{
 const subject=idToken.split('.')[0];
 return {subject,email:subject+'@example.invalid'};
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
for(const [subject,width,dropReply,probeOnly] of [['holder-a',1280,false],['holder-b',390,true],['holder-c',390,false],['ordinary-member',1280,false],[null,390,false],['holder-a',390,false,true]]){
 const reader=bank(), received=[], runtime=[], visual=[];
 const context=await browser.newContext({viewport:{width,height:820},serviceWorkers:'block'});
 const page=await context.newPage();
 page.on('pageerror',e=>visual.push(e.message));
 await context.addInitScript(data=>{
   window.fixtureActor=data?{uid:data,getIdToken:async()=>data+'.mock.signature'}:null;
   if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=()=>{throw Error('Unexpected microphone');};
 },subject);
 await context.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());runtime.push(req.url());
   if(u.href===uri)return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:rootAssets['index.html']});
   const file=u.pathname.split('/').at(-1);
   if(u.origin===site&&u.pathname.startsWith('/brain-dump/')&&rootAssets[file])
     return route.fulfill({status:200,contentType:file.endsWith('.css')?'text/css':'application/javascript; charset=utf-8',body:rootAssets[file]});
   if(u.origin===site&&u.pathname==='/js/firebase-config.js')return route.fulfill({status:200,contentType:'application/javascript',body:maskedConfig});
   if(u.origin==='https://www.gstatic.com'&&file==='firebase-app-compat.js')return route.fulfill({status:200,contentType:'application/javascript',body:app});
   if(u.origin==='https://www.gstatic.com'&&file==='firebase-auth-compat.js')return route.fulfill({status:200,contentType:'application/javascript',body:auth});
   if(u.origin===site&&u.pathname==='/api/brain-dump-text'){
    const v=req.postDataJSON();const headers=await req.allHeaders();
    assert.equal(headers.referer,uri);assert.equal(headers.origin,site);assert.equal(v.idToken,subject+'.mock.signature');
    if(v.probe!==true)received.push(v.captureId);
    const reply=await gate.relayNativeLFText(new Request(req.url(),{method:req.method(),headers,body:req.postData()}),env,async (target,options)=>{
      assert.equal(target,'https://brain-dump.darren710404.workers.dev/api/dump/text-v1');
      const native=createNativeWorker({verify,append:x=>appendTextCapture({...x,fetcher:async (_gh,p)=>{
       const sha=reader.rev.toString(16).padStart(40,'0');
       if(p.method==='PUT'){
         const update=JSON.parse(p.body);assert.equal(update.sha,sha);reader.rev++;reader.puts++;
         reader.text=Buffer.from(update.content,'base64').toString('utf8');return Response.json({ok:true});
       }
       return Response.json({encoding:'base64',sha,content:Buffer.from(reader.text).toString('base64')});
      }})});
      // The isolated fixture worker retains its provisional origin; the real relay target is asserted above.
      return native.fetch(new Request('https://brain-dump-native-lf.darren710404.workers.dev/api/dump/text-v1',options),probeOnly?{...env,BRAIN_DUMP_NATIVE_LF:'probe-only'}:env);
    });
    if(dropReply&&received.length===1&&v.probe!==true)return route.abort();
    return route.fulfill({status:reply.status,contentType:'application/json',body:await reply.text()});
   }
   return route.abort();
 });
 await page.goto(uri);
 if(probeOnly){
   await page.getByRole('status').filter({hasText:'已通過權限檢查；目前尚未開放文字寫入'}).waitFor();
   assert.equal(await page.getByRole('dialog').count(),0);assert.equal(reader.puts,0);
 }else if(!subject){
   await page.getByRole('status').filter({hasText:'請先在 LinFamily 首頁登入'}).waitFor();
   assert.equal(received.length,0);assert.equal(reader.puts,0);
 }else if(subject==='ordinary-member'){
   await page.getByRole('status').filter({hasText:'未獲個人 Brain Dump 授權'}).waitFor();
   assert.equal(await page.getByRole('dialog').count(),0);assert.equal(reader.puts,0);
 }else{
   await page.getByRole('status').filter({hasText:'文字收件已就緒'}).waitFor();
   const card=page.getByRole('dialog'), draft=card.getByRole('textbox',{name:'原文'}), save=card.getByRole('button',{name:'存進收件匣'});
   await card.getByRole('button',{name:'展開／收合'}).click();
   const rect=await card.boundingBox();assert.ok(rect.width<=width);
   await draft.fill('Synthetic 中文 and English');await card.getByRole('combobox',{name:'分類（選填）'}).selectOption('idea');
   await save.click();
   if(dropReply){
     await page.getByRole('status').filter({hasText:'沒有收到回執'}).waitFor();
     await page.reload();
     await page.getByRole('status').filter({hasText:'文字收件已就緒'}).waitFor();
     assert.equal(await draft.inputValue(),'Synthetic 中文 and English');await save.click();
   }
   await page.getByRole('status').filter({hasText:'已確認存入個人收件匣'}).waitFor();
   assert.equal(await draft.inputValue(),'');assert.equal(reader.puts,1);
   if(dropReply)assert.deepEqual(received,[received[0],received[0]]);
 }
 assert.equal(runtime.filter(u=>!u.startsWith(site)&&!u.startsWith('https://www.gstatic.com/firebasejs/')).length,0);
 assert.deepEqual(visual,[]);
 await context.close();
 console.log('PASS isolated native text route:',subject,width,'writes in fixture',reader.puts);
}
for(const [privacy,want] of [['no-referrer',undefined],['origin',site+'/']]){
 const context=await browser.newContext({serviceWorkers:'block'});
 const p=await context.newPage();let network=0;
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(req.url()===uri)return route.fulfill({status:200,contentType:'text/html',body:'<h1>Privacy fixture only</h1>'});
  assert.equal(req.url(),site+'/api/brain-dump-text');++network;
  const headers=await req.allHeaders();
  assert.equal(headers.referer,want);assert.equal(headers.origin,site);
  const reply=await gate.relayNativeLFText(new Request(req.url(),{method:req.method(),headers,body:req.postData()}),env,
    async()=>Response.json({ok:true,mode:'text-v1'}));
  return route.fulfill({status:reply.status,contentType:'application/json',body:await reply.text()});
 });
 await p.goto(uri);
 const result=await p.evaluate(async privacy=>(await fetch('/api/brain-dump-text',{method:'POST',referrerPolicy:privacy,
  headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:'synthetic.fixture.signature',probe:true})})).json(),privacy);
 assert.deepEqual(result,{ok:true,mode:'text-v1'});assert.equal(network,1);
 await context.close();console.log('PASS native referrer privacy',privacy);
}
const lfIndex=readFileSync(lf+'/index.html','utf8');
const opening=lfIndex.match(/<script>\s*\{\s*const dumpEntry = document\.createElement[\s\S]*?<\/script>/)?.[0];
assert.ok(opening,'Exact canonical LF dispatcher exists in the candidate homepage');
for(const deep of ['', '?dump=1']){
 const context=await browser.newContext({serviceWorkers:'block'});
 const p=await context.newPage();const requests=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await context.addInitScript(()=>{
  window.lfRoleState='superuser';
  const user={emailVerified:true,uid:'synthetic-owner'};
  window.firebase={apps:[{}],auth:()=>({currentUser:user,onAuthStateChanged(cb){cb(user);return()=>{};}})};
  const shell={add(item){if(document.querySelector('[data-fixture-pinky]'))return;const b=document.createElement('button');b.setAttribute('data-fixture-pinky','');b.textContent=item.label;b.onclick=item.onSelect;document.querySelector('.cab-main').append(b);},
    remove(){document.querySelector('[data-fixture-pinky]')?.remove();},hide(){},pos:()=>({side:'left'}),rect:()=>({width:44,bottom:500})};
  window.CLCAssist={get:()=>shell};
 });
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());requests.push(u.href);
  assert.equal(u.origin,site);
  if(u.pathname==='/')return route.fulfill({status:200,contentType:'text/html',body:'<body><div id="lfToolbar"></div><div class="cab-main"></div>'+opening+'</body>'});
  if(u.pathname==='/brain-dump/pinky-launcher.js')return route.fulfill({status:200,contentType:'application/javascript',body:rootAssets['pinky-launcher.js']});
  if(u.pathname==='/brain-dump/')return route.fulfill({status:200,contentType:'text/html',body:'<h1>Fixture native Brain Dump destination</h1>'});
  return route.abort();
 });
 await p.goto(site+'/'+deep);
 if(!deep)await p.locator('[data-fixture-pinky]').click();
 const dock=p.getByRole('dialog',{name:'Brain Dump'});await dock.waitFor();
 assert.equal(await p.locator('#lfToolbar a').count(),0);
 await dock.locator('[data-lf-bd-expand]').click();
 await p.frameLocator('iframe[title="Brain Dump 文字收件"]').getByRole('heading',{name:'Fixture native Brain Dump destination'}).waitFor();
 assert.equal(new URL(p.url()).pathname,'/');
 assert.ok(!requests.some(u=>u.includes('lf-dump.js')||u.includes('clc-dx04')));assert.deepEqual(errors,[]);
 await context.close();console.log('PASS homepage Pinky card and side panel',deep||'click');
}
}finally{await browser.close();}
