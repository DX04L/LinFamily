import test from 'node:test';
import assert from 'node:assert/strict';
import {addWeight, measurementSettings, pressurePoints, removeWeights, sameScaleWeight, setMeasurementValues, weightDay, weightRows} from '../vital-x/js/measurements.js';
import {week722} from '../vital-x/js/bp.js';
import {history} from '../vital-x/js/model.js';
import {complete} from '../vital-x/js/schema.js';
import {split, join, changes} from '../vital-x/js/cloud.js';
import {lineChart, drawChart} from '../vital-x/js/charts.js';
import {series} from '../vital-x/js/workspace.js';
const bp = (id,date,time,pulse = 70) => ({id, date, time, sys: 120, dia: 80, pulse});
const rows = [bp('a','2026-12-01','07:00'),bp('b','2026-12-01','07:10'),bp('c','2026-12-01','14:00'),
  bp('d','2026-12-01','19:00'),bp('e','2026-12-01','21:00'),bp('f','2026-12-02','14:00',null),
  bp('g','2026-12-03','06:00'),bp('h','2026-12-03','06:10'),bp('i','2026-12-04','18:00'),bp('j','2026-12-04','19:00'),
  bp('k','2026-12-05','12:00'),bp('l','2026-12-05','16:59')];
const ids = rows => rows.map(r => r.id);
test('BP: first morning, last evening, skipped missing periods and one reading shared by both filters', () => {
  assert.deepEqual(ids(pressurePoints(rows)), ['a','e','f','g','j']);
  assert.deepEqual(ids(pressurePoints(rows, {}, 'morning')), ['a','f','g']);
  assert.deepEqual(ids(pressurePoints(rows, {}, 'evening')), ['e','f','j']);
  assert.deepEqual(ids(pressurePoints([...rows].reverse(), {bp:{morning:'last',evening:'first'}})), ['b','d','f','h','i']);
  assert.equal(rows.length,12);
  assert.equal(pressurePoints(rows).find(r=>r.id==='f').pulse,null);
});
test('settings validate periods and keep 722 independent', () => {
  assert.equal(measurementSettings({bp:{morningEnd:'18:00',eveningStart:'09:00'}}).bp.morningEnd,'12:00');
  assert.equal(measurementSettings({weight:{method:'unrecognized'}}).weight.method,'morning-first');
  const days = {'2026-12-01': {bp: rows.slice(0,5)}};
  const before = week722(days, '2026-12-01');
  pressurePoints(rows,{bp:{morningEnd:'09:00',eveningStart:'20:00'}});
  assert.deepEqual(week722(days,'2026-12-01'),before);
});
test('weight preserves legacy value, timed raw measurements and independently editable daily modes', () => {
  const d = {values:{weight:80, height:170}};
  assert.deepEqual(weightRows(d), [{id:'legacy',kg:80,time:null,src:'legacy'}]);
  addWeight(d,79,'08:00','manual',undefined,'a');
  addWeight(d,81,'20:00','manual',undefined,'b');
  addWeight(d,78,'09:00','manual',undefined,'c');
  assert.deepEqual(weightDay(d), {value:79,ids:['a']});
  assert.deepEqual(weightDay(d,{weight:{method:'average'}}),{value:79.5,ids:['legacy','a','c','b']});
  assert.equal(weightDay(d,{weight:{method:'last'}}).value,81);
  assert.equal(weightDay(d,{weight:{method:'first'}}).value,80);
  assert.equal(weightDay(d,{weight:{morningEnd:'07:00'}}).value,79.5);
  assert.equal(d.values.height,170);
  assert.equal(weightRows(d).length,4);
});
test('weight with no morning reading averages raw data, duplicate BLE packets do not add rows', () => {
  const d = {};
  assert.equal(addWeight(d,80,'13:00:00','ble',null,'a'),true);
  assert.equal(addWeight(d,80,'13:02:00','ble',null,'b'),false);
  assert.equal(addWeight(d,81,'18:00:00','ble',null,'c'),true);
  assert.equal(weightDay(d).value,80.5);
  assert.equal(sameScaleWeight({kg:80,time:null},{kg:80,time:'13:00:00'}),false);
  assert.equal(addWeight(d,80,'13:00:00','manual',null,'m'),true);
  assert.equal(weightRows(d).length,3);
});
test('manual profile update appends weight and changes only specified other values', () => {
  const d = {values:{weight:80,height:170}};
  setMeasurementValues(d,{weight:82,target:75},null,'06:30:00','a');
  assert.equal(weightRows(d).length,2);
  assert.equal(d.values.target,75); assert.equal(d.values.height,170);
  assert.equal(d.values.weight,82);
});
test('batch deletion recomputes representative and does not resurrect legacy values', () => {
  const d = {values:{weight:80,target:75}};
  addWeight(d,79,'07:00:00','manual',null,'a'); addWeight(d,81,'20:00:00','manual',null,'b');
  removeWeights(d,new Set(['a','legacy']),null);
  assert.equal(weightDay(d).value,81);
  removeWeights(d,new Set(['b']),null);
  assert.equal(weightDay(d).value,null); assert.equal(d.values.weight,undefined); assert.equal(d.values.target,75);
  assert.deepEqual(weightRows(d),[]);
});
test('settings sync and change only main; history and assistant chart derive weight from raw', () => {
  const date = '2026-12-01', d={coach:{},days:{[date]:{}}};
  addWeight(d.days[date],80,'07:00:00','manual',null,'a'); addWeight(d.days[date],82,'20:00:00','manual',null,'b');
  const before = complete(d);
  const after = {...before,measurements:measurementSettings({weight:{method:'average'}})};
  assert.deepEqual(Object.keys(changes(before,after)),['main']);
  const synced = complete(join(split(after)));
  assert.equal(history(synced,date).profile.weight,81);
  assert.equal(series(synced,'weight',date)[0].v,81);
  assert.equal(weightRows(synced.days[date]).length,2);
});
test('one reading can render safely on phone and desktop', () => {
  const series = [{name:'心跳',points:[{x:0,label:'12/01 07:00',v:70}]}];
  assert.match(lineChart(series,{single:true}),/vx-chart/);
  for(const width of [300,990]) {const c=drawChart({series,even:true},width); assert.equal(c.slots.length,1); assert.doesNotMatch(c.svg,/NaN|Infinity/);}
});

test('actual BP and weight page handlers render filters, settings, notes, single delete and weight batch delete without touching other readings', async () => {
  const {clinic} = await import('../vital-x/js/clinic.js');
  const {weight} = await import('../vital-x/js/weight.js');
  const page = {innerHTML:'', querySelector:()=>null}, inputs={}, listeners=[];
  const previous = globalThis.document, previousWindow = globalThis.window, changes = [];
  globalThis.window ??= {addEventListener(){}};
  globalThis.document = {getElementById:id=>id==='page'?page:inputs[id], addEventListener:(event,fn)=>{if(event==='input')listeners.push(fn);if(event==='change')changes.push(fn)}, title:''};
  try {
    const date = '2026-12-01';
    const app = {date,mode:'temp',data:complete({coach:{},days:{[date]:{bp:rows.slice(0,5),values:{target:75}}}})};
    addWeight(app.data.days[date],80,'07:00:00','manual',null,'w1');
    addWeight(app.data.days[date],82,'20:00:00','manual',null,'w2');
    let panel = '', toast = '';
    const ctx = {app, commit:async fn=>fn(app.data,app.data.days[date]), show:(_,html,buttons)=>panel=html+buttons, close:()=>panel='', toast:msg=>toast=msg};
    const cl=clinic(ctx), wt=weight(ctx);
    const dots=()=>[...page.innerHTML.matchAll(/class="measure-dot used"/g)].length;
    const pick=(prefix,id)=>listeners.forEach(fn=>fn({target:{dataset:{measureDelete:prefix},checked:true,value:date+'_'+id}}));
    cl.draw('bp'); assert.equal(dots(),2);
    assert.match(page.innerHTML,/data-act="cl-settings"/); assert.match(page.innerHTML,/心跳趨勢/);
    await cl.run('cl-filter','morning'); assert.equal(dots(),1);
    await cl.run('cl-filter','evening'); assert.equal(dots(),1);
    await cl.run('cl-settings'); assert.match(panel,/ms-morning/);
    Object.assign(inputs,{'ms-morning':{value:'12:00'},'ms-evening':{value:'17:00'},'ms-first':{value:'first'},'ms-last':{value:'first'}});
    await cl.run('cl-settings-save'); assert.equal(app.data.measurements.bp.evening,'first'); assert.equal(panel,'');
    assert.match(page.innerHTML,/data-act="cl-note-start"/); assert.doesNotMatch(page.innerHTML,/trash|data-act="cl-delete-start"/);
    await cl.run('cl-note-start');
    assert.equal([...page.innerHTML.matchAll(/data-bp-note="/g)].length,5); assert.equal([...page.innerHTML.matchAll(/data-act="cl-record-delete"/g)].length,5);
    const note=(id,value)=>changes.forEach(fn=>fn({target:{dataset:{bpNote:date+'_'+id},value}}));
    note('a','  飯後 量  '); await new Promise(r=>setTimeout(r,0));
    assert.equal(app.data.days[date].bp.find(x=>x.id==='a').note,'飯後 量');
    assert.match(page.innerHTML,/value="飯後 量"/);
    note('a',''); await new Promise(r=>setTimeout(r,0));
    assert.equal('note' in app.data.days[date].bp.find(x=>x.id==='a'),false);
    note('c','x'.repeat(200)); await new Promise(r=>setTimeout(r,0));
    assert.equal(app.data.days[date].bp.find(x=>x.id==='c').note.length,80);
    const flag=(id,checked)=>changes.forEach(fn=>fn({target:{dataset:{bpImportant:date+'_'+id},checked}}));
    assert.equal([...page.innerHTML.matchAll(/data-bp-important="/g)].length,5);
    flag('d',true); await new Promise(r=>setTimeout(r,0)); assert.equal(app.data.days[date].bp.find(x=>x.id==='d').important,true);
    flag('d',false); await new Promise(r=>setTimeout(r,0)); assert.equal('important' in app.data.days[date].bp.find(x=>x.id==='d'),false);
    flag('e',true); await new Promise(r=>setTimeout(r,0));
    const x={classList:{add(){}}};
    await cl.run('cl-record-delete',date+'_b',x); assert.equal(app.data.days[date].bp.length,5); assert.match(toast,/再按一次/);
    await cl.run('cl-record-delete',date+'_b',x); assert.deepEqual(app.data.days[date].bp.map(x=>x.id),['a','c','d','e']);
    assert.match(toast,/已刪除/);
    await cl.run('cl-note-done'); assert.doesNotMatch(page.innerHTML,/data-bp-note=/); assert.match(page.innerHTML,/bp-note-text">x{80}</);
    cl.leave(); wt.draw(); assert.equal(dots(),1);
    await wt.run('wt-settings'); assert.match(panel,/ms-method/);
    Object.assign(inputs,{'ms-method':{value:'average'}});
    await wt.run('wt-settings-save'); wt.draw(); assert.equal(dots(),2);
    assert.equal(weightDay(app.data.days[date],app.data.measurements).value,81);
    await wt.run('wt-delete-start'); pick('wt','w2'); await wt.run('wt-delete-confirm');
    assert.equal(weightDay(app.data.days[date],app.data.measurements).value,80);
    assert.equal(app.data.days[date].values.target,75); assert.equal(app.data.days[date].bp.length,4);
  } finally {if(previous===undefined)delete globalThis.document; else globalThis.document=previous; if(previousWindow===undefined)delete globalThis.window;}
});

test('BP notes survive loading, and every series at one moment shows the same note on hover', () => {
  const date='2026-12-01', day={bp:[{id:'a',time:'07:00',sys:120,dia:80,pulse:70,src:'manual',note:'  剛運動完 '},{id:'b',time:'08:00',sys:121,dia:81,pulse:71,src:'ble',note:7},{id:'c',time:'09:00',sys:122,dia:82,pulse:72,src:'ble'}]};
  const out=complete({coach:{},days:{[date]:day}}).days[date].bp;
  assert.equal(out[0].note,'剛運動完'); assert.equal('note' in out[1],false); assert.equal('note' in out[2],false);
  const points=key=>out.map((r,x)=>({x,label:'12/01 '+r.time,v:r[key],...(r.note?{note:r.note}:{})}));
  const c=drawChart({series:[{name:'收縮壓',points:points('sys')},{name:'舒張壓',points:points('dia').map(({note,...p})=>p)}],even:true},600);
  assert.equal(c.slots[0].note,'剛運動完'); assert.equal(c.slots[1].note,undefined);
  const pulse=drawChart({series:[{name:'心跳',points:points('pulse')}],even:true},600);
  assert.equal(pulse.slots[0].note,'剛運動完');
  const flagged=complete({coach:{},days:{[date]:{bp:[{...day.bp[0],important:true},{...day.bp[1],important:'yes'}]}}}).days[date].bp;
  assert.equal(flagged[0].important,true); assert.equal('important' in flagged[1],false);
  const marked=[{x:0,label:'12/01 07:00',v:120,important:true},{x:1,label:'12/01 08:00',v:121}];
  const chart=drawChart({series:[{name:'收縮壓',points:marked},{name:'舒張壓',points:marked.map(p=>({...p,v:p.v-40}))}],even:true},600);
  assert.equal(chart.slots[0].important,true); assert.equal(chart.slots[1].important,undefined);
  assert.equal([...chart.svg.matchAll(/class="mark"/g)].length,2); assert.equal([...chart.svg.matchAll(/class="event"/g)].length,1);
  assert.match(lineChart([{name:'收縮壓',points:marked}]),/重要事件/);
  assert.doesNotMatch(lineChart([{name:'收縮壓',points:marked.map(({important,...p})=>p)}]),/重要事件/);
});
