const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../..');let version='update-a',cut=false;
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://local'),rel=u.pathname.replace(/^\/dx\/ya\//,'/');if(cut){req.socket.destroy();return}
 let body,headers={'cache-control':'no-store','content-type':'application/javascript'};
 if(rel==='/sw.js')body="importScripts('./shared/offline/public-reading.v1.js','./shared/offline/offline-navigation.v2.js');installOfflineNavigation({title:'Upgrade fixture',version:'"+version+"',assets:['asset.js'],publicReading:[{path:'offline/',kind:'page'}]});";
 else if(rel==='/asset.js')body="window.assetVersion="+JSON.stringify(version);
 else if(rel.startsWith('/shared/offline/')&&/\/(public-reading\.v1|offline-navigation\.v2)\.js$/.test(rel))body=fs.readFileSync(path.join(root,rel.slice(1)));
 else if(rel==='/offline/'){headers={'cache-control':'public, max-age=0','content-type':'text/html; charset=utf-8','x-clc-offline-public':'1'};body='<!doctype html><html><body><h1>Saved reading page</h1></body></html>'}
 else{res.writeHead(404);res.end();return}res.writeHead(200,headers);res.end(body);
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{browser=await chromium.launch();const ctx=await browser.newContext();const origin='http://127.0.0.1:'+server.address().port;const pages=[];
 for(const base of ['/','/dx/ya/']){const page=await ctx.newPage();await page.goto(origin+base+'offline/');
  await page.evaluate(async()=>{const scope=new URL('../',location.href);await navigator.serviceWorker.register(new URL('sw.js',scope),{scope:scope.href,updateViaCache:'none'});await navigator.serviceWorker.ready;});
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);await page.reload();
  const key='clc-offline-'+base+'-5-integration',stamp=await page.evaluate(async k=>Number((await(await caches.open(k)).match(location.href))?.headers.get('x-clc-cached-at')),key);assert(stamp>0);
  await page.evaluate(()=>localStorage.setItem('update-fixture-text','downloaded content'));
  pages.push({base,page,key,stamp});
 }
 version='update-b';
 for(const {base,page,key,stamp} of pages){
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration(location.href);const changed=new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('controller change timeout')),20000);navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(t);resolve()},{once:true});});await reg.update();await changed;});
  // Observe cache keys, active registration, timestamp and new program content together.
  const handle=await page.waitForFunction(async({base,key})=>{
    const keys=await caches.keys(),reg=await navigator.serviceWorker.getRegistration(location.href);
    const newKey='clc-offline-'+base+'-assets-update-b',oldKey='clc-offline-'+base+'-assets-update-a';
    if(reg?.active?.state!=='activated'||!keys.includes(newKey)||keys.includes(oldKey))return false;
    const response=await(await caches.open(key)).match(location.href),asset=await(await caches.open(newKey)).match(new URL('../asset.js',location.href).href);
    return{keys,stamp:Number(response?.headers.get('x-clc-cached-at')),asset:await asset?.text(),text:localStorage.getItem('update-fixture-text')};
  },{base,key},{timeout:20000});
  const result=await handle.jsonValue();await handle.dispose();console.log('upgrade diagnostic',base,JSON.stringify(result.keys));
  assert.equal(result.stamp,stamp);assert.equal(result.text,'downloaded content');assert.match(result.asset,/update-b/);assert(!result.keys.includes('clc-offline-'+base+'-assets-update-a'));assert(result.keys.includes('clc-offline-/dx/ya/-5-integration'));assert(result.keys.includes('clc-offline-/-5-integration'));
 }
 cut=true;await ctx.setOffline(true);
 for(const {base,page} of pages){const res=await page.reload({waitUntil:'domcontentloaded'});assert.equal(res.status(),200);assert(res.fromServiceWorker());await page.getByText('Saved reading page',{exact:true}).waitFor();await page.addScriptTag({url:origin+base+'asset.js'});assert.equal(await page.evaluate(()=>window.assetVersion),'update-b');await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();console.log('PASS actual worker upgrade retains downloaded page and timestamp, updated code assets, scope '+base)}
 await ctx.close();
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});