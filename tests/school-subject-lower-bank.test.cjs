const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../learn-hannah/school/subject-catalog.js');
const B=require('../learn-hannah/school/subject-bank.json');
const A=require('../learn-hannah/school/exam-engine.js');
const P=require('../learn-hannah/school/personal-bank.js');
const stem=s=>s.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu,'');
const subjects=['science','society'];
test('all lower-semester draft units have valid bank rows, provenance and distinct difficulty levels',()=>{
  const seenId=new Set(),seenStem=new Set();
  for(const subject of subjects)for(const [unit,,term] of S.all(subject)){
    const items=B.units[unit]||[];
    if(term==='b')assert(items.length>=12,unit);
    const difficulties=new Set(),families=new Set();
    for(const q of items){
      assert(!seenId.has(q.id),q.id+' duplicate ID');seenId.add(q.id);
      assert(!seenStem.has(stem(q.q)),q.id+' duplicate stem');seenStem.add(stem(q.q));
      assert(P.valid({...q,subject,term,lesson:unit}),q.id+' invalid personal-bank format');
      assert.equal(q.opts.length,4,q.id+' four options');
      assert(q.sourceEvidence.length&&q.sourceEvidence.every(x=>B.sources[x.source]&&x.locator),q.id+' missing source');
      if(term==='b'){
        assert(q.id.startsWith(unit+'-')&&q.parentPatternId.startsWith(unit+'-'),q.id+' incorrect unit');
        assert(q.q.length>=10&&q.ex.length>=12,q.id+' incomplete stem or explanation');
        assert.equal(q.freq,0,q.id+' unsupported frequency');
        assert(['original-derived','curriculum-derived'].includes(q.kind),q.id);
      }
      difficulties.add(q.level);families.add(q.parentPatternId);
    }
    if(term==='b'){assert.deepEqual([...difficulties].sort(),[1,2,3],unit);assert(families.size>=4,unit);}
  }
});
test('lower draft can generate each practice mode with correct answer keys; no availability flags change',()=>{
  for(const subject of subjects){
    const units=S.all(subject).filter(v=>v[2]==='b');
    assert(units.every(([id])=>!S.ready.includes(id)),'lower draft remains unavailable to live users');
    const pool=units.flatMap(([id])=>B.units[id].map(q=>({...q,lesson:id,family:q.parentPatternId,coverageKey:q.parentPatternId,statKey:subject+'__'+id+'__'+q.parentPatternId,stat:{r:1,w:1}})));
    const byId=new Map(pool.map(q=>[q.id,q]));
    for(const mode of Object.keys(A.MODES)){
      const paper=A.generate(pool,20,()=>.37,mode);
      if(mode==='coverage')assert.equal(paper.covered,paper.totalTypes);else assert.equal(paper.questions.length,20);
      for(const q of paper.questions){const original=byId.get(q.id);assert.equal(q.opts[q.a],original.opts[original.a],q.id);}
      const x=A.snapshot(subject,paper,{0:paper.questions[0].a},0,2400000,5000,'fixture');
      assert.equal(x.correct,1);assert(Object.keys(A.updates(x))[0].startsWith(subject+'__'));
    }
  }
});

