const assert=require('node:assert/strict');
const C=require('../learn-hannah/chinese/3gd/js/chinese-ciquan.js');
(async()=>{
 // 1. 輸入解析：頓號、逗號、空白、換行；去重、只留中文
 assert.deepEqual(C.parseWords('理髮店、圍巾，近視眼 圍巾\nabc 12 失誤!'),['理髮店','圍巾','近視眼','失誤']);
 assert.equal(C.parseWords(Array.from({length:50},(_,i)=>'詞'+'一二三四五六七八九十'[i%10]+'甲乙丙丁戊己庚辛壬癸'[Math.floor(i/10)]).join('、')).length,30);
 // 2. 提示：三層，第三層不含完整詞語
 const it=C.fromLesson({w:'理髮店',zy:['ㄌㄧˇ','ㄈㄚˇ','ㄉㄧㄢˋ'],mean:'剪頭髮的地方',sent:'旁邊有一家[]。'});
 const h=C.hintsOf(it);assert.equal(h.length,3);assert.ok(h[1].startsWith('注音：'));assert.ok(!h[2].includes('理髮店'));assert.ok(h[2].includes('3 個字'));
 // 3. 出題流程：只有「一次答對、沒看提示」才計分；看提示或寫錯過再答對只打勾；錯的隔 3 題再出
 const items=['a1','a2','a3','a4','a5'].map(w=>({w}));const s=C.newSession(items,()=>0);
 C.answer(s,true);assert.equal(s.score,1);assert.equal(C.feedback(s.last),'答對囉！+1 分 🎉');
 s.hint=2;C.answer(s,true);assert.equal(s.score,1,'看提示答對不計分');assert.equal(s.streak,0);assert.equal(s.done.length,2);assert.ok(C.feedback(s.last).includes('不要看提示'));
 const bad=s.queue[0];C.answer(s,false);assert.equal(s.streak,0);assert.equal(s.queue.length,3);assert.equal(s.queue[s.queue.length-1],bad,'剩不到 3 題時，錯的放最後');assert.ok(C.feedback(s.last).includes('再出'));
 let guard=0;while(s.queue[0]!==bad&&guard++<9)C.answer(s,true);assert.equal(s.queue[0],bad);
 C.answer(s,true);assert.equal(s.last.scored,false,'寫錯過的題之後答對也不計分');assert.ok(C.feedback(s.last).includes('寫錯過'));
 guard=0;while(!C.finished(s)&&guard++<50)C.answer(s,true);assert.ok(C.finished(s));assert.equal(s.done.length,5);assert.ok(s.score<5);
 // 4. 伺服器出題檢查：洩漏答案、沒有 []、重複 [] 都剔除；解釋裡的詞被遮蔽
 const {cleanItems}=await import('../functions/api/learn-ciquan.js');
 const r=cleanItems(['圍巾','眼鏡','近視眼','失誤'],[
  {w:'圍巾',sent:'冬天我戴上[]。',mean:'圍巾是保暖的布',h2:'有「巾」字'},
  {w:'眼鏡',sent:'他戴著眼鏡[]。',mean:'x',h2:'y'},
  {w:'近視眼',sent:'[]和[]',mean:'x',h2:'y'},
  {w:'失誤',sent:'比賽時一個[]害他輸了。',mean:'不小心做錯',h2:''}]);
 assert.deepEqual(r.map(x=>x.w),['圍巾']);assert.equal(r[0].mean,'○○是保暖的布');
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
   // 提示最多 3 層，且不出現完整答案；全部答對才結束
   for(let i=0;i<3;i++){
    const t=await page.locator('.cq-sent').innerText();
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
   assert.equal(saved.session.done.length,3);assert.equal(saved.session.score,0,'三題都看過提示或寫錯過，都不計分');
   // 不影響原本星愛心進度
   assert.equal(await page.evaluate(()=>localStorage.getItem('linfamily_learn_3gd_adaptive_v1_l08')),null);
   // 重新整理後仍在（本機保存），可再練一次
   await page.reload();await page.locator('#cqText').waitFor();
   assert.equal(await page.locator('#cqText').inputValue(),'理髮店、圍巾、測試詞');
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
