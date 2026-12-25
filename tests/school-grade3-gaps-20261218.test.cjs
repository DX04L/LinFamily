// 2026-12-18: grade-3 gap batch. Needs python3 -m http.server 8765 --bind 127.0.0.1 at repo root.
// Mock auth; all external requests blocked. Checks the real exam page's pools, not a copy of its logic.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const init=fs.readFileSync(path.join(__dirname,'school-exam-ui.test.cjs'),'utf8').split('\n')[5].trim().replace(/^await c\.addInitScript\(/,'').replace(/\);$/,'');
const cmpAns=new Map([['比直角小',x=>x<90],['直角',x=>x===90],['比直角大',x=>x>90]]);
function expected(q,opts){let m;
 if(m=q.match(/^時鐘在 (\d+) 點整時，長針和短針夾出比較小的那個角，和直角比起來是？$/)){const d=Math.min(+m[1],12-m[1])*30;return [...cmpAns].find(([,f])=>f(d))[0];}
 if(m=q.match(/角的另一邊落在三角板直角的(內側|正好在三角板的另一邊上|外側)，這個角是？$/))return {'內側':'比直角小','正好在三角板的另一邊上':'直角','外側':'比直角大'}[m[1]];
 if(/^(長方形|正方形)有幾個直角？$/.test(q))return '4';
 if(/^把一個角的兩條邊都延長 \d+ 公分，張開的程度不變，這個角會？$/.test(q))return '不變';
 if(m=q.match(/^每格 1 平方公分，兩個半格合成一格。(.+)。把面積(由小排到大|由大排到小)，正確的是？$/)){
  const parts=m[1].split('，').map(t=>{const r=t.match(/^(.)有 (\d+) 個完整格(?:和 (\d+) 個半格)?$/);return {n:r[1],a:+r[2]+(+(r[3]||0))/2};});
  assert.equal(new Set(parts.map(p=>p.a)).size,4,q);const up=m[2]==='由小排到大';return parts.sort((x,y)=>up?x.a-y.a:y.a-x.a).map(p=>p.n).join(up?'＜':'＞');}
 if(m=q.match(/^長方形甲長 (\d+) 公分、寬 (\d+) 公分；長方形乙長 (\d+) 公分、寬 (\d+) 公分。哪個說法正確？$/)){const [L1,W1,L2,W2]=m.slice(1).map(Number);assert(L2>W2&&L1>W1,q);const sp=L1+W1===L2+W2,sa=L1*W1===L2*W2;return sp&&!sa?'周長相同，但面積不同':sp&&sa?'周長相同，所以面積一定相同':!sp&&sa?'面積相同，但周長不同':'周長和面積都不同';}
 if(m=q.match(/^邊長 (\d+) 公分的正方形，面積是多少？$/))return (m[1]*m[1])+' 平方公分';
 if(m=q.match(/^時鐘從 (\d+) 點整走到 (\d+) 點整。/)){const g=h=>Math.min(h,12-h);assert.equal(+m[2],+m[1]+1,q);const d=g(+m[2])-g(+m[1]);return d>0?'變大':d<0?'變小':'一樣大';}
 if(m=q.match(/^一張(三角形|正方形|長方形)的紙，用剪刀直直剪一刀/))return String((m[1]==='三角形'?3:4)+1);
 return {'角的兩條邊相交的那個點，叫做什麼？':'頂點','從角的頂點畫出去的兩條直線，叫做角的什麼？':'邊','一個角是由什麼組成的？':'1 個頂點和 2 條邊','哪一種畫法可以畫出一個角？':'從同一個點畫出兩條方向不同的直線'}[q]??null;}
(async()=>{const b=await chromium.launch({headless:true});try{
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await c.addInitScript(eval(init));
 await c.route('**/*',async r=>{const u=r.request().url();if(!u.startsWith('http://127.0.0.1:8765/'))return r.abort();
  if(u.includes('/school/exam-app.js')){const res=await r.fetch();const t=(await res.text()).replace('const initialLesson=','window.__inv={officialLessons,math,chinese,contentBank};const initialLesson=');return r.fulfill({response:res,body:t});}
  return r.continue();});
 const errs=[];const page=async sub=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(sub+': '+e.message));p.on('dialog',d=>d.accept());await p.goto('http://127.0.0.1:8765/learn-hannah/school/exam.html?subject='+sub);await p.waitForFunction(()=>window.__inv);return p;};
 // Math angle/area: new text families present, every new item independently verified.
 const pm=await page('math');let checked=0;
 for(let round=0;round<5;round++){const pools=await pm.evaluate(()=>window.__inv.officialLessons.filter(l=>['angle','area'].includes(l[0])).map(l=>({id:l[0],items:window.__inv.math(l).map(q=>({f:q.family,q:q.q,ans:q.opts[q.a],opts:q.opts,fig:q.fig}))})));
  const fam=Object.fromEntries(pools.map(l=>[l.id,new Set(l.items.map(x=>x.f))]));
  for(const f of ['5-compare','5-quad','5-class','5-parts'])assert(fam.angle.has(f),f);for(const f of ['6-count','6-shape','6-order','6-perim-confuse'])assert(fam.area.has(f),f);
  for(const l of pools)for(const x of l.items){assert.equal(new Set(x.opts).size,x.opts.length,x.q);if(x.fig)continue;// picture items: school-exam-figures-20261218.test.cjs
const e=expected(x.q,x.opts);if(['5-class','5-parts','6-order','6-perim-confuse'].includes(x.f)||e!==null){assert.notEqual(e,null,'unverified template: '+x.q);assert.equal(x.ans,e,x.q);checked++;}}}
 assert(checked>=1500,'checked '+checked);
 const ang=await pm.evaluate(()=>window.__inv.math(window.__inv.officialLessons.find(l=>l[0]==='angle')).map(q=>q.level));assert.deepEqual([...new Set(ang)].sort(),[1,2,3]);// 2026-12-25: angle has hard items
 // Every math exam item carries a 1–3 level (Lv1–2/3/4–5); coverage keys are unaffected by levels.
 const mlv=await pm.evaluate(()=>window.__inv.officialLessons.map(l=>({id:l[0],levels:window.__inv.math(l).map(q=>q.level)})));
 for(const l of mlv){assert(l.levels.every(x=>[1,2,3].includes(x)),l.id+' missing math level');assert(new Set(l.levels).size>=2,l.id+' single level');}
 await pm.locator('#lessons').waitFor();for(const id of ['angle','area'])await pm.locator(`#lessons input[value="${id}"]`).check();
 await pm.locator('[name=mode][value=coverage]').check();await pm.locator('#start').click();await pm.locator('#exam-clock').waitFor();
 const paper=await pm.evaluate(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('school_exam_v1_')&&k.endsWith('_math'));return JSON.parse(localStorage.getItem(k)).active.result;});
 assert.equal(paper.covered,paper.totalTypes);for(const q of paper.questions){if(q.fig)continue;const e=expected(q.q,q.opts);if(e!==null)assert.equal(q.opts[q.a],e,q.q);}
 // Chinese: lessons 8, 9, 11 and 12 now carry their bank's difficulty into the exam pool.
 const pc=await page('chinese');const lv=await pc.evaluate(async()=>{const out={};for(const id of ['l08','l09','l11','l12']){const pool=await window.__inv.chinese(id);out[id]=pool.filter(q=>!/^\w+-ci-/.test(q.id)).map(q=>q.level);}return out;});
 for(const [id,levels] of Object.entries(lv)){assert(levels.length>=50,id);assert(levels.every(x=>[1,2,3].includes(x)),id+' missing level');assert.deepEqual([...new Set(levels)].sort(),[1,2,3],id);}
 // Science/society upper term: each unit now has at least two easy and two hard items, final pools included.
 for(const sub of ['science','society']){const p=await page(sub);const r=await p.evaluate(async sub=>{const out={};for(const l of window.__inv.officialLessons.filter(l=>l[2]==='a')){const pool=await window.__inv.contentBank(l[0]);out[l[0]]=pool.map(q=>q.level);}return out;},sub);
  for(const [id,levels] of Object.entries(r)){const n=k=>levels.filter(x=>x===k).length;assert(n(3)>=2,id+' hard');if(!/project/.test(id))assert(n(1)>=2,id+' easy');}}
 assert.deepEqual(errs,[]);console.log('PASS grade-3 gaps: '+checked+' angle/area items verified; math levels on all '+mlv.length+' units; Chinese levels; science/society easy-hard floors');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
