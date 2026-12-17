// 2026-12-18: picture questions in the mock exam. Needs python3 -m http.server 8765 --bind 127.0.0.1 at repo root.
// Questions carry a short `fig` spec; saved papers keep the spec, never the SVG. Answers are re-derived here from the spec.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const F=require('../learn-hannah/school/exam-figures.js'),A=require('../learn-hannah/school/exam-engine.js');
const init=fs.readFileSync(path.join(__dirname,'school-exam-ui.test.cjs'),'utf8').split('\n')[5].trim().replace(/^await c\.addInitScript\(/,'').replace(/\);$/,'');

// Drawer: valid specs draw, anything else draws nothing.
for(const ok of ['ang|60,30,50','ang|30,0,40;95,90,38;140,0,56;70,300,44','poly|0,0 4,0 4,3 0,3','grid|1101/11h0','grid|甲:11/11;乙:111/110'])assert(F.valid(ok)&&F.draw(ok).startsWith('<svg'),ok);
for(const bad of ['','ang|200,0,40','ang|60,0,99','poly|0,0 9,0 1,1','grid|12','grid|<b>:11','img|x','ang|60,0,40;'+'60,0,40;'.repeat(4)+'60,0,40','grid|'+'1'.repeat(500)])assert(!F.valid(bad),bad);
// Snapshot keeps the spec (well under 1 MiB even for 500 questions) and leaves old-style questions unchanged.
const base={id:'x',lesson:'angle',family:'5-class',statKey:'math__angle__5-class',q:'Q',opts:['a','b'],a:0,ex:''};
const snap=A.snapshot('math',{questions:[{...base,fig:'ang|60,30,50'},base,{...base,fig:'<svg>'}]},{},0,1,1,'p');
assert.equal(snap.questions[0].fig,'ang|60,30,50');assert(!('fig' in snap.questions[1]));assert(!('fig' in snap.questions[2]));

const right=(pts)=>pts.filter((p,i)=>{const a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length];return (a[0]-p[0])*(b[0]-p[0])+(a[1]-p[1])*(b[1]-p[1])===0;}).length;
const cell={'1':1,'0':0,h:.5,j:.5},area=rs=>[...rs.join('')].reduce((s,c)=>s+cell[c],0);
function expected(q,fig){const [kind,spec]=fig.split('|');let m;
 if(kind==='ang'){const ds=spec.split(';').map(x=>+x.split(',')[0]);
  if(q==='看圖，這個角和直角比起來是？'){assert.equal(ds.length,1);return ds[0]<90?'比直角小':ds[0]===90?'直角':'比直角大';}
  if(q==='看圖，哪一個角最大？'){assert.equal(ds.length,4);const mx=Math.max(...ds);assert.equal(ds.filter(x=>x===mx).length,1);
   const lens=spec.split(';').map(x=>+x.split(',')[2]);assert.notEqual(lens[ds.indexOf(mx)],Math.max(...lens),'largest angle should not have the longest sides');return '角'+(ds.indexOf(mx)+1);}
  if(q==='看圖，角1 和角2 哪一個比較大？'){assert.equal(ds.length,2);return ds[0]===ds[1]?'一樣大':ds[0]>ds[1]?'角1':'角2';}}
 if(kind==='poly'){const pts=spec.split(' ').map(p=>p.split(',').map(Number));
  if(q==='看點格紙上的圖形，它有幾個直角？')return String(right(pts));
  if(q==='看點格紙上的圖形，它是哪一種？'){if(pts.length!==4||right(pts)!==4)return '都不是';const s=pts.map((p,i)=>{const b=pts[(i+1)%4];return Math.hypot(b[0]-p[0],b[1]-p[1]);});return s.every(x=>x===s[0])?'正方形':'長方形';}}
 if(kind==='grid'){const figs=spec.split(';').map(p=>{const [t,r]=p.includes(':')?p.split(':'):['',p];return {t,a:area(r.split('/'))};});
  if(q==='看圖，每格 1 平方公分，綠色部分的面積是多少平方公分？')return String(figs[0].a);
  if(m=q.match(/^看圖，每格 1 平方公分。把甲、乙、丙、丁的面積(由小排到大|由大排到小)，正確的是？$/)){assert.equal(new Set(figs.map(f=>f.a)).size,4);const up=m[1]==='由小排到大';return [...figs].sort((x,y)=>up?x.a-y.a:y.a-x.a).map(f=>f.t).join(up?'＜':'＞');}
  if(m=q.match(/^看圖，每格 1 平方公分。哪兩張紙片的面積合起來是 (\d+) 平方公分？$/)){const hits=[];for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(figs[i].a+figs[j].a===+m[1])hits.push(figs[i].t+'和'+figs[j].t);assert.equal(hits.length,1,q);return hits[0];}}
 return null;}

(async()=>{const b=await chromium.launch({headless:true});try{
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await c.addInitScript(eval(init));
 await c.route('**/*',async r=>{const u=r.request().url();if(!u.startsWith('http://127.0.0.1:8765/'))return r.abort();
  if(u.includes('/school/exam-app.js')){const res=await r.fetch();const t=(await res.text()).replace('const initialLesson=','window.__inv={officialLessons,math};const initialLesson=');return r.fulfill({response:res,body:t});}
  return r.continue();});
 const errs=[],pm=await c.newPage();pm.on('pageerror',e=>errs.push(e.message));pm.on('dialog',d=>d.accept());
 await pm.goto('http://127.0.0.1:8765/learn-hannah/school/exam.html?subject=math');await pm.waitForFunction(()=>window.__inv);
 let checked=0;const keys=new Set();
 for(let round=0;round<5;round++){const items=await pm.evaluate(()=>window.__inv.officialLessons.filter(l=>['angle','area'].includes(l[0])).flatMap(l=>window.__inv.math(l).filter(q=>q.fig).map(q=>({id:l[0],q:q.q,fig:q.fig,ans:q.opts[q.a],opts:q.opts,key:q.coverageKey,level:q.level,svg:ExamFigures.draw(q.fig).length}))));
  for(const x of items){assert(x.svg>0,'figure does not draw: '+x.fig+' '+x.q);assert(x.fig.length<=F.MAX);assert.equal(new Set(x.opts).size,x.opts.length,x.q);assert([1,2,3].includes(x.level));
   const e=expected(x.q,x.fig);assert.notEqual(e,null,'unverified picture item: '+x.q);assert.equal(x.ans,e,x.q+' '+x.fig);assert(x.opts.includes(e));keys.add(x.key);checked++;}}
 assert(checked>=2000,'checked '+checked);
 for(const k of ['5-class__pic-classify','5-compare__pic-compare','5-compare__pic-equal','5-class__pic-count-right','5-quad__pic-quad','6-count__pic-count','6-order__pic-order','6-shape__pic-pair'])assert(keys.has(k),k);
 // Coverage paper: picture items appear, draw on screen at phone width, and the saved paper keeps only the spec.
 await pm.locator('#lessons').waitFor();for(const id of ['angle','area'])await pm.locator(`#lessons input[value="${id}"]`).check();
 await pm.locator('[name=mode][value=coverage]').check();await pm.locator('#start').click();await pm.locator('#exam-clock').waitFor();
 const result=await pm.evaluate(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('school_exam_v1_')&&k.endsWith('_math'));return JSON.parse(localStorage.getItem(k)).active.result;});
 assert.equal(result.covered,result.totalTypes);const figIdx=result.questions.findIndex(q=>q.fig);assert(figIdx>=0);
 for(const q of result.questions)if(q.fig)assert.equal(q.opts[q.a],expected(q.q,q.fig),q.q);
 for(let i=0;i<figIdx;i++)await pm.locator('#next').click();
 const box=await pm.locator('.exam-fig svg').boundingBox();assert(box&&box.width>40&&box.width<=390&&box.height>40,'figure not visible');
 if(process.env.FIG_SHOT)await pm.screenshot({path:process.env.FIG_SHOT});
 await pm.locator('#submit').click();await pm.getByText('已交卷。',{exact:false}).waitFor();
 const saved=await pm.evaluate(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('school_exam_v1_')&&k.endsWith('_math'));return Object.values(JSON.parse(localStorage.getItem(k)).papers).at(-1).paper;});
 const withFig=saved.questions.filter(q=>q.fig);assert.equal(withFig.length,result.questions.filter(q=>q.fig).length);
 assert(!JSON.stringify(saved).includes('<svg'),'saved paper must not hold SVG');
 const perQ=Math.max(...saved.questions.map(q=>JSON.stringify(q).length));assert(perQ*500<1000000,'500 such questions would exceed 1 MB: '+perQ);
 assert.equal(await pm.locator('.exam-review .exam-fig svg').count(),withFig.length,'review redraws every figure');
 assert.deepEqual(errs,[]);console.log('PASS exam figures: '+checked+' picture items verified, '+withFig.length+' in coverage paper, largest saved question '+perQ+' bytes');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
