const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(new URL('file://'+__dirname+'/../../index.html'),'utf8');
const match=html.match(/const SECOND_BRAIN = (\{[^\n]+\});/);
const health=html.match(/const HEALTH = (\{[^\n]+\});/)[1];
const christmas=html.match(/const CHRISTMAS_READING = (\{[^\n]+\});/);
const photoMeasure=html.match(/const PHOTO_MEASURE = (\{[^\n]+\});/)[1];
const fn=html.slice(html.indexOf('    function fromCloud(d)'),html.indexOf('    function seedIfNeeded()'));
const g3=html.match(/    const HANNAH_G3 = \{[^\n]+\};/)[0];
const r0=html.indexOf('    function isRetiredHannah'),r1=html.indexOf('\n    function ',html.indexOf('    function swapRetired')+10);
const w0=html.indexOf('    function withHannahBank'),w1=html.indexOf('\n    function ',w0+10);
const retired=html.slice(r0,r1)+'\n'+html.slice(w0,w1);
assert.ok(match&&christmas&&fn.includes('SECOND_BRAIN')&&g3&&retired.includes('swapRetired'));
const hymn=html.match(/const HYMN_SYSTEM = (\{[^\n]+\});/)[1];
const familyPlan=html.match(/const FAMILY_PLAN = (\{[^\n]+\});/)[1];
const aiEbook=html.match(/const AI_EBOOK = (\{[^\n]+\});/)[1];
const renee=html.match(/const RENEE = (\{[^\n]+\});/)[1];
const arcade=html.split("\n").filter(l=>/function is(?:RetroArcade|ArcadeLegacy)\(/.test(l)).join("\n");
const seed=vm.runInNewContext("const HANNAH_BANK={id:'hannah-bank'},HANNAH_MATH={id:'hannah-math'};let globalApps=[];const window={clcSlotGridNormalize:x=>x.map((a,i)=>Number.isFinite(a.pos)?a:Object.assign({},a,{pos:i}))};"+g3+"\n"+retired+"\n"+arcade+"\n;const HYMN_SYSTEM="+hymn+";const CHRISTMAS_READING="+christmas[1]+";const PHOTO_MEASURE="+photoMeasure+";const HEALTH="+health+";const FAMILY_PLAN="+familyPlan+";const AI_EBOOK="+aiEbook+";const RENEE="+renee+";const SECOND_BRAIN="+match[1]+';'+fn+';fromCloud',{URL,location:{origin:'https://linfamily.pages.dev',href:'https://linfamily.pages.dev/'}});
const base={items:[{id:'old',name:'Old',pos:7}],seeded:['hannah','dx04','hannah-bank','hannah-math','hannah-school','christmas-reading','health','hymn-system','pac-man','brick-breaker','donkey-kong','retro-arcade','retro-arcade-single-v2','font-studio','reminder','ai-ebook-reader','photo-measure','family-plan-20261222','renee']};
const plain=x=>JSON.parse(JSON.stringify(x));
test('private cabinet seed preserves existing positions and opens Nexus directly (own sign-in)',()=>{const r=plain(seed(base));assert.deepEqual(r.items[0],base.items[0]);const a=r.items[1];assert.equal(a.id,'second-brain');assert.equal(a.open,false);assert.equal(a.openMode,'external');assert.equal(a.embeddable,false);assert.ok(r.seeded.includes(a.id));assert.equal(r.items.length,2);assert.equal(plain(seed({items:r.items,seeded:r.seeded})).items.length,2);assert.equal(plain(seed({items:base.items,seeded:r.seeded})).items.length,1)});
test('existing entry by URL is preserved',()=>{const entry={id:'custom',name:'Custom',url:'https://second-brain-portal.darren710404.workers.dev',pos:8};const r=plain(seed({...base,items:[...base.items,entry]}));assert.deepEqual(r.items,[...base.items,entry]);});

test('Reminder has its own one-time private seed and does not change existing positions',()=>{
 const withoutReminder={...base,seeded:base.seeded.filter(id=>id!=='reminder').concat('second-brain')};
 const r=plain(seed(withoutReminder));
 assert.deepEqual(r.items[0],base.items[0]);
 assert.deepEqual(r.items[1],{id:'reminder',name:'Reminder',url:'reminder/',icon:'reminder/icon.svg',open:false,openMode:'inside',embeddable:true,pos:0});
 assert.equal(r.items.length,2);
 assert.ok(r.seeded.includes('reminder'));
 assert.deepEqual(plain(seed({items:r.items,seeded:r.seeded})).items,r.items);
 assert.deepEqual(plain(seed({items:base.items,seeded:r.seeded})).items,base.items);
 const existing={id:'custom-reminder',name:'Custom reminder',url:'https://linfamily.pages.dev/reminder/',pos:9};
 assert.deepEqual(plain(seed({...withoutReminder,items:[...base.items,existing]})).items,[...base.items,existing]);
});

test('fixed relay denies unauthenticated and arbitrary requests; forwards only signed-session credential',async()=>{
 const {relay}=await import('../../functions/_lib/second-brain-relay.mjs');
 const host='https://linfamily.pages.dev',base=host+'/api/second-brain',token='header.payload.signature';
 let hits=0;
 const mock=async(url,opt)=>{hits++;assert.ok(url.startsWith('https://second-brain-portal.darren710404.workers.dev/'));assert.equal(opt.headers.authorization,'Bearer '+token);if(url.endsWith('/api/session'))return Response.json({ok:true});if(url.endsWith('/'))return new Response('<a href="/management">管理</a><script nonce="n">fetch("/api/catalog")</script>',{headers:{'content-type':'text/html','content-security-policy':"default-src 'none'; script-src 'nonce-n'; frame-ancestors 'none'"}});return Response.json({ok:true})};
 assert.equal((await relay(new Request(base+'/api/catalog'),mock)).status,403);
 assert.equal((await relay(new Request(base+'/evil'),mock)).status,404);
 assert.equal(hits,0);
 const post=(origin,body)=>new Request(base+'/session',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await relay(post('https://evil.example',{token}),mock)).status,403);
 const session=await relay(post(host,{token}),mock);assert.equal(session.status,200);assert.match(session.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Strict/);
 const r=await relay(new Request(base+'/',{headers:{cookie:'__Secure-sb-lf='+token}}),mock);assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'self'/);assert.match(await r.text(),/\/api\/second-brain\/management/);
 const logout=await relay(post(host,{logout:true}),mock);assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
});

test('session diagnostics are bounded, never echo an upstream body or token',async()=>{
 const {relay}=await import('../../functions/_lib/second-brain-relay.mjs');
 const host='https://linfamily.pages.dev',req=()=>new Request(host+'/api/second-brain/session',{method:'POST',headers:{origin:host,'content-type':'application/json'},body:JSON.stringify({token:'header.payload.signature'})});
 for(const [response,expected] of [[()=>Response.json({diagnostic:'AUTH_EMAIL',secret:'private'},{status:403}),'AUTH_EMAIL'],[()=>Response.json({diagnostic:'unexpected secret'},{status:403}),'PORTAL_SESSION_INVALID'],[()=>new Response('',{status:302,headers:{location:'https://example.test'}}),'PORTAL_ACCESS_REDIRECT']]){
  const r=await relay(req(),async()=>response());assert.equal((await r.json()).diagnostic,expected);assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
 }
});

test('LF private launcher stays in the existing shell even without DX mount bootstrap',()=>{
 const music=fs.readFileSync(new URL('file://'+__dirname+'/../../js/lf-music.js'),'utf8');
 const fn=music.slice(music.indexOf('function isSecondBrainLauncher('),music.indexOf("document.addEventListener('click'",music.indexOf('function isSecondBrainLauncher(')));
 const host='https://linfamily.pages.dev',remote='https://second-brain-portal.darren710404.workers.dev';
 const fontHelper=music.slice(music.indexOf('function fontStudioHref('),music.indexOf('function frameHref('));
 assert.ok(fontHelper.includes('new URL'));
 const familyHelper=music.slice(music.indexOf('function familyPlanHref('),music.indexOf('function mainStation('));
 const allow=vm.runInNewContext(fontHelper+'\n'+familyHelper+'\n'+fn+';allowed',{URL,location:{origin:host,href:host+'/'},parkedFontFrame:null,SHELL_OK:false,CP:{v:x=>x}});
 const url=(p,u)=>new URL(host+p+'?'+new URLSearchParams({u}));
 assert.ok(allow(url('/open.html',remote+'/')));assert.ok(allow(url('/open',remote+'/management')));
 assert.equal(allow(url('/open',remote+'/api/catalog')),false);assert.equal(allow(url('/open','https://evil.example/')),false);
 assert.equal(allow(new URL(host+'/QT/')),false);
 assert.equal(allow(new URL(host+'/font-studio/')),true,'existing same-origin shell routing remains intact; separate parking gate controls access');
 assert.equal(allow(url('/open','https://evil.example/font-studio/')),false);
 const open=fs.readFileSync(new URL('file://'+__dirname+'/../../open.html'),'utf8');
 assert.ok(!/lfOpenSecondBrain|window\.top\.location\.replace\(target\.href\)/.test(open),'open.html no longer routes Second Brain through the LF relay or forces it out of the frame');
 const index=fs.readFileSync(new URL('file://'+__dirname+'/../../index.html'),'utf8');
 assert.match(index,/lfSecondBrainAuth.*value:\(\)=>auth/);
});
test('launcher uses the live homepage Auth and never initializes a second Firebase app',async()=>{
 const code=fs.readFileSync(new URL('file://'+__dirname+'/../../js/second-brain-login.js'),'utf8');
 const origin='https://linfamily.pages.dev',user={getIdToken:async()=>'test-token'};
 let observer,session=[],detached=false,active=true;
 const auth={app:{options:{projectId:'linfamily-31cb6'}},currentUser:user,onIdTokenChanged:f=>{observer=f;f(user);return()=>{detached=true}}};
 const frame={hidden:false,src:'',before(){}},status={hidden:false,style:{},setAttribute(){}};
 const home={location:{origin,pathname:'/'},lfSecondBrainAuth:()=>auth,addEventListener(){},removeEventListener(){}};
 home.parent=home;
 const events={};const win={parent:home,__secondBrainPath:'/management',addEventListener:(k,f)=>{events[k]=f}};
 const doc={getElementById:()=>frame,createElement:()=>status,addEventListener(){}};
 const fetch=async(url,opt)=>{session.push(JSON.parse(opt.body));return {ok:true,json:async()=>({ok:true})}};
 vm.runInNewContext(code,{window:win,location:{origin},document:doc,fetch,Date,Promise,setTimeout,setInterval:()=>0});
 await new Promise(setImmediate);assert.equal(frame.src,'/api/second-brain/management');assert.equal(frame.hidden,false);assert.deepEqual(session[0],{token:'test-token'});
 auth.currentUser=null;observer(null);await new Promise(setImmediate);assert.equal(frame.hidden,true);assert.deepEqual(session.at(-1),{logout:true});
 events.pagehide({persisted:false});assert.ok(detached);
});

test('home session establishes and probes the cookie before native navigation; logout fails closed',async()=>{
 const source=fs.readFileSync(new URL('file://'+__dirname+'/../../js/second-brain-home.js'),'utf8'),win={};
 const timers=new Map();let tid=0;
 vm.runInNewContext(source,{window:win,Set,Promise,setInterval:fn=>{timers.set(++tid,fn);return tid},clearInterval:id=>timers.delete(id)});
 const calls=[],opened=[],errors=[];let observer,role='superuser',cookie=false;
 const user={uid:'owner',getIdToken:async()=>'mock.token.signature'};
 const auth={currentUser:user,onIdTokenChanged(fn){observer=fn;fn(user);return()=>{observer=null}}};
 const api=win.LFSecondBrainSession.create({getAuth:()=>auth,getRole:()=>role,fetcher:async(url,opt)=>{
  assert.equal(url,'/api/second-brain/session');calls.push(opt.method);
  if(opt.method==='POST'){const b=JSON.parse(opt.body);cookie=!!b.token}
  return {ok:opt.method==='POST'||cookie,json:async()=>({ok:opt.method==='POST'||cookie})};
 },ready:(url,replace)=>opened.push([url,replace]),error:code=>errors.push(code),lost:code=>errors.push(code)});
 assert.equal(api.begin('/management',true),true);
 await new Promise(setImmediate);assert.deepEqual(calls,['POST','GET']);assert.deepEqual(opened,[['/api/second-brain/management',true]]);
 auth.currentUser=null;observer(null);await new Promise(setImmediate);assert.equal(cookie,false);assert.equal(api.isActive(),false);assert.equal(errors.at(-1),'LF_SESSION_REPLACED');
 role='denied';assert.equal(api.begin('/',false),false);assert.equal(opened.length,1);
});
test('LF session cookie probe rejects missing cookies and verifies the remote session',async()=>{
 const {relay}=await import('../../functions/_lib/second-brain-relay.mjs');
 const url='https://linfamily.pages.dev/api/second-brain/session';
 assert.equal((await (await relay(new Request(url),()=>{throw Error('must not fetch')})).json()).diagnostic,'LF_COOKIE_MISSING');
 const r=await relay(new Request(url,{headers:{cookie:'__Secure-sb-lf=mock.token.signature'}}),async(u,o)=>{assert.equal(o.headers.authorization,'Bearer mock.token.signature');return Response.json({ok:true})});
 assert.equal(r.status,200);assert.equal((await r.json()).ok,true);
});

test('LF explicit verified login refreshes entry activity; failed, denied or restored login does not', async()=>{
 const start=html.indexOf('    let loginBusy = false'),end=html.indexOf('    // ---------- 皇冠選單 ----------',start);
 const source=html.slice(start,end);
 for(const [kind,wanted] of [['owner',1],['member',1],['denied',0],['unverified',0],['switched',0],['cancel',0]]){
  const events=[],log=[],u={uid:'test',email:kind==='owner'?'owner@example.test':'member@example.test',emailVerified:kind!=='unverified'};
  const auth={currentUser:kind==='switched'?{uid:'other'}:u,signInWithPopup:async()=>{if(kind==='cancel')throw {code:'auth/popup-closed-by-user'};return {user:u,credential:{idToken:'test-only'}}},signOut:async()=>{log.push('signOut')}};
  const ctx={auth,db:{collection:()=>({doc:()=>({get:async()=>({exists:true,data:()=>({role:kind==='denied'?'none':'viewer',active:true})})})})},SUPERUSERS:['owner@example.test'],firebase:{auth:{GoogleAuthProvider:class{setCustomParameters(){}}}},window:{dispatchEvent:e=>events.push(e.type),CLCSSO:{shareLogin:()=>log.push('share'),blockShare(){}}},CustomEvent:class{constructor(type){this.type=type}},localStorage:{setItem(){}},setTimeout:()=>0,clearTimeout(){},toast(){}};
  const run=vm.runInNewContext(source+';login',ctx);assert.equal(events.length,0,'restored state never resets timer');await run();
  assert.equal(events.filter(x=>x==='clc-entry-login').length,wanted,kind);
  if(kind==='owner')assert.deepEqual(log,['share']);
  if(kind==='denied')assert.deepEqual(log,['signOut']);
 }
});

test('LF welcome tap can always restart sign-in after a stalled popup or an unverified leftover account',()=>{
 const start=html.indexOf('    let loginBusy = false'),end=html.indexOf('    window.lfEnter = enter;',start);
 assert.ok(start>0&&end>start);
 const setup=(settled)=>{
  let now=1e6,popups=0;
  const u={uid:'left',email:'member@example.test',emailVerified:true};
  const auth={currentUser:settled===null?null:u,signInWithPopup:()=>{popups++;return new Promise(()=>{})}};
  const ctx={auth,user:auth.currentUser,role:'',roleSettled:settled!==false,checkingSince:now,entered:false,applyRole(){},$:()=>({}),window:{},Date:{now:()=>now},firebase:{auth:{GoogleAuthProvider:class{setCustomParameters(){}}}},setTimeout:()=>0,clearTimeout(){},toast(){}};
  return {enter:vm.runInNewContext(html.slice(start,end)+';enter',ctx),wait:ms=>{now+=ms},popups:()=>popups};
 };
 const stalled=setup(null);
 stalled.enter();stalled.enter();assert.equal(stalled.popups(),1,'no duplicate popup while Google is open');
 stalled.wait(12000);stalled.enter();assert.equal(stalled.popups(),2,'stalled popup can be retried');
 const failed=setup(true);failed.enter();assert.equal(failed.popups(),1,'leftover account without a role can sign in again');
 const checking=setup(false);
 checking.enter();assert.equal(checking.popups(),0,'waits while the role is being checked');
 checking.wait(12000);checking.enter();assert.equal(checking.popups(),1,'stalled role check does not block sign-in');
});

test('Second Brain (Nexus): no forced special case - the app openMode (external or inside) decides; never the LF relay',()=>{
 const src=html.slice(html.indexOf('    function lfLink(app)'),html.indexOf('    function bindLfLink('));
 assert.ok(!src.includes('second-brain-portal.darren710404.workers.dev'),'lfLink has no Nexus-specific branch');
 assert.ok(!src.includes('/api/second-brain')&&!src.includes('lfOpenSecondBrain'),'no LF relay in lfLink');
});

test('reload reopens Second Brain at the same tab, folder and file (Henry 2026-12-18)',async()=>{
 const music=fs.readFileSync(new URL('file://'+__dirname+'/../../js/lf-music.js'),'utf8');
 const pick=name=>{const i=music.indexOf('function '+name+'(');return music.slice(i,music.indexOf('\n  }\n',i)+4)};
 const host='https://linfamily.pages.dev',remote='https://second-brain-portal.darren710404.workers.dev';
 const place=vm.runInNewContext(pick('isSecondBrainLauncher')+pick('brainPlace')+';brainPlace',{URL,location:{origin:host,href:host+'/'}});
 assert.equal(place(host+'/api/second-brain/?view=knowledge&d=creative&f=science-fiction'),'?view=knowledge&d=creative&f=science-fiction');
 assert.equal(place(host+'/api/second-brain/architecture#node=core&view=journeys'),'#node=core&view=journeys');
 assert.equal(place(host+'/open.html?'+new URLSearchParams({u:remote+'/management?view=registry'})),'?view=registry');
 assert.equal(place(host+'/api/second-brain/?q='+'x'.repeat(3000)),'');
 assert.ok(music.includes('sbSession.begin(path,replace,brainPlace(href));'));
 // The session module adds the place only after sign-in is confirmed, and refuses anything that is not a query or hash.
 const ctx={URL,setInterval:()=>0,clearInterval:()=>{}};ctx.window=ctx;
 vm.runInNewContext(fs.readFileSync(new URL('file://'+__dirname+'/../../js/second-brain-home.js'),'utf8'),ctx);
 const open=async place=>{let opened=null;const user={uid:'u1',getIdToken:async()=>'h.p.s'};
  const s=ctx.LFSecondBrainSession.create({getAuth:()=>({currentUser:user,onIdTokenChanged:()=>()=>{}}),getRole:()=>'superuser',fetcher:async()=>new Response(JSON.stringify({ok:true})),ready:url=>{opened=url},error:()=>{},lost:()=>{}});
  assert.equal(s.begin('/',false,place),true);for(let i=0;i<20&&opened===null;i++)await new Promise(r=>setTimeout(r,5));s.end();return opened};
 assert.equal(await open('?view=knowledge&d=core&p=README.md'),'/api/second-brain/?view=knowledge&d=core&p=README.md');
 assert.equal(await open('#node=core'),'/api/second-brain/#node=core');
 assert.equal(await open('/evil'),'/api/second-brain/');
 assert.equal(await open('?a b'),'/api/second-brain/');
 assert.equal(await open(undefined),'/api/second-brain/');
});

test('AI eBook Reader is seeded once, owner-only, without moving existing apps',()=>{
 const d={...base,seeded:base.seeded.filter(id=>id!=='ai-ebook-reader').concat('second-brain')};
 const r=plain(seed(d));const a=r.items.find(x=>x.id==='ai-ebook-reader');
 assert.ok(a);assert.equal(a.open,false);assert.equal(a.icon,'app-icons/ai-ebook-reader.v1.svg');
 assert.deepEqual(r.items.find(x=>x.id==='old'),base.items[0]);assert.ok(r.seeded.includes('ai-ebook-reader'));
 assert.equal(plain(seed({items:r.items,seeded:r.seeded})).items.filter(x=>x.id==='ai-ebook-reader').length,1);
});

test('Photo Measure has a one-time private seed with its own icon and keeps existing tiles',()=>{
 const without={...base,seeded:base.seeded.filter(id=>id!=='photo-measure').concat('second-brain')};
 const r=plain(seed(without));
 const pm=r.items.find(a=>a.id==='photo-measure');
 assert.deepEqual(r.items[0],base.items[0]);
 assert.equal(pm.url,'tools/photo-measure/');assert.equal(pm.icon,'tools/photo-measure/icon.svg');assert.equal(pm.open,false);
 assert.ok(r.seeded.includes('photo-measure'));
 assert.equal(plain(seed({items:r.items,seeded:r.seeded})).items.length,r.items.length);
 const saved={id:'mine',name:'Mine',url:'tools/photo-measure/',pos:9};
 assert.deepEqual(plain(seed({...without,items:[...base.items,saved]})).items,[...base.items,saved]);
});

test('Nexus own domain: new entries use it, saved old entries open it, and both origins are recognised in the frame',()=>{
 const NEW='https://nexus.brain2nd.dev',OLD='https://second-brain-portal.darren710404.workers.dev';
 assert.equal(vm.runInNewContext('('+match[1]+').url'),NEW+'/');
 const link=vm.runInNewContext(html.slice(html.indexOf('    function lfAppUrl(value)'),html.indexOf('    function bindLfLink('))+';lfLink',{URL,URLSearchParams,OWN_HOSTS:[],location:new URL('https://linfamily.pages.dev/'),safeUrl:u=>u,tileHref:a=>a.url,window:{clcAppEntries:{resolveLink:(app,url)=>({href:url,newTab:true})}}});
 for(const [from,to] of [[OLD+'/',NEW+'/'],[OLD+'/management?view=registry',NEW+'/management?view=registry'],[NEW+'/',NEW+'/'],[OLD+'.evil.example/',OLD+'.evil.example/']])assert.equal(link({id:'x',url:from,openMode:'external'}).href,to);
 const saved={id:'custom',name:'Custom',url:NEW+'/',pos:8};assert.deepEqual(plain(seed({...base,items:[...base.items,saved]})).items,[...base.items,saved]);
 for(const f of ['js/lf-music.js','open.html']){const src=fs.readFileSync(__dirname+'/../../'+f,'utf8');assert.ok(src.includes("['"+NEW+"','"+OLD+"'].includes(e.origin)"),f)}
});

test('Nexus opens in a browser tab while other destinations use the default window', () => {
 const src = html.slice(html.indexOf('    function lfOpenInBrowserTab('), html.indexOf('    function renderTile(app, editing)'));
 const openInBrowserTab = vm.runInNewContext(src + ';lfOpenInBrowserTab', { URL });
 assert.equal(openInBrowserTab('https://nexus.brain2nd.dev/architecture?view=tree#apps'), true);
 assert.equal(openInBrowserTab('https://nexus.brain2nd.dev.example.org/'), false);
 assert.equal(openInBrowserTab('open.html?u=https://nexus.brain2nd.dev/'), false);
});

test('Renee news admin has a one-time owner-only seed and keeps existing tiles',()=>{
 const without={...base,seeded:base.seeded.filter(id=>id!=='renee').concat('second-brain')};
 const r=plain(seed(without));
 const a=r.items.find(x=>x.id==='renee');
 assert.deepEqual(r.items[0],base.items[0]);
 assert.equal(a.open,false);assert.equal(a.openMode,'external');assert.equal(a.icon,'app-icons/renee-news.v1.svg');
 assert.ok(r.seeded.includes('renee'));
 assert.equal(plain(seed({items:r.items,seeded:r.seeded})).items.filter(x=>x.id==='renee').length,1);
 const saved={id:'mine',name:'Mine',url:'https://renee.darren710404.workers.dev/',pos:9};
 assert.deepEqual(plain(seed({...without,items:[...base.items,saved]})).items,[...base.items,saved]);
});

test('Second Brain always opens on its own, never inside LF (Henry 2026-12-29)',()=>{
 const index=fs.readFileSync(new URL('file://'+__dirname+'/../../index.html'),'utf8');
 const grab=name=>{const i=index.indexOf('    function '+name+'(');assert.ok(i>0,name);return index.slice(i,index.indexOf('\n    function ',i+10))};
 const isNexus=vm.runInNewContext('const safeUrl=v=>String(v||"");'+grab('lfAppUrl')+'\n'+grab('isNexusUrl')+';isNexusUrl',{URL,location:{href:'https://linfamily.pages.dev/'}});
 for(const u of ['https://nexus.brain2nd.dev/','https://nexus.brain2nd.dev/management','https://second-brain-portal.darren710404.workers.dev/'])assert.equal(isNexus(u),true,u);
 for(const u of ['https://hymn-system.pages.dev/','reminder/','https://nexus.brain2nd.dev.evil.example/','not a url'])assert.equal(isNexus(u),false,u);
 const link=grab('lfLink');
 const early=link.indexOf("if (isNexusUrl(url)) return { href:new URL(url, location.href).href, newTab:true };");
 assert.ok(early>0&&early<link.indexOf('shared?.resolveLink'),'saved 站內開啟 entries for Nexus still open in a new tab');
 assert.match(index,/isNexusUrl\(app\.url\)\) \{ modeField\.querySelector\('option\[value="inside"\]'\)\?\.remove\(\)/);
 assert.match(index,/if \(isNexusUrl\(url\)\) patch\.openMode = 'external';/);
});
