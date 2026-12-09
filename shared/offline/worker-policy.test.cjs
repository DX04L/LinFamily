const {test}=require('node:test');const assert=require('node:assert/strict');const {pathToFileURL}=require('node:url');const path=require('node:path');
const root=path.resolve(__dirname,'../..'),base='https://linfamily.pages.dev';
const fixture=(headers={},status=200)=>new Response('<html><body>fixture</body></html>',{status,headers:{'content-type':'text/html','cache-control':'public, max-age=0',...headers}});
async function invoke(url,res,method='GET') {
 const request=new Request(base+url,{method});
 const m=await import(pathToFileURL(path.join(root,'functions/_middleware.js')).href);
 return m.onRequest({request,next:async()=>res});
}
test('exact public offline guide marked, query and unlisted route not marked',async()=>{
 const r=await invoke('/offline/',fixture());assert.equal(r.headers.get('x-clc-offline-public'),'1');assert.match(r.headers.get('cache-control'),/^public/);
 for(const u of ['/offline/?different=1','/index.html','/account.html','/admin-users.html']){const out=await invoke(u,fixture());assert.notEqual(out.headers.get('x-clc-offline-public'),'1',u)}
});
test('cookie/private/no-store/error/non-HTML responses not made cacheable',async()=>{
 for(const r of [fixture({'set-cookie':'test=1'}),fixture({'cache-control':'private'}),fixture({'cache-control':'no-store'}),fixture({},403),fixture({'content-type':'application/json'})])assert.notEqual((await invoke('/offline/',r)).headers.get('x-clc-offline-public'),'1');
});

test('only exact existing static children Proverbs route can opt in, never school or arbitrary ebooks',async()=>{assert.equal((await invoke('/ebooks/kids-proverbs/',fixture())).headers.get('x-clc-offline-public'),'1');for(const p of ['/ebooks/kids-proverbs/?x=1','/ebooks/other/','/learn-hannah/','/learn-hannah/math/'])assert.notEqual((await invoke(p,fixture())).headers.get('x-clc-offline-public'),'1');assert.notEqual((await invoke('/ebooks/kids-proverbs/',fixture({'cache-control':'private'}))).headers.get('x-clc-offline-public'),'1');});