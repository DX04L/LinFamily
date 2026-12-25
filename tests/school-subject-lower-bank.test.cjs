const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../learn-hannah/school/subject-catalog.js');
const B=require('../learn-hannah/school/subject-bank.json');
const A=require('../learn-hannah/school/exam-engine.js');
const P=require('../learn-hannah/school/personal-bank.js');
const stem=s=>s.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu,'');
const subjects=['science','society'];
const crypto=require('node:crypto');
const originalUpper={
  "sci-a-u3": [
    22,
    "c68541dcea6724cd163ce20114cfe2b8d452f71b8f28dbdf59a7560e35d8fd89"
  ],
  "sci-a-u4": [
    22,
    "3e8ee8fb707a19055ff811513a6e09b4c1a07566925aa80629225822a1ce5c5c"
  ],
  "soc-a-u3": [
    20,
    "1f22712bf4bcc0dfc6029a510f6fe95aef7cfccad4e37cc3dd374b0b0e8e0322"
  ],
  "soc-a-u4": [
    20,
    "eb8a63702398754f9b7126af49a3c0349c5a67febecb407500cb401cb60e7844"
  ],
  "sci-a-u1": [
    16,
    "19809d30347a9f3cb092fc38c675dc7a36992be6c5956013fc242ce60d6fd2e5"
  ],
  "sci-a-u2": [
    16,
    "b9aacc3d7816d3845a374abf4e8774da582a7fe0404f1b4db5755fab98b91970"
  ],
  "soc-a-u1": [
    16,
    "4f5f170b827bbfb55f7fe018cb01a578768820de341e171fb527206e10b73ebc"
  ],
  "soc-a-u2": [
    16,
    "d51af835831fc0f8f3690b67af0269f3af84c932ad241c7640d341c557f8f967"
  ],
  "soc-a-project": [
    8,
    "7d590f2b517f55d82547ef54ba82108fadace8b7c67582fac51b2391cac3a079"
  ]
};
const totals={science:{a:132,b:94},society:{a:150,b:149}};
const added={science:{a:56,b:46},society:{a:70,b:65}};
// 2026-12-18: one verified Kaohsiung Yong'an-derived item each in soc-a-u1/u4 (#255),
// then curriculum-derived easy/hard items appended to every upper-semester unit.
// 2026-12-17: nine soc-a-u3 class-autonomy items from the U3 mid-term paper review (班會流程、選舉程序、會議角色、附議、臨時動議).
// 2026-12-25: 24 final-exam items (IDs containing -fin1225-) for U3/U4 from the final-paper review.
// 2026-12-25: 34 lower-semester science items (IDs containing -lowsci1225-) from one mid-term and one final paper.
// 2026-12-25: 51 lower-semester society items (IDs containing -low1225-) from the mid-term and final paper review.
// 2026-12-25: 44 mid-term items (IDs containing -mid1225-) for U1/U2 from the upper-semester mid-term paper review.
const laterAdded={'sci-a-u1':16,'sci-a-u2':9,'sci-a-u3':9,'sci-a-u4':10,'soc-a-u1':19,'soc-a-u2':13,'soc-a-u3':15,'soc-a-u4':12,'soc-a-project':1,'soc-b-u1':9,'soc-b-u2':7,'soc-b-u3':9,'soc-b-u4':10,'soc-b-u5':8,'soc-b-u6':8,'sci-b-u1':8,'sci-b-u2':7,'sci-b-u3':8,'sci-b-u4':11};
const groupCounts={science:{a:42,b:23},society:{a:37,b:43}};
// 「遵守規範、善盡責任」 is in all 12 reviewed finals and in the unit plan, but had no family.
const laterFamilies=new Set(['soc-a-u4-school-responsibility',
  // Tested in the upper-semester mid-term papers but missing from U1.
  'sci-a-u1-leaf-function','soc-a-u1-family-protect','soc-a-u1-family-money',
  // Tested in the lower-semester papers but missing from the original 98 items.
  'soc-b-u1-address-levels','soc-b-u1-public-office','soc-b-u1-civic-participation','soc-b-u2-cultural-diversity',
  'soc-b-u3-payment-tools','soc-b-u3-purchase-channel','soc-b-u3-advertising','soc-b-u4-eco-labels','soc-b-u4-caring-purchase',
  'soc-b-u5-naming-types','soc-b-u5-explore-steps','soc-b-u6-legend','soc-b-u6-pioneer-effort','soc-b-u6-reuse-space',
  'sci-b-u1-edible-part','sci-b-u1-sowing-care','sci-b-u2-vapor-visible','sci-b-u3-cloud-rain',
  'sci-b-u4-reproduction','sci-b-u4-adaptation','sci-b-u4-animal-inventions']);
const beforeFinalBatch='798e67f1f48c9330ea201bd90c066a49b99e8fd783d9ca04cbf7596b2e2deeb7';
test('all four grade-three groups have exact totals, preserved originals, and valid candidate items',()=>{
  const seenId=new Set(),seenStem=new Set();
  const counts={science:{a:0,b:0},society:{a:0,b:0}},expanded={science:{a:0,b:0},society:{a:0,b:0}},familyCounts={science:{a:0,b:0},society:{a:0,b:0}};
  for(const subject of subjects)for(const [unit,,term] of S.all(subject)){
    const items=B.units[unit]||[];
    const oldCount=term==='a'?originalUpper[unit][0]:12;
    const extra=(subject==='science'?3:2)+(laterAdded[unit]||0);
    assert.equal(items.length,oldCount+extra,unit);
    if(term==='a')assert.equal(crypto.createHash('sha256').update(JSON.stringify(items.slice(0,oldCount))).digest('hex'),originalUpper[unit][1],unit+' prior rows changed');
    counts[subject][term]+=items.length;expanded[subject][term]+=items.length-oldCount;
    const difficulties=new Set(),families=new Set();
    for(const [index,q] of items.entries()){
      assert(!seenId.has(q.id),q.id+' duplicate ID');seenId.add(q.id);
      assert(!seenStem.has(stem(q.q)),q.id+' duplicate stem');seenStem.add(stem(q.q));
      assert(P.valid({...q,subject,term,lesson:unit}),q.id+' invalid personal-bank format');
      assert.equal(q.opts.length,4,q.id+' four options');
      assert(q.sourceEvidence.length&&q.sourceEvidence.every(x=>B.sources[x.source]&&x.locator),q.id+' missing source');
      if(term==='b'||index>=oldCount){
        assert(q.id.startsWith(unit+'-')&&q.parentPatternId.startsWith(unit+'-'),q.id+' incorrect unit');
        assert(q.q.length>=10&&q.ex.length>=12,q.id+' incomplete stem or explanation');
        assert.equal(q.freq,0,q.id+' unsupported frequency');
        assert(['original-derived','curriculum-derived'].includes(q.kind),q.id);
      }
      if(index>=oldCount&&!laterFamilies.has(q.parentPatternId))assert(items.slice(0,oldCount).some(old=>old.parentPatternId===q.parentPatternId),q.id+' unexpected new family');
      difficulties.add(q.level);families.add(q.parentPatternId);
    }
    assert.deepEqual([...difficulties].sort(),[1,2,3],unit);
    familyCounts[subject][term]+=families.size;
  }
  assert.deepEqual(counts,totals);assert.deepEqual(expanded,added);assert.deepEqual(familyCounts,groupCounts);
});
test('each group generates every practice mode and retains original availability',()=>{
  for(const subject of subjects)for(const term of ['a','b']){
    const units=S.all(subject).filter(v=>v[2]===term);
    assert(units.every(([id])=>S.ready.includes(id)),subject+' '+term+' official units are incomplete');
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
test('2026-12-25 final batch leaves every earlier row unchanged and fills easy and hard gaps',()=>{
  const isNew=q=>q.id.includes('-fin1225-'),isLower=q=>/-(low(sci)?|mid)1225-/.test(q.id);
  const earlier=Object.fromEntries(Object.entries(B.units).map(([id,items])=>[id,items.filter(q=>!isNew(q)&&!isLower(q))]));
  assert.equal(crypto.createHash('sha256').update(JSON.stringify(earlier)).digest('hex'),beforeFinalBatch);
  const batch=Object.values(B.units).flat().filter(isNew);
  assert.equal(batch.length,24);
  assert.deepEqual([...new Set(batch.map(q=>q.a))].sort(),[0,1,2,3]);
  for(const q of batch)assert.equal(new Set(q.opts.map(stem)).size,4,q.id+' duplicate option');
  for(const subject of subjects){
    const pool=[`${subject.slice(0,3)}-a-u3`,`${subject.slice(0,3)}-a-u4`].flatMap(id=>B.units[id]);
    for(const level of [1,3])assert(pool.filter(q=>q.level===level).length>=10,subject+' level '+level);
  }
});
for(const [subject,tag,size] of [['society','-low1225-',51],['science','-lowsci1225-',34]])test(`2026-12-25 lower-semester ${subject} batch covers each unit without answer-length or position clues`,()=>{
  const batch=Object.values(B.units).flat().filter(q=>q.id.includes(tag));
  assert.equal(batch.length,size);
  const position=[0,0,0,0];let longest=0,shortest=0;
  for(const q of batch){
    position[q.a]++;
    assert.equal(new Set(q.opts.map(stem)).size,4,q.id+' duplicate option');
    assert(q.sourceEvidence.every(x=>B.sources[x.source].term==='b'),q.id+' upper-semester source');
    const rest=q.opts.filter((_,i)=>i!==q.a).map(x=>x.length),n=q.opts[q.a].length;
    if(rest.every(x=>x<n))longest++;if(rest.every(x=>x>n))shortest++;
  }
  assert(position.every(n=>n>=size*.2),'answer positions '+position);
  assert(longest<=size/3&&shortest<=size/3,`correct option longest ${longest}, shortest ${shortest}`);
  for(const [unit] of S.all(subject).filter(v=>v[2]==='b'&&v[0]!=='soc-b-project')){
    const items=B.units[unit];
    assert(items.length>=20,unit);
    for(const level of [1,2,3])assert(items.filter(q=>q.level===level).length>=5,unit+' level '+level);
  }
});
test('2026-12-25 upper mid-term batch gives U1 and U2 enough easy and hard items without position or length clues',()=>{
  const batch=Object.values(B.units).flat().filter(q=>q.id.includes('-mid1225-'));
  assert.equal(batch.length,44);
  const position=[0,0,0,0];let longest=0,shortest=0;
  for(const q of batch){
    position[q.a]++;
    assert.equal(new Set(q.opts.map(stem)).size,4,q.id+' duplicate option');
    assert(q.sourceEvidence.every(x=>B.sources[x.source].term==='a'&&B.sources[x.source].exam==='mid'),q.id+' source is not an upper mid-term paper');
    const rest=q.opts.filter((_,i)=>i!==q.a).map(x=>x.length),n=q.opts[q.a].length;
    if(rest.every(x=>x<n))longest++;if(rest.every(x=>x>n))shortest++;
  }
  assert(position.every(n=>n>=9),'answer positions '+position);
  assert(longest<=14&&shortest<=14,`correct option longest ${longest}, shortest ${shortest}`);
  for(const unit of ['sci-a-u1','sci-a-u2','soc-a-u1','soc-a-u2'])for(const level of [1,2,3])
    assert(B.units[unit].filter(q=>q.level===level).length>=5,unit+' level '+level);
});
