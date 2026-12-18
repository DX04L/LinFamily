const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),origin='https://fixture.test';
(async()=>{const browser=await chromium.launch();try{
 const ctx=await browser.newContext(),page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(origin+'/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:r.request().url().endsWith('/offline/')?fs.readFileSync(path.join(root,'QT/offline/index.html')):'<!doctype html><html><head><meta charset="utf-8"></head><body><button id="qt-offline-save">Save</button><p id="qt-offline-status" hidden></p></body></html>'}));
 await page.goto(origin+'/QT/');
 await page.addScriptTag({path:path.join(root,'shared/offline/text-snapshots.v1.js')});await page.addScriptTag({path:path.join(root,'QT/offline-adapter.js')});
 await page.evaluate(()=>{window.$=id=>document.getElementById(id);window.denial=true;window.reads=0;window.readRecent=async serverOnly=>{if(!serverOnly)throw Error('must verify server');window.reads++;if(window.denial)throw Error('denied');return [{date:'2026-12-09',scripture:{reference:'Fixture 1',verses:[{verse:1,text:'公開經文'}]},grownUpContent:{daily_context:'成人內容'},kids_content:{bible_story_ruby:'兒童故事'},annotations:'PRIVATE FIXTURE'},{date:'2026-12-08',scripture:{reference:'Fixture 2',verses:[{verse:2,text:'前日內容'}]}}]};});
 const html=fs.readFileSync(path.join(root,'QT/index.html'),'utf8');await page.addScriptTag({content:html.slice(html.indexOf("$('qt-offline-save').addEventListener"),html.indexOf('function cachedRecent()'))});
 assert.equal(await page.evaluate(()=>reads),0);await page.click('#qt-offline-save');await page.waitForFunction(()=>document.getElementById('qt-offline-status').textContent.includes('未能更新'));
 assert.equal(await page.evaluate(()=>CLCOfflineText.createTextSnapshotStore(localStorage,location.origin+'/','qt-public').read().length),0);
 await page.evaluate(()=>{window.denial=false;});await page.click('#qt-offline-save');await page.waitForFunction(()=>document.getElementById('qt-offline-status').textContent.includes('已儲存 2 篇'));
 assert.equal(await page.evaluate(()=>Object.values(localStorage).some(v=>v.includes('PRIVATE FIXTURE'))),false);
 await page.goto(origin+'/QT/offline/');await page.getByText('已儲存 2 篇',{exact:true}).waitFor();assert.equal(await page.locator('#qtSavedList details').count(),2);
 assert(await page.getByText('兒童故事',{exact:false}).isVisible());await page.locator('#qtSavedList details').first().getByRole('button',{name:'移除此篇'}).click();await page.getByText('已儲存 1 篇',{exact:true}).waitFor();assert.deepEqual(errors,[]);await ctx.close();console.log('PASS QT actual save handler server-only denial, public projection, adult/child reader and removal');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
