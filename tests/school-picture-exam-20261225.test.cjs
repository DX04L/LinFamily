// The new picture questions in the real mock exam at phone width. Needs python3 -m http.server 8765 --bind 127.0.0.1 at repo root.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const P=require('../learn-hannah/school/picture-bank.js');
const init=fs.readFileSync(path.join(__dirname,'school-exam-ui.test.cjs'),'utf8').split('\n')[5].trim().replace(/^await c\.addInitScript\(/,'').replace(/\);$/,'');
const cases=[['math','a',['capacity','fraction']],['math','b',['b-decimal','b-circle','b-weight','b-time','b-statistics']],['science','a',['sci-a-u3']],['science','b',['sci-b-u3']],['society','b',['soc-b-u1','soc-b-u3','soc-b-u4']]];
assert.deepEqual(cases.flatMap(c=>c[2]).sort(),[...P.units].sort());
(async()=>{const b=await chromium.launch({headless:true});try{
 await Promise.all(cases.map(async([subject,term,units])=>{
  const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await c.addInitScript(eval(init));
  await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
  const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('http://127.0.0.1:8765/learn-hannah/school/exam.html?subject='+subject);await p.locator('#lessons').waitFor();await p.locator('#term').selectOption(term);
  await p.locator('#none').click();for(const id of units)await p.locator(`#lessons input[value="${id}"]`).check();
  await p.locator('[name=mode][value=coverage]').check();await p.locator('#start').click();await p.locator('#exam-clock').waitFor();
  const key=s=>Object.keys(localStorage).find(k=>k.startsWith('school_exam_v1_')&&k.endsWith('_'+s));
  const qs=await p.evaluate(`JSON.parse(localStorage.getItem((${key})('${subject}'))).active.result.questions`);
  const want=units.flatMap(u=>P(u).map(x=>u+' '+x.key)),got=new Set(qs.filter(q=>q.fig).map(q=>q.lesson+' '+String(q.coverageKey).split('__').pop()));
  for(const w of want)assert(got.has(w),'coverage paper misses '+w);
  let seen=0;for(let i=0;i<qs.length;i++){if(qs[i].fig){const box=await p.locator('.exam-fig svg').boundingBox();assert(box&&box.x>=0&&box.x+box.width<=390&&box.width>=150&&box.height>=90,qs[i].fig+' '+JSON.stringify(box));seen++;}
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page scrolls sideways: '+qs[i].q);if(i<qs.length-1)await p.locator('#next').click();}
  await p.locator('#submit').click();await p.getByText('已交卷。',{exact:false}).waitFor();
  assert.equal(await p.locator('.exam-review .exam-fig svg').count(),seen);assert.deepEqual(errs,[]);console.log('PASS '+subject+' '+term+': '+seen+' pictures in '+qs.length+' questions');await c.close();
 }));}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
