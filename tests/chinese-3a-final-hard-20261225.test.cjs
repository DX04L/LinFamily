const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../learn-hannah/chinese/3gd/js/chinese-adaptive.js');
test('lessons 7 and 10 have enough hard items for the final, and the new items match in both files',()=>{
 for(const id of ['l07','l10']){
  const L=require('../learn-hannah/chinese/3gd/lessons/'+id+'.json'),B=require('../learn-hannah/chinese/3gd/question-bank/'+id+'.json');
  const added=B.items.filter(x=>x.verification?.startsWith('2026-12-25'));assert.equal(added.length,9,id);
  for(const x of added){
   const [skill,level,index]=x.id.split('-');
   assert.deepEqual(L.bank[skill][level][index],x.question,x.id+' differs between the lesson and the bank');
   assert.equal(new Set(x.question.opts).size,4,x.id);assert(x.question.ex.length>=20,x.id);assert.equal(x.origin,'curriculum-derived');
  }
  const pool=A.pool({...L,practiceBank:B}).filter(q=>q.t==='choice');
  assert.equal(new Set(pool.map(q=>q.id)).size,pool.length,id+' duplicate ID');assert.equal(new Set(pool.map(q=>q.q)).size,pool.length,id+' duplicate stem');
  assert(pool.filter(q=>q.level===3).length>=9,id+' hard items');
 }
});
