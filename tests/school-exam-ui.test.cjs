const {chromium}=require('playwright'),assert=require('node:assert/strict');
const usesZhuyin = locator => locator.evaluate(el => getComputedStyle(el).fontFamily.includes('Bpmf'));
(async()=>{const b=await chromium.launch({headless:true});try{
 for(const subject of ['math','chinese','science','society']){
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 await c.addInitScript(()=>{const user={email:'darren710404@gmail.com',emailVerified:true,getIdToken:async()=>'test-only'};const auth=()=>({currentUser:user,setPersistence:async()=>{},onAuthStateChanged:f=>queueMicrotask(()=>f(user))});auth.Auth={Persistence:{LOCAL:'local'}};const data=new Map();const doc=path=>({path,id:path.split('/').pop(),collection:n=>col(path+'/'+n),get:async()=>({exists:data.has(path),data:()=>data.get(path)}),set:async(v)=>data.set(path,v)});const col=path=>{const q={doc:id=>doc(path+'/'+id),orderBy:()=>q,limit:()=>q,startAfter:()=>q,where:()=>q,get:async()=>{const docs=[...data].filter(([k])=>k.startsWith(path+'/')&&k.split('/').length===path.split('/').length+1).map(([k,v])=>({id:k.split('/').pop(),data:()=>v,exists:true}));return {docs,size:docs.length,forEach:f=>docs.forEach(f)};}};return q;};const db={collection:col,enablePersistence:async()=>{},runTransaction:async f=>f({get:d=>d.get(),set:(d,v)=>data.set(d.path,v)})};const fs=()=>db;fs.FieldValue={serverTimestamp:()=>0,increment:n=>n};window.firebase={apps:[{}],auth,firestore:fs};});
 await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 const page=await c.newPage();let confirmSubmit=true;
 page.on('dialog',d=>confirmSubmit?d.accept():d.dismiss());const url='http://127.0.0.1:8765/learn-hannah/school/exam.html?subject='+subject;await page.goto(url);
 await page.locator('#minutes').waitFor();assert.equal(await page.locator('#minutes').inputValue(),'40');assert.equal(await page.locator('[name=mode]').count(),4);
 if(['science','society'].includes(subject)){await page.locator('#midScope').click();assert.equal(await page.locator('#lessons input:checked').count(),2);assert((await page.locator('#lessons input:checked').evaluateAll(xs=>xs.map(x=>x.value))).every(x=>/a-u[12]$/.test(x)));await page.locator('#finalScope').click();assert.equal(await page.locator('#lessons input:checked').count(),2);assert((await page.locator('#lessons input:checked').evaluateAll(xs=>xs.map(x=>x.value))).every(x=>/a-u[34]$/.test(x)));await page.locator('#all').click();assert.equal(await page.locator('#lessons input:checked').count(),subject==='science'?4:5);}
 await page.locator('[name=mode][value=weak]').check();await page.locator('#lessons input').first().check();await page.locator('#start').click();await page.getByText('這個範圍沒有已記錄的錯題').waitFor();
 await page.locator('[name=mode][value=predict]').check();await page.locator('#count').selectOption('10');await page.locator('#minutes').fill('5');await page.locator('#start').click();await page.locator('#exam-clock').waitFor();
 const key='school_exam_v1_darren710404@gmail.com_'+subject;
 const question=page.locator('.exam-question');
 const option=page.locator('.exam-opt > span').first();
 let toggle;
 if(subject==='chinese'){
   await page.evaluate(key=>{
     const saved=JSON.parse(localStorage.getItem(key));
     saved.active.result.questions[0].plain=true;
     Object.assign(saved.active.result.questions[1],{plain:false,optsPlain:true,q:'哥哥{1}在做什麼？'});
     localStorage.setItem(key,JSON.stringify(saved));
   },key);
   await page.reload();
   assert.equal(await usesZhuyin(question),false);
   assert.equal(await usesZhuyin(option),false);
 }else{
   assert.equal(await usesZhuyin(question),true);
   assert.equal(await usesZhuyin(option),true);
 }
 if(subject==='math'){
   const fontLoaded=await page.evaluate(async()=>{
     const fonts=await document.fonts.load('20px Bpmf','題目');
     return fonts.some(font=>font.status==='loaded');
   });
   assert.equal(fontLoaded,true);
   await page.evaluate(()=>localStorage.setItem('linfamily_school_help_seen_darren710404@gmail.com','1'));
   const home=await c.newPage();
   await home.goto('http://127.0.0.1:8765/learn-hannah/');
   await home.getByRole('button',{name:'設定',exact:true}).click();
   toggle=home.getByRole('switch',{name:'顯示注音'});
   await toggle.click();
   await page.locator('html.nozy').waitFor({state:'attached'});
   assert.equal(await usesZhuyin(question),false);
   assert.equal(await usesZhuyin(option),false);
 }
 const item = index => page.locator('#exam-index [data-question-index="'+index+'"]');
 const answer = index => page.locator('[name=answer][value="'+index+'"]');
 const getSaved = () => page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 const { questions } = (await getSaved()).active.result;
 const wrongAnswer = q => (q.a + 1) % q.opts.length;
 assert.equal(await page.locator('#exam-index button').count(),10);
 assert.equal(await item(0).getAttribute('aria-current'),'step');
 assert.equal(await item(0).getAttribute('data-answered'),'false');
 await page.getByRole('button',{name:'先跳過',exact:true}).click();
 assert.equal(await item(1).getAttribute('aria-current'),'step');
 assert.equal(await item(0).getAttribute('data-answered'),'false');
 assert.match(await page.locator('#exam-clock').textContent(),/^(05:00|0[0-4]:[0-5][0-9])$/);
 if(subject==='chinese'){
   assert.equal(await usesZhuyin(question),true);
   assert.equal(await question.textContent(),'哥哥'+String.fromCodePoint(0xE01E1)+'在做什麼？');
   assert.equal(await usesZhuyin(option),false);
 }
 await answer(wrongAnswer(questions[1])).check();
 assert.equal(await page.locator('#exam-answered').textContent(),'1');
 assert.equal(await item(1).getAttribute('aria-label'),'第 2 題，已作答');
 await item(0).click();
 assert.equal(await page.locator('[name=answer]:checked').count(),0);
 await answer(wrongAnswer(questions[0])).check();
 await item(9).click();
 assert.equal(await item(9).getAttribute('aria-current'),'step');
 await page.getByRole('button',{name:'回到未作答題'}).click();
 assert.equal(await item(2).getAttribute('aria-current'),'step');
 await item(0).click();
 assert.equal(await answer(wrongAnswer(questions[0])).isChecked(),true);
 await answer(questions[0].a).check();
 await page.reload();
 assert.equal(await answer(questions[0].a).isChecked(),true);
 assert.equal(await item(0).getAttribute('aria-current'),'step');
 assert.equal(await item(2).getAttribute('data-answered'),'false');
 assert.equal(await page.locator('#exam-answered').textContent(),'2');
 assert.equal(await page.locator('#exam-review-wrong').count(),0);
 assert.equal(Object.keys((await getSaved()).papers||{}).length,0);

 confirmSubmit=false;
 await page.locator('#submit').click();
 assert.equal(await answer(questions[0].a).isChecked(),true);
 assert.equal(Object.keys((await getSaved()).papers||{}).length,0);
 confirmSubmit=true;
 await page.locator('#submit').click();
 await page.getByRole('heading',{name:/10 分$/}).waitFor();
 const wrong=page.locator('#exam-review-wrong article');
 const review=wrong.locator('p').first();
 assert.equal(await wrong.count(),1);
 assert.equal(await wrong.getByRole('heading',{name:'第 2 題'}).count(),1);
 assert.equal(await wrong.getByText('你的答案：'+questions[1].opts[wrongAnswer(questions[1])],{exact:true}).count(),1);
 assert.equal(await wrong.getByText('正確答案：'+questions[1].opts[questions[1].a],{exact:true}).count(),1);
 assert.equal(await wrong.getByText(/^解析：/).count(),1);
 assert.equal(await page.locator('#exam-review-unanswered article').count(),8);
 assert.equal(await page.locator('#exam-review-correct article').count(),1);
 assert.equal(await usesZhuyin(review),subject!=='math');
 assert.equal((await getSaved()).active,undefined);

 await page.locator('#history').click();
 await page.locator('.exam-history-item').first().click();
 assert.equal(await wrong.count(),1);
 assert.equal(await page.locator('article.card').count(),10);
 if(toggle){
   assert.equal(await usesZhuyin(review),false);
   await toggle.click();
   await page.locator('html:not(.nozy)').waitFor({state:'attached'});
 }
 assert.equal(await usesZhuyin(review),true);
 await page.getByText('查看答對題目（1 題）',{exact:true}).click();
 await page.locator('#exam-review-correct article').waitFor();

 if(subject==='math'){
   await page.locator('#again').click();
   await page.locator('#lessons input').first().check();
   await page.locator('#start').click();
   await page.locator('#exam-clock').waitFor();
   await page.evaluate(key=>{
     const saved=JSON.parse(localStorage.getItem(key));
     saved.active.deadline=Date.now()-1000;
     localStorage.setItem(key,JSON.stringify(saved));
   },key);
   await page.reload();
   await page.getByText('時間到，自動交卷。',{exact:false}).waitFor();
   assert.equal(Object.keys((await getSaved()).papers).length,2);
 }
 await c.close();console.log('PASS exam UI '+subject);
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
