const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.LF_CHROMIUM_PATH?{executablePath:process.env.LF_CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
 try {
  for(const viewport of [{width:1200,height:800},{width:390,height:844}]){
   const page=await browser.newPage({viewport});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>route.request().url()==='http://identity-fixture.local/'?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><title>Identity fixture</title></head><body><div id="desktop"></div><div id="chat" style="height:680px;position:relative;width:100%"></div></body></html>'}):route.abort());
   await page.goto('http://identity-fixture.local/');
   await page.addStyleTag({path:'css/lf-chat.css'});
   await page.addScriptTag({path:'shared/auth/identity.v1.js'});
   await page.evaluate(()=>{
    const emails=['one@example.test','two@example.test','three@example.test'];
    window.emails=emails;
    const profiles={p:{name:'Main owner',av:'dog',email:emails[0]},w:{name:'Old owner',av:'cat',email:emails[1]},n:{name:'New owner',av:'bear',email:emails[2]},f:{name:'Family',av:'rab',email:emails[0]}};
    const aliases={p:{email:emails[0]},w:{email:emails[1]},n:{email:emails[2]}};
    const ts=t=>({toMillis:()=>t});
    const now=Date.now();
    const messages={m1:{uid:'p',text:'primary history',ts:ts(now-3000)},m2:{uid:'w',text:'historic alias',ts:ts(now-2000)},m3:{uid:'n',text:'new message',ts:ts(now-1000)},m4:{uid:'f',text:'ordinary family',ts:ts(now)},m5:{uid:'w',bot:'pinky',text:'bot message',ts:ts(now+1000)}};
    const meta={fromCache:false,hasPendingWrites:false};
    const collections={lf_chat_owner_aliases:aliases,lf_chat_profiles:profiles,lf_chat_phones:{},lf_chat_reads:{},lf_chat_messages:messages};
    const doc=(id,d)=>({id,exists:!!d,data:()=>d,metadata:meta});
    const bindingListeners=new Set();
    window.emitVerifiedAliases=()=>bindingListeners.forEach(fn=>fn());
    function ref(name,id){
     const resolve=(metadata=meta)=>id!=null?doc(id,(collections[name]||{})[id]):{docs:Object.entries(collections[name]||{}).map(([k,d])=>doc(k,d)).reverse(),metadata,forEach(fn){this.docs.forEach(fn)}};
     const f={doc:id=>ref(name,id),orderBy:()=>f,limit:()=>f,onSnapshot(...args){
      let active=true;const fn=args.find(x=>typeof x==='function');
      const deliver=()=>{if(active)fn(resolve())};
      if(name==='lf_chat_owner_aliases'){
       bindingListeners.add(deliver);
       queueMicrotask(()=>{if(active)fn(resolve({fromCache:true,hasPendingWrites:false}))});
      }else queueMicrotask(deliver);
      return()=>{active=false;bindingListeners.delete(deliver)};
     },get:async()=>resolve(),set:async()=>{}};
     return f;
    }
    window.firebase={firestore:{FieldValue:{serverTimestamp:()=>ts(Date.now()),delete:()=>null},Timestamp:{fromMillis:ts}}};
    window.db={collection:name=>ref(name,null)};
    window.clcDesktop=(root)=>({put:(_id,el)=>root.append(el),setLayout(){},drop(){},relayout(){},closeMenu(){},compact(){}});
   });
   // Substitute only the host's concrete email policy with a synthetic one.
   // The full actual chat DOM and identity implementation are executed.
   const source=fs.readFileSync('js/lf-chat.js','utf8');
   const chatSource=source.replace(/const SUP_EMAILS = (?:\/\*@identity [^*]+\*\/)?\[[^\]]+\](?:\/\*@end\*\/)?/,"const SUP_EMAILS = ['one@example.test','two@example.test','three@example.test']");
   assert.notEqual(chatSource,source);
   await page.addScriptTag({content:chatSource});
   await page.evaluate(()=>{window.chat=lfChatInit(document.getElementById('chat'),{db,desktop:document.getElementById('desktop'),toast(){},tabDot(){}})});
   const rows=()=>page.locator('.lfc-row').evaluateAll(els=>Object.fromEntries(els.map(e=>[e.dataset.id,e.classList.contains('me')])));
   for(const [uid,email] of [['p',0],['w',1],['n',2]]){
    await page.evaluate(([uid,i])=>{chat.auth({uid,email:emails[i],emailVerified:true,displayName:'Owner'},'superuser');chat.show(true)},[uid,email]);
    await page.waitForFunction(()=>document.querySelectorAll('.lfc-row').length===5);
    // A cached alias snapshot is not accepted as verified identity.
    assert.deepEqual(await rows(),{m1:uid==='p',m2:uid==='w',m3:uid==='n',m4:false,m5:false});
    await page.evaluate(()=>emitVerifiedAliases());
    await page.waitForFunction(()=>document.querySelectorAll('.lfc-row.me').length===3);
    assert.deepEqual(await rows(),{m1:true,m2:true,m3:true,m4:false,m5:false});
    assert.equal(await page.locator('#lfcMyName').textContent(),'Main owner');
   }
   await page.evaluate(()=>{chat.auth({uid:'f',email:'family@example.test',emailVerified:true,displayName:'Family'},'user');chat.show(true);emitVerifiedAliases()});
   await page.waitForFunction(()=>document.querySelectorAll('.lfc-row').length===5);
   assert.deepEqual(await rows(),{m1:false,m2:false,m3:false,m4:true,m5:false});
   assert.deepEqual(errors,[]);
   console.log('PASS Chromium',viewport.width,'px: cached aliases denied; three verified owner sessions; ordinary/fake profile and bot separate');
   await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
