const assert=require('node:assert/strict');
const E=require('../learn-hannah/chinese/3gd/js/chinese-adaptive.js');
const L=require('../learn-hannah/chinese/3gd/lessons/l08.json');
const p=E.pool(L);
assert.equal(p.length,new Set(p.map(q=>q.id)).size);
assert(p.length>=200);assert(p.every(q=>!q.write&&!['write','open'].includes(q.t)));
for(const q of p){if(q.t==='choice'){assert.equal(q.opts.length,new Set(q.opts).size,q.id);assert(q.a>=0&&q.a<q.opts.length,q.id);}if(q.t==='fix'&&q.opts)assert(q.fa>=0&&q.fa<q.opts.length,q.id);}
for(let trial=0;trial<20;trial++){
 const s=E.initial();
 for(const lv of [3,1,2]){
  for(let i=0;i<50;i++){
   const q=E.next(p,s,lv),copy=JSON.parse(JSON.stringify(s));assert(q);
   assert.equal(E.next(p,copy,lv).id,q.id);assert.deepEqual(E.next(p,copy,lv)._presentation,q._presentation);
   assert(E.answer(s,lv,q,true));assert(!E.answer(s,lv,q,true));assert(E.resolve(s,lv,'next'));
  }
  assert.equal(s.stages[lv].n,50);assert(s.stages[lv].earned);assert.equal(Object.keys(s.stages[lv].seen).length,9);
 }
}
const s=E.initial();const q1=E.next(p,s,1);E.answer(s,1,q1,true);E.resolve(s,1,'next');
for(let i=0;i<4;i++){let q=E.next(p,s,3);E.answer(s,3,q,false);assert(E.resolve(s,3,i<3?'heart':'reset'));}
assert.equal(s.stages[3].hearts,3);assert.equal(s.stages[3].n,0);assert.equal(s.stages[1].n,1);assert.equal(s.stages[3].inner,2);
assert.equal(E.expressions(L).length,18);
assert.equal(E.normalize('　籃 框 '),'籃框');console.log('PASS: question validation, 20 x 3 x 50 rounds, heart/reset, reload, stage isolation, writing separation');
