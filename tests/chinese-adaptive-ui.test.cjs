const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const E=require('../learn-hannah/chinese/3gd/js/chinese-adaptive.js');
const KEY='linfamily_learn_3gd_adaptive_v1_l08';
(async()=>{
 const b=await chromium.launch({headless:true});
 try{
  for(const vp of [{width:390,height:844},{width:1280,height:900}]){
   const c=await b.newContext({viewport:vp,hasTouch:vp.width<500,isMobile:vp.width<500});
   await c.addInitScript(()=>{
    const u={email:'darren710404@gmail.com',getIdToken:async()=>'test-only'};
    const auth=()=>({currentUser:u,setPersistence:()=>Promise.resolve(),onAuthStateChanged:fn=>queueMicrotask(()=>fn(u))});
    auth.Auth={Persistence:{LOCAL:'local'}};window.firebase={apps:[{}],auth};
   });
   await c.route('**/*',r=>r.request().url().includes('/api/learn-coach')?r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,skill:'chars',direction:'ease',message:'Pinky 測試指引'})}):r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
   const page=await c.newPage();
   const url='http://127.0.0.1:8765/learn-hannah/chinese/3gd/';
   await page.goto(url+'#/l08');await page.getByText('簡單闖關',{exact:true}).waitFor();
   const intro=page.locator('dialog[data-pinky-intro]');
   await intro.waitFor({state:'visible'});
   await intro.getByRole('button',{name:'下次再提醒',exact:true}).click();
   await intro.waitFor({state:'detached'});
   await page.reload();await intro.waitFor({state:'visible'});
   if(vp.width<500){
    await intro.getByRole('button',{name:'現在試用',exact:true}).click();
    await page.locator('#explainDlg[open]').waitFor({state:'visible'});
    await page.locator('#explainClose').click();await page.locator('#explainDlg[open]').waitFor({state:'detached'});
   }else{
    await intro.getByRole('button',{name:'略過',exact:true}).click();
   }
   await page.reload();await page.getByText('簡單闖關',{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>localStorage.getItem('pinky-l:onboarding:chinese:20261206-1')),'seen');
   assert.equal(await intro.count(),0);

   await page.getByText('高級闖關',{exact:true}).click();await page.locator('#qbox').waitFor();await page.locator('#backBtn').click();await page.getByText('簡單闖關',{exact:true}).waitFor();
   const zySeed=E.initial();zySeed.stages[3].current={id:'char-zy-店',order:null};
   await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:KEY,state:zySeed});
   await page.goto(url+'?fixture=zhuyin#/l08/challenge/3');
   await page.locator('.zykb').waitFor();
   for(const z of ['ㄉ','ㄧ','ㄢ','ˋ'])await page.locator('.zykb').getByRole('button',{name:z,exact:true}).click();
   await page.getByRole('button',{name:'檢查',exact:true}).click();
   await page.getByText('答對了！',{exact:true}).waitFor();
   const seed=E.initial();seed.stages[1].current={id:'char-word-店',order:[1,0,2,3]};
   await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:KEY,state:seed});
   await page.goto(url+'?fixture=l08#/l08/challenge/1');await page.locator('#qa [data-i="0"]').click();
   await page.getByText('答對了！',{exact:true}).waitFor();
   assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].n,KEY),1);
   await page.locator('#askHint').click();await page.getByText('Pinky 測試指引',{exact:true}).waitFor();
   assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].bias.skill,KEY),'chars');
   await page.reload();await page.getByText('答對了！',{exact:true}).waitFor();await page.locator('#advance').click();
   const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
   saved.stages[1].current={id:'char-word-店',order:[0,1,2,3]};saved.stages[1].pending=null;
   await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:KEY,state:saved});await page.reload();
   await page.locator('#qa [data-i="1"]').click();await page.locator('#heart').waitFor();await page.reload();await page.locator('#heart').click();
   assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].hearts,KEY),2);
   await page.locator('#backBtn').click();await page.getByText('生字書寫',{exact:true}).click();await page.locator('#paper').waitFor();await page.locator('#reveal').click();await page.getByText('隱藏範字',{exact:true}).waitFor();
   await page.locator('#backBtn').click();await page.getByText('語文表達',{exact:true}).click();await page.locator('[data-draft="0"]').fill('我覺得他很開心。');await page.reload();assert.equal(await page.locator('[data-draft="0"]').inputValue(),'我覺得他很開心。');
   await page.locator('#backBtn').click();await page.getByText('課文朗讀',{exact:true}).click();await page.locator('#doneRead').waitFor();await page.locator('#doneRead').click();await page.getByText('簡單闖關',{exact:true}).waitFor();
   assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].n,KEY),1);
   await page.locator('#backBtn').click();
   await page.locator('a[href="#/l09"]').waitFor();
   await page.locator('a[href="#/l09"]').click();
   await page.getByText('簡單闖關',{exact:true}).waitFor();
   await page.getByText('課文導讀',{exact:true}).click();
   await page.getByText('導讀摘要（非課文全文）',{exact:false}).waitFor();
   await page.locator('#doneRead').click();
   await page.getByText('簡單闖關',{exact:true}).waitFor();
   const key9='linfamily_learn_3gd_adaptive_v1_l09',seed9=E.initial();
   seed9.stages[1].current={id:'char-word-醫',order:[1,0,2,3]};
   await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:key9,state:seed9});
   await page.goto(url+'?fixture=l09#/l09/challenge/1');
   await page.locator('#qa [data-i="0"]').click();await page.getByText('答對了！',{exact:true}).waitFor();
   assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].n,key9),1);
   assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].hearts,KEY),2);
   await page.locator('#askHint').click();await page.getByText('Pinky 測試指引',{exact:true}).waitFor();
   assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].bias.skill,key9),'chars');
   await page.locator('#backBtn').click();await page.getByText('生字書寫',{exact:true}).click();
   await page.locator('#paper').waitFor();
   await page.locator('#backBtn').click();await page.getByText('語文表達',{exact:true}).click();
   await page.locator('[data-draft="0"]').fill('我覺得很緊張。');await page.reload();
   assert.equal(await page.locator('[data-draft="0"]').inputValue(),'我覺得很緊張。');
   await page.locator('#backBtn').click();await page.getByText('簡單闖關',{exact:true}).waitFor();
   await page.locator('#backBtn').click();await page.locator('a[href="#/l08"]').click();
   await page.getByText('簡單闖關',{exact:true}).waitFor();
   assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].n,KEY),1);
   for(const [id,first] of [['l11','額'],['l12','昆']]){
    await page.locator('#backBtn').click();await page.locator('a[href="#/'+id+'"]').click();
    await page.getByText('簡單闖關',{exact:true}).waitFor();
    await page.getByText('課文導讀',{exact:true}).click();await page.getByText('導讀摘要（非課文全文）',{exact:false}).waitFor();
    await page.locator('#doneRead').click();await page.getByText('簡單闖關',{exact:true}).waitFor();
    const key='linfamily_learn_3gd_adaptive_v1_'+id,seed=E.initial();seed.stages[1].current={id:'char-word-'+first,order:[0,1,2,3]};
    await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key,state:seed});
    await page.goto(url+'?fixture='+id+'#/'+id+'/challenge/1');await page.locator('#qa [data-i="0"]').click();await page.getByText('答對了！',{exact:true}).waitFor();
    await page.locator('#askHint').click();await page.getByText('Pinky 測試指引',{exact:true}).waitFor();
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].n,key),1);
    await page.reload();await page.getByText('答對了！',{exact:true}).waitFor();
    await page.locator('#backBtn').click();await page.getByText('生字書寫',{exact:true}).click();await page.locator('#paper').waitFor();
    await page.locator('#backBtn').click();await page.getByText('語文表達',{exact:true}).click();await page.locator('[data-draft="0"]').fill('我會愛護動物。');await page.reload();assert.equal(await page.locator('[data-draft="0"]').inputValue(),'我會愛護動物。');
    await page.locator('#backBtn').click();await page.getByText('簡單闖關',{exact:true}).waitFor();
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].n,KEY),1);
   }
   // Force a real evidence-backed question into a restored session and verify browser grading.
   for(const id of ['l08','l09','l11','l12']){
    const lesson=require('../learn-hannah/chinese/3gd/lessons/'+id+'.json');
    const q=E.pool(lesson).find(q=>q.bankKind==='representative'&&q.t==='choice');
    const key='linfamily_learn_3gd_adaptive_v1_'+id,seed=E.initial();
    seed.stages[1].current={id:q.id,order:q.opts.map((_,i)=>i)};
    await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key,state:seed});
    await page.goto(url+'?pattern='+id+'#/'+id+'/challenge/1');
    await page.locator('#qa [data-i="0"]').click();
    await page.getByText('答對了！',{exact:true}).waitFor();
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].n,key),1);
   }
   for(const id of ['l08','l09','l11','l12']){
    const bank=require('../learn-hannah/chinese/3gd/question-bank/'+id+'.json');
    const item=bank.items.find(x=>x.level===1&&x.question.t==='choice');
    const key='linfamily_learn_3gd_adaptive_v1_'+id;
    const before=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    before.stages[1].current={id:item.id,order:item.question.opts.map((_,i)=>i)};
    before.stages[1].pending=null;
    await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key,state:before});
    await page.goto(url+'?sourceFixture='+id+'#/'+id+'/challenge/1');
    await page.locator('[data-question-origin="past-exam-adapted"]').waitFor();
    await page.locator('#qa [data-i="0"]').click();await page.getByText('答對了！',{exact:true}).waitFor();
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).stages[1].n,key),before.stages[1].n+1);
    assert(await page.evaluate(({key,q})=>JSON.parse(localStorage.getItem(key)).stages[1].examSeen[q]>0,{key,q:item.id}));
   }
   console.log('PASS all four lessons viewport '+vp.width);await c.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
