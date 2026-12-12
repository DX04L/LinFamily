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

test('Chinese exam app picks up 32 already-written choices without rewriting old exam identities',async()=>{
 const file=path.join(dir,'..','..','school','exam-app.js');
 const exam=fs.readFileSync(file,'utf8');
 const X=require(path.join(path.dirname(file),'exam-engine.js'));
 const start=exam.indexOf('async function chinese(id)'), end=exam.indexOf('const patterns=window.MATH_PATTERN_BANK.patterns');
 assert.ok(start>=0&&end>start);
 const mocks=[async u=>{
   const m=u.match(/\/(lessons|question-bank)\/([^/]+)\.json$/);
   assert.ok(m);return read(m[1],m[2]);
 },E,{},()=>undefined,(q,k)=>({...q,statKey:k,stat:{r:1,w:1}})];
 const compile=s=>new Function('json','LearnChineseAdaptive','circle','combinedStat','attach',s+'\nreturn chinese;')(...mocks);
 const candidate=exam.slice(start,end);
 const marker='// Include independently traceable pattern-bank choices';
 const essential=candidate.slice(0,candidate.indexOf(marker))+'}\n'+candidate.slice(candidate.indexOf('let words='));
 const build=compile(candidate),before=compile(essential);
 for (const id of ['l08','l09','l11','l12',...ids]){
   const base=await before(id), after=await build(id);
   assert.deepEqual(after.slice(0,base.length),base);
   assert.equal(after.length-base.length,id.startsWith('b-')?0:8);
   const patterns=after.filter(q=>q.id.includes('-pattern-'));
   assert.equal(patterns.length,id.startsWith('b-')?2:8);
   assert.ok(patterns.every(q=>q.freq===0&&q.parentPatternId&&q.coverageKey===q.parentPatternId));
   for(const mode of Object.keys(X.MODES)){
     const result=X.generate(patterns,patterns.length,()=>.12,mode);
     const graded=X.snapshot('chinese',result,result.questions.map(q=>q.a),0,60000,1000,'test');
     assert.ok(graded.total>0);
     assert.equal(graded.correct,graded.total);
     assert.equal(graded.score,100);
   }
 }
});
