const assert=require('node:assert/strict'),A=require('../learn-hannah/chinese/3gd/js/chinese-adaptive.js'),I=require('../learn-hannah/chinese/3gd/js/chinese-input.js');
for(const prefix of ['l','b-l'])for(let n=1;n<=12;n++){
 const id=prefix+String(n).padStart(2,'0'),L=require('../learn-hannah/chinese/3gd/lessons/'+id+'.json');
 const p=A.pool(L);for(let i=0;i<(L.ci||[]).length;i++)assert(p.some(q=>q.id==='ci-dict-'+i),id+' missing dictation '+i);for(const q of p){
  if(q.t==='typed'&&!q.numeric){assert(q.paperOpts.length>=2,id+q.id);assert.equal(q.paperOpts[0],A.normalize(q.a));assert.equal(new Set(q.paperOpts).size,q.paperOpts.length);}
  if(q.t==='fix'&&q.opts){assert(q.fa>=0&&q.fa<q.opts.length);assert(!q.write);}
 }
}
const L=require('../learn-hannah/chinese/3gd/lessons/l09.json'),p=A.pool(L),q=p.find(q=>q.id==='char-recall-醫');assert(q);assert.equal(q.paperOpts[0],'醫');assert(!q.paperOpts.includes('医'));const fix=p.find(q=>q.id==='ci-fix-0');assert.equal(fix.opts[fix.fa],'醫');assert(fix.opts.includes('衣'));assert.equal(A.normalize(' 醫\u200b '),'醫');assert.notEqual(A.normalize('医'),'醫');
const state=A.initial();state.stages[3].current={id:q.id,order:null};const next=A.next(p,state,3);assert.equal(next._presentation.length,q.paperOpts.length);assert.deepEqual(I.orderOf(4,[2,0,1,3]),[2,0,1,3]);assert.equal(new Set(I.orderOf(4,[9,0,1,3])).size,4);
console.log('PASS: paper-first options, all 24 lessons, 醫 and restored state');
