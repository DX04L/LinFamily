const test=require('node:test');
const assert=require('node:assert/strict');
const {firstBank}=require('../learn-hannah/math/js/first-3a-bank.js');
const {midtermBank}=require('../learn-hannah/math/js/midterm-3b-bank.js');
const checks=[
 [firstBank,1,'line-unmarked-tick','3a-u1-line-unmarked-tick',true,q=>{const [,a,b,n,k]=q.q.match(/從 (\d+) 到 (\d+)，等分成 (\d+).*第 (\d+) 格/).map(Number);assert.ok(a>=0&&b<=1e4&&k<n);assert.equal((b-a)%n,0);assert.equal(q.ans,a+(b-a)/n*k);assert.match(q.media,/role="img"/);assert.ok(q.media.includes('>'+a+'<')&&q.media.includes('>'+b+'<'));}],
 [firstBank,3,'visual-ruler-offset','3a-u3-visual-ruler-offset',true,q=>{const [,a,l,b,r]=q.q.match(/在 (\d+) 公分刻度右邊 (\d+) 小格，右端在 (\d+) 公分刻度右邊 (\d+) 小格/).map(Number);assert.ok(r<10&&l<10&&b>a);assert.equal(q.ans,b*10+r-a*10-l);assert.match(q.media,/圖供判讀/);assert.match(q.media,/role="img"/);}],
 [midtermBank,2,'subtract-then-divide','3b-u2-subtract-then-divide',null,q=>{const [,all,used,groups]=q.q.match(/有 (\d+) 張色紙，先用掉 (\d+) 張，再把剩下的平均分給 (\d+) 組/).map(Number);assert.ok(used<all);assert.equal((all-used)%groups,0);assert.equal(q.ans,(all-used)/groups);}],
];
test('三上圖形數線／尺、三下減後再除能獨立重算，各測 5 難度 × 100',()=>{
 for(const [make,unit,suffix,family,media,verify] of checks){
  for(let l=1;l<=5;l++){
   const b=make(unit,l).find(x=>x.key.endsWith('-'+suffix+'-'+l));assert.ok(b,family);
   for(let i=0;i<100;i++){const q=b.build();assert.equal(q.type,'number');assert.equal(q.parentPatternId,family);assert.equal(q.freq,undefined);assert.ok(q.ans>=0&&Number.isInteger(q.ans));
   if(media)assert.match(q.media,/^<svg viewBox=/); verify(q);}
  }
 }
});
test('補題只在三個指定單元各加一個模板，其他單元模板數保持',()=>{
 assert.deepEqual([1,2,3,4].map(x=>firstBank(x,3).length),[13,9,9,12]);
 assert.deepEqual([2,3,4].map(x=>midtermBank(x,3).length),[11,9,10]);
});
