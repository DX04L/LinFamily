const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../../index.html','utf8');
const start=html.indexOf('    function lfAppUrl(value) {'),end=html.indexOf('    function bindLfLink(',start);
assert.ok(start>0&&end>start);
const location={origin:'https://linfamily.pages.dev',href:'https://linfamily.pages.dev/'};
const lfLink=vm.runInNewContext(html.slice(start,end)+';lfLink',{URL,URLSearchParams,location,safeUrl:u=>u,cozySame:'#same=abc'});
const app={name:'Cozy Reader',url:'https://cozy-reader.darren710404.workers.dev/library'};
const entry='https://cozy-reader.darren710404.workers.dev/auth?from=lf';

test('站內開啟 shows Cozy Reader in the LF frame and still hands the login over',()=>{
 for(const openMode of ['inside',undefined]){
  const link=lfLink({...app,openMode}),url=new URL(link.href,location.href);
  assert.equal(link.newTab,false);
  assert.equal(url.origin+url.pathname,'https://linfamily.pages.dev/open.html');
  assert.equal(url.searchParams.get('u'),entry);
  assert.equal(url.searchParams.get('layout'),'app');
 }
});

test('在瀏覽器另開 opens it in its own tab, saying who is signed in here',()=>{
 const link=lfLink({...app,openMode:'external'});
 assert.equal(link.href,entry+'#same=abc');
 assert.equal(link.newTab,true);
});

test('open.html tells the framed Cozy Reader who is signed in, but keeps it out of the shared address',()=>{
 const page=fs.readFileSync(__dirname+'/../../open.html','utf8');
 const from=page.indexOf("    // Cozy Reader：這個分頁");
 const part=page.slice(from,page.indexOf('load + same;',from)+12);
 assert.ok(from>0);
 const src=(u,kept='#same=abc')=>{const frame={};vm.runInNewContext(part,{target:new URL(u),load:u,sessionStorage:{getItem:k=>k==='lf_cozy_same'?kept:null},document:{getElementById:()=>frame}});return frame.src;};
 assert.equal(src(entry),entry+'#same=abc');
 assert.equal(src(entry,null),entry);
 assert.equal(src(app.url),app.url);
 assert.equal(src('https://evil.example/auth?from=lf'),'https://evil.example/auth?from=lf');
});

test('one waiting screen covers the frame until Cozy Reader itself says it is ready',()=>{
 const page=fs.readFileSync(__dirname+'/../../open.html','utf8');
 const from=page.indexOf('  function coverUntilReady('),part=page.slice(from,page.indexOf('  const p = new URLSearchParams',from));
 assert.ok(from>0);
 const frame={contentWindow:{}},cover={style:{}},timers=[];let listener=null;
 const run=vm.runInNewContext('const window=globalThis;'+part+';coverUntilReady',{
  clcVerseWait:{build:()=>cover},frameElement:null,document:{body:{append(){}},getElementById:()=>frame},
  setTimeout:(f,ms)=>timers.push(ms),clearTimeout(){},addEventListener:(_,f)=>{listener=f},removeEventListener:()=>{listener=null}});
 const origin='https://cozy-reader.darren710404.workers.dev';
 run(origin);
 assert.equal(cover.style.opacity,'1');
 assert.deepEqual(timers,[15000]);
 listener({origin:'https://evil.example',source:frame.contentWindow,data:'cozy-ready'});
 listener({origin,source:{},data:'cozy-ready'});
 assert.equal(cover.style.opacity,'1');
 listener({origin,source:frame.contentWindow,data:'cozy-ready'});
 assert.equal(cover.style.opacity,'0');
 assert.equal(listener,null);
});
