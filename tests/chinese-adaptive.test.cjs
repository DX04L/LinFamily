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

const L9=require('../learn-hannah/chinese/3gd/lessons/l09.json');
const p9=E.pool(L9), lessonIndex=require('../learn-hannah/chinese/3gd/lessons/index.json');
assert.deepEqual(lessonIndex.map(l=>l.id),['l','b-l'].flatMap(prefix=>Array.from({length:12},(_,i)=>prefix+String(i+1).padStart(2,'0'))));
// 310 plus the three practical-text items added on 2026-12-25.
assert.equal(p9.length,313);assert.equal(new Set(p9.map(q=>q.id)).size,p9.length);
assert.equal(L9.chars.filter(c=>!c.supplement).length,17);assert.equal(E.expressions(L9).length,17);
for(const q of p9){assert(!q.write&&!['write','open'].includes(q.t));if(q.t==='choice'){assert.equal(q.opts.length,new Set(q.opts).size,q.id);assert(q.a>=0&&q.a<q.opts.length,q.id);}if(q.t==='fix'&&q.opts)assert(q.fa>=0&&q.fa<q.opts.length,q.id);if(q.t==='match')assert.equal(q.left.length,q.right.length);}
for(let k=0;k<20;k++){const state=E.initial();for(let lv of [2,3,1]){for(let i=0;i<50;i++){const q=E.next(p9,state,lv);assert(q);const copy=JSON.parse(JSON.stringify(state));assert.equal(E.next(p9,copy,lv).id,q.id);assert(E.answer(state,lv,q,true));assert(!E.answer(state,lv,q,true));assert(E.resolve(state,lv,'next'));}assert(state.stages[lv].earned);assert.equal(Object.keys(state.stages[lv].seen).length,9);}}
const l8state=E.initial(),l9state=E.initial();const a9=E.next(p9,l9state,1);assert(E.answer(l9state,1,a9,true));assert.equal(l8state.stages[1].n,0);console.log('PASS lesson 9: 20 x 3 x 50 rounds and independent lesson data');

for(const id of ['l11','l12']){
 const L=require('../learn-hannah/chinese/3gd/lessons/'+id+'.json'),p=E.pool(L);
 assert.equal(L.chars.length,id==='l12'?16:15);assert.equal(L.ci.length,id==='l12'?17:16);assert(p.length>=250);assert.equal(p.length,new Set(p.map(q=>q.id)).size);
 assert.equal(E.expressions(L).length,14);
 for(const q of p){assert(!q.write&&!['write','open'].includes(q.t));if(q.t==='choice'){assert.equal(q.opts.length,new Set(q.opts).size,q.id);assert(q.a>=0&&q.a<q.opts.length,q.id);}if(q.t==='match')assert.equal(q.left.length,q.right.length);}
 for(let k=0;k<20;k++){const s=E.initial();for(const lv of [3,1,2]){for(let i=0;i<50;i++){const q=E.next(p,s,lv);assert(q);assert.equal(E.next(p,JSON.parse(JSON.stringify(s)),lv).id,q.id);assert(E.answer(s,lv,q,true));assert(!E.answer(s,lv,q,true));assert(E.resolve(s,lv,'next'));}assert(s.stages[lv].earned);assert.equal(Object.keys(s.stages[lv].seen).length,9);}}
 console.log('PASS '+id+' all 3 stages and 9 skills');
}

for(const id of ['l08','l09','l11','l12']){
 const L=require('../learn-hannah/chinese/3gd/lessons/'+id+'.json'), p=E.pool(L), bank=L.patternBank;
 assert.equal(bank.patterns.length,5);
 assert.equal(p.filter(q=>q.bankKind==='representative').length,5);
 assert.equal(p.filter(q=>q.bankKind==='derived').length,5);
 for(const pat of bank.patterns){
  assert.equal(pat.frequency.observedPapers,new Set(pat.evidence.map(e=>e.sourceId)).size);
  assert(pat.frequency.observedPapers<=pat.frequency.denominator);
  for(const s of pat.samples){
   assert(bank.sources[s.sourceId]);assert.equal(s.parentPatternId,pat.patternId);
   assert(p.some(q=>q.id==='pattern-'+s.sampleId&&q.parentPatternId===pat.patternId));
   if(s.t==='choice'){assert.equal(s.opts.length,new Set(s.opts).size);assert(s.a>=0&&s.a<s.opts.length);}
   else assert(s.a);
  }
 }
 for(const level of [1,2,3]){
  let n=0;const state=E.initial();
  for(let i=0;i<50;i++){const q=E.next(p,state,level,()=>0.5);assert(q);if(q.parentPatternId)n++;assert(E.answer(state,level,q,true));assert(E.resolve(state,level,'next'));}
  assert(n>0,id+' stage '+level+' must draw evidence-backed questions');
  assert.equal(Object.keys(state.stages[level].seen).length,9);
 }
 console.log('PASS '+id+' traceable pattern bank in all three stages');
}

const expected={l08:[24,37],l09:[25,36],l11:[26,37],l12:[26,38]};
for(const id of Object.keys(expected)){
 const L=require('../learn-hannah/chinese/3gd/lessons/'+id+'.json');
 const bank=require('../learn-hannah/chinese/3gd/question-bank/'+id+'.json');
 const legacy=E.pool(L),p=E.pool({...L,examBank:bank}),sources=p.filter(q=>q.origin==='past-exam-adapted'),derived=p.filter(q=>q.origin==='exam-derived');
 assert.equal(sources.length,expected[id][0]);assert.equal(derived.length,expected[id][1]);
 assert.equal(p.length,legacy.length+sources.length+derived.length);assert.equal(p.length,new Set(p.map(q=>q.id)).size);
 for(const q of legacy){assert(p.some(x=>x.id===q.id&&x.origin===q.origin));}
 for(const q of [...sources,...derived]){assert(q.sources.length&&q.sources.every(s=>s.locator&&s.school&&s.year&&s.url));if(q.origin==='exam-derived')assert(sources.some(s=>s.id===q.parentId&&s.skill===q.skill));if(q.t==='choice'){assert.equal(q.opts.length,new Set(q.opts).size);assert(q.a>=0&&q.a<q.opts.length);}}
 const stats=[];
 for(let trial=0;trial<20;trial++){const state=E.initial();for(const lv of [1,2,3]){
   let base=0,variant=0,other=0,ids=new Set();
   for(let i=0;i<50;i++){const q=E.next(p,state,lv);assert(q);assert.equal(E.next(p,JSON.parse(JSON.stringify(state)),lv).id,q.id);if(q.origin==='past-exam-adapted')base++;else if(q.origin==='exam-derived')variant++;else other++;if(q.familyId)ids.add(q.familyId);assert(E.answer(state,lv,q,true));assert(E.resolve(state,lv,'next'));}
   assert(state.stages[lv].earned);assert.equal(Object.keys(state.stages[lv].seen).length,9);
   assert(base>0&&variant>0&&other>0);assert(ids.size>=4);assert(base+variant>=15, 'source-backed practice must be substantial');stats.push({lv,base,variant,other,families:ids.size});
 }}
 const old=E.initial();old.stages[1].n=17;old.stages[1].hearts=2;delete old.stages[1].examSeen;delete old.stages[1].familyRecent;const oldQ=legacy.find(q=>q.level===1);old.stages[1].current={id:oldQ.id,order:null};assert.equal(E.next(p,old,1).id,oldQ.id);assert.equal(old.stages[1].n,17);assert.equal(old.stages[1].hearts,2);
 console.log(id,'real bank sample ranges', [1,2,3].map(lv=>{const a=stats.filter(s=>s.lv===lv);return {lv,sourceMin:Math.min(...a.map(s=>s.base+s.variant)),sourceMax:Math.max(...a.map(s=>s.base+s.variant)),familiesMin:Math.min(...a.map(s=>s.families))}}));
}
