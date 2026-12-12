const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..','learn-hannah','chinese','3gd');
const E=require(path.join(root,'js','chinese-adaptive.js'));
const read=(folder,id)=>JSON.parse(fs.readFileSync(path.join(root,folder,id+'.json'),'utf8'));
const marker=q=>q.curriculumEvidence?.kind==='historical-curriculum-skill-extension';
const byPrompt=q=>q.q.normalize('NFKC').replace(/[\p{P}\p{Z}\p{S}]/gu,'');
const counts={'b-l01':38,'b-l02':49,'b-l03':44,'b-l05':44,'b-l07':47,'b-l08':48,'b-l09':44};

test('seven historical lower lesson banks retain each existing question byte-for-byte in the pool and add distinct level-1 practice',()=>{
  let total=0;
  for(const [id,count] of Object.entries(counts)){
    const L=read('lessons',id), B=read('question-bank',id);
    const legacyBank=Object.fromEntries(Object.entries(L.bank).map(([skill,levels])=>[skill,Object.fromEntries(Object.entries(levels).map(([lv,list])=>[lv,list.filter(q=>!marker(q))]))]));
    const old=E.pool({...L,bank:legacyBank,practiceBank:B}), now=E.pool({...L,practiceBank:B});
    const by=new Map(now.map(q=>[q.id,q]));
    assert.equal(by.size,now.length,id);
    for(const q of old) assert.deepEqual(by.get(q.id),q,id+' existing '+q.id);
    const easy=E.eligible(now,1);
    assert.equal(E.eligible(old,1).length,count,id);
    assert.equal(easy.length,50,id);
    assert.equal(new Set(easy.map(byPrompt)).size,50,id+' distinct prompt');
    const added=now.filter(marker);
    assert.equal(added.length,50-count,id);
    assert.equal(new Set(added.map(q=>q.curriculumEvidence.semanticId)).size,added.length,id);
    assert.equal(new Set(added.map(q=>q.curriculumEvidence.skillTarget)).size,added.length,id);
    assert.equal(now.length,old.length+added.length,id);
    for(const q of added){
      const c=q.curriculumEvidence;
      assert.equal(q.level,1,id);
      assert.equal(q.origin,'supplementary',id);
      assert.equal(q.pairedSource,undefined,id);
      assert.equal(c.year,114,id);
      assert.equal(c.term,'b',id);
      assert.equal(c.url,L.curriculumAudit114.source,id);
      assert.ok(c.vocabularyAnchor.every(w=>[q.q,...q.opts].join(' ').includes(w)),q.id);
      assert.equal(q.opts.length,4,q.id);
      assert.equal(new Set(q.opts).size,4,q.id);
      assert.ok(Number.isInteger(q.a)&&q.a>=0&&q.a<q.opts.length&&q.ex,q.id);
    }
    total+=added.length;
  }
  assert.equal(total,36);
});

test('all seven supplemented lessons still finish all three practice stages',()=>{
  let steps=0;
  for(const id of Object.keys(counts)){
    const now=E.pool({...read('lessons',id),practiceBank:read('question-bank',id)});
    for(const lv of [1,2,3]){
      const state=E.initial(); let rand=727;
      const rng=()=>((rand=(Math.imul(1664525,rand)+1013904223)>>>0)/2**32);
      for(let i=0;i<50;i++){
        const q=E.next(now,state,lv,rng);
        assert.ok(q,id);assert.ok(E.answer(state,lv,q,true),id);assert.ok(E.resolve(state,lv,'next'),id);steps++;
      }
      assert.ok(state.stages[lv].earned,id);
      assert.equal(state.stages[lv].hearts,3,id);
    }
  }
  assert.equal(steps,1050);
});
