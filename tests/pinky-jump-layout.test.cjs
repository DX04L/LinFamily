const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 for(const [label,width,height,touch] of [['phone portrait',360,640,true],['phone landscape',640,360,true],['desktop landscape',1440,900,false],['desktop portrait',900,1440,false]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,permissions:['clipboard-read','clipboard-write']});
  await context.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:8765/games/pinky-jump/',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>document.querySelector('#pinky-splash')?.remove());
  await page.waitForFunction(()=>!!window.pinkyUI && !!window.pinkyArcade);
  for(const [name,id,primary] of [['start','start-panel','start-btn'],['gameover','gameover-panel','restart-btn'],['record','record-panel','pinky-skip-record']]){
   await page.evaluate(name=>pinkyUI.screen(name),name);
   const panel=page.locator('#'+id),share=panel.locator('[data-pinky-share]'),main=page.locator('#'+primary);
   const [p,s,m]=await Promise.all([panel.boundingBox(),share.boundingBox(),main.boundingBox()]);
   assert(p&&s&&m,label+' '+name+' visible');
   assert(s.x>=p.x&&s.x+s.width<=p.x+p.width+1&&s.y>=p.y&&s.y+s.height<=p.y+p.height+1,label+' share inside panel');
   assert(s.y+s.height<=m.y||s.x+s.width<=m.x||m.x+m.width<=s.x,label+' share does not overlap primary');
   assert(s.x>=0&&s.y>=0&&s.x+s.width<=width+1&&s.y+s.height<=height+1,label+' share inside viewport');
   assert(m.x>=0&&m.x+m.width<=width+1&&m.y>=0&&m.y+m.height<=height+1,label+' primary inside viewport');
   assert(await page.locator('[data-pinky-share]:visible').count()===1,label+' single share');
   await share.click();assert(await page.evaluate(()=>pinkyUI.current())===name,label+' share does not start game');
   if(name==='start'){
    const motion=page.locator('#pinky-start-motion');assert(await motion.isVisible(),label+' status visible');
    const mb=await motion.boundingBox();assert(mb&&mb.y+mb.height<=m.y+1,label+' status above play');
   }
  }
  await page.evaluate(()=>pinkyUI.screen(null));assert(await page.locator('[data-pinky-share]:visible').count()===0,label+' share hidden during run');
  console.log('PASS '+label);await context.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
