const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.resolve(__dirname,'../../js/lf-music.js'),'utf8');
const block=src.slice(src.indexOf('  function trackHref('),src.indexOf('  // 回復或 iframe'));
function run(href,role,superuser){
 const location=new URL('https://linfamily.pages.dev/'),CP={r:p=>p==='/lf/'?'/':'/dx'+p};
 function homeKey(h){const u=new URL(h,location.href);return({ '/dx/':'dx','/dx/ya/':'ya','/dx/sr/':'sr' })[u.pathname]||'';}
 function trackKey(h){const u=new URL(h,location.href);return u.pathname==='/dx/sites/'?u.searchParams.get('site')||'dx':'';}
 return vm.runInNewContext(block+';trackHref(href)',{window:{isSuperuser:superuser,lfRoleState:role},location,URL,CP,homeKey,trackKey,href});
}
test('LF authorized entry promotes on any device and preserves site/deep route',()=>{
 for(const [h,key] of [['/dx/','dx'],['/dx/ya/','ya'],['/dx/sr/','sr']]){
  const u=new URL(run(h,'superuser',true));assert.equal(u.pathname,'/dx/sites/');assert.equal(u.searchParams.get('site'),key);
 }
 const u=new URL(run('/dx/sites/?site=sr&page=%2Fdx%2Fsr%2Fserve%2F','superuser',true));
 assert.equal(u.searchParams.get('page'),'/dx/sr/serve/');assert.equal(u.searchParams.get('lfhome'),'https://linfamily.pages.dev/');
});
test('pending/denied and non-station URLs are not promoted',()=>{
 for(const role of ['pending','denied'])assert.equal(run('/dx/',role,true),'/dx/');
 assert.equal(run('/dx/','superuser',false),'/dx/');assert.equal(run('/dx/sr/serve/','superuser',true),'/dx/sr/serve/');
 assert.ok(!src.includes('mobileTrack()'));assert.match(src,/window\.lfRoleState !== 'superuser'/);
});
