const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../js/lf-music.js'),'utf8');
const part=code.slice(code.indexOf('  var parkedFontFrame = null;'),code.indexOf('  // 框裡的下拉重新整理'));
const fakeFrame=url=>({contentWindow:{location:{href:url,replace(v){this.href=v}}},style:{},__loadAt:1,remove(){this.removed=true},setAttribute(){}});
const init=new Function('URL','document','location','shell','bindFrame','settle','showState','rememberBg','initial','let frame=initial,loaded=true;'+part+'\nreturn {navFrame,discardParkedFont,fontStudioHref,getFrame:()=>frame,getParked:()=>parkedFontFrame};');
function fixture(){
 const a=fakeFrame('https://linfamily.pages.dev/open.html?u=https%3A%2F%2Flinfamily.pages.dev%2Ffont-studio%2F');
 const ctx=init(URL,{createElement:()=>fakeFrame('about:blank')},{href:'https://linfamily.pages.dev/',origin:'https://linfamily.pages.dev'},{appendChild(){}},()=>{},()=>{},()=>{},()=>{},a);
 return {a,ctx};
}
test('home and other app keep original context attached; restore without navigation',()=>{
 const {a,ctx}=fixture();ctx.navFrame('about:blank');assert.equal(ctx.getParked(),a);assert.equal(a.removed,undefined);assert.equal(a.style.display,'none');
 ctx.navFrame('https://linfamily.pages.dev/QT/');assert.equal(ctx.getParked(),a);
 ctx.navFrame('https://linfamily.pages.dev/font-studio/');assert.equal(ctx.getFrame(),a);assert.ok(a.contentWindow.location.href.includes('open.html'));assert.equal(a.style.display,'');
 ctx.navFrame('https://linfamily.pages.dev/font-studio/');assert.equal(ctx.getFrame(),a);
});
test('logout can unload active frame or discard parked frame',()=>{
 const {a,ctx}=fixture();ctx.navFrame('about:blank');ctx.discardParkedFont();assert.equal(a.removed,true);assert.equal(ctx.getParked(),null);
 ctx.navFrame('https://linfamily.pages.dev/font-studio/');ctx.navFrame('about:blank',true);assert.equal(ctx.getFrame().contentWindow.location.href,'about:blank');assert.equal(ctx.getParked(),null);
});
test('rapid switch during loading retains the requested Font Studio frame',()=>{
 const {a,ctx}=fixture();ctx.navFrame('about:blank',true);ctx.navFrame('https://linfamily.pages.dev/font-studio/');a.contentWindow.location.href='about:blank';
 ctx.navFrame('https://linfamily.pages.dev/QT/');assert.equal(ctx.getParked(),a);
});
test('only same-origin Font Studio is recognized, not remote or unrelated app',()=>{
 const {ctx}=fixture();assert.ok(ctx.fontStudioHref('https://linfamily.pages.dev/font-studio/'));assert.ok(!ctx.fontStudioHref('https://evil.test/font-studio/'));assert.ok(!ctx.fontStudioHref('https://linfamily.pages.dev/open.html?u=https%3A%2F%2Fevil.test%2Ffont-studio%2F'));assert.ok(!ctx.fontStudioHref('https://linfamily.pages.dev/QT/'));
});
