const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const dir=path.join(__dirname,'..','learn-hannah','chinese','3gd');
const E=require(path.join(dir,'js','chinese-adaptive.js'));
const read=(folder,id)=>JSON.parse(fs.readFileSync(path.join(dir,folder,id+'.json'),'utf8'));
const ids=['b-l07','b-l08','b-l10','b-l11','b-l12'];
test('five 111下 source-only template families preserve old IDs and each run through selection',()=>{
 for (const id of ids){
   const L=read('lessons',id), B=read('question-bank',id);
   const old=E.pool({...L,patternBank:null,practiceBank:B}), pool=E.pool({...L,practiceBank:B});
   assert.deepEqual(pool.slice(0,old.length),old);
   assert.equal(pool.length,old.length+2);
   assert.equal(new Set(pool.map(x=>x.id)).size,pool.length);
   const p=L.patternBank.patterns[0];
   assert.equal(p.frequency.denominator,null);
   for(const e of p.evidence) assert.ok(e.locator&&L.patternBank.sources[e.sourceId]);
   for(const item of p.samples){
     const q=pool.find(x=>x.id==='pattern-'+item.sampleId);
     assert.ok(q&&Number.isInteger(q.a)&&q.opts[q.a]&&new Set(q.opts).size===q.opts.length);
     assert.equal(q.parentPatternId,p.patternId);
     assert.equal(q.patternPriority,0);
     const level=q.level, state=E.initial(); let found=false;
     for(let i=0;i<50;i++){
       const current=E.next(pool,state,level,()=>.37);
       assert.ok(current);
       if(current.id===q.id){
         assert.equal(current._presentation[current._presentation.indexOf(q.a)],q.a);
         found=true;
       }
       assert.ok(E.answer(state,level,current,true));
       assert.ok(E.resolve(state,level,'next'));
     }
     assert.ok(found,id+' '+q.id+' not drawn');
     assert.equal(state.stages[level].n,50);
     assert.equal(state.stages[level].hearts,3);
     assert.equal(state.stages[level].earned,true);
   }
 }
});
