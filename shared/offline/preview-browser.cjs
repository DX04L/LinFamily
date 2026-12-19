const {chromium}=require('playwright');const assert=require('node:assert/strict');
const http=require('node:http');const net=require('node:net');
const alias=process.env.OFFLINE_PREVIEW_ALIAS||'integration-offline-entry-20';
if(!['integration-offline-entry-20','integration-offline-release'].includes(alias))throw Error('Invalid preview alias');
// A real network cut, not just Playwright's page network emulation.
// CONNECT tunnels pass HTTPS through unchanged; no TLS interception or credentials.
let disconnected=false;const sockets=new Set();
const proxy=http.createServer((req,res)=>{res.writeHead(503);res.end();});
function track(socket){sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});return socket;}
proxy.on('connect',(req,client,head)=>{
  track(client);const target=/^([a-z0-9.-]+):443$/i.exec(req.url);
  if(disconnected||!target||!target[1].endsWith('.pages.dev')){client.destroy();return}
  const upstream=track(net.connect(443,target[1],()=>{
    if(disconnected){upstream.destroy();client.destroy();return}
    client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    if(head.length)upstream.write(head);upstream.pipe(client);client.pipe(upstream);
  }));
  upstream.on('error',()=>client.destroy());client.on('close',()=>upstream.destroy());
});
function cut(v){disconnected=v;if(v)for(const socket of sockets)socket.destroy();}

const host=p=>'https://'+alias+'.'+p+'.pages.dev';
const paths=['/','/dx/','/dx/sr/','/dx/ya/','/dx/hymn/'];
(async()=>{await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch({proxy:{server:'http://127.0.0.1:'+proxy.address().port}});try{
  const context=await browser.newContext();const page=await context.newPage();page.setDefaultTimeout(25000);
  const origin=host('linfamily');
  if(alias==='integration-offline-release'){
    const native=await page.request.get(origin+'/');assert.equal(native.status(),200);
    assert.match(await native.text(),/src="\/dx\/shared\/widgets\/assist\/assist-bubble\.v1\.js\?v=33"/);
    const asset=await page.request.get(origin+'/dx/shared/widgets/assist/assist-bubble.v1.js?v=33');assert.equal(asset.status(),200);assert.match(await asset.text(),/BUILD = '33'/);
    const legacy=await page.request.get(host('clc-dx04')+'/lf/');assert.equal(legacy.status(),200);assert.match(await legacy.text(),/src="\/shared\/widgets\/assist\/assist-bubble\.v1\.js\?v=33"/);
    console.log('PASS actual LF preview and legacy assistant asset routing');
  }
  async function save(base){
    const url=base+'offline/';
    // The link as opened from ChatGPT contains a known tracking parameter.
    // Click once, verify canonical URL, exact worker and actual saved bytes without relying on reload.
    const tracking=alias==='integration-offline-release'&&base===origin;
    const response=await page.goto(url+(tracking?'?utm_source=chatgpt.com':''),{waitUntil:'domcontentloaded'});assert.equal(response.status(),200,url);
    await page.getByRole('button',{name:'儲存／更新此頁'}).click();
    try {
      await page.waitForFunction(()=>document.getElementById('status')?.textContent.includes('已儲存副本'),null,{timeout:65000});
    } catch (error) {
      const diagnosis=await page.evaluate(async()=>({
        status:document.getElementById('status')?.textContent,
        scope:(await navigator.serviceWorker.getRegistration(location.href))?.scope,
        controller:navigator.serviceWorker.controller?.scriptURL
      })).catch(()=>null);
      throw new Error('Mounted offline save failed at '+url+': '+JSON.stringify(diagnosis),{cause:error});
    }
    assert.equal(page.url(),url);
    const saved=await page.evaluate(async()=>{const u=new URL(location.href),scope=new URL('../',u),key='clc-offline-'+scope.pathname+'-5-integration';const r=await(await caches.open(key)).match(u.href);return !!r&&r.headers.get('x-clc-offline-public')==='1'&&Number(r.headers.get('x-clc-cached-at'))>0});assert(saved,'explicit save must persist exact public response');
    const details=await page.evaluate(async()=>({scope:(await navigator.serviceWorker.getRegistration(location.href))?.scope,controller:navigator.serviceWorker.controller?.scriptURL}));
    assert.equal(details.scope,base);assert.equal(details.controller,base+'sw.js');
    console.log('PASS actual scope '+base);
  }
  for(const path of paths)await save(origin+path);
  await page.goto(origin+'/dx/ya/offline/',{waitUntil:'domcontentloaded'});
  // Actual public hymn endpoint + shared snapshot store, without login or user data.
  const savedHymn=await page.evaluate(async()=>{
    const scope=new URL('../',location.href);
    const request=async path=>{const r=await fetch(new URL(path,scope),{credentials:'omit',cache:'no-store'});if(!r.ok)throw Error('Public hymn endpoint HTTP '+r.status);return r.json()};
    const suggestions=await request('api/hymn-suggest?q='+encodeURIComponent('恩典'));
    for(const item of (suggestions.items||[]).filter(x=>/^[a-f0-9]{24}$/.test(x.id)&&!x.lyricsMissing).slice(0,5)){
      const d=await request('api/hymn-search?source=1&id='+encodeURIComponent(item.id));
      if(d.found!==true||!d.title||!d.lyrics?.trim())continue;
      const store=CLCOfflineText.createTextSnapshotStore(localStorage,scope.href,'hymns');
      store.save({id:item.id,title:d.title,text:d.lyrics});
      return {id:item.id,title:d.title,length:d.lyrics.length};
    }
    throw Error('No readable public hymn fixture');
  });
  console.log('PASS actual public hymn endpoint and shared snapshot save (no lyrics logged)');
  // Independent Hymn System mount uses the same shared engine and its own app scope.
  await page.goto(origin+'/dx/hymn/offline/',{waitUntil:'domcontentloaded'});
  const hymnApp=await page.evaluate(async()=>{
    const scope=new URL('../',location.href);const store=CLCOfflineText.createTextSnapshotStore(localStorage,scope.href,'hymns');
    const q=async p=>{const r=await fetch(new URL(p,scope),{credentials:'omit',cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
    for(const x of ((await q('api/hymn-suggest?q='+encodeURIComponent('恩典'))).items||[]).filter(x=>/^[a-f0-9]{24}$/.test(x.id)&&!x.lyricsMissing).slice(0,5)){const d=await q('api/hymn-search?source=1&id='+encodeURIComponent(x.id));if(d.found&&d.title&&d.lyrics?.trim()){store.save({id:x.id,title:d.title,text:d.lyrics});return {title:d.title,length:d.lyrics.length}}}
    throw Error('No eligible Hymn System public fixture');
  });
  const hymnChart=await page.evaluate(async()=>{
    const scope=new URL('../',location.href),store=CLCOfflineText.createTextSnapshotStore(localStorage,scope.href,'chords');
    for(const title of ['神本為大','信心英雄','恩典']){
      const list=await fetch(new URL('api/hymn-suggest?q='+encodeURIComponent(title),scope),{credentials:'omit',cache:'no-store'});
      if(!list.ok)continue;
      for(const x of ((await list.json()).items||[]).filter(x=>/^[a-f0-9]{24}$/.test(x.id)).slice(0,6)){
        const r=await fetch(new URL('api/hymn-offline-chord?id='+x.id,scope),{credentials:'omit',cache:'no-store'});
        if(!r.ok)continue;const d=await r.json();
        if(!d.found||d.id!==x.id||!d.text?.trim())continue;
        store.save({id:d.id,title:d.title,text:d.text});return {title:d.title,length:d.text.length};
      }
    }
    throw Error('No public chart fixture at mounted Hymn System');
  });
  // Exercise the deployed shared binary adapter in the actual mounted origin.
  // Synthetic chart image only; the real A4 renderer is separately tested in Hymn CI.
  await page.evaluate(async()=>{
    const scope=new URL('../',location.href);
    const canvas=document.createElement('canvas');canvas.width=794;canvas.height=1123;
    const g=canvas.getContext('2d');g.fillStyle='white';g.fillRect(0,0,794,1123);g.fillStyle='black';g.font='32px sans-serif';g.fillText('A4 fixture: | F | Gm | C |',40,100);
    const image=await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('fixture encode')),'image/jpeg',.88));
    const store=CLCOfflinePages.createPageSnapshotStore(scope.href,'chord-a4');
    await store.save({id:'mounted-a4-fixture',title:'A4 掛載驗收範本',pages:[image]});
    const sibling=CLCOfflinePages.createPageSnapshotStore(new URL('../../ya/',scope).href,'chord-a4');
    if((await sibling.read()).length!==0)throw Error('binary snapshot scope leak');
  });
  // Synthetic 16:9 snapshot exercises the actual deployed binary reader, not real song content.
  await page.evaluate(async()=>{
    const scope=new URL('../',location.href),canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
    const g=canvas.getContext('2d');g.fillStyle='#0a0c10';g.fillRect(0,0,1280,720);g.fillStyle='white';g.font='48px sans-serif';g.fillText('PPT fixture',40,100);
    const image=await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('fixture encode')),'image/jpeg',.88));
    const store=CLCOfflinePages.createPageSnapshotStore(scope.href,'hymn-ppt');await store.save({id:'mounted-ppt-fixture',title:'PPT 掛載驗收範本',pages:[image]});
    const a4=CLCOfflinePages.createPageSnapshotStore(scope.href,'chord-a4');if((await a4.read()).some(d=>d.id==='mounted-ppt-fixture'))throw Error('collection leak');
    const sibling=CLCOfflinePages.createPageSnapshotStore(new URL('../../ya/',scope).href,'hymn-ppt');if((await sibling.read()).length)throw Error('scope leak');
  });
  // QT reads public devotionals only, independently of private annotations.
  // Use a credentialless REST read of one actual published date; no text logged.
  const qtConfig=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../../QT/index.html'),'utf8');
  const qtProject=qtConfig.match(/projectId:\s*"([^"]+)"/)?.[1],qtKey=qtConfig.match(/apiKey:\s*"([^"]+)"/)?.[1];
  if(!qtProject||!qtKey)throw Error('QT public client config unavailable');
  function decode(v){if('stringValue' in v)return v.stringValue;if('integerValue' in v)return Number(v.integerValue);if('doubleValue' in v)return v.doubleValue;if('booleanValue' in v)return v.booleanValue;if('mapValue' in v)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,val])=>[k,decode(val)]));if('arrayValue' in v)return(v.arrayValue.values||[]).map(decode);return null}
  let qtPublic=null;
  for(let i=0;i<7;i++){
    const date=new Date(Date.now()+8*3600000-i*86400000).toISOString().slice(0,10);
    const endpoint='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(qtProject)+'/databases/(default)/documents/devotionals/'+date+'?key='+encodeURIComponent(qtKey);
    const r=await fetch(endpoint,{headers:{Referer:origin+'/QT/'},signal:AbortSignal.timeout(15000)});
    if(r.status===404)continue;
    if(!r.ok)throw Error('QT anonymous public Firestore HTTP '+r.status);
    const d=await r.json();qtPublic={...Object.fromEntries(Object.entries(d.fields||{}).map(([k,val])=>[k,decode(val)])),date};break;
  }
  assert(qtPublic,'No published QT fixture');
  const qtResponse=await page.goto(origin+'/QT/offline/',{waitUntil:'domcontentloaded'});assert.equal(qtResponse.status(),200);assert.equal((await qtResponse.allHeaders())['x-clc-offline-public'],'1');
  await page.addScriptTag({url:origin+'/QT/offline-adapter.js?v=1'});
  const qtSaved=await page.evaluate(entry=>{
    const doc=CLCQTOffline.project(entry);if(!doc)throw Error('Public QT exceeds projection bounds or invalid data');
    const store=CLCOfflineText.createTextSnapshotStore(localStorage,new URL('../../',location.href).href,'qt-public');
    store.save(doc);return {title:doc.title,length:doc.text.length};
  },qtPublic);
  await page.getByRole('button',{name:'儲存／更新此頁'}).click();
  await page.waitForFunction(()=>document.getElementById('status')?.textContent.includes('已儲存副本'));
  console.log('PASS actual public QT devotional projection and reader preparation (no content logged)');
  // Every mounted cache coexists in a single browser profile; parent must never delete child cache.
  assert.equal(await page.evaluate(async()=>{const keys=await caches.keys();return ['/','/dx/','/dx/sr/','/dx/ya/','/dx/hymn/'].every(p=>keys.includes('clc-offline-'+p+'-5-integration'));}),true);
  if(alias==='integration-offline-release'){
    const school=await page.goto(origin+'/learn-hannah/offline/',{waitUntil:'domcontentloaded'});assert.equal(school.status(),200);assert.equal((await school.allHeaders())['x-clc-offline-public'],'1');
    assert.equal(await page.locator('#reviewList details').count(),0);
    await page.getByRole('button',{name:'儲存／更新此頁'}).click();await page.waitForFunction(()=>document.getElementById('status')?.textContent.includes('已儲存副本'));
    console.log('PASS deployed school offline shell prepared without account or content');
  }
  const book=await page.goto(origin+'/ebooks/kids-proverbs/',{waitUntil:'domcontentloaded'});assert.equal(book.status(),200);assert.equal((await book.allHeaders())['x-clc-offline-public'],'1');
  await page.waitForFunction(()=>document.getElementById('loader')?.classList.contains('hidden'));
  await page.locator('#book-canvas').waitFor();assert.equal(await page.locator('#page-label').textContent(),'封面');
  console.log('PASS actual public Proverbs ebook original reader online');
  await page.goto(origin+'/temp/2026christmas-hannah/',{waitUntil:'domcontentloaded'});await page.locator('#readingTitle').waitFor();
  console.log('PASS actual reader online');
  cut(true);await context.setOffline(true);
  if(alias==='integration-offline-release'){
    await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await page.getByRole('link',{name:'離線閱讀｜DX Desktop'}).click();
    await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
    await page.goto(origin+'/dx/',{waitUntil:'domcontentloaded'});
    for(const label of ['YA Portal','SR Portal','Hymn System'])await page.getByRole('link',{name:'離線閱讀｜'+label}).waitFor();
    await page.getByRole('link',{name:'離線閱讀｜YA Portal'}).click();
    await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
    console.log('PASS normal LF and DX offline entry links to prepared child guides');
  }
  for(const path of paths){
    const result=await page.goto(origin+path+'offline/',{waitUntil:'domcontentloaded'});
    console.log('offline navigation '+path+' status='+result.status()+' fromSW='+result.fromServiceWorker());
    await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
    console.log('PASS actual mounted offline reload '+path);
  }
  await page.goto(origin+'/dx/ya/offline/',{waitUntil:'domcontentloaded'});
  await page.getByText(savedHymn.title,{exact:true}).click();
  assert.equal(await page.locator('#hymnSavedList details > div').evaluate(e=>e.textContent.length),savedHymn.length);
  await page.getByRole('button',{name:'移除此首'}).click();
  await page.getByText('尚未儲存任何詩歌').waitFor();
  console.log('PASS actual mounted hymn offline text and deletion while disconnected');
  await page.goto(origin+'/dx/hymn/offline/',{waitUntil:'domcontentloaded'});
  await page.locator('#hymnSavedList').getByText(hymnApp.title,{exact:true}).click();
  assert.equal(await page.locator('#hymnSavedList details > div').evaluate(e=>e.textContent.length),hymnApp.length);
  await page.getByRole('button',{name:'移除此首'}).click();
  await page.getByText('尚未儲存任何詩歌').waitFor();
  console.log('PASS independent Hymn System mounted offline snapshot and isolation from old YA');
  await page.locator('#chordSavedList').getByText(hymnChart.title,{exact:true}).click();
  assert.equal(await page.locator('#chordSavedList pre').evaluate(e=>e.textContent.length),hymnChart.length);
  await page.getByRole('button',{name:'移除此和弦譜'}).click();
  await page.getByText('尚未儲存任何和弦譜').waitFor();
  console.log('PASS mounted public original-key chord snapshot after physical network cut');
  await page.locator('#a4List summary').click();
  await page.waitForFunction(()=>{const img=document.querySelector('#a4List img');return img?.complete&&img.naturalWidth===794&&img.naturalHeight===1123});
  await page.getByRole('button',{name:'移除此 A4 譜面'}).click();
  await page.getByText('尚未儲存 A4 譜面').waitFor();
  console.log('PASS actual mounted A4 JPEG snapshot decoding, scope isolation and removal while disconnected');
  await page.locator('#pptSavedList summary').click();
  await page.waitForFunction(()=>{const img=document.querySelector('#pptSavedList img');return img?.complete&&img.naturalWidth===1280&&img.naturalHeight===720});
  await page.getByRole('button',{name:'移除此 PPT 投影片'}).click();
  await page.getByText('尚未儲存 PPT 投影片').waitFor();
  console.log('PASS actual mounted 16:9 PPT JPEG snapshot decoding, collection isolation and removal while disconnected');




  await page.goto(origin+'/QT/offline/',{waitUntil:'domcontentloaded'});
  await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
  await page.locator('#qtSavedList summary').filter({hasText:qtSaved.title}).waitFor();
  assert.equal(await page.locator('#qtSavedList .text').evaluate(e=>e.textContent.length),qtSaved.length);
  await page.getByRole('button',{name:'移除此篇'}).click();
  await page.getByText('尚未儲存靈修').waitFor();
  console.log('PASS deployed QT public content offline read and removal after physical network cut');
  if(alias==='integration-offline-release'){
    const shell=await page.goto(origin+'/learn-hannah/offline/',{waitUntil:'domcontentloaded'});assert.equal(shell.status(),200);assert(shell.fromServiceWorker());
    await page.getByText('尚無有效離線教材',{exact:false}).waitFor();
    assert.equal(await page.locator('#reviewList details').count(),0);
    console.log('PASS physically disconnected deployed school shell remains locked without a verified account');
  }
  const offlineBook=await page.goto(origin+'/ebooks/kids-proverbs/',{waitUntil:'domcontentloaded'});assert.equal(offlineBook.status(),200);assert(offlineBook.fromServiceWorker());
  await page.waitForFunction(()=>document.getElementById('loader')?.classList.contains('hidden'));
  await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
  const oldLabel=await page.locator('#page-label').textContent();await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(old=>document.getElementById('page-label')?.textContent!==old,oldLabel);
  assert(await page.locator('#book-canvas').isVisible());
  console.log('PASS actual public Proverbs ebook original canvas and page turning while physically disconnected');
  await page.goto(origin+'/temp/2026christmas-hannah/',{waitUntil:'domcontentloaded'});assert.match(await page.locator('#readingTitle').innerText(),/路加福音|Luke/);
  await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
  await page.goto(origin+'/dx/ya/offline/?not-approved=1',{waitUntil:'domcontentloaded'}).then(r=>assert.equal(r.status(),503));
  cut(false);await context.setOffline(false);
  // Clearing one station's public snapshot must not affect other station caches.
  await page.goto(origin+'/dx/sr/offline/',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'清除本站公開離線副本'}).click();
  await page.waitForFunction(()=>document.getElementById('status')?.textContent.includes('尚無有效離線副本'));
  cut(true);await context.setOffline(true);
  const cleared=await page.reload({waitUntil:'domcontentloaded'});assert.equal(cleared.status(),503);
  await page.goto(origin+'/dx/ya/offline/',{waitUntil:'domcontentloaded'});await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
  console.log('PASS mounted scopes coexist and scoped clearing is isolated');
  await context.close();cut(false);
  for(const p of ['clc-dx04','clc-sr-portal','clc-ya-portal']){
    // A new profile for each native origin, not the LF sandbox.
    const ctx=await browser.newContext();const tab=await ctx.newPage();tab.setDefaultTimeout(25000);
    const base=host(p)+'/';await tab.goto(base+'offline/',{waitUntil:'domcontentloaded'});
    await tab.getByRole('button',{name:'儲存／更新此頁'}).click();
    await tab.waitForFunction(()=>document.getElementById('status')?.textContent.includes('已儲存副本'));
    assert.equal(await tab.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),base+'sw.js');
    cut(true);await ctx.setOffline(true);await tab.reload({waitUntil:'domcontentloaded'});await tab.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
    await ctx.close();cut(false);console.log('PASS native offline '+p);
  }
}finally{await browser.close();cut(true);proxy.close()}})().catch(e=>{console.error(e);process.exitCode=1});
