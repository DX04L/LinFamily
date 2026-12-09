const {chromium}=require('playwright');const assert=require('node:assert/strict');
const alias='integration-offline-entry-20';
const host=p=>'https://'+alias+'.'+p+'.pages.dev';
const paths=['/','/dx/','/dx/sr/','/dx/ya/'];
(async()=>{const browser=await chromium.launch();try{
  const context=await browser.newContext();const page=await context.newPage();page.setDefaultTimeout(25000);
  const origin=host('linfamily');
  async function save(base){
    const url=base+'offline/';
    const response=await page.goto(url,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200,url);
    await page.getByRole('button',{name:'儲存／更新此頁'}).click();
    await page.waitForFunction(()=>document.getElementById('status')?.textContent.includes('已儲存副本'));
    const details=await page.evaluate(async()=>({scope:(await navigator.serviceWorker.getRegistration(location.href))?.scope,controller:navigator.serviceWorker.controller?.scriptURL}));
    assert.equal(details.scope,base);assert.equal(details.controller,base+'sw.js');
    console.log('PASS actual scope '+base);
  }
  for(const path of paths)await save(origin+path);
  // Every mounted cache coexists in a single browser profile; parent must never delete child cache.
  assert.equal(await page.evaluate(async()=>{const keys=await caches.keys();return ['/','/dx/','/dx/sr/','/dx/ya/'].every(p=>keys.includes('clc-offline-'+p+'-5-integration'));}),true);
  await page.goto(origin+'/family/temp/',{waitUntil:'domcontentloaded'});await page.locator('#readingTitle').waitFor();
  await context.setOffline(true);
  for(const path of paths){
    await page.goto(origin+path+'offline/',{waitUntil:'domcontentloaded'});
    await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
    console.log('PASS actual mounted offline reload '+path);
  }
  await page.goto(origin+'/family/temp/',{waitUntil:'domcontentloaded'});assert.match(await page.locator('#readingTitle').innerText(),/路加福音|Luke/);
  await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
  await page.goto(origin+'/dx/ya/offline/?not-approved=1',{waitUntil:'domcontentloaded'}).then(r=>assert.equal(r.status(),503));
  await context.setOffline(false);
  // Clearing one station's public snapshot must not affect other station caches.
  await page.goto(origin+'/dx/sr/offline/',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'清除本站公開離線副本'}).click();
  await page.waitForFunction(()=>document.getElementById('status')?.textContent.includes('尚無有效離線副本'));
  await context.setOffline(true);
  const cleared=await page.reload({waitUntil:'domcontentloaded'});assert.equal(cleared.status(),503);
  await page.goto(origin+'/dx/ya/offline/',{waitUntil:'domcontentloaded'});await page.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
  console.log('PASS mounted scopes coexist and scoped clearing is isolated');
  await context.close();
  for(const p of ['clc-dx04','clc-sr-portal','clc-ya-portal']){
    // A new profile for each native origin, not the LF sandbox.
    const ctx=await browser.newContext();const tab=await ctx.newPage();tab.setDefaultTimeout(25000);
    const base=host(p)+'/';await tab.goto(base+'offline/',{waitUntil:'domcontentloaded'});
    await tab.getByRole('button',{name:'儲存／更新此頁'}).click();
    await tab.waitForFunction(()=>document.getElementById('status')?.textContent.includes('已儲存副本'));
    assert.equal(await tab.evaluate(()=>navigator.serviceWorker.controller?.scriptURL),base+'sw.js');
    await ctx.setOffline(true);await tab.reload({waitUntil:'domcontentloaded'});await tab.getByRole('status').filter({hasText:'離線閱讀・上次更新'}).waitFor();
    await ctx.close();console.log('PASS native offline '+p);
  }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
