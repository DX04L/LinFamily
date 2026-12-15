const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const home = fs.readFileSync('index.html','utf8');
function section(start,end){
  const i=home.indexOf(start),j=home.indexOf(end,i+start.length);
  assert.ok(i>=0&&j>i);
  return home.slice(i,j);
}
const {fromCloud,tileHref,isParkedFontStudio} = vm.runInNewContext([
  section('const HANNAH =','const PRESET_EMOJI'),
  section('function withHannahBank','function showApps'),
  section('function normalizeHannahUrl','const isDataIcon'),
  section('const OWN_HOSTS','function hiddenFor'),
  section('function tileHref','function lfLink'),
  section('function fromCloud','function seedIfNeeded'),
  '({fromCloud,tileHref,isParkedFontStudio})'
].join('\n'),{URL,URLSearchParams,location:new URL('https://linfamily.pages.dev/'),window:{clcSlotGridNormalize:items=>items}});
test('parked FS is not seeded and existing positions survive',()=>{
  const existing={id:'old',name:'Old',pos:7,url:'old/'};
  const r=fromCloud({items:[existing],hannahSeeded:true});
  assert.ok(!r.items.some(a=>a.id==='font-studio'));
  assert.equal(r.items.find(a=>a.id==='old').pos,7);
});
test('existing customized and deleted records are preserved but hidden',()=>{
  for(const deleted of [true,false]){
    const app={id:'custom',name:'Custom',url:'https://linfamily.pages.dev/font-studio/?v=1',pos:8,open:false,deleted};
    const r=fromCloud({items:[app],hannahSeeded:true});
    assert.ok(r.items.includes(app));
    assert.ok(isParkedFontStudio(app));
  }
  assert.ok(isParkedFontStudio({id:'font-studio'}));
  assert.ok(isParkedFontStudio({id:'alias',url:'https://clc-dx04.pages.dev/lf/font-studio/index.html'}));
  assert.ok(!isParkedFontStudio({id:'other',url:'https://example.com/font-studio/'}));
});
test('first run no longer adds FS, including when previously seeded',()=>{
  assert.deepEqual(fromCloud({}).items,fromCloud({seeded:['font-studio']}).items);
});
test('middleware blocks direct FS and API requests before next, preserves unrelated routes',async()=>{
  const source=fs.readFileSync('functions/_middleware.js','utf8').replace(/^import .*;$/m,'').replace('export async function','async function');
  const fn=vm.runInNewContext(source+'\n onRequest',{URL,Response,shouldInjectLF:()=>false});
  let count=0;
  const next=async()=>{count++;return new Response('ok');};
  for(const path of ['/font-studio/','/font-studio/index.html','/lf/font-studio/','/api/font-studio-strokes']){
    const r=await fn({request:{url:'https://linfamily.pages.dev'+path,method:'GET'},next});
    assert.equal(r.status,503);
    assert.equal(r.headers.get('Cache-Control'),'no-store');
  }
  assert.equal(count,0);
  assert.equal((await fn({request:{url:'https://linfamily.pages.dev/reminder/',method:'GET'},next})).status,200);
  assert.equal(count,1);
});
