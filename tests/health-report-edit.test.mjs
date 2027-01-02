import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceFlag,cleanReport,followUps,putEvent,STATUS} from '../vital-x/js/reports.js';
import {applyReportEdits,applyEventEdits,updateResult} from '../vital-x/js/report-edit-model.js';
import {reportEditor} from '../vital-x/js/report-edit.js';
const date='2026-12-20',now='2027-01-01',file={key:'f-12345678-1234-1234-1234-123456789012',parts:1,size:100,mime:'image/jpeg',name:'原始.jpg'};
const report=(id='r-a',d=date)=>cleanReport({id,date:d,clinic:'A',items:[{key:'ldl',name:'LDL',value:150,unit:'mg/dL',ref:'0-130',flag:''},{key:'hdl',name:'HDL',value:60,unit:'mg/dL',ref:'>=40'}],findings:[{id:'f-a',title:'追蹤',status:'open'}],file},id);
const clone=structuredClone;
test('numeric reference intervals, strict inequality, unknown ranges',()=>{
 assert.equal(referenceFlag(150,'0–130'),'H');assert.equal(referenceFlag(39,'≥40'),'L');assert.equal(referenceFlag(40,'>=40'),'');
 assert.equal(referenceFlag(130,'<130'),'H');assert.equal(referenceFlag(130,'≤130'),'');assert.equal(referenceFlag(0.2,'0.1~0.3'),'');assert.equal(referenceFlag(150,'<130 mg/dL','mg/dL'),'H');
 assert.equal(referenceFlag(150,'男 <130 女 <140'),null);assert.equal(referenceFlag(150,'—'),null);assert.equal(referenceFlag(null,'0-130'),null);
});
test('clean report uses reference flag, preserves corrected name and canonical key',()=>{
 const r=report();assert.equal(r.items[0].flag,'H');updateResult(r.items[0],'name','低密度膽固醇');assert.equal(cleanReport(r,r.id).items[0].name,'低密度膽固醇');
 updateResult(r.items[0],'result','120');assert.equal(r.items[0].flag,'');updateResult(r.items[0],'ref','');assert.equal(r.items[0].flag,'');
});
test('corrected date and data preserve stable ID and immutable original, repair matching mirrors only',()=>{
 const r=report(),base={'r-a':r},draft=clone(base),data={checkups:clone(base),days:{[date]:{values:{ldl:150,hdl:77}}}};
 draft['r-a'].date='2026/12/21';draft['r-a'].file={...file,name:'do not change'};updateResult(draft['r-a'].items[0],'result','110');
 applyReportEdits(data,base,draft,new Set(),now);
 assert.equal(data.checkups['r-a'].date,'2026-12-21');assert.equal(data.checkups['r-a'].id,'r-a');assert.deepEqual(data.checkups['r-a'].file,file);
 assert.equal(data.days[date].values.ldl,undefined);assert.equal(data.days[date].values.hdl,77);assert.equal(data.days['2026-12-21'].values.ldl,110);
});
test('invalid or duplicate date and concurrent edits reject without mutating',()=>{
 const a=report(),b=report('r-b','2026-12-21'),base={'r-a':a,'r-b':b},draft=clone(base),data={checkups:clone(base),days:{}};
 draft['r-a'].date='2026-12-21';assert.throws(()=>applyReportEdits(data,base,draft,new Set(),now),/同一天/);assert.deepEqual(data.checkups,base);
 draft['r-a'].date='2026-02-31';assert.throws(()=>applyReportEdits(data,base,draft,new Set(),now),/日期/);
 draft['r-a'].date='2026-12-22';data.checkups['r-a'].clinic='concurrent';assert.throws(()=>applyReportEdits(data,base,draft,new Set(),now),/其他裝置/);
});
test('confirmed report deletion returns only original pointer and preserves other report and daily values',()=>{
 const a=report(),b=report('r-b','2026-12-21'),base={'r-a':a,'r-b':b},data={checkups:clone(base),days:{[date]:{values:{ldl:150}}}};
 const files=applyReportEdits(data,base,clone(base),new Set(['r-a']),now);assert.deepEqual(files,[file]);assert.equal(data.checkups['r-a'],undefined);assert.ok(data.checkups['r-b']);assert.equal(data.days[date].values.ldl,150);
});
test('long observation remains active, done hides from pending, update records remain',()=>{
 const r=report(),data={checkups:{[r.id]:r},events:[]};
 const e={id:'e-a',date:'2026-12-20',kind:'visit',title:'有回診',note:'',added:date,report:r.id,finding:'f-a'};
 Object.assign(data,putEvent(data,e,'observe'));assert.equal(STATUS.observe,'長期觀察');assert.equal(followUps(data.checkups).filter(f=>f.status!=='done').length,1);
 Object.assign(data,putEvent(data,{...e,title:'完成'},'done'));assert.equal(followUps(data.checkups).filter(f=>f.status!=='done').length,0);assert.equal(data.events[0].title,'完成');
 const base=clone(data.events),draft=clone(base);draft[0].title='修改紀錄';applyEventEdits(data,base,draft,new Set(),now);assert.equal(data.events[0].title,'修改紀錄');
 applyEventEdits(data,clone(data.events),clone(data.events),new Set(['e-a']),now);assert.equal(data.events.length,0);assert.equal(data.checkups[r.id].findings[0].status,'done');
});
test('editable comparison and list, discard navigation, no deletion before confirmation',async()=>{
 const oldDoc=globalThis.document,oldWin=globalThis.window;let input,choices=[],removedFiles=[];
 globalThis.window={addEventListener(){}};
 globalThis.document={addEventListener(k,fn){if(k==='input')input=fn;},querySelectorAll:()=>[],body:{append(){}},createElement(){
  const listeners={};return {addEventListener(k,fn){listeners[k]=fn;},showModal(){queueMicrotask(()=>listeners.click({target:{closest:()=>({dataset:{choice:choices.shift()}})}}));},close(){},remove(){}};
 }};
 const a=report(),app={data:{checkups:{[a.id]:a},days:{},events:[]},mode:'cloud'};
 const ctx={app,commit:async fn=>fn(app.data),toast(){},explain:e=>e.message,cloud:{removeFile:async f=>removedFiles.push(f)}};
 try{
  const edit=reportEditor(ctx,()=>{});await edit.run('begin','compare');
  assert.match(edit.compareTable(),/report-inline/);assert.match(edit.compareTable(),/report-compare-mobile/);
  input({target:{dataset:{reField:'result',reReport:a.id,reKey:'ldl',reFinding:'',reEvent:''},value:'100'}});
  assert.equal(edit.dirty(),true);choices.push('stay');assert.equal(await edit.confirmLeave(),false);assert.equal(app.data.checkups[a.id].items[0].value,150);
  choices.push('discard');assert.equal(await edit.confirmLeave(),true);assert.equal(app.data.checkups[a.id].items[0].value,150);
  await edit.run('begin','list');await edit.run('mark',a.id);assert.ok(app.data.checkups[a.id]);choices.push('stay');assert.equal(await edit.run('save'),false);assert.ok(app.data.checkups[a.id]);
  choices.push('yes');assert.equal(await edit.run('save'),true);assert.equal(app.data.checkups[a.id],undefined);assert.equal(removedFiles.length,1);
 }finally{globalThis.document=oldDoc;globalThis.window=oldWin;}
});
