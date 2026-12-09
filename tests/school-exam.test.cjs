const assert=require('node:assert/strict');const {ratio,generate}=require('../learn-hannah/school/exam-engine.js');
assert.equal(ratio(0,0),0);assert.equal(ratio(5,5),.5);assert.equal(ratio(6,4),.35);assert.equal(ratio(8,2),.35);assert.equal(ratio(9,1),.2);
for(let run=0;run<100;run++){const pool=Array.from({length:40},(_,i)=>({id:String(i),q:'q'+i,lesson:i%2,opts:['yes','no'],a:0,statKey:'k'+i,stat:{r:1,w:2},freq:1}));const z=generate(pool,20);assert.equal(z.questions.length,20);assert.equal(z.weakCount,10);assert.equal(new Set(z.questions.map(q=>q.id)).size,20);assert.ok(z.questions.every(q=>q.opts[q.a]==='yes'));}
const no=generate([{id:'a',q:'a',opts:['y','n'],a:0,lesson:'a',freq:1}],50);assert.equal(no.questions.length,1);assert.equal(no.ratio,0);assert.equal(no.weakCount,0);console.log('mock exam engine tests passed');

const A=require('../learn-hannah/school/exam-engine.js');
const pool=Array.from({length:60},(_,i)=>({id:'p'+i,q:'題'+i,lesson:'L'+i%3,family:'f'+i%6,coverageKey:'type'+i%6,opts:['yes','no'],a:0,ex:'解析',statKey:'k'+i,stat:{r:9,w:i%4===0?3:0},freq:i%5}));
const rng=()=>.42;
for(const mode of ['predict','coverage']){
 const other=pool.map(q=>({...q,stat:{r:0,w:500}}));
 assert.deepEqual(A.generate(pool,3,rng,mode).questions.map(q=>[q.id,q.a]),A.generate(other,3,rng,mode).questions.map(q=>[q.id,q.a]));
}
const weak=A.generate(pool,50,rng,'weak');assert.equal(weak.questions.length,15);assert(weak.questions.every(q=>q.stat.w>0));assert.equal(A.generate(pool.map(q=>({...q,stat:{r:10,w:0}})),20,rng,'weak').questions.length,0);
const cover=A.generate(pool,2,rng,'coverage');assert.equal(cover.covered,cover.totalTypes);assert(cover.questions.length>2);
assert.equal(A.DEFAULT_MINUTES,40);assert(A.validMinutes(40));assert(!A.validMinutes(0));assert.equal(A.remaining(10000,8999),2);assert.equal(A.remaining(10000,10001),0);assert.equal(A.fmt(2400),'40:00');
const p=A.snapshot('math',weak,{0:weak.questions[0].a,1:1-weak.questions[1].a},1000,2401000,121000,'test');assert.equal(p.elapsedSeconds,120);assert.equal(p.correct,1);assert.equal(p.questions[2].selected,null);assert.equal(Object.values(A.updates(p)).reduce((a,x)=>a+x.r+x.w,0),2);assert.equal(p.questions[0].q,weak.questions[0].q);
console.log('PASS four modes, independent predictions, wrong-only, coverage, timer and immutable review snapshot');
