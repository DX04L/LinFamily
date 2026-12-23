const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../..');
const {renderSchedule}=require(path.join(root,'shared/schedule/render.cjs'));
const data=require(path.join(root,'temp/family-plan/schedule.json'));
const html=fs.readFileSync(path.join(root,'temp/family-plan/index.html'),'utf8');
test('family plan is reproducible from the pinned shared engine and includes all 16 events',()=>{
 assert.equal(renderSchedule(data),html);
 assert.equal(data.days.reduce((n,d)=>n+d.events.length,0),16);
 assert.equal(data.days.length,4);
});
test('all five person selections match source counts; shared pending row remains visible',()=>{
 const rowsByDay=data.days.map(d=>{
  const rows=d.events.map(e=>({dataset:{person:e.person},hasAttribute:k=>k==='data-common'&&!!data.people.find(p=>p.id===e.person).common}));
  const empty={};return {rows,empty,querySelectorAll:()=>rows,querySelector:s=>s==='.empty'?empty:rows.find(r=>r.hasAttribute('data-common'))};
 });
 const buttons=[{id:null,label:'全部'},...data.people.filter(p=>!p.common)].map(p=>({
  dataset:{person:p.id},textContent:p.label,hasAttribute:k=>k==='data-all'&&p.id===null,
  setAttribute(k,v){this.pressed=v},addEventListener(k,v){this.click=v}
 }));
 const summary={};let printed=false;
 const print={addEventListener(k,v){this.click=v}};
 vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],{document:{querySelectorAll:s=>s==='#filters button'?buttons:rowsByDay,getElementById:id=>id==='summary'?summary:print},window:{print:()=>printed=true}});
 for (const b of buttons) {
  b.click();const all=b.hasAttribute('data-all');let count=0;
  for(const d of rowsByDay){
   let n=0;for(const r of d.rows){const match=all||r.dataset.person===b.dataset.person;assert.equal(r.hidden,!match&&!r.hasAttribute('data-common'));if(match)n++}
   assert.equal(d.empty.hidden,n>0);count+=n;
  }
  assert.equal(summary.textContent,b.textContent+' · '+count+' 項安排'+(all?'':'（另列共同待確認事項）'));
  assert.equal(buttons.filter(x=>x.pressed==='true').length,1);
  assert.equal(b.pressed,'true');
 }
 print.click();assert.equal(printed,true);
});
