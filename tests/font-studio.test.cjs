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
const {fromCloud,tileHref} = vm.runInNewContext([
  section('const HANNAH =','const PRESET_EMOJI'),
  section('function withHannahBank','function showApps'),
  section('function normalizeHannahUrl','const isDataIcon'),
  section('const OWN_HOSTS','function hiddenFor'),
  section('function tileHref','function lfLink'),
  section('function fromCloud','function seedIfNeeded'),
  '({fromCloud,tileHref})'
].join('\n'),{URL,URLSearchParams,location:new URL('https://linfamily.pages.dev/'),window:{clcSlotGridNormalize:items=>items}});
test('FS appears once, preserves positions and opens inside LF',()=>{
  const existing={id:'old',name:'Old',pos:7,url:'old/'};
  const r=fromCloud({items:[existing],hannahSeeded:true});
  const app=r.items.find(a=>a.id==='font-studio');
  assert.equal(app.name,'Font Studio');
  assert.equal(app.open,true);
  assert.ok(fs.existsSync(app.icon));
  assert.equal(r.items.find(a=>a.id==='old').pos,7);
  const u=new URL(tileHref(app),'https://linfamily.pages.dev/');
  assert.equal(u.searchParams.get('layout'),'app');
  assert.equal(u.searchParams.get('u'),'https://linfamily.pages.dev/font-studio/');
  assert.equal(fromCloud(r).items.filter(a=>a.id===app.id).length,1);
});
test('existing customized and deleted records are not overwritten',()=>{
  for(const deleted of [true,false]){
    const app={id:'custom',name:'Custom',url:'https://linfamily.pages.dev/font-studio/?v=1',pos:8,open:false,deleted};
    const r=fromCloud({items:[app],hannahSeeded:true});
    assert.ok(r.items.includes(app));
    assert.ok(!r.items.some(a=>a.id==='font-studio'));
  }
});
test('first-run FS is appended without moving any existing seed, including Vital-X',()=>{
  const baseline=fromCloud({seeded:['font-studio']});
  const fresh=fromCloud({});
  assert.deepEqual(fresh.items.slice(0,-1),baseline.items);
  assert.equal(fresh.items.at(-1).id,'font-studio');
  assert.equal(fromCloud(fresh).seed,false);
});
