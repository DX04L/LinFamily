const test=require('node:test');
const assert=require('node:assert/strict');
const {finalBank,FINAL_UNITS}=require('../learn-hannah/math/js/final-3b-bank.js');
const ids={6:['compass-transfer','compass-fixed-center'],8:['timetable-fastest-trip'],9:['cross-table-row-total','make-frequency-table']};
const minutes=t=>{const [h,m]=t.split(':').map(Number);return h*60+m;};
const variants={};
function measure(label,variant){
 const q=variant.q;
 if(label==='compass-transfer'){
  const span=+q.match(/跨 (\d+) 公分/)[1],steps=+q.match(/移動 (\d+) 次/)[1];
  assert.equal(variant.ans,span*steps);
 } else if(label==='compass-fixed-center'){
  const d=+q.match(/直徑 (\d+) 公分/)[1],chosen=variant.opts[variant.a], r=+chosen.match(/張開 (\d+) 公分/)[1];
  assert.equal(d,2*r);assert.match(chosen,/尖腳固定在圓心/);
 } else if(label==='timetable-fastest-trip'){
  const gate=minutes(q.match(/你 (\d{2}:\d{2})/)[1]);
  const rows=[...q.matchAll(/([甲乙丙]) (\d{2}:\d{2}) 出發、(\d{2}:\d{2}) 抵達/g)].map(([,n,a,b])=>[n,minutes(a),minutes(b)]);
  assert.equal(rows.length,3);for(const [,start,end] of rows)assert.ok(end>start);
  const picks=rows.filter(x=>x[1]>=gate).map(([n,a,b])=>[n,b-a]).sort((a,b)=>a[1]-b[1]);
  assert.equal(picks.length,2);assert.ok(picks[0][1]<picks[1][1]);assert.equal(variant.opts[variant.a],picks[0][0]);
  (variants[label]??=new Set()).add(picks[0][0]);
  assert.match(variant.media,/<caption>校園接駁車時刻表<\/caption>/);
 } else if(label==='cross-table-row-total'){
  const [,s,t]=q.match(/故事書 (\d+) 本、科普書 □ 本，合計 (\d+) 本/);
  assert.equal(variant.ans,+t-+s);
  assert.match(variant.media,/<th scope="row"[^>]*>甲班/);assert.match(variant.media,/<td[^>]*>□<\/td>/);
 } else if(label==='make-frequency-table'){
  const [,entries,key]=q.match(/依序記錄：([^。]+)。.*「([^」]+)」/);
  assert.equal(variant.ans,entries.split('、').filter(v=>v===key).length);
  assert.match(variant.media,/<caption>最想參加的活動<\/caption>/);
 }
}
test('三下圓、時間、統計新增五種穩定命題，五難度可反覆獨立驗算',()=>{
 for(const [raw,names] of Object.entries(ids)){
  const unit=+raw;
  for(let level=1;level<=5;level++){
   const bank=finalBank(unit,level);
   assert.equal(new Set(bank.map(x=>x.key)).size,bank.length);
   for(const name of names){
    const handle=bank.find(b=>b.key==='3b-'+unit+'-'+name+'-'+level);
    assert.ok(handle,name);
    const prompts=new Set();
    for(let i=0;i<100;i++){
     const q=handle.build();assert.equal(q.parentPatternId,'3b-u'+unit+'-'+name);
     assert.equal(q.sourceStatus,/^(compass-transfer|timetable-fastest-trip)$/.test(name)?'source-form-derived':'curriculum-supplement');
     assert.equal(q.freq,undefined);
     if(q.type==='choice'){assert.ok(q.opts.length>=3);assert.equal(new Set(q.opts).size,q.opts.length);}
     else assert.ok(Number.isInteger(q.ans)&&q.ans>=1);
     measure(name,q);prompts.add(q.q);
    }
    assert.ok(prompts.size>1,name+' uses one prompt');
   }
  }
 }
 assert.deepEqual([...variants['timetable-fastest-trip']].sort(),['丙','乙','甲'].sort());
});
test('三下 U5–9 順序與路徑，以及 U8 增加鐘面後的新舊模板數保持',()=>{
 assert.deepEqual(Object.values(FINAL_UNITS).map(x=>[x.id,x.slug]),[[35,'b-decimal'],[36,'b-circle'],[37,'b-multiply-divide'],[38,'b-time'],[39,'b-statistics']]);
 assert.deepEqual([5,6,7,8,9].map(u=>finalBank(u,2).length),[10,9,6,10,10]);
 for(const u of [5,6,7,8,9]) assert.ok(finalBank(u,2).every(b=>['choice','number'].includes(b.build().type)));
});
