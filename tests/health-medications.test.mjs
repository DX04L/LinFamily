import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanMedications,cleanMedicationCandidates,clearTemporary,saveMedications,MED_LIMIT} from '../vital-x/js/medications-model.js';
import {split,join,changes} from '../vital-x/js/cloud.js';
import {complete} from '../vital-x/js/schema.js';
import {handle} from '../functions/api/health-coach.js';
import {medicationPage} from '../vital-x/js/medications.js';

const med=(id,group='temporary',name=id,purpose='',usage='')=>({id,group,name,purpose,usage});
const base=()=>({days:{},coach:{},checkups:{},visits:[]});
test('AI candidates deduplicate, strip extra fields and leave missing fields empty',()=>{
  assert.deepEqual(cleanMedicationCandidates([{name:' A ',usage:'依原標示',secret:'discard'},{name:'A',usage:'依原標示'},null,{name:'B',purpose:123},{purpose:'no name'}]),[
    {name:'A',purpose:'',usage:'依原標示'},{name:'B',purpose:'',usage:''}
  ]);
});
test('manual add, edit, exact duplicate and distinct medication group',()=>{
  let list=saveMedications([], [med('a','temporary','A')]);
  list=saveMedications(list,[med('b','temporary','A'),med('c','long','A')]);
  assert.equal(list.length,2);
  list=saveMedications(list,[med('a','temporary','A','標示功用','標示用法')]);
  assert.equal(list[0].usage,'標示用法');
  assert.equal(list[1].group,'long');
  assert.throws(()=>saveMedications(list,[med('x','long','')]),/藥物名稱/);
});
test('clear only confirmed temporary rows, preserves long and concurrent additions',()=>{
  const rows=[med('a'),med('b','long'),med('c')];
  assert.deepEqual(clearTemporary(rows,['a','b']).map(x=>x.id),['b','c']);
});
test('record limit rejects new entry without dropping prior records',()=>{
  const rows=Array.from({length:MED_LIMIT},(_,i)=>med('a'+i));
  assert.throws(()=>saveMedications(rows,[med('too-many')]),/上限/);
  assert.equal(cleanMedications(rows).length,MED_LIMIT);
});
test('cloud roundtrip and schema preserve private medication and other documents',()=>{
  const before={...base(),medications:[med('a'),med('b','long')],visits:[{id:'v',item:'回診'}]};
  const docs=split(before);
  assert.deepEqual(docs['c-vx-med-index'].medications,before.medications);
  assert.ok(docs['c-vx-visit-index']);
  assert.equal(docs.main.medications,undefined);
  assert.deepEqual(complete(join(docs)).medications,before.medications);
  assert.deepEqual(complete(base()).medications,[]);
  const after={...before,medications:clearTemporary(before.medications,['a'])};
  assert.deepEqual(changes(before,after),{'c-vx-med-index':{medications:[med('b','long')]}});
  assert.deepEqual(changes(after,{...after,medications:[]}),{'c-vx-med-index':null});
});
test('AI request rejects missing consent and invalid images without sending',async()=>{
  assert.equal((await handle({kind:'medications',files:[]},'mock',{})).status,400);
  assert.equal((await handle({kind:'medications',consent:true,files:[{mime:'application/pdf',data:'JVBERi0='}]},'mock',{})).status,400);
  assert.equal((await handle({kind:'medications',consent:true,files:Array(6).fill({mime:'image/jpeg',data:'/9j/'})},'mock',{})).status,400);
});
test('AI gateway uses medication transcription prompt, validates result and transmits only selected image',async()=>{
  const previous=globalThis.fetch;
  let body;
  globalThis.fetch=async(url,req)=>{
    body=JSON.parse(req.body);
    return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({medications:[{name:'A',usage:'袋上文字',person:'discard'},{name:'B'}]})}]}}]}),{status:200});
  };
  try{
    const response=await handle({kind:'medications',consent:true,files:[{mime:'image/jpeg',data:'/9j/'}]},'test-medications',{GEMINI_API_KEY:'test-key'});
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{ok:true,medications:[{name:'A',purpose:'',usage:'袋上文字'},{name:'B',purpose:'',usage:''}]});
    assert.match(body.systemInstruction.parts[0].text,/不得推測/);
    assert.equal(body.contents[0].parts[1].inlineData.data,'/9j/');
  }finally{globalThis.fetch=previous;}
});
test('visit medication UI renders groups, accepts manual edits, and clears only confirmed temporary entries',async()=>{
  const previous=globalThis.document;
  const root={innerHTML:'',isConnected:false,addEventListener(type,fn){this[type]=fn;},remove(){this.isConnected=false;}};
  globalThis.document={createElement:()=>root,getElementById:()=>null};
  const app={data:{medications:[med('a'),med('b','long')]}};
  const msg=[];
  try{
    const ui=medicationPage({app,commit:async fn=>fn(app.data),toast:m=>msg.push(m)});
    ui.attach({append(el){el.isConnected=true;}});
    assert.match(root.innerHTML,/暫時性用藥/);
    assert.match(root.innerHTML,/長期用藥/);
    assert.match(root.innerHTML,/拍照／照片辨識/);
    await ui.run('new','long');
    root.input({target:{dataset:{medRow:'0',medField:'name'},value:'新藥'}});
    root.input({target:{dataset:{medRow:'0',medField:'purpose'},value:'手動功用'}});
    root.input({target:{dataset:{medRow:'0',medField:'usage'},value:'手動用法'}});
    await ui.run('save');
    assert.equal(app.data.medications.find(r=>r.name==='新藥').group,'long');
    assert.equal(app.data.medications.find(r=>r.name==='新藥').usage,'手動用法');
    await ui.run('clear','temporary');
    app.data.medications.push(med('later'));
    await ui.run('clear','temporary');
    assert.deepEqual(app.data.medications.map(r=>r.name),['b','新藥','later']);
    ui.reset();
    assert.equal(root.isConnected,false);
  }finally{globalThis.document=previous;}
});
