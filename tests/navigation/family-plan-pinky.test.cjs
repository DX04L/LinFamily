const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'../..'), read=p=>fs.readFileSync(path.join(root,p),'utf8');
const html=read('index.html'),music=read('js/lf-music.js'),publicPage=read('temp/family-plan/index.html'),routes=JSON.parse(read('_routes.json'));
const origin='https://linfamily.pages.dev',url=origin+'/temp/family-plan/';
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const familyFn=slice(music,'function familyPlanHref(','function mainStation(');
const openFn=slice(music,'function openApp(href, replace)','// Legacy same-origin child launchers');
const allowedFn=slice(music,'function allowed(url)','document.addEventListener(\'click\'');
test('saved external and new inside cabinet entries keep native LF shell; unrelated external unchanged',()=>{
 const fn=slice(html,'function lfLink(app)','function bindLfLink(');
 const resolver=vm.runInNewContext(fn+';lfLink',{URL,URLSearchParams,location:{origin,href:origin+'/'},safeUrl:x=>x,tileHref:a=>a.url,OWN_HOSTS:['linfamily.pages.dev'],window:{clcAppEntries:{resolveLink:(a,u,f)=>a.openMode==='external'?{href:u,newTab:true}:f}}});
 for(const openMode of ['external','inside']){const r=resolver({id:'family-plan-20261222',url,openMode});assert.equal(r.href,url);assert.equal(r.newTab,false)}
 assert.equal(resolver({url:'https://example.test/',openMode:'external'}).newTab,true);
});
test('exact public family path is allowed in native LF shell without DX bootstrap; other unrelated paths do not gain an exception',()=>{
 const ctx={URL,location:{origin,href:origin+'/'},SHELL_OK:false,parkedFontFrame:null,fontStudioHref:()=>false,isSecondBrainLauncher:()=>false,isHymnLauncher:()=>false};
 const allowed=vm.runInNewContext(familyFn+allowedFn+';allowed',ctx);
 for(const href of [url,origin+'/temp/family-plan',url+'index.html'])assert.equal(allowed(new URL(href)),true);
 for(const href of [url+'other.html',origin+'/temp/pj/', 'https://example.test/temp/family-plan/'])assert.equal(allowed(new URL(href)),false);
});
test('family shell waits for verified superuser, denies others including cold restore, opens canonical bare page only after authorization',()=>{
 for(const role of ['pending','denied','superuser']){
  const calls=[];const ctx={URL,location:{origin,href:origin+'/'},window:{lfRoleState:role},pendingOpen:null,sbSession:null,brainPath:()=>null,closeApp:()=>calls.push('close'),openAppShell:(href,replace)=>calls.push([href,replace])};
  const open=vm.runInNewContext(familyFn+openFn+';openApp',ctx);open(url+'?old=1',true);
  if(role==='pending'){assert.equal(ctx.pendingOpen.href,url+'?old=1');assert.equal(calls.length,0)}
  if(role==='denied')assert.deepEqual(calls,['close']);
  if(role==='superuser')assert.deepEqual(calls,[[url,true]]);
 }
});
test('public document remains excluded and isolated; no Pinky scripts or login are added',()=>{
 for(const p of ['/temp/family-plan','/temp/family-plan/','/temp/family-plan/index.html'])assert.ok(routes.exclude.includes(p));
 assert.match(publicPage,/default-src 'none'/);assert.doesNotMatch(publicPage,/<script[^>]+src=|pinky-l-adapter|assist-bubble/i);
 assert.match(html,/pinky-l-adapter\.v2\.js[^>]+data-desktop="1"/);assert.match(music,/assist\(\)\.add\(\{ id: 'home'/);
});
