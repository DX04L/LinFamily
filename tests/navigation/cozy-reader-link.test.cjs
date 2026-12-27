const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../../index.html','utf8');
const start=html.indexOf('    function lfLink(app) {'),end=html.indexOf('    function bindLfLink(',start);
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
