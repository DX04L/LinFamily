const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..','learn-hannah','chinese','3gd');
const read=(part,id)=>JSON.parse(fs.readFileSync(path.join(root,part,id+'.json'),'utf8'));
const E=require(path.join(root,'js','chinese-adaptive.js'));
test('114 bank is explicit historical supplement and keeps every earlier practice ID and answer',()=>{
 const counts={"b-l10":[89,155,29,51],"b-l11":[90,183,29,60],"b-l12":[88,196,29,65],"b-l01":[101,116,33,38],"b-l02":[120,150,39,49],"b-l03":[124,136,40,44],"b-l04":[118,154,39,51],"b-l05":[122,134,40,44],"b-l06":[118,154,39,51],"b-l07":[118,142,39,47],"b-l08":[119,146,39,48],"b-l09":[115,133,38,44]};
 for(const [id,[totalBefore,totalAfter,easyBefore,easyAfter]] of Object.entries(counts)){
  const current=read('lessons',id), B=read('question-bank',id), A=current.curriculumAudit114;
  // Isolate the word-table delta from separately tested contextual supplements.
  const later=new Set(B.items.filter(x=>x.verification?.startsWith('2026-12-25')).map(x=>x.question.q));
  assert.equal(later.size,6);
  const L={...current,bank:Object.fromEntries(Object.entries(current.bank).map(([skill,levels])=>[skill,Object.fromEntries(Object.entries(levels).map(([lv,items])=>[lv,items.filter(q=>q.curriculumEvidence?.kind!=='historical-curriculum-skill-extension'&&!later.has(q.q))]))]))};
  assert.equal(A.year,114);
  assert.equal(A.term,'b');
  assert.equal(A.kind,'historical-curriculum-supplement');
  const old={...L,chars:L.chars.filter(c=>!A.addedCharacters.includes(c.c)),ci:L.ci.filter(w=>!A.addedWords.includes(w.w))};
  const prev=E.pool({...old,practiceBank:B}), now=E.pool({...L,practiceBank:B}), by=new Map(now.map(q=>[q.id,q]));
  assert.equal(prev.length,totalBefore);assert.equal(now.length,totalAfter);assert.equal(by.size,now.length);
  assert.equal(E.eligible(prev,1).length,easyBefore);assert.equal(E.eligible(now,1).length,easyAfter);
  assert.equal(now.length-prev.length,6*A.addedCharacters.length+3*A.addedWords.length);
  for(const q of prev){
   const c=by.get(q.id);
   assert.ok(c);
   assert.equal(c.q,q.q);
   assert.deepEqual(c.t==='choice'?c.opts[c.a]:c.a,q.t==='choice'?q.opts[q.a]:q.a);
  }
  assert.ok(now.filter(q=>!prev.some(p=>p.id===q.id)).every(q=>q.origin==='supplementary'));
  for(const lv of [1,2,3]){
   const s=E.initial();for(let i=0;i<50;i++){
    const q=E.next(now,s,lv,()=>.47);
    assert.ok(E.answer(s,lv,q,true));assert.ok(E.resolve(s,lv,'next'));
   }
   assert.ok(s.stages[lv].earned);assert.equal(s.stages[lv].hearts,3);
  }
 }
});
