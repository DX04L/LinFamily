// Answers are recomputed here from the question text alone, not from the builder's own variables.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {paper3ABank}=require('../learn-hannah/math/js/paper-3a-bank.js'),{firstBank}=require('../learn-hannah/math/js/first-3a-bank.js');
const engine=require('../learn-hannah/school/exam-engine.js');
const toMm=s=>+(s.match(/(\d+) 公分/)?.[1]||0)*10+ +(s.match(/(\d+) 毫米/)?.[1]||0);
const len=n=>[Math.floor(n/10)?Math.floor(n/10)+' 公分':'',n%10?n%10+' 毫米':''].filter(Boolean).join(' ');
const lengths=q=>[...q.matchAll(/\d+ 公分(?: \d+ 毫米)?|\d+ 毫米/g)].map(m=>toMm(m[0]));
const fills=q=>{const [,l,op,r]=q.match(/^(\d□\d\d) (＞|＜) (\d{4})/);return [0,1,2,3,4,5,6,7,8,9].filter(x=>op==='＞'?+l.replace('□',x)>+r:+l.replace('□',x)<+r);};
// n = every number in the question, in reading order.
const solve={
 'smallest-fill':(n,q)=>fills(q)[0],
 'count-fills':(n,q)=>fills(q).length,
 between:n=>{let k=0;for(let i=n[0]+1;i<n[1];i++)k++;return k;},
 'hundred-notes':n=>{let k=0;while((k+1)*100<=n[0])k++;return k;},
 'save-more':n=>n[6]-n[0]*n[1]-n[2]*n[3]-n[4]*n[5],
 riddle:n=>{for(let x=1000;x<10000;x++){const [a,b,c,d]=String(x).split('').map(Number);if(a===n[0]&&b-a===n[1]&&c===0&&d===n[3]*2)return x;}},
 'spend-then-get':n=>n[0]-n[1]+n[2],
 'less-then-total':n=>n[0]+(n[0]-n[1]),
 'exact-pair':(n,q)=>{const p=[...q.matchAll(/(球鞋|外套|書包|檯燈) (\d+) 元/g)].map(m=>[m[1],+m[2]]),goal=n.at(-1),hit=[];for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(p[i][1]+p[j][1]===goal)hit.push(p[i][0]+'和'+p[j][0]);assert.equal(hit.length,1);return hit[0];},
 'plus-as-minus':n=>{const start=n[2]+n[1];return start+n[0];},
 'give-away':n=>(n[0]-n[2])-(n[1]+n[2]),
 'sensible-length':(n,q)=>({一枝新鉛筆的長度:'大約 18 公分',一本課本的厚度:'大約 9 毫米',一粒白米的長度:'大約 6 毫米',一扇教室門的高度:'大約 210 公分',一張悠遊卡的長邊:'大約 86 毫米'})[q.match(/「(.+?)」/)[1]],
 'longest-of-four':(n,q)=>q.split('？')[1].split('、').reduce((a,b)=>toMm(b)>toMm(a)?b:a),
 'cut-twice':(n,q)=>{const [t,a]=lengths(q);return len(t-a-a);},
 'longer-then-total':(n,q)=>{const [a,d]=lengths(q);return len(a+a+d);},
 'find-overlap':(n,q)=>{const [a,b,t]=lengths(q);return len(a+b-t);},
 'weeks-and-days':n=>{let v=0;for(let i=0;i<n[1]*7+n[2];i++)v+=n[0];return v;},
 'times-of-times':n=>n[0]*n[1]*n[2],
 'most-you-can-buy':n=>{let k=0;while((k+1)*n[0]<=n[1])k++;return k;},
 'missed-carry':n=>n[5]*n[6]+'，'+n[0]*n[1],
 'two-shops':n=>{const a=n[0]*n[1],b=n[3]*n[4];return (a<b?'甲店':'乙店')+'，便宜 '+Math.abs(a-b)+' 元';},
};
test('every upper mid-term paper pattern gives one correct answer, checked from the question text',()=>{
 const seen=new Set();
 for(let u=1;u<=4;u++){
  const bank=paper3ABank(u);
  assert(bank.filter(b=>b.level>=4).length>=2,'unit '+u+' needs two hard patterns');
  for(const b of bank){
   const name=b.key.replace(/^paper-3a-\d-/,'');assert(solve[name],b.key+' has no independent check');assert(!seen.has(name));seen.add(name);
   assert(b.parentPatternId.startsWith('3a-u'+u+'-')&&b.level>=1&&b.level<=5);
   for(let i=0;i<400;i++){
    const q=b.build(),n=(q.q.match(/\d+/g)||[]).map(Number);
    assert(q.opts.length===4&&new Set(q.opts).size===4,b.key+' options: '+q.q+q.opts);
    assert(!/undefined|NaN|-\d/.test(q.q+q.opts.join('|')+q.ex)&&q.opts.every(Boolean),b.key+' text: '+q.q);
    assert.equal(q.opts[q.a],String(solve[name](n,q.q)),b.key+': '+q.q);
   }
  }
 }
 assert.equal(seen.size,Object.keys(solve).length);
 assert.deepEqual(paper3ABank(5),[]);
});
test('the mock exam adds the patterns to units 1-4 without changing the earlier ones',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../learn-hannah/school/exam-app.js'),'utf8'),from=source.indexOf('function math(l)');
 const make=window=>vm.runInNewContext(source.slice(from,source.indexOf('let subjectBank',from))+';math',{First3ABank:firstBank,patterns:[],attach:(q,key)=>({...q,statKey:key,stat:{r:1,w:1}}),R:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),window});
 const before=make({}),after=make({Paper3ABank:paper3ABank});
 for(let u=1;u<=4;u++){
  const unit=['a-u'+u,'unit','a',u],old=before(unit),pool=after(unit),added=pool.filter(q=>q.coverageKey.includes('paper-3a-'));
  assert.equal(added.length,paper3ABank(u).length*40,'unit '+u);assert.equal(pool.length-added.length,old.length,'unit '+u);
  assert.deepEqual([...new Set(old.map(q=>q.coverageKey))].filter(k=>!pool.some(q=>q.coverageKey===k)),[]);
  assert(added.some(q=>q.level===3)&&added.every(q=>q.freq===0));
  assert(engine.generate(pool,1,()=>.37,'coverage').covered>=paper3ABank(u).length);
 }
 const html=fs.readFileSync(path.join(__dirname,'../learn-hannah/school/exam.html'),'utf8');
 assert(html.indexOf('paper-3a-bank.js')>0&&html.indexOf('paper-3a-bank.js')<html.indexOf('exam-app.js'));
});
