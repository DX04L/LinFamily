// Answers are recomputed here from the question text alone, not from the builder's own variables.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {paper3BBank}=require('../learn-hannah/math/js/paper-3b-bank.js');
const engine=require('../learn-hannah/school/exam-engine.js');
const frac=(n,d)=>n===d?'1':n+'/'+d,tenth=x=>String(Math.round(x*10)/10),grams=s=>{const m=s.match(/^(\d+) 公斤 (\d+) 公克$/);return m?m[1]*1000+ +m[2]:+s.match(/^(\d+) 公克$/)[1];};
const best=(list,value)=>list.reduce((a,b)=>value(b)>value(a)?b:a),span=t=>Math.floor(t/60)+' 小時 '+t%60+' 分',scores=s=>Object.fromEntries([...s.matchAll(/(國語|數學|社會|自然) (\d+) 分/g)].map(m=>[m[1],+m[2]]));
// n = every number in the question, in reading order.
const solve={
 'equal-wholes':n=>n[0]/n[1]===n[2]/n[3]?'一樣多':'?',
 'used-from-whole':n=>frac(n[2]-n[1],n[2]),
 'find-original':n=>frac(n[0]+n[2]+n[4],n[1]),
 'both-ate':n=>frac(n[1]+n[1]+n[3],n[0]),
 'ribbon-left':n=>frac(n[2]-n[1]-n[1]-n[3],n[2]),
 'largest-remainder':n=>Math.max(...Array.from({length:200},(_,i)=>i%n[0])),
 'last-bag':n=>n[0]%n[1],
 'share-then-lose':n=>n[0]/n[1]-n[2],
 'make-then-add':n=>n[2]/n[0]+n[1],
 'rope-square':n=>(n[0]-n[1])/4,
 'two-digit-quotient':(n,q)=>{const [,tail,d]=q.match(/^□(\d\d) ÷ (\d)/);return Math.max(...[1,2,3,4,5,6,7,8,9].filter(x=>String(Math.floor(+(x+tail)/d)).length===2));},
 'better-price':n=>n[1]/n[0]<n[3]/n[2]?'甲店':n[1]/n[0]>n[3]/n[2]?'乙店':'一樣便宜',
 'colour-by-number':(n,q)=>{const c=q.match(/「(.+?)」/)[1].split('、');let x;for(let i=0;i<n[0];i++)x=c[i%3];return x;},
 'count-in-cycle':(n,q)=>{const [s,t]=[...q.matchAll(/「(.+?)」/g)].map(m=>m[1]);const c=s.split('、');let k=0;for(let i=0;i<n[0];i++)if(c[i%4]===t)k++;return k;},
 'square-picture':n=>n.at(-1)**2,
 'seats-for-tables':n=>{let v=n[5];for(let t=4;t<=n[6];t++)v+=n[5]-n[3];return v;},
 'tables-for-seats':n=>{let t=1,v=n[1];while(v<n[4]){t++;v+=n[3];}return v===n[4]?t:'?';},
 'seat-number':n=>{const w=n[2];let v=0;for(let r=1;r<n[6];r++)v+=w;return v+n[7];},
 'fill-to-kg':n=>n[0]*1000-n[1],
 'heaviest-of-four':(n,q)=>best(q.split('？')[1].split('、'),grams),
 'cans-in-box':n=>(n[1]*1000+n[2]-n[3])/n[0],
 'half-water':n=>n[0]-2*(n[0]-n[1]),
 'compose-over-ten':n=>tenth(n[0]*n[1]+n[2]*n[3]),
 'largest-composed':(n,q)=>best(q.split('？')[1].split('、'),s=>[...s.matchAll(/(\d+) 個 (0\.1|1)/g)].reduce((v,m)=>v+m[1]*m[2]*10,0)),
 'grow-mixed-units':n=>tenth(n[0]+n[1]+n[2]/10),
 'lighter-then-total':n=>tenth(n[0]+n[0]-n[1]),
 'tenths-between':n=>{let k=0;for(let i=1;i<2000;i++)if(i>Math.round(n[0]*10)&&i<Math.round(n[1]*10))k++;return k;},
 'how-many-diameters':()=>'無限多條','fold-to-centre':()=>'圓心',
 'largest-circle':(n,q)=>best(q.split('？')[1].split('、'),s=>+s.match(/\d+/)[0]*(s.startsWith('半徑')?2:1)),
 'centre-distance':n=>n[0]+n[0],
 'rectangle-around':n=>n[0]*2+n[0]+n[0]*2+n[0],
 'diameter-times-radius':n=>(n[0]*2)/(n[1]/2)+' 倍',
 'use-known-product':n=>n[3]/n[4],
 'rearrange-rows':n=>n[0]*n[1]/n[2],
 'price-then-change':n=>n[2]-n[3]*(n[1]/n[0]),
 'times-and-more':n=>(n[0]-n[2])/n[1],
 'wrong-operation':n=>n[2]*n[1]*n[0],
 'afternoon-to-24':n=>(n[0]+12)+' 時 '+n[1]+' 分',
 'sensible-duration':(n,q)=>({喝一口水:'大約 4 秒',正確洗手:'大約 40 秒','跑完 100 公尺':'大約 20 秒',吃一頓午餐:'大約 30 分'})[q.match(/「(.+?)」/)[1]],
 'which-is-shorter':n=>{const bus=n[1]*60+n[2];return (n[0]<bus?'火車':'客運')+'，快 '+Math.abs(n[0]-bus)+' 分鐘';},
 'faster-runner':n=>{const t=n[1]*60+n[2];return t<n[3]?'大明':t>n[3]?'小美':'一樣快';},
 'subtract-with-borrow':n=>{const t=n[0]*60+n[1]-n[2]*60-n[3];return Math.floor(t/60)+' 時 '+t%60+' 分';},
 'across-noon':n=>span((n[2]+12)*60+n[3]-n[0]*60-n[1]),
 'across-midnight':n=>span(24*60-(n[0]+12)*60-n[1]+n[2]*60+n[3]),
 'months-over':(n,q)=>{const v=[...q.matchAll(/月 (\d+)/g)].map(m=>+m[1]);assert.equal(v.length,6);const L=+q.match(/超過 (\d+)/)[1];return v.filter(x=>x>L).length;},
 'most-improved':(n,q)=>{const [a,b]=q.split('期末考').map(scores);return best(Object.keys(a),k=>b[k]-a[k]);},
 'affordable-drinks':(n,q)=>{const p=Object.fromEntries([...q.matchAll(/(蛋糕|紅茶|果汁|奶茶) (\d+) 元/g)].map(m=>[m[1],+m[2]])),left=+q.match(/帶 (\d+) 元/)[1]-p.蛋糕;return ['紅茶','果汁','奶茶'].filter(x=>p[x]<=left).join('或');},
 'ticket-rules':(n,q)=>{const [full,,half]=n,old=+q.match(/(\d+) 歲的爺爺/)[1],mum=+q.match(/(\d+) 歲的媽媽/)[1],kids=+q.match(/(\d+) 個國小學生/)[1],girl=+q.match(/(\d+) 歲的妹妹/)[1],price=a=>a<6?0:a>=65?half:full;return price(old)+price(mum)+kids*half+price(girl);},
};
test('every lower-semester paper pattern gives one correct answer, checked from the question text',()=>{
 const seen=new Set();let items=0;
 for(let u=1;u<=9;u++){
  const bank=paper3BBank(u);
  assert(bank.some(b=>b.level>=4),'unit '+u+' has no hard pattern');
  for(const b of bank){
   const name=b.key.replace(/^paper-3b-\d-/,'');assert(solve[name],b.key+' has no independent check');assert(!seen.has(b.key));seen.add(b.key);
   assert(b.parentPatternId.startsWith('3b-u'+u+'-')&&b.level>=1&&b.level<=5);
   for(let i=0;i<250;i++){
    const q=b.build(),n=(q.q.match(/\d+(\.\d+)?/g)||[]).map(Number);items++;
    assert(q.opts.length>=3&&new Set(q.opts).size===q.opts.length,b.key+' options');
    assert(!/undefined|NaN|-\d/.test(q.q+q.opts.join('|')+q.ex),b.key+' text: '+q.q);
    assert.equal(q.opts[q.a],String(solve[name](n,q.q)),b.key+': '+q.q);
   }
  }
 }
 assert.equal(seen.size,Object.keys(solve).length);console.log(items+' items checked');
});
test('the mock exam adds the patterns to every lower-semester unit without changing the earlier ones',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../learn-hannah/school/exam-app.js'),'utf8'),from=source.indexOf('function math(l)');
 const {midtermBank}=require('../learn-hannah/math/js/midterm-3b-bank.js'),{finalBank}=require('../learn-hannah/math/js/final-3b-bank.js');
 const make=window=>vm.runInNewContext(source.slice(from,source.indexOf('let subjectBank',from))+';math',{Final3BBank:finalBank,Midterm3BBank:midtermBank,FractionAddBank:()=>[],patterns:[],attach:(q,key)=>({...q,statKey:key,stat:{r:1,w:1}}),R:(a,b)=>a+Math.floor(Math.random()*(b-a+1)),window});
 const before=make({}),after=make({Paper3BBank:paper3BBank});
 for(let u=31;u<=39;u++){
  const unit=['unit-'+u,'unit','b',u],old=before(unit),pool=after(unit),added=pool.filter(q=>q.coverageKey.includes('paper-3b-'));
  assert.equal(added.length,paper3BBank(u-30).length*40,'unit '+u);assert.equal(pool.length-added.length,old.length,'unit '+u);
  assert.deepEqual([...new Set(old.map(q=>q.coverageKey))].filter(k=>!pool.some(q=>q.coverageKey===k)),[]);
  assert(added.some(q=>q.level===3)&&added.every(q=>q.freq===0));
  assert(engine.generate(pool,1,()=>.37,'coverage').covered>=paper3BBank(u-30).length);
 }
});
