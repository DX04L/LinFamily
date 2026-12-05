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
   if(name!=='record'){
    const motion=panel.locator('.pinky-mode-status'),toggle=panel.locator('.pinky-mode-toggle');
    assert(await motion.isVisible()&&await toggle.isVisible(),label+' status/toggle visible');
    const mb=await motion.boundingBox(),tb=await toggle.boundingBox();assert(mb&&tb&&tb.y+tb.height<=mb.y+1&&mb.y+mb.height<=m.y+1,label+' toggle/status above play');
    await panel.locator('[data-local-mode="touch"]').click();
    assert(await panel.locator('[data-local-mode="touch"]').getAttribute('aria-pressed')==='true',label+' touch selected');
    assert(await page.evaluate(()=>localStorage.getItem('pinky-control-mode'))==='touch',label+' preference stored');
    assert(await page.evaluate(()=>pinkyUI.current())===name,label+' mode switch does not start game');
    assert(await panel.locator('[data-local-mode="touch"]').evaluate(el=>getComputedStyle(el).boxShadow)==='none',label+' no block shadow');
   }
  }
  await page.evaluate(()=>pinkyUI.screen(null));assert(await page.locator('[data-pinky-share]:visible').count()===0,label+' share hidden during run');
  // Synthetic touch events test the actual gesture state machine; browser/physical gestures still need real-device testing.
  const pull=async(screen)=>{
   await page.evaluate(screen=>{pinkyUI.screen(screen);const el=document.getElementById('game-canvas');
    const send=(type,y)=>{const t=new Touch({identifier:7,target:el,clientX:80,clientY:y});el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[t],changedTouches:[t]}));};
    send('touchstart',60);send('touchmove',160);
   },screen);
   return page.locator('#pinky-refresh-indicator').evaluate(el=>Number(el.style.opacity));
  };
  assert(await pull(null)===0,label+' playing blocks pull');
  assert(await pull('record')===0,label+' record blocks pull');
  assert(await pull('start')>0,label+' idle start pull allowed');
  await page.evaluate(()=>document.getElementById('game-canvas').dispatchEvent(new TouchEvent('touchcancel',{bubbles:true})));
  assert(await pull('gameover')>0,label+' idle gameover pull allowed');
  await page.evaluate(()=>document.getElementById('game-canvas').dispatchEvent(new TouchEvent('touchcancel',{bubbles:true})));
  assert(await page.locator('html').evaluate(el=>getComputedStyle(el).overscrollBehaviorY)==='none',label+' native overscroll blocked');
  console.log('PASS '+label);await context.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
