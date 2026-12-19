// Run with Playwright/Chromium installed: node temp/2026christmas-hannah/reading.browser.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const origin='http://reading.test';
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']}:{});
 try{
  for(const [width,height,touch] of [[390,844,true],[768,1024,true],[834,1194,true],[1024,768,true],[1440,900,false]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/temp/2026christmas-hannah/index.html')return route.fulfill({path:path.join(__dirname,'index.html'),contentType:'text/html'});
    if(u.pathname==='/fonts/BpmfGenSenRounded-R.ttf')return route.fulfill({path:path.join(root,'fonts/BpmfGenSenRounded-R.ttf'),contentType:'font/ttf'});
    return route.abort();
   });
   await page.goto(origin+'/temp/2026christmas-hannah/index.html');
   await page.locator('[data-reading-lang=show2]').click();
   await page.evaluate(()=>document.fonts.ready);
   async function metrics(){
    return page.evaluate(()=>{
     const stage=document.querySelector('#readingShow2'),zh=stage.querySelector('[lang=zh-Hant-TW]'),en=stage.querySelector('[lang=en]');
     return {ratio:parseFloat(getComputedStyle(en).fontSize)/parseFloat(getComputedStyle(zh).fontSize),overflow:[...stage.querySelectorAll('.stage-line')].filter(l=>{const p=l.parentElement,c=getComputedStyle(p);return l.getBoundingClientRect().width>p.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)+1}).length,font:document.fonts.check('24px Bpmf','馬利亞')};
    });
   }
   await page.waitForTimeout(150);
   const m=await metrics();assert(m.font);assert.equal(m.overflow,0);
   if(touch&&width>=600)assert(m.ratio>=.88&&m.ratio<=1.12);
   if(!touch)assert(Math.abs(m.ratio-24/26)<.01);
   await page.locator('#larger').click();await page.waitForTimeout(250);assert.equal((await metrics()).overflow,0);
   await page.locator('#reset').click();
   await page.locator('[data-reading-lang=en]').click();assert.equal(await page.locator('#printA3').isVisible(),false);
   await page.locator('[data-reading-lang=zh]').click();assert(await page.locator('#readingZh').isVisible());
   await page.locator('[data-reading-lang=show2]').click();assert(await page.locator('#printA3').isVisible());
   if(!touch){
    await page.locator('[data-mode=dark]').click();
    // Replace native OS dialog only; the actual A3 document is still constructed.
    await page.evaluate(()=>new MutationObserver(()=>{const f=document.querySelector('iframe[title="A3 表演版列印"]');if(f)f.contentWindow.print=()=>{f.contentWindow.__printed=true};}).observe(document.body,{childList:true}));
    await page.locator('#printA3').click();
    await page.waitForFunction(()=>document.querySelector('iframe[title="A3 表演版列印"]')?.contentWindow.__printed===true);
    const result=await page.evaluate(()=>{
     const d=document.querySelector('iframe[title="A3 表演版列印"]').contentDocument;
     const text=doc=>[...doc.querySelectorAll('#readingShow2 .stage-line')].map(l=>l.textContent);
     return {html:'<!doctype html>'+d.documentElement.outerHTML,lines:text(d),source:text(document),body:d.body.children.length};
    });
    assert.deepEqual(result.lines,result.source);assert.equal(result.body,1);
    const preview=await browser.newPage({viewport:{width:1047,height:1512}});
    await preview.route('**/*',route=>route.request().url()===origin+'/print-preview'?route.fulfill({body:result.html,contentType:'text/html'}):route.request().url()===origin+'/fonts/BpmfGenSenRounded-R.ttf'?route.fulfill({path:path.join(root,'fonts/BpmfGenSenRounded-R.ttf'),contentType:'font/ttf'}):route.abort());
    await preview.goto(origin+'/print-preview');await preview.evaluate(()=>document.fonts.ready);
    const pdf=await preview.pdf({preferCSSPageSize:true,printBackground:true});
    const raw=pdf.toString('latin1');assert.equal((raw.match(/\/Type\s*\/Page\b/g)||[]).length,1,'A3 must be exactly one page');
    const box=raw.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/);assert(box&&Math.abs(Number(box[1])-841.89)<2&&Math.abs(Number(box[2])-1190.55)<2,'A3 portrait');
    if(process.env.READING_PDF)fs.writeFileSync(process.env.READING_PDF,pdf);
    await preview.close();
   }
   console.log('PASS',width,height,m);await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
