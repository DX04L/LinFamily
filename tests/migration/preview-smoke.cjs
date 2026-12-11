// Read-only preview acceptance. No cookies, credentials, Google/Firebase sign-in or write requests.
// Use the coordinated integration-offline-release branch aliases. Production URLs are never used as substitutes.
const assert = require('node:assert/strict');
const LF = 'https://integration-offline-release.linfamily.pages.dev';
const DX = 'https://integration-offline-release.clc-dx04.pages.dev';
const YA = 'https://integration-offline-release.clc-ya-portal.pages.dev';
const SR = 'https://integration-offline-release.clc-sr-portal.pages.dev';
const allowed = new Set([LF,DX,YA,SR]);
let failures = 0;
async function check(name, fn) {
  try { await fn(); console.log('PASS '+name); }
  catch (e) { failures++; console.error('FAIL '+name+': '+String(e.message).slice(0,300)); }
}
async function get(origin, path) {
  assert.ok(allowed.has(origin));
  const u=new URL(path,origin);
  assert.equal(u.origin,origin);
  const response=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'Cache-Control':'no-cache'}});
  return response;
}
async function html(origin,path,match,notMatch) {
  const r=await get(origin,path);
  assert.equal(r.status,200,origin+path+' HTTP '+r.status);
  assert.match(r.headers.get('content-type')||'', /text\/html/i);
  const body=await r.text();
  if(match) assert.ok(match.test(body),'expected deployment marker absent: '+origin+path);
  if(notMatch) assert.ok(!notMatch.test(body),'unexpected duplicate mount marker: '+origin+path);
}
async function http() {
  // Independent origins, then LF nested routes, legacy DX /lf/, and PWA scopes.
  const cases=[
    ['LF native root',()=>html(LF,'/',/data-clc-lf-mount[^>]*vault\.v1\.js\?v=20261209-entryfix1/)],
    ['DX independent root',()=>html(DX,'/?welcome=1',/vault\.v1\.js\?v=20261209-entryfix1/)],
    ['YA native root',()=>html(YA,'/')],
    ['SR native root',()=>html(SR,'/')],
    ['LF mounted DX',()=>html(LF,'/dx/?welcome=1',/\/dx\/shared\/auth\/vault\.v1\.js\?v=20261209-entryfix1/,/data-clc-lf-mount/)],
    ['LF mounted YA',()=>html(LF,'/dx/ya/',/data-clc-site="ya"/)],
    ['LF mounted SR',()=>html(LF,'/dx/sr/',/data-clc-site="sr"/)],
    ['DX legacy LF compatibility',()=>html(DX,'/lf/',/data-clc-site="lf"/,/data-clc-lf-mount/)],
    ['LF nested legacy redirect',async()=>{const r=await get(LF,'/dx/lf/QT/');assert.equal(r.status,302);assert.equal(new URL(r.headers.get('location'),LF).href,LF+'/QT/');}],
    ['LF native own QT page',()=>html(LF,'/QT/',/data-clc-lf-mount/)],
    ['DX preview vault asset',async()=>{const r=await get(DX,'/shared/auth/vault.v1.js?v=20261209-entryfix1');assert.equal(r.status,200);assert.ok((await r.text()).includes('獨立 DX 首頁'));}],
    ...['/dx/','/dx/ya/','/dx/sr/'].map(p=>['PWA mounted scope '+p,async()=>{const r=await get(LF,p+'manifest.json');assert.equal(r.status,200);const m=await r.json();assert.equal(m.scope,p);assert.equal(m.id,p);assert.equal(m.start_url,p); }]),
  ];
  await Promise.all(cases.map(([n,f])=>check(n,f)));
}
async function browser(){
  const {chromium}=require('playwright');
  const b=await chromium.launch();
  try {
    for(const mobile of [false,true]){
      const ctx=await b.newContext(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}:{viewport:{width:1280,height:800},serviceWorkers:'block'});
      try {
        // Explicitly prevent all non-read methods and external origins. Firebase and real login are excluded.
        await ctx.route('**/*', route=>{const req=route.request(),u=new URL(req.url());return allowed.has(u.origin)&&['GET','HEAD'].includes(req.method())&&!u.pathname.includes('/api/')?route.continue():route.abort();});
        const page=await ctx.newPage();
        const label=mobile?'mobile emulation':'desktop';
        await ctx.addInitScript(({dx,lf})=>{
          if(location.origin===dx && window.top===window && location.pathname==='/'){
            sessionStorage.setItem('clc_entry_site','lf');
            sessionStorage.setItem('lfHome',lf+'/');
          }
        },{dx:DX,lf:LF});
        await check(label+' independent DX ignores stale LF entry',async()=>{
          await page.goto(DX+'/?welcome=1',{waitUntil:'domcontentloaded',timeout:30000});
          await page.waitForFunction(()=>!!window.CLCVault,{timeout:10000});
          const st=await page.evaluate(()=>({entry:CLCVault.entry,mount:CLCPath.mount,home:sessionStorage.getItem('lfHome'),origin:location.origin,hasLF:new URLSearchParams(location.search).has('lfhome')}));
          assert.deepEqual(st,{entry:'dx',mount:'',home:null,origin:DX,hasLF:false});
        });
        for(const path of ['/','/dx/?welcome=1','/dx/ya/','/dx/sr/']){
          await check(label+' LF entry '+path,async()=>{
            await page.goto(LF+path,{waitUntil:'domcontentloaded',timeout:30000});
            await page.waitForFunction(()=>!!window.CLCVault,{timeout:10000});
            const st=await page.evaluate(()=>({entry:CLCVault.entry,mount:CLCPath.mount,origin:location.origin}));
            assert.deepEqual(st,{entry:'lf',mount:'/dx',origin:LF});
          });
        }
      } finally { await ctx.close(); }
    }
  } finally { await b.close(); }
}
(async()=>{if(process.argv.includes('--browser'))await browser();else await http();if(failures)process.exitCode=1;})().catch(e=>{console.error(e.message);process.exitCode=1;});
