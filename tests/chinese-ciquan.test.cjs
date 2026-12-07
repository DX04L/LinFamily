const assert=require('node:assert/strict');
const C=require('../learn-hannah/chinese/3gd/js/chinese-ciquan.js');
(async()=>{
 // 1. 輸入解析：頓號、逗號、空白、換行；去重、只留中文
 assert.deepEqual(C.parseWords('理髮店、圍巾，近視眼 圍巾\nabc 12 失誤!'),['理髮店','圍巾','近視眼','失誤']);
 assert.equal(C.parseWords(Array.from({length:50},(_,i)=>'詞'+'一二三四五六七八九十'[i%10]+'甲乙丙丁戊己庚辛壬癸'[Math.floor(i/10)]).join('、')).length,30);
 // 2. 提示：三層，第三層不含完整詞語
 const it=C.fromLesson({w:'理髮店',zy:['ㄌㄧˇ','ㄈㄚˇ','ㄉㄧㄢˋ'],mean:'剪頭髮的地方',sent:'旁邊有一家[]。'});
 const h=C.hintsOf(it);assert.equal(h.length,3);assert.ok(h[1].startsWith('注音：'));assert.ok(!h[2].includes('理髮店'));assert.ok(h[2].includes('3 個字'));
 // 3. 規則：沒看提示寫對才打勾；看提示（含聽語音）寫對也要再出；寫錯再出；一次就寫對才 +1 分
 const items=['a1','a2','a3','a4','a5'].map(w=>({w}));const s=C.newSession(items,()=>0);
 const w1=s.queue[0];C.answer(s,true);assert.deepEqual([s.score,s.done.length],[1,1]);assert.ok(C.feedback(s.last).includes('+1 分'));
 const w2=s.queue[0];s.hint=2;C.answer(s,true);assert.deepEqual([s.score,s.done.length,s.streak],[1,1,0],'看提示答對：不打勾、不計分');assert.ok(C.feedback(s.last).includes('還不能打勾'));assert.ok(s.queue.includes(w2),'看過提示的詞會再出');
 const w3=s.queue[0];C.answer(s,false);assert.ok(s.queue.includes(w3));assert.equal(s.done.length,1);assert.ok(C.feedback(s.last).includes('再出'));
 let guard=0;while(s.queue[0]!==w2&&guard++<9)C.answer(s,true);assert.equal(s.queue[0],w2);
 C.answer(s,true);assert.ok(s.done.includes(w2),'沒看提示就寫對，打勾');assert.equal(s.last.scored,false,'但之前看過提示，不加分');
 guard=0;while(!C.finished(s)&&guard++<50)C.answer(s,true);assert.ok(C.finished(s));assert.equal(s.done.length,5);assert.ok(s.score<5);assert.ok(w1);
 // 4. 伺服器出題檢查：洩漏答案、沒有 []、重複 [] 都剔除；解釋裡的詞被遮蔽
 const {cleanItems}=await import('../functions/api/learn-ciquan.js');
 const r=cleanItems(['圍巾','眼鏡','近視眼','失誤'],[
  {w:'圍巾',sent:'冬天我戴上[]。',mean:'圍巾是保暖的布',h2:'有「巾」字'},
  {w:'眼鏡',sent:'他戴著眼鏡[]。',mean:'x',h2:'y'},
  {w:'近視眼',sent:'[]和[]',mean:'x',h2:'y'},
  {w:'失誤',sent:'比賽時一個[]害他輸了。',mean:'不小心做錯',h2:''}]);
 assert.deepEqual(r.map(x=>x.w),['圍巾']);assert.equal(r[0].mean,'○○是保暖的布');
 // 4b. 家長自備 AI：提示詞含詞語；貼回的內容（含程式碼框、前後多餘文字）可解析；壞題會被擋並說明原因
 const P=C.buildPrompt(['圍巾','眼鏡']);assert.ok(P.includes('圍巾、眼鏡')&&P.includes('只輸出 JSON'));
 const good='好的，以下是題目：\n```json\n[{"w":"圍巾","sent":"冬天我戴上[]。","mean":"圍巾是保暖的布","h2":"有「巾」字"},{"w":"眼鏡","sent":"他戴著眼鏡[]。","mean":"x","h2":"y"},{"w":"漏","sent":"沒有空格","mean":"x","h2":"y"}]\n```\n希望有幫助';
 const v=C.validateItems(['圍巾','眼鏡','漏','缺'],good);
 assert.deepEqual(v.items.map(x=>x.w),['圍巾']);assert.equal(v.items[0].mean,'○○是保暖的布');assert.equal(v.items[0].src,'self');
 assert.deepEqual(v.problems.map(x=>x.w),['眼鏡','漏','缺']);assert.ok(v.problems[0].why.includes('答案'));
 assert.ok(C.validateItems(['圍巾'],'今天天氣很好').parseError);assert.ok(C.validateItems(['圍巾'],'[{"w":').parseError);
 assert.equal(C.validateItems(['圍巾'],'{"items":[{"w":"圍巾","sent":"戴[]","mean":"a","h2":"b"}]}').items.length,1);
 assert.equal(C.validateItems(['圍巾'],'[{"w":"圍巾","sent":"<img src=x onerror=alert(1)>[]","mean":"a","h2":"b"}]').items[0].sent.length<=80,true);
 // 5. 瀏覽器：課內詞不需 AI；自訂詞走 /api/learn-ciquan；紙上寫→看答案→打勾
 const {chromium}=require('playwright');const b=await chromium.launch({headless:true});
 try{
  for(const vp of [{width:390,height:844},{width:1280,height:900}]){
   const c=await b.newContext({viewport:vp,hasTouch:vp.width<500,isMobile:vp.width<500});
   await c.addInitScript(()=>{
    const u={email:'darren710404@gmail.com',emailVerified:true,getIdToken:async()=>'test-only'};
    const auth=()=>({currentUser:u,setPersistence:()=>Promise.resolve(),onAuthStateChanged:fn=>queueMicrotask(()=>fn(u))});
    auth.Auth={Persistence:{LOCAL:'local'}};const doc=()=>({get:async()=>({exists:false,data:()=>({})}),set:async()=>{}}),fs=()=>({enablePersistence:()=>Promise.resolve(),collection:()=>({doc})});fs.FieldValue={serverTimestamp:()=>0,increment:n=>n};window.firebase={apps:[{}],auth,firestore:fs};
   });
   let aiCalls=0;
   await c.route('**/*',async r=>{const u=r.request().url();
    if(u.includes('/api/learn-ciquan')){aiCalls++;const w=JSON.parse(r.request().postData()).words;return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,items:w.map(x=>({w:x,sent:'今天我學會了[]。',mean:'測試解釋',h2:'測試線索'}))})});}
    return u.startsWith('http://127.0.0.1:8765/')?r.continue():r.abort();});
   const page=await c.newPage();const url='http://127.0.0.1:8765/learn-hannah/chinese/3gd/';
   await page.goto(url+'#/l08');await page.getByText('圈詞練習',{exact:true}).waitFor();
   await page.getByText('圈詞練習',{exact:true}).click();await page.locator('#cqText').waitFor();
   await page.locator('#cqText').fill('理髮店、圍巾、測試詞');await page.locator('#cqGo').click();
   await page.locator('.cq-sent').waitFor();assert.equal(aiCalls,1,'只有課文外的詞才問 AI');
   assert.equal(await page.locator('.cq-chip').count(),3);
   // 語音按鈕：第 2 層提示才出現，不自動播放
   assert.equal(await page.locator('#cqSay').count(),0);await page.locator('#cqHint').click();assert.equal(await page.locator('#cqSay').count(),0);await page.locator('#cqHint').click();assert.equal(await page.locator('#cqSay').count(),1);
   await page.locator('#cqShow').click();await page.locator('#cqOk').click();
   assert.equal(await page.locator('.cq-chip.on').count(),0,'看提示答對不打勾');assert.ok((await page.locator('.cq-hint').first().innerText()).includes('還不能打勾'));
   // 提示最多 3 層，且不出現完整答案；全部答對才結束
   for(let i=0;i<3;i++){
    await page.locator('#cqHint').click();await page.locator('#cqHint').click();await page.locator('#cqHint').click();
    assert.equal(await page.locator('#cqHint').isDisabled(),true);
    assert.equal(await page.locator('.cq-hint').count(),3);
    await page.locator('#cqShow').click();
    if(i===0){await page.locator('#cqNo').click();continue;}
    await page.locator('#cqOk').click();
   }
   // 第一題答錯後會再出現，直到全對
   while(await page.locator('#cqShow').count()){await page.locator('#cqShow').click();await page.locator('#cqOk').click();}
   await page.getByText('全部打勾了！').waitFor();
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('linfamily_learn_3gd_ciquan_v1_l08')));
   assert.equal(saved.session.done.length,3);assert.equal(saved.session.score,0,'每題都看過提示或寫錯過，都不加分');
   // 不影響原本星愛心進度
   assert.equal(await page.evaluate(()=>localStorage.getItem('linfamily_learn_3gd_adaptive_v1_l08')),null);
   // 重新整理後仍在（本機保存），可再練一次
   await page.reload();await page.locator('#cqText').waitFor();
   assert.equal(await page.locator('#cqText').inputValue(),'理髮店、圍巾、測試詞');
   // 家長自備 AI：貼回結果後直接開始練習，且不呼叫站上 AI
   await page.goto(url+'#/l08/ciquan');await page.locator('#cqText').waitFor();aiCalls=0;
   await page.evaluate(()=>localStorage.removeItem('linfamily_learn_3gd_ciquan_v1_l08'));await page.reload();await page.locator('#cqText').waitFor();
   await page.locator('#cqText').fill('甲乙、丙丁');await page.locator('#cqSelf summary').click();
   await page.locator('#cqPaste').fill('[{"w":"甲乙","sent":"我喜歡[]。","mean":"解釋","h2":"線索"},{"w":"丙丁","sent":"他有[]。","mean":"解釋二","h2":"線索二"}]');
   await page.locator('#cqCheck').click();await page.locator('.cq-sent').waitFor();assert.equal(await page.locator('.cq-chip').count(),2);assert.equal(aiCalls,0);
   await c.close();
  }
 }finally{await b.close();}
 console.log('ciquan ok');
})().catch(e=>{console.error(e);process.exit(1)});
// 事先出好的題庫（ciquan-bank.json）：每筆都要合格，才不會洩漏答案
(async()=>{
 const {cleanItems}=await import('../functions/api/learn-ciquan.js');
 const bank=require('../learn-hannah/chinese/3gd/lessons/ciquan-bank.json').words;
 const ws=Object.keys(bank);
 const ok=cleanItems(ws,ws.map(w=>({w,...bank[w]})));
 assert.deepEqual(ok.map(x=>x.w),ws,'題庫有不合格的題：'+ws.filter(w=>!ok.some(x=>x.w===w)).join('、'));
 for(const x of ok)assert.deepEqual([x.mean,x.h2],[bank[x.w].mean,bank[x.w].h2],x.w+' 的解釋或線索含詞本身');
 console.log('bank ok ('+ws.length+')');
})().catch(e=>{console.error(e);process.exit(1)});
