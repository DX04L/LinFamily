const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {resolve} = require('../../shared/navigation/share-url.v1.js');

const html = fs.readFileSync(require.resolve('../../index.html'), 'utf8');
const part = (from, to) => {
  const start = html.indexOf(from), end = html.indexOf(to, start + 1);
  assert.ok(start >= 0 && end > start, 'Missing LF code: ' + from);
  return html.slice(start, end);
};
const lf = 'https://linfamily.pages.dev/';
const dx = 'https://clc-dx04.pages.dev/lf/';
function cabinet(home = lf,owner=false) {
  const scope = {
    owner, URL, URLSearchParams, location: new URL(home), window: {addEventListener(){}}, globalApps: [], isSuper: () => Boolean(scope.owner),
  };
  const grid = fs.readFileSync(require.resolve('../../shared/home/clc-slot-grid.v1.js'),'utf8');
  vm.runInNewContext(grid, {...scope, document:{getElementById(){return true;}}});
  return vm.runInNewContext([
    part('const HANNAH = ', 'const PRESET_EMOJI = '),
    part('function withHannahBank(', 'function showApps('),
    part('function normalizeHannahUrl(', 'const isDataIcon = '),
    part('const OWN_HOSTS = ', 'apps = swapArcade(apps.filter('),
    part('function tileHref(', 'function bindLfLink('),
    part('function fromCloud(', 'function seedIfNeeded('),
    part('const onDesk = ', 'async function addToDesk('),
    part('function showApps(', 'function persistOfflineDesk('),
    'const roleSettled=true, slots=null, persistOfflineDesk=()=>{}; let role, apps, myDesk, mySeen;',
    `({ fromCloud, lfLink, hidden: (a, list) => {globalApps = list; return hiddenFor(a);},
       desktop: (list, mine, seen, r) => {
         globalApps = list; myDesk = mine; mySeen = seen; role = r;
         showApps(); return {apps, news:newApps()};
       }
    })`
  ].join('\n'), scope);
}
const seeded = ['hannah','dx04','hannah-bank','hannah-school','christmas-reading','hymn-system','second-brain',
  'pac-man','brick-breaker','donkey-kong','retro-arcade','retro-arcade-single-v2','font-studio',
  'ai-ebook-reader','ai-ebook-reader-url-v2','ai-ebook-reader-rename-v3','ai-ebook-reader-external-v4','renee','reminder','photo-measure','family-plan-20261222'];
const old = [{id:'other',name:'Other',url:'https://example.com/health/',pos:0},{id:'keep',name:'Keep',pos:2}];
const plain = x => JSON.parse(JSON.stringify(x));
test('health fills the first empty LF slot once, preserving third-party apps and positions', () => {
  const {fromCloud} = cabinet();
  const result = plain(fromCloud({items:old, seeded}));
  assert.equal(result.seed, true);
  assert.deepEqual(result.seeded, [...seeded,'health']);
  assert.deepEqual(result.items, [...old,{
    id:'health', name:'Vital-X', url:'vital-x/', icon:'vital-x/icon.svg?v=2', open:false, minRole:'superuser', pos:1
  }]);
  assert.equal(fromCloud(result).seed, false);
  assert.deepEqual(plain(fromCloud({...result,items:old}).items),old);
});
test('existing health IDs, paths and deleted/hidden entries are never overwritten or duplicated', () => {
  for (const home of [lf,dx]) {
    const {fromCloud} = cabinet(home);
    for (const url of ['vital-x/',lf+'vital-x/',dx+'vital-x/','health','./health/','health/index.html?mode=demo#home',lf+'health/',dx+'health/index',lf+'health?openExternalBrowser=1']) {
      const items = [...old,{id:'custom',name:'Personal',url,pos:9,open:false,deleted:true}];
      const result = plain(fromCloud({items,seeded}));
      assert.deepEqual(result.items, items, home + ' ' + url);
      assert.ok(result.seeded.includes('health'));
    }
    const items = [...old,{id:'health',name:'Hidden',url:'custom/',pos:11,open:false}];
    assert.deepEqual(plain(fromCloud({items,seeded}).items),items);
  }
});
test('health follows the existing LF visibility switch, Home wrapper and native link on both mounts', () => {
  for (const home of [lf,dx]) {
    const {fromCloud,lfLink,hidden} = cabinet(home);
    const app = fromCloud({items:old, seeded}).items.at(-1);
    assert.equal(hidden(app, [app]), true);
    assert.equal(hidden(app, [{...app,open:false}]), true);
    assert.equal(hidden(app, [{...app,deleted:true}]), true);
    const {href,newTab} = lfLink(app), wrapped = new URL(href, home);
    assert.equal(newTab, false);
    assert.equal(wrapped.pathname, new URL('open.html', home).pathname);
    assert.equal(wrapped.searchParams.get('layout'), 'app');
    assert.equal(wrapped.searchParams.get('u'), home + 'vital-x/');
    assert.equal(resolve(wrapped.href,home), lf + 'vital-x/');
    assert.equal(resolve(home + 'vital-x/',home),lf+'vital-x/');
  }
});
test('a new cabinet keeps all prior apps in their original seed order and positions', () => {
  const {fromCloud} = cabinet();
  const baseline = plain(fromCloud({seeded:['health','font-studio']}));
  const fresh = plain(fromCloud({seeded:['font-studio']}));
  // Apps seeded after Vital-X take the next free slot, so they sit one place later; order and everything else stay the same.
  const at = fresh.items.findIndex(a => a.id === 'health');
  assert.deepEqual(fresh.items.filter(a => a.id !== 'health'),baseline.items.map((a,i) => i < at ? a : {...a,pos:a.pos+1}));
  assert.equal(fresh.items.filter(a => a.id === 'health').length,1);
  assert.equal(fromCloud(fresh).seed,false);
});
test('a personalized desktop hides the private app without replacing the user layout', () => {
  const {fromCloud,desktop} = cabinet();
  const {items} = fromCloud({items:old,seeded}), app = items.at(-1);
  const layout = [{...old[1],pos:15}], seen = old.map(x=>x.id);
  assert.ok(cabinet(lf,true).desktop(items,layout,seen,'admin').apps.some(a=>a.id==='health'));
  assert.deepEqual(plain(desktop(items,layout,seen,'viewer')), {apps:layout,news:[]});
  assert.deepEqual(plain(desktop(items,layout,[...seen,'health'],'viewer')), {apps:layout,news:[]});
  assert.deepEqual(plain(desktop(items,layout,seen,'')), {apps:layout,news:[]});
});
test('Vital-X upgrades an existing private seed once and preserves custom labels and positions',()=>{
  const {fromCloud}=cabinet();
  const saved=plain(fromCloud({items:old,seeded}));
  const item=saved.items.at(-1), previous={...item};
  Object.assign(item,{name:'健康準則',icon:'health/icon.svg'});
  const upgraded=plain(fromCloud(saved));
  assert.deepEqual(upgraded.items.at(-1),previous);
  assert.equal(fromCloud(upgraded).seed,false);
  // Saved before the folder was renamed: paths move, a custom label and icon stay.
  Object.assign(item,{name:'Vital-X',url:'health/',icon:'health/icon.svg?v=2'});
  assert.deepEqual(plain(fromCloud(saved)).items.at(-1),previous);
  Object.assign(item,{url:'vital-x/',icon:'🩺'});
  item.name='My journal';
  assert.deepEqual(plain(fromCloud(saved)).items.at(-1),item);
});
