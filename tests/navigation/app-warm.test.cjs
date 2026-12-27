const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const code=fs.readFileSync('js/app-warm.js','utf8');
const DAY=24*60*60*1000,HOME='https://linfamily.pages.dev/';
function load({connection,pages={}}={}){
  const store=new Map(),listeners={},prefetched=[],fetched=[],timers=[];
  const window={crypto:crypto.webcrypto};
  const context={window,URL,TextEncoder,Uint8Array,Set,console,crypto:crypto.webcrypto,location:new URL(HOME),
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
    navigator:{onLine:true,connection},addEventListener:(type,fn)=>{listeners[type]=fn;},
    setTimeout:fn=>timers.push(fn),
    fetch:async url=>{fetched.push(url);return {ok:url in pages,headers:{get:()=>'text/html'},text:async()=>pages[url]};},
    DOMParser:class{parseFromString(html){return {querySelector:()=>null,querySelectorAll:()=>[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>({tagName:m[0].startsWith('src')?'SCRIPT':'LINK',getAttribute:n=>m[0].startsWith(n)?m[1]:null}))};}},
    document:{hidden:false,querySelectorAll:()=>[],head:{append:l=>prefetched.push(l.href)},createElement:()=>({relList:{supports:()=>true}})}};
  vm.runInNewContext(code,context);
  return {warm:window.lfAppWarm,listeners,prefetched,fetched,store,
    settle:async()=>{while(timers.length)timers.shift()();for(let i=0;i<40;i++)await Promise.resolve();}};
}
const link=app=>({href:app.href,newTab:!!app.newTab});
test('only the most opened apps that open inside LF are picked, never Nexus',()=>{
  const {warm}=load(),now=Date.now();
  const apps=[
    {id:'reminder',href:'reminder/'},{id:'qt',href:'open.html?u='+encodeURIComponent(HOME+'QT/')+'&layout=app'},
    {id:'cozy',href:'https://cozy-reader.darren710404.workers.dev/auth?from=lf',newTab:true},
    {id:'second-brain',href:'open.html?u='+encodeURIComponent('https://nexus.brain2nd.dev/')},
    {id:'other-site',href:'open.html?u='+encodeURIComponent('https://example.com/')},
    {id:'health',href:'health/'},{id:'games',href:'games/'},{id:'never',href:'never/'},{id:'old',href:'old/'}];
  const open=(id,times,at=now)=>{for(let i=0;i<times;i++)warm.count(id,at);};
  open('old',9,now-31*DAY);open('second-brain',9);open('cozy',9);open('other-site',9);open('qt',5);open('reminder',3);open('health',2);open('games',1);
  assert.deepEqual([...warm.pick(apps,link,now)],[HOME+'QT/',HOME+'reminder/',HOME+'health/']);
});
test('files are fetched once the home page is idle, and nothing on a slow or data-saving connection',async()=>{
  const pages={[HOME+'reminder/']:'<link rel="stylesheet" href="app.css?v=1"><script src="/js/firebase-config.js"></script><script src="https://clc-dx04.pages.dev/lf-back.js"></script><script src="https://example.com/x.js"></script>'};
  const app={id:'reminder',href:'reminder/'};
  const fast=load({pages});fast.warm.count('reminder');fast.warm.start(()=>[app],link);
  assert.deepEqual(fast.prefetched,[]);
  await fast.settle();
  assert.deepEqual(fast.prefetched,[HOME+'reminder/',HOME+'reminder/app.css?v=1',HOME+'js/firebase-config.js','https://clc-dx04.pages.dev/lf-back.js']);
  for(const connection of [{saveData:true},{effectiveType:'3g'},{effectiveType:'slow-2g'}]){
    const slow=load({pages,connection});slow.warm.count('reminder');slow.warm.start(()=>[app],link);await slow.settle();
    assert.deepEqual([slow.fetched,slow.prefetched],[[],[]]);
  }
});
test('a click on an app tile counts as opening it',()=>{
  const {listeners,store}=load();
  listeners.click({target:{closest:()=>({dataset:{lfAppId:'qt'}})}});
  assert.equal(JSON.parse(store.get('linfamily_app_opens')).qt.n,1);
});
test('Cozy Reader gets a digest of the address, not the address',async()=>{
  const {warm}=load();
  // The same value is checked by Cozy Reader (cozyHost.test.ts).
  assert.equal(await warm.cozySame('Ann@Example.com'),'#same='+crypto.createHash('sha256').update('cozy-reader:ann@example.com').digest('hex'));
  assert.equal(await warm.cozySame(undefined),'');
});
