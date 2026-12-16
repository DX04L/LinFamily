const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../js/memory.js');
const expected='萬民哪，你們都要聽！ 地和其上所有的，也都要側耳而聽！ 主耶和華從他的聖殿 要見證你們的不是。 看哪，耶和華出了他的居所， 降臨步行地的高處。 眾山在他以下必消化， 諸谷必崩裂， 如蠟化在火中， 如水沖下山坡。';
test('exact text, all verses and 10 chunks',()=>{assert.equal(M.normalize(M.full),M.normalize(expected));assert.deepEqual(M.verses.map(v=>v.n),[2,3,4]);assert.equal(M.chunks.length,10);assert.equal(M.compare(M.full,expected).exact,true);});
test('ignore punctuation and verse numbers but catch missing, swapped and extra characters',()=>{
  assert(M.equal(M.full,'[2]'+M.full.replace('看哪','[3]看哪').replace('眾山','[4]眾山')));
  const missing=M.compare(M.full,M.full.replace('側耳','側'));assert.equal(missing.errors,1);assert.deepEqual(M.weakCards(missing),[1]);
  const swapped=M.compare(M.full,M.full.replace('主耶和華','耶和華主'));assert.equal(swapped.exact,false);
  const extra=M.compare(M.full,M.full+'多');assert.equal(extra.errors,1);assert.equal(extra.parts.at(-1).type,'extra');
  assert.equal(M.compare(M.full,'').errors,M.normalize(M.full).length);
  const typo=M.compare(M.full,M.full.replace('居所','地方'));assert.equal(typo.errors,2);assert.deepEqual(M.weakCards(typo),[4]);
});
test('assisted and wrong recall are not mastered; nonconsecutive practice',()=>{
  const stats=M.blankStats();M.scoreCard(stats,0,{correct:true,hint:true},1);assert.equal(stats[0].streak,0);
  M.scoreCard(stats,0,{correct:true,hint:false},2);assert.equal(stats[0].streak,1);
  M.scoreCard(stats,0,{correct:false,hint:false},3);assert.equal(stats[0].streak,0);
  for(let i=0;i<100;i++)assert.notEqual(M.pickCard(stats,0,4).id,0);
});
test('spaced reviews: early repetition cannot skip due times, wrong resets',()=>{
  const t=10000000,a=M.updateReview({},true,t);assert.equal(a.due,t+600000);
  const early=M.updateReview(a,true,t+10000);assert.deepEqual(early,a);
  const b=M.updateReview(a,true,a.due);assert.equal(b.due,a.due+86400000);
  const c=M.updateReview(b,false,b.due);assert.equal(c.due,b.due+120000);assert.equal(c.level,0);
});
