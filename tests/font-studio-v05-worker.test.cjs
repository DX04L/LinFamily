const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../font-studio');
const source=fs.readFileSync(path.join(root,'engine.js'),'utf8');
async function simulate(fail){
  const requests=[],written=[],messages=[];
  const mock={loadPackage:async()=>{},unpackArchive:()=>{},FS:{writeFile:(name)=>written.push(name),readFile:()=>new Uint8Array([1,2,3])},globals:{set:()=>{}},runPythonAsync:async()=>{assert.ok(written.includes('alignment.py'));assert.ok(written.includes('stroke_registration.py'));assert.ok(written.includes('topology_guard.py'));assert.ok(written.includes('contour_style.py'));assert.ok(written.includes('base_selection.py'));return JSON.stringify({invalid:[],missing:[]})}};
  const fetch=async name=>{requests.push(name);return {ok:!(fail&&name.startsWith(fail)),arrayBuffer:async()=>new Uint8Array([42]).buffer}};
  const handler=new Function('fetch','importScripts','loadPyodide','postMessage','console','let onmessage;\n'+source+'\nreturn onmessage;')(fetch,()=>{},async()=>mock,(v)=>messages.push(v),{warn:()=>{}});
  await handler({data:{scope:'extended',pages:[new Uint8Array([1])],records:[]}});
  return {requests,written,messages};
}
test('browser worker loads versioned alignment before running Python (mock runtime)',async()=>{
  const r=await simulate(false);
  assert.ok(r.requests.includes('v05/alignment.py?v=0.5-candidate13'));
  assert.ok(r.written.includes('alignment.py'));
  assert.ok(r.requests.includes('v05/base_selection.py?v=0.5-candidate13'));
  assert.ok(r.written.includes('base_selection.py'));
  assert.ok(r.requests.includes('v05/stroke_registration.py?v=0.5-candidate13'));
  assert.ok(r.written.includes('stroke_registration.py'));
  assert.ok(r.messages.some(m=>m.bytes));
});
test('missing alignment fails closed as required asset (mock runtime)',async()=>{
  const r=await simulate('v05/alignment.py');
  assert.ok(r.messages.some(m=>m.stage==='assets'&&m.error.includes('FS-ASSET-002')));
  assert.ok(!r.messages.some(m=>m.bytes));
});
test('HTML, studio worker and module cache keys match',()=>{
  assert.ok(fs.readFileSync(path.join(root,'index.html'),'utf8').includes('studio.js?v=0.5-candidate13'));
  assert.ok(fs.readFileSync(path.join(root,'studio.js'),'utf8').includes('engine.js?v=0.5-candidate13'));
  assert.ok(source.includes('?v=0.5-candidate13'));
});
test('missing legacy fallback fails closed (mock runtime)',async()=>{
  const r=await simulate('v05/stroke_registration.py');
  assert.ok(r.messages.some(m=>m.stage==='assets'&&m.error.includes('FS-ASSET-002')));
  assert.ok(!r.messages.some(m=>m.bytes));
});
test('missing neutral guard fails closed (mock runtime)',async()=>{
  const r=await simulate('v05/topology_guard.py');
  assert.ok(r.messages.some(m=>m.stage==='assets'&&m.error.includes('FS-ASSET-002')));
  assert.ok(!r.messages.some(m=>m.bytes));
});
test('missing contour module fails closed (mock runtime)',async()=>{
  const r=await simulate('v05/contour_style.py');
  assert.ok(r.messages.some(m=>m.stage==='assets'&&m.error.includes('FS-ASSET-002')));
  assert.ok(!r.messages.some(m=>m.bytes));
});
test('missing stroke family fails closed (mock runtime)',async()=>{
  const r=await simulate('v05/stroke_family_v2.py');
  assert.ok(r.messages.some(m=>m.stage==='assets'&&m.error.includes('FS-ASSET-002')));
  assert.ok(!r.messages.some(m=>m.bytes));
});
test('missing base selection fails closed (mock runtime)',async()=>{
  const r=await simulate('v05/base_selection.py');
  assert.ok(r.messages.some(m=>m.stage==='assets'&&m.error.includes('FS-ASSET-002')));
  assert.ok(!r.messages.some(m=>m.bytes));
});
