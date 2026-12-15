// No-write Playwright regression for the exact coordinated LF/Pinky-L draft.
// Run from the LF checkout with Playwright installed and BRAIN_DUMP_PINKY_ROOT
// pointing to the existing Pinky-L checkout for the LF-isolated widget draft (or identical files).
// Set BRAIN_DUMP_CORE_ROOT to the exact Core AI #29 draft checkout at 14c427d.
// Optionally set CHROMIUM_EXECUTABLE and PLAYWRIGHT_MODULE for an existing runner.

const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const lf = process.env.BRAIN_DUMP_LF_ROOT || path.resolve(__dirname,'..');
const pinky = process.env.BRAIN_DUMP_PINKY_ROOT;
const core = process.env.BRAIN_DUMP_CORE_ROOT;
if(!core) throw Error('Set BRAIN_DUMP_CORE_ROOT to the existing Core AI #29 checkout');
if(!pinky) throw Error('Set BRAIN_DUMP_PINKY_ROOT to the existing canonical Pinky-L checkout');
const files = {
 'adapter.js':[lf,'js/lf-dump.js','78b99f2d605b83c4944264cd2ed2430e925b4bad'],
 'assist.js':[pinky,'widget/assist-bubble.v1.js','5299da2bcdb6e6164332de35330f3d23787a5923'],
 'dump.js':[lf,'js/brain-dump-receipts.lf.v1.js','84e010bc5e65cb903eb915170dd2bf9f242b3b56'],
 'dump.css':[pinky,'dump/brain-dump.v1.css','2937843a0faee0c788cd509707b65a3090bbd967'],
 'music.css':[pinky,'music/music-player.v1.css','d4a2b9fbaf0fd0096b5103880574c5942f7448b9']
};
const assets = {};
for(const [alias,[root,name,sha]] of Object.entries(files)){
 const content=fs.readFileSync(path.join(root,name));
 const got=createHash('sha1').update('blob '+content.length+String.fromCharCode(0)).update(content).digest('hex');
 assert.equal(got,sha,'Unexpected fixture source: '+name);
 assets[alias]=content;
}
assert.deepEqual(assets['dump.js'],fs.readFileSync(path.join(pinky,'dump/brain-dump-receipts.lf.v1.js')),'LF-local receipt widget differs from canonical source');
const coreSource=path.join(core,'services/brain-dump/inbox-write.mjs');
const coreBytes=fs.readFileSync(coreSource);
assert.equal(createHash('sha1').update('blob '+coreBytes.length+String.fromCharCode(0)).update(coreBytes).digest('hex'),'70e277b21390484cf36396b0d5778d733da5dd46','Unexpected canonical INBOX helper source');
const canonical=import(pathToFileURL(coreSource).href);
const html = '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LF fixture</title></head><body><main>LinFamily fixture</main><script src="/assist.js"></script><script src="/adapter.js" defer></script></body></html>';
const paths = {
 '/adapter.js':'adapter.js',
 '/assist.js':'assist.js',
 '/js/brain-dump-receipts.lf.v1.js':'dump.js',
 '/lf/js/brain-dump-receipts.lf.v1.js':'dump.js',
 '/shared/widgets/dump/brain-dump.v1.css':'dump.css',
 '/shared/widgets/music/music-player.v1.css':'music.css'
};
const run = async (browser,width,{deep=false,states=[],outcome='widget',mounted=false}={})=>{
 const ctx=await browser.newContext({viewport:{width,height:780},serviceWorkers:'block'});
 let probes=0,saves=0,inboxWrites=0,revision=1,md='# Fixture inbox\n\n## 待整理\n';
 const ids=[]; const widgetLoads=[];
 const entryOrigin=mounted?'https://clc-dx04.pages.dev':'https://linfamily-fixture.invalid';
 const entryPath=mounted?'/lf/':'/';
 const relayPath=mounted?'/lf/api/brain-dump':'/api/brain-dump';
 const widgetPath=mounted?'/lf/js/brain-dump-receipts.lf.v1.js':'/js/brain-dump-receipts.lf.v1.js';
 const troubles=[];
 await ctx.addInitScript(({outcome})=>{
   const timeout=window.setTimeout;
   window.setTimeout=(cb,ms,...args)=>timeout(cb,[4000,6000,8000,12000].includes(ms)?500:ms,...args);
   let tokens=0;
   const actor={uid:'fixture-only',getIdToken:async()=> (++tokens===3&&outcome==='token-timeout') ? new Promise(()=>{}) : 'fixture-token-never-a-real-account'};
   const auth={currentUser:actor,onAuthStateChanged(cb){setTimeout(()=>cb(actor),0)}};
   if(outcome!=='startup-timeout') window.firebase={apps:[1],auth:()=>auth};
   window.CLCDump={open(){throw Error('Fixture used the shared DX Reminder widget');}};
 },{outcome});
 await ctx.route('**/*',async route=>{
   const request=route.request(),u=new URL(request.url()),path=u.pathname;
   const source = u.origin==='https://linfamily-fixture.invalid' || u.origin==='https://clc-dx04.pages.dev';
   if(path==='/shared/widgets/dump/brain-dump.v1.js')throw Error('LF must not request shared DX widget script');
   if (source && paths[path] && request.method()==='GET') {
     const file=paths[path];
     if(file==='dump.js'){assert.equal(u.origin,entryOrigin); assert.equal(path,widgetPath); widgetLoads.push(path);}
     return route.fulfill({status:200,contentType:file.endsWith('.css')?'text/css':'application/javascript; charset=utf-8',body:assets[file]});
   }
   if(u.origin===entryOrigin && path===entryPath && request.method()==='GET')
     return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html});
   if(u.origin===entryOrigin && path===relayPath && request.method()==='POST'){
     const body=request.postDataJSON(); assert.equal(body.idToken,'fixture-token-never-a-real-account');
     if(body.probe===true){const status=states[probes++]??200;return route.fulfill({status,json:outcome==='diagnostic'?{ok:true,mode:'authorization-only'}:{ok:status===200}});}
     saves++; assert.equal(body.text,'fixture draft only');
     assert.match(body.captureId,/^[0-9a-f-]{36}$/);
     if(outcome==='receipts'||outcome==='transport-timeout'){
       ids.push(body.captureId); assert.equal(body.captureId,ids[0]);
       const {textCaptureReceipt,appendTextCapture}=await canonical;
       const receipt=await textCaptureReceipt({scope:'synthetic-owner',captureId:body.captureId,rawText:body.text,rawTag:body.tag});
       assert.ok(receipt.marker);
       const sha=()=>String(revision).padStart(40,'0');
       const result=await appendTextCapture({token:'unused-fixture',line:'- fixture draft only',receipt,fetcher:async(_url,opts)=>{
         if(opts.method!=='PUT')return Response.json({encoding:'base64',sha:sha(),content:Buffer.from(md).toString('base64')});
         const command=JSON.parse(opts.body); assert.equal(command.sha,sha());
         inboxWrites++; revision++; md=Buffer.from(command.content,'base64').toString('utf8');
         return Response.json({ok:true});
       }});
       assert.equal(result.ok,true);
       if(saves===1&&outcome==='transport-timeout')return; // persistence happened in the in-memory fixture; response never reaches the browser
       if(saves===1)return route.fulfill({status:200,json:{...result,captureId:'00000000-0000-4000-8000-000000000000'}});
       assert.equal(result.replayed,true);
       return route.fulfill({status:200,json:result});
     }
     return route.fulfill({status:503,json:{ok:false,error:'測試：未寫入'}});
   }
   return route.abort(); // no real network, even for accidental asset loads
 });
 const page = await ctx.newPage(); page.on('pageerror',error=>troubles.push(error.message));
 await page.goto(entryOrigin+entryPath+(deep?'?dump=1&keep=ok':''));
 page.setDefaultTimeout(6500);
 if(outcome==='startup-timeout'){
   await page.getByRole('status').filter({hasText:'無法及時取得 LinFamily 的登入狀態'}).waitFor();
   assert.equal(saves,0); assert.equal(probes,0);
 }else if(outcome==='diagnostic'){
   await page.getByRole('status').filter({hasText:'已通過個人 Brain Dump 權限驗證'}).waitFor();
   assert.equal(await page.getByRole('dialog',{name:'Brain Dump'}).count(),0);
   assert.equal(await page.locator('.bd-text').count(),0);
   assert.equal(widgetLoads.length,0); assert.equal(saves,0); assert.equal(probes,1);
 }else if(outcome==='denied'){
   await page.getByRole('status').filter({hasText:'尚未獲得 Brain Dump'}).waitFor();
   assert.equal(await page.getByRole('menuitem',{name:'Brain Dump',exact:true}).count(),0);
   assert.equal(await page.locator('.bd-text').count(),0);
   assert.equal(new URL(page.url()).search,'?keep=ok');
 } else {
   if(outcome==='retry'){
     await page.getByRole('status').filter({hasText:'目前無法連線'}).waitFor();
     await page.getByRole('button',{name:'重試 Brain Dump'}).click();
   } else {
     await page.getByRole('button',{name:'PINKY-L 快捷選單',exact:true}).click();
     await page.getByRole('menuitem',{name:'Brain Dump',exact:true}).click();
   }
   const panel=page.getByRole('dialog',{name:'Brain Dump'}); await panel.waitFor();
   await panel.getByRole('button',{name:'展開大卡片'}).click();
   const textarea=panel.getByRole('textbox',{name:'文字內容'}); await textarea.waitFor(); await textarea.fill('fixture draft only');
   const rect=await textarea.boundingBox(); assert.ok(rect && rect.x>=0 && rect.x+rect.width<=width+1);
   await panel.getByRole('button',{name:'存進收件匣'}).first().click();
   if(outcome==='token-timeout'){
     await panel.getByText('正在確認 LinFamily 登入狀態…',{exact:true}).waitFor();
     await page.getByText('無法及時確認登入，尚未送出；草稿已保留。',{exact:true}).waitFor();
     assert.equal(saves,0); assert.equal(await textarea.inputValue(),'fixture draft only');
   }else if(outcome==='receipts'||outcome==='transport-timeout'){
     if(outcome==='transport-timeout'){
       await panel.getByText('正在送出文字並核對回執…',{exact:true}).waitFor();
       await page.getByText('未收到回執，無法確認是否已存。草稿已保留；重試會使用同一個收件編號。',{exact:true}).waitFor();
     }else{
       await page.getByText('未能核對收件回執；草稿已保留。',{exact:true}).waitFor();
     }
     assert.equal(await textarea.inputValue(),'fixture draft only');
     await page.reload();
     await page.getByRole('button',{name:'PINKY-L 快捷選單',exact:true}).click();
     await page.getByRole('menuitem',{name:'Brain Dump',exact:true}).click();
     await panel.getByRole('button',{name:'展開大卡片'}).click();
     assert.equal(await textarea.inputValue(),'fixture draft only');
     await panel.getByRole('button',{name:'存進收件匣'}).first().click();
     await page.getByText('已存進收件匣',{exact:true}).waitFor();
     assert.equal(await textarea.inputValue(),'');
     assert.equal(saves,2);
     assert.equal(inboxWrites,1);
     assert.equal(ids[0],ids[1]);
   }else{
     await page.getByText('測試：未寫入',{exact:true}).waitFor();
     assert.equal(await textarea.inputValue(),'fixture draft only');
     assert.equal(saves,1); assert.equal(await page.evaluate(()=>localStorage.getItem('clc_dump_draft')),'fixture draft only');
   }
 }
 if(outcome!=='startup-timeout')assert.ok(probes>=1); assert.deepEqual(troubles,[]);
 if(!['denied','diagnostic','startup-timeout'].includes(outcome))assert.ok(widgetLoads.includes(widgetPath));
 await ctx.close(); console.log('PASS '+outcome+' at '+width+'px; probes '+probes+', intercepted save '+saves);
};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
   await run(browser,1280); await run(browser,390);
   await run(browser,390,{deep:true,states:[403],outcome:'denied'});
   await run(browser,390,{deep:true,states:[503,200],outcome:'retry'});
   await run(browser,390,{outcome:'receipts'});
   await run(browser,390,{deep:true,outcome:'startup-timeout'});
   await run(browser,390,{outcome:'token-timeout'});
   await run(browser,390,{outcome:'transport-timeout'});
   await run(browser,390,{mounted:true});
   await run(browser,390,{deep:true,outcome:'diagnostic'});
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});

