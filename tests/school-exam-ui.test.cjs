const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true});try{
 for(const subject of ['math','chinese','science','society']){
 const c=await b.newContext({viewport:{width:390,height:844}});
 await c.addInitScript(()=>{const user={email:'darren710404@gmail.com',emailVerified:true,getIdToken:async()=>'test-only'};const auth=()=>({currentUser:user,setPersistence:async()=>{},onAuthStateChanged:f=>queueMicrotask(()=>f(user))});auth.Auth={Persistence:{LOCAL:'local'}};const data=new Map();const doc=path=>({path,id:path.split('/').pop(),collection:n=>col(path+'/'+n),get:async()=>({exists:data.has(path),data:()=>data.get(path)}),set:async(v)=>data.set(path,v)});const col=path=>{const q={doc:id=>doc(path+'/'+id),orderBy:()=>q,limit:()=>q,startAfter:()=>q,where:()=>q,get:async()=>{const docs=[...data].filter(([k])=>k.startsWith(path+'/')&&k.split('/').length===path.split('/').length+1).map(([k,v])=>({id:k.split('/').pop(),data:()=>v,exists:true}));return {docs,size:docs.length,forEach:f=>docs.forEach(f)};}};return q;};const db={collection:col,enablePersistence:async()=>{},runTransaction:async f=>f({get:d=>d.get(),set:(d,v)=>data.set(d.path,v)})};const fs=()=>db;fs.FieldValue={serverTimestamp:()=>0,increment:n=>n};window.firebase={apps:[{}],auth,firestore:fs};});
 await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 const page=await c.newPage();page.on('dialog',d=>d.accept());const url='http://127.0.0.1:8765/learn-hannah/school/exam.html?subject='+subject;await page.goto(url);
 await page.locator('#minutes').waitFor();assert.equal(await page.locator('#minutes').inputValue(),'40');assert.equal(await page.locator('[name=mode]').count(),4);
 await page.locator('[name=mode][value=weak]').check();await page.locator('#lessons input').first().check();await page.locator('#start').click();await page.getByText('這個範圍沒有已記錄的錯題').waitFor();
 await page.locator('[name=mode][value=predict]').check();await page.locator('#count').selectOption('10');await page.locator('#minutes').fill('1');await page.locator('#start').click();await page.locator('#exam-clock').waitFor();
 await page.locator('[name=answer]').first().check();await page.locator('#next').click();assert.match(await page.locator('#exam-clock').textContent(),/^(01:00|00:[0-5][0-9])$/);
 const key='school_exam_v1_darren710404@gmail.com_'+subject;await page.evaluate(k=>{let s=JSON.parse(localStorage.getItem(k));s.active.deadline=Date.now()-1000;localStorage.setItem(k,JSON.stringify(s));},key);await page.reload();
 await page.getByText('時間到，自動交卷。',{exact:false}).waitFor();await page.locator('#history').click();await page.locator('.exam-history-item').first().click();await page.getByText('正確答案：',{exact:false}).first().waitFor();assert.equal(await page.locator('article.card').count(),10);
 await c.close();console.log('PASS exam UI '+subject);
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
