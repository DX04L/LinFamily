const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../shared/engines/education/speed-practice.v1.js');
for(const mode of ['multiply','divide'])test(mode+' facts, deadline and 50 streak',()=>{
 const bank=E.facts(mode);assert.equal(bank.length,100);assert.equal(new Set(bank.map(q=>q.prompt)).size,100);
 for(let a=1;a<=10;a++)for(let b=1;b<=10;b++){const q=bank[(a-1)*10+b-1];assert.equal(q.answer,String(mode==='multiply'?a*b:b));assert.ok(q.limit>=4&&q.limit<=9);}
 let t=0,s=E.fresh(),g=E.create(mode,bank,s,()=>t,()=>.45),p=g.start();
 for(let i=0;i<50;i++){t+=500;let prev=p.q.id;p=g.answer(p.q.answer);if(!p.done)assert.notEqual(p.q.id,prev);}
 assert.equal(p.reason,'goal');assert.equal(s.best.count,50);assert.equal(s.bestTargetMs,25000);
 p=g.start();t+=p.q.limit*1000;p=g.tick();assert.equal(p.done,false);assert.equal(p.lastResult.expired,true);assert.equal(p.count,0);assert.equal(s.best.count,50);assert.ok(Object.values(s.stats).some(x=>x.timeouts===1));
});
test('punctuation 20 milestone, continue, count first minute, wrong ends',()=>{
 const bank=[{id:'a',answer:'。',limit:0},{id:'b',answer:'？',limit:0}];let t=0,s=E.fresh(),g=E.create('punctuation',bank,s,()=>t,()=>.2),p=g.start();
 for(let i=0;i<21;i++){t+=1000;p=g.answer(p.q.answer);}assert.equal(p.done,false);assert.equal(s.bestTargetMs,20000);p=g.answer('x');assert.equal(p.reason,'wrong');assert.equal(s.best.count,21);assert.equal(s.best60,21);
});
test('rank count then duration; errors return sooner',()=>{
 assert.ok(E.better({count:50,ms:20000},{count:50,ms:30000}));assert.ok(E.better({count:50,ms:90000},{count:49,ms:1000}));
 const s=E.fresh(),a={id:'a'},b={id:'b'};E.record(s,a,false,true);E.record(s,b,true);assert.ok(s.stats.a.next<s.stats.b.next);assert.equal(s.stats.a.timeouts,1);
});

test('mixed 100 streak, balanced operators and deadlines',()=>{
 const bank=E.facts('mixed');assert.equal(bank.length,200);assert.equal(new Set(bank.map(q=>q.id)).size,200);
 for(const q of bank){const [op,a,b]=q.id.split('-');assert.equal(q.answer,String(op==='multiply'?Number(a)*Number(b):Number(b)));assert.equal(q.limit,E.seconds(Number(a),Number(b),op==='divide'));}
 let t=0,s=E.fresh(),g=E.create('mixed',bank,s,()=>t,()=>.45),p=g.start(),counts={multiply:0,divide:0};
 for(let i=0;i<100;i++){assert.equal(p.done,false);counts[p.q.id.split('-')[0]]++;const prev=p.q.id;t+=500;p=g.answer(p.q.answer);if(!p.done)assert.notEqual(p.q.id,prev);}
 assert.deepEqual(counts,{multiply:50,divide:50});assert.equal(p.reason,'goal');assert.equal(p.count,100);assert.equal(s.best.count,100);assert.equal(s.bestTargetMs,50000);
 p=g.start();t+=p.q.limit*1000;p=g.answer(p.q.answer);assert.equal(p.done,false);assert.equal(p.lastResult.expired,true);assert.equal(s.best.count,100);assert.ok(Object.values(s.stats).some(x=>x.timeouts>=1));
 p=g.start();p=g.answer('wrong');assert.equal(p.done,false);assert.equal(p.lastResult.ok,false);assert.equal(p.count,0);assert.equal(s.best.count,100);
});

test('math misses return after three answered questions; streak resets, cumulative keeps counting',()=>{
 const bank=E.facts('multiply');let t=0,s=E.fresh(),g=E.create('multiply',bank,s,()=>t,()=>.45),p=g.start();
 const missed=p.q;p=g.answer('x');assert.equal(p.done,false);assert.equal(p.count,0);assert.equal(p.cum,0);
 for(let i=0;i<3;i++){assert.notEqual(p.q.id,missed.id);t+=500;p=g.answer(p.q.answer);}
 assert.equal(p.q.id,missed.id);assert.equal(p.count,3);assert.equal(p.cum,3);
 t+=500;p=g.answer(p.q.answer);assert.equal(p.count,4);assert.equal(p.cum,4);
});
