const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../learn-hannah/chinese/3gd/js/chinese-adaptive.js');
test('every lower-term lesson has enough hard items, and the new items match in both files',()=>{
 let longest=0,total=0;
 for(let n=1;n<=12;n++){
  const id='b-l'+String(n).padStart(2,'0');
  const L=require('../learn-hannah/chinese/3gd/lessons/'+id+'.json'),B=require('../learn-hannah/chinese/3gd/question-bank/'+id+'.json');
  const added=B.items.filter(x=>x.verification?.startsWith('2026-12-25'));assert.equal(added.length,6,id);
  for(const x of added){
   const [skill,level,index]=x.id.split('-');assert.equal(level,'3',id+x.id);
   assert.deepEqual(L.bank[skill][level][index],x.question,id+' '+x.id+' differs between the lesson and the bank');
   assert.equal(new Set(x.question.opts).size,4,id+x.id);assert(x.question.ex.length>=20,id+x.id);assert.equal(x.origin,'curriculum-derived');
   const [yes,...no]=x.question.opts;assert.equal(x.question.a,0);total++;if(no.every(o=>o.length<yes.length))longest++;
  }
  const pool=A.pool({...L,practiceBank:B}).filter(q=>q.t==='choice');
  assert.equal(new Set(pool.map(q=>q.id)).size,pool.length,id+' duplicate ID');assert.equal(new Set(pool.map(q=>q.q)).size,pool.length,id+' duplicate stem');
  assert(pool.filter(q=>q.level===3).length>=8,id+' hard items '+pool.filter(q=>q.level===3).length);
 }
 assert(longest<=total/4,`the answer is the longest option in ${longest} of ${total}`);
});
