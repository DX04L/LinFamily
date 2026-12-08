const assert=require('node:assert/strict');
const C=require('../learn-hannah/chinese/3gd/js/chinese-ciquan.js');
(async()=>{
 // 1. 輸入解析：頓號、逗號、空白、換行；去重、只留中文
 assert.deepEqual(C.parseWords('理髮店、圍巾，近視眼 圍巾\nabc 12 失誤!'),['理髮店','圍巾','近視眼','失誤']);
 assert.equal(C.parseWords(Array.from({length:50},(_,i)=>'詞'+'一二三四五六七八九十'[i%10]+'甲乙丙丁戊己庚辛壬癸'[Math.floor(i/10)]).join('、')).length,30);
 // 2. 提示：三層，第三層不含完整詞語
 const it=C.fromLesson({w:'理髮店',zy:['ㄌㄧˇ','ㄈㄚˇ','ㄉㄧㄢˋ'],mean:'剪頭髮的地方',sent:'旁邊有一家[]。'});
 const h=C.hintsOf(it);assert.equal(h.length,3);assert.ok(h[1].startsWith('注音：'));assert.ok(!h[2].includes('理髮店'));assert.ok(h[2].includes('3 個字'));
 // 3. 排題：沒有完成；連勝只算「沒看提示一次寫對」；看提示／寫錯的詞較快再出，錯多的更常出
 const mk=n=>Array.from({length:n},(_,i)=>({w:'詞'+String.fromCharCode(65+i)}));
 const rnd0=()=>0;
 let s=C.newSession(mk(10),rnd0);
 const seq=[];for(let i=0;i<10;i++){seq.push(s.cur);C.answer(s,true,rnd0);}
 assert.equal(new Set(seq).size,10,'第一輪每個詞各出一次');assert.equal(s.streak,10);assert.equal(s.best,10);assert.ok(C.feedback(s.last).includes('🏆'),'連勝＝詞數時祝賀');
 // 之後不是結束，而是繼續出題；答對的詞隔約一輪才回來
 const after=[];for(let i=0;i<5;i++){after.push(s.cur);C.answer(s,true,rnd0);}
 assert.ok(s.cur,'不會結束');assert.equal(s.streak,15);
 // 看提示：連勝歸零、仍繼續；提示越多回來越快（1個提示→隔5題，3個→隔3題，寫錯→隔2題）
 const gapOf=(used,ok)=>{const q=C.newSession(mk(12),rnd0);for(let i=0;i<12;i++)C.answer(q,true,rnd0);const w=q.cur;q.hint=used;C.answer(q,ok,rnd0);return q.words[w].due-q.turn;};
 assert.equal(gapOf(1,true),5);assert.equal(gapOf(2,true),4);assert.equal(gapOf(3,true),3);assert.equal(gapOf(0,false),2);
 assert.ok(gapOf(0,true)>=12,'沒看提示寫對：約隔一輪');
 s=C.newSession(mk(6),rnd0);s.hint=2;C.answer(s,true,rnd0);assert.equal(s.streak,0);assert.ok(C.feedback(s.last).includes('連勝歸零'));assert.equal(s.words[Object.keys(s.words)[0]].last,'help');
 // 連錯：回來更快（隔 1 題），而且不會連續出同一個詞
 s=C.newSession(mk(8),rnd0);const bad=s.cur;C.answer(s,false,rnd0);assert.notEqual(s.cur,bad);const d1=s.words[bad].due-s.turn;
 while(s.cur!==bad&&s.turn<30)C.answer(s,true,rnd0);C.answer(s,false,rnd0);const d2=s.words[bad].due-s.turn;assert.ok(d2<d1,'連錯第二次回來更快');
 // 錯得多的詞被抽到的次數比較多（加權）
 const rr=(()=>{let x=7;return()=>{x=(x*16807)%2147483647;return x/2147483647;};})();
 s=C.newSession(mk(8),rr);const hard=Object.keys(s.words)[0],cnt={};
 let ha=0;for(let i=0;i<600;i++){const w=s.cur;cnt[w]=(cnt[w]||0)+1;s.hint=0;C.answer(s,w!==hard||(++ha)%4===0,rr);}
 const others=Object.keys(s.words).filter(w=>w!==hard).map(w=>cnt[w]||0);assert.ok(cnt[hard]>Math.max(...others),'常錯的詞出現較多：'+cnt[hard]+' vs '+Math.max(...others));
 // 獎勵：每 5 連勝里程碑、穩固（連續 3 次沒看提示）、逆轉（以前錯過這次自己寫對）、新紀錄
 s=C.newSession(mk(12),rnd0);let ms=0;
 for(let i=0;i<10;i++){C.answer(s,true,rnd0);if(s.last.mile)ms++;}
 assert.equal(ms,2,'第5、10連勝各一次里程碑');assert.ok(C.feedback(s.last).includes('🔥'));
 s=C.newSession(mk(3),rnd0);const w0=s.cur;C.answer(s,false,rnd0);let cb=false,ma=false,safe=0;
 while(!(cb&&ma)&&safe++<200){const w=s.cur;C.answer(s,true,rnd0);if(w===w0&&s.last.comeback)cb=true;if(s.last.mastered)ma=true;}
 assert.ok(cb,'逆轉回饋');assert.ok(ma,'穩固回饋');
 // 雲端同步：誰新誰為準；沒登入不出錯；寫入合併成一份文件、離開頁面補寫
 {const Y=require('../learn-hannah/chinese/3gd/js/chinese-ciquan-sync.js');
  assert.equal(Y.choose({items:[1],at:5},{at:9}),'cloud');assert.equal(Y.choose({items:[1],at:9},{at:5}),'local');assert.equal(Y.choose({items:[1],at:5},{at:5}),'none');
  assert.equal(Y.choose({items:[],at:0},{at:1}),'cloud');assert.equal(Y.choose({items:[1],at:3},null),'local');
  const store={};const db={collection:c=>({doc:e=>({get:async()=>({exists:!!store[c+e],data:()=>store[c+e]}),set:async(d)=>{const o=store[c+e]||{};store[c+e]={lessons:{...(o.lessons||{}),...d.lessons}};}})})};
  const auth={ready:Promise.resolve({email:'a@x.com'}),db};let fire;const tm=(f)=>{fire=f;return 1;};
  const y=Y.create({lessonId:'l09',auth,setTimer:tm,clearTimer:()=>{}});
  assert.equal(await y.pull(),null);
  y.push({items:[{w:'醫生'}],at:100,bestEver:3});y.push({items:[{w:'醫生'}],at:200,bestEver:4});assert.ok(fire,'延遲合併寫');
  assert.equal(await y.flush(),true);const got=await y.pull();assert.equal(got.at,200);assert.equal(got.st.bestEver,4);
  const y2=Y.create({lessonId:'l08',auth,setTimer:tm,clearTimer:()=>{}});y2.push({items:[1],at:5});await y2.flush();
  assert.ok(store['school_ciquana@x.com'].lessons.l09&&store['school_ciquana@x.com'].lessons.l08,'每課各一格，不互蓋');
  const y3=Y.create({lessonId:'l09',auth:null});assert.equal(await y3.pull(),null);assert.equal(await y3.flush(),false);
  const bad=Y.create({lessonId:'l09',auth:{ready:Promise.resolve({email:'a@x.com'}),db:{collection:()=>({doc:()=>({get:async()=>{throw new Error('x');},set:async()=>{throw new Error('x');}})})}},setTimer:tm,clearTimer:()=>{}});
  assert.equal(await bad.pull(),null);bad.push({items:[1],at:1});assert.equal(await bad.flush(),false);}
 // 注音：只收注音符號；題庫和課文詞的注音要有、字數對得上
 assert.equal(C.cleanZy('ㄧ ㄕㄥ'),'ㄧ ㄕㄥ');assert.equal(C.cleanZy('<b>x</b>'),'');assert.equal(C.cleanZy('ㄍㄨㄞ ㄍㄨㄞ ˙ㄉㄜ'),'ㄍㄨㄞ ㄍㄨㄞ ˙ㄉㄜ');
 {const v=C.validateItems(['甲乙'],'[{"w":"甲乙","sent":"我喜歡[]。","mean":"解釋","h2":"線索","zy":"ㄐㄧㄚˇ ㄧˇ"}]');assert.equal(v.items[0].zy,'ㄐㄧㄚˇ ㄧˇ');
  const v2=C.validateItems(['甲乙'],'[{"w":"甲乙","sent":"我喜歡[]。","mean":"解釋","h2":"線索","zy":"<img>"}]');assert.equal(v2.items[0].zy,undefined);
  const bk=require('../learn-hannah/chinese/3gd/lessons/ciquan-bank.json').words;for(const w of Object.keys(bk))assert.equal((bk[w].zy||'').split(' ').length,w.length,w+' 注音字數');
  assert.equal(C.fromLesson({w:'醫生',zy:['ㄧ','ㄕㄥ'],sent:'[]',mean:'m'}).zy,'ㄧ ㄕㄥ');}
 // 「字不會寫」提示：唸法／部首筆畫／其他詞，不直接寫出那個字；選哪個字、哪一類都記下來
 {const L={chars:[{c:'店',zy:'ㄉㄧㄢˋ',rad:'广',total:8,words:['理髮店','商店'],look:['點','占','站']}],rads:{},strokes:{},ci:[]};
  const it={w:'理髮店',zy:'ㄌㄧˇ ㄈㄚˇ ㄉㄧㄢˋ'};const h=C.charHints(L,it,2);
  assert.ok(h[0].includes('ㄉㄧㄢˋ')&&h[0].includes('第 3 個字'));assert.ok(h[1].includes('广')&&h[1].includes('8 畫'));assert.ok(h[2].includes('商＿')&&h[2].includes('點'));
  for(const x of h)assert.ok(!x.includes('店'),'不能直接寫出那個字：'+x);
  const g=C.charHints({chars:[]},{w:'醫生'},0);assert.equal(g.length,3);for(const x of g)assert.ok(!x.includes('醫'));
  const q=C.newSession([{w:'理髮店'},{w:'商店'}],rnd0);const w=q.cur;q.hl=[{k:'c2',lvl:0},{k:'w',lvl:0}];q.hint=2;C.answer(q,true,rnd0);
  assert.equal(q.words[w].cf['店'],1);assert.equal(q.words[w].hw,1);assert.deepEqual(q.hl,[]);}
 // 作答記錄：錯得多的排上面，紅／黃／綠／灰分級，沒出過的墊底
 {const its=mk(5),q=C.newSession(its,rnd0);const name=['詞A','詞B','詞C','詞D','詞E'];
  const set=(w,o)=>Object.assign(q.words[w],o);
  set('詞A',{seen:4,wrong:3,hints:2,hc:0});set('詞B',{seen:4,wrong:1,hints:0,hc:0});set('詞C',{seen:5,wrong:0,hints:2,hc:2});set('詞D',{seen:3,wrong:0,hints:0,hc:0});
  const r=C.logRows(q,its);assert.deepEqual(r.map(x=>x.w),['詞A','詞B','詞C','詞D','詞E']);
  assert.deepEqual(r.map(x=>x.level),['red','yellow','yellow','green','new']);assert.equal(r[0].right,1);assert.equal(r[2].helped,2);assert.equal(Math.round(r[0].rate*100),75);
  const s2=C.newSession(mk(2),rnd0);const w=s2.cur;s2.hint=1;s2.hl=[{k:'w',lvl:0}];C.answer(s2,true,rnd0);assert.equal(s2.words[w].hc,1,'看提示才對有記');}
 // 重新出題／加詞：保留舊的詞和紀錄、加入新的；移除的詞紀錄留在 hist，加回來還在
 {const st={items:mk(3),session:null,hist:{},bestEver:0};st.session=C.newSession(st.items,rnd0);
  const w=st.items[0].w;st.session.words[w]=Object.assign(st.session.words[w],{seen:5,wrong:3,hints:2});st.session.best=4;st.session.turn=9;
  C.mergeItems(st,[{w:'新詞'},{w:st.items[1].w,sent:'新句子[]'}],rnd0);
  assert.equal(st.items.length,4);assert.equal(st.session.words[w].wrong,3,'舊紀錄還在');assert.equal(st.session.best,4,'本次最高還在');assert.ok(st.session.words['新詞']&&st.session.words['新詞'].seen===0);assert.equal(st.items[1].sent,'新句子[]','同詞用新題目');
  C.removeItem(st,w,rnd0);assert.equal(st.items.length,3);assert.ok(!st.session.words[w]);assert.equal(st.hist[w].wrong,3);assert.notEqual(st.session.cur,w);
  C.mergeItems(st,[{w}],rnd0);assert.equal(st.session.words[w].wrong,3,'加回來紀錄還在');
  const st2={items:[{w:'甲'}],session:null,hist:{}};C.removeItem(st2,'甲',rnd0);assert.equal(st2.session,null);C.mergeItems(st2,[{w:'乙'}],rnd0);assert.equal(st2.items.length,1);assert.ok(st2.session.cur==='乙');}
 // 鼓勵動畫：依情況決定規模；不擋操作；沒有就空字串
 {const F=require('../learn-hannah/chinese/3gd/js/chinese-ciquan-fx.js');
  assert.equal(F.kind(null),'');assert.equal(F.kind({ok:true,used:0,streak:1}),'small');assert.equal(F.kind({ok:true,used:0,streak:5,mile:true}),'big');assert.equal(F.kind({ok:true,used:0,win:true}),'win');
  assert.equal(F.kind({ok:true,used:1}),'soft');assert.equal(F.kind({ok:false}),'soft');assert.equal(F.kind({ok:true,used:0,comeback:true}),'big');
  const h=F.html({ok:true,used:0,streak:5,mile:true});assert.ok(h.includes('cqfx-big')&&h.includes('cqfx-bird')&&h.includes('5 連勝')&&h.includes('cqfx-p'));
  assert.ok(F.html({ok:true,used:0,win:true}).split('cqfx-fly').length>=4,'大獎三隻小鳥');assert.equal(F.html(null),'');
  assert.ok(F.css.includes('pointer-events:none')&&F.css.includes('prefers-reduced-motion'));}
 // 只有一個詞也不會當掉
 s=C.newSession(mk(1),rnd0);C.answer(s,true,rnd0);assert.equal(s.cur,'詞A');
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
    auth.Auth={Persistence:{LOCAL:'local'}};const fs=()=>({enablePersistence:()=>Promise.resolve(),collection:n=>({doc:()=>({get:async()=>{const cl=n==='school_ciquan'&&localStorage.getItem('__cloud');return cl?{exists:true,data:()=>JSON.parse(cl)}:{exists:false,data:()=>({})};},set:async()=>{}})})});fs.FieldValue={serverTimestamp:()=>0,increment:n=>n};window.firebase={apps:[{}],auth,firestore:fs};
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
   const hint=async k=>{await page.locator('#cqHint').click();await page.locator('[data-k="'+k+'"]').click();};
   assert.equal(await page.locator('#cqSay').count(),0);await hint('w');assert.equal(await page.locator('#cqSay').count(),0);await hint('w');assert.equal(await page.locator('#cqSay').count(),1);
   await page.locator('#cqShow').click();assert.ok(await page.locator('.cq-ans .cq-cell').count()>=2,'看答案時每個字一格九宮格');assert.ok(await page.locator('.cq-cz, .cq-cell b.zy').count()>=2,'每個字都有注音（有資料就照資料，沒有就用注音字體）');assert.ok((await page.locator('.cq-cell b').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize)))>=40);await page.locator('#cqOk').click();
   assert.equal(await page.locator('.cq-chip.on').count(),0,'看提示答對：不是 ✓');assert.equal(await page.locator('.cq-chip.warn').count(),1);assert.ok((await page.locator('.cq-hint').first().innerText()).includes('連勝歸零'));
   // 提示最多 4 次：可選「想不到哪個詞」或「第 N 個字不會寫」，且都不出現完整答案
   await hint('w');await hint('c0');await hint('c0');await hint('c1');
   assert.equal(await page.locator('#cqHint').isDisabled(),true);assert.equal(await page.locator('.cq-hint').count(),4);
   // 作答記錄在「圈詞」這一層（離開練習後才看），不在練習畫面裡
   assert.equal(await page.locator('.cq-log').count(),0,'練習中不顯示作答記錄');
   await page.locator('#cqExit').click();await page.locator('#cqResume').waitFor();
   assert.equal(await page.locator('.cq-log').count(),1);await page.locator('.cq-log summary').click();assert.equal(await page.locator('.cq-logrow').count(),3);assert.ok((await page.locator('.cq-log').innerText()).includes('錯誤率'));
   assert.ok((await page.locator('.cq-logrow.yellow, .cq-logrow.red').count())>=1,'用過提示的詞標黃或紅');
   await page.locator('#cqResume').click();await page.locator('.cq-sent').waitFor();
   // 全部沒看提示答對：連勝＝詞數，並祝賀；之後仍繼續出題（沒有完成畫面）
   for(let i=0;i<3;i++){
    if(await page.locator('#cqShow').count()===0)break;
    await page.locator('#cqShow').click();await page.locator('#cqOk').click();
   }
   await page.locator('.cq-sent').waitFor();
   let t0=await page.locator('.cq-bar').innerText();assert.ok(t0.includes('目標 3'));
   for(let i=0;i<4;i++){await page.locator('#cqShow').click();await page.locator('#cqOk').click();}
   assert.ok((await page.locator('.cq-bar').innerText()).includes('連勝 6 / 目標 3'),'連勝可以超過詞數，持續練習（沒有完成畫面）');
      const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('linfamily_learn_3gd_ciquan_v1_l08')));
   assert.ok(saved.bestEver>=6&&saved.session.best>=6);
   // 不影響原本星愛心進度
   assert.equal(await page.evaluate(()=>localStorage.getItem('linfamily_learn_3gd_adaptive_v1_l08')),null);
   // 重新整理後仍在（本機保存），可再練一次
   await page.reload();await page.locator('#cqText').waitFor();
   assert.equal(await page.locator('.cq-w').count(),3,'重新整理後清單與紀錄還在');assert.equal(await page.locator('#cqText').inputValue(),'','輸入框是空的，輸入的詞會加進清單');
   // 再加一個新詞：舊詞和紀錄保留（不呼叫 AI 的詞用本課／題庫）；移出再加回
   await page.locator('[data-rm="圍巾"]').click();assert.equal(await page.locator('.cq-w').count(),2);
   const hist=await page.evaluate(()=>JSON.parse(localStorage.getItem('linfamily_learn_3gd_ciquan_v1_l08')).hist);assert.ok(hist['圍巾'],'移出的詞紀錄留著');
   // 家長自備 AI：貼回結果後直接開始練習，且不呼叫站上 AI
   await page.goto(url+'#/l08/ciquan');await page.locator('#cqText').waitFor();aiCalls=0;
   await page.evaluate(()=>localStorage.removeItem('linfamily_learn_3gd_ciquan_v1_l08'));await page.reload();await page.locator('#cqText').waitFor();
   await page.locator('#cqText').fill('甲乙、丙丁');await page.locator('#cqSelf summary').click();
   await page.locator('#cqPaste').fill('[{"w":"甲乙","sent":"我喜歡[]。","mean":"解釋","h2":"線索"},{"w":"丙丁","sent":"他有[]。","mean":"解釋二","h2":"線索二"}]');
   await page.locator('#cqCheck').click();await page.locator('.cq-sent').waitFor();assert.equal(await page.locator('.cq-chip').count(),2);assert.equal(aiCalls,0);
   // 雲端較新：清掉本機後重新載入，會接上雲端的詞與進度（換裝置情境）
   await page.evaluate(()=>{const st={text:'',items:[{w:'雲詞',sent:'我有[]。',mean:'m',h2:'h',src:'bank'}],bestEver:7,ai:{date:'',n:0},session:{turn:0,words:{雲詞:{seen:0,wrong:0,hints:0,fails:0,clean:0,due:0,last:''}},prev:'',cur:'雲詞',streak:0,best:2,tries:0,hint:0,shown:false,last:null}};
    localStorage.setItem('__cloud',JSON.stringify({lessons:{l08:{at:9e12,st:JSON.stringify(st)}}}));localStorage.removeItem('linfamily_learn_3gd_ciquan_v1_l08');});
   await page.reload();await page.getByText('繼續上次的練習').waitFor({timeout:8000});
   assert.ok((await page.locator('#app, body').first().innerText()).includes('歷史最高連勝：7'),'帶入雲端的歷史最高');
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
