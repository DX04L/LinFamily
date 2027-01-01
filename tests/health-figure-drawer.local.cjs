/* Explicit local test (npm install --no-save linkedom), no account or browser required. */
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const {parseHTML}=require('linkedom');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'health/index.html'),'utf8');
const css=fs.readFileSync(path.join(root,'health/css/figure.css'),'utf8');
const src=fs.readFileSync(path.join(root,'health/js/figure.js'),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
function setup(){
  const {document,window}=parseHTML(html), callbacks=[], saved=new Map(), actions=[];
  let resolveModel,rejectModel,seen;
  const pending=new Promise((res,rej)=>{resolveModel=res;rejectModel=rej;});
  const body={view:x=>actions.push(['view',x]),spin:x=>actions.push(['spin',x]),layer:(k,x)=>actions.push([k,x]),organ:(k,x)=>actions.push([k,x]),skin:x=>actions.push(['skin',x]),anchor:()=>({x:100,y:120}),onframe:f=>callbacks.push(f),dispose:()=>actions.push(['dispose'])};
  const ctx={document,console:{warn(){}},localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},IntersectionObserver:class{constructor(f){seen=f}observe(){}disconnect(){}},MutationObserver:class{observe(){}disconnect(){}},importBody:async()=>({createBody:()=>pending})};
  vm.runInNewContext(src.replace("import('../vendor/body3d.v1.js?v=3')","importBody()"),ctx);
  return {document,window,body,callbacks,actions,seen:()=>seen([{isIntersecting:true}]),resolve:()=>resolveModel(body),reject:()=>rejectModel(Error('test failed')),saved};
}
test('3D loading does not display or download old SVG; drawer opens only after actual first frame',async()=>{
  const x=setup(),d=x.document,avatar=d.querySelector('#avatar'),status=d.querySelector('#fig-status');
  const twin=d.querySelector('.twin');
  assert.equal(avatar.hidden,true);assert.equal(avatar.hasAttribute('src'),false);assert.equal(status.hidden,false);
  x.seen();await tick();assert.equal(twin.classList.contains('fig-pending'),true);
  x.resolve();await tick();assert.equal(d.querySelector('.fig-drawer').hidden,true);assert.equal(avatar.hidden,true);
  for(const cb of x.callbacks)cb();
  assert.equal(twin.classList.contains('is3d'),true);assert.equal(status.hidden,true);assert.equal(avatar.hidden,true);
  const handle=d.querySelector('.fig-handle'),bar=d.querySelector('.fig-bar');
  assert.equal(handle.getAttribute('aria-expanded'),'false');assert.equal(bar.hidden,true);
  handle.click();assert.equal(bar.hidden,false);assert.equal(handle.getAttribute('aria-expanded'),'true');
  d.querySelector('[data-layer=organs]').click();assert.equal(d.querySelector('.fig-organs').hidden,false);
  d.querySelector('[data-layer=brain]').click();assert.equal(d.querySelector('[data-layer=brain]').getAttribute('aria-pressed'),'false');
  d.querySelector('[data-view=side]').click();assert.ok(x.actions.some(a=>a[0]==='view'&&a[1]==='side'));
  handle.click();assert.equal(bar.hidden,true);
  handle.setPointerCapture=()=>{};
  const pointer=(name,y)=>{let e=new x.window.Event(name,{bubbles:true});Object.assign(e,{button:0,clientY:y,pointerId:1});handle.dispatchEvent(e)};
  pointer('pointerdown',100);pointer('pointerup',60);assert.equal(bar.hidden,false);
  pointer('pointerdown',100);pointer('pointerup',140);assert.equal(bar.hidden,true);
  assert.match(css,/\.fig-bar\{position:absolute/);
  assert.match(css,/\.fig-bar\[hidden\]\{display:none\}/);
});
test('model fetch failure reveals labelled fallback, not a stale loading frame',async()=>{
  const x=setup(),d=x.document;x.seen();await tick();x.reject();await tick();
  assert.equal(d.querySelector('.twin').classList.contains('fig-fallback'),true);
  assert.equal(d.querySelector('#avatar').hidden,false);assert.equal(d.querySelector('#avatar').getAttribute('src'),'art/body.svg?v=1');
  assert.match(d.querySelector('#fig-status').textContent,/2D 備援/);
});
test('context loss removes controls and returns to labelled fallback',async()=>{
  const x=setup(),d=x.document;x.seen();await tick();x.resolve();await tick();for(const cb of x.callbacks)cb();
  x.body.onlost();assert.equal(d.querySelector('.fig-drawer'),null);assert.equal(d.querySelector('#avatar').hidden,false);
  assert.ok(x.actions.some(a=>a[0]==='dispose'));
});
