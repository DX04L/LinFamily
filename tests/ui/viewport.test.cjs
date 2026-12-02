// Run: node tests/ui/viewport.test.cjs (no dependencies).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.resolve(__dirname,'../../shared/ui/viewport.v1.js'),'utf8');
const install = new Function('window',src);
function win(h,vh=h,top=0,origin='https://clc-dx04.pages.dev') {
  const listeners=new Map();
  const w={location:{origin},innerHeight:h,document:{documentElement:{clientHeight:h}},
    visualViewport:{height:vh,offsetTop:top},listeners,
    addEventListener(t,fn){listeners.set(t,fn)},
    removeEventListener(t,fn){if(listeners.get(t)===fn)listeners.delete(t)}};
  w.parent=w;
  w.visualViewport.addEventListener=w.addEventListener;
  w.visualViewport.removeEventListener=w.removeEventListener;
  return w;
}
function frame(w,p,top=0,border=0,extra={}) {
  w.parent=p;
  w.frameElement={ownerDocument:p.document,clientTop:border,clientHeight:w.innerHeight,
    offsetHeight:w.innerHeight+border*2,offsetWidth:400,
    getBoundingClientRect(){return {top,height:w.innerHeight+border*2,width:400}},...extra};
  install(w); return w;
}
const expected=(top,bottom,source)=>({top,bottom,height:bottom-top,source});
const parent=win(800,500);install(parent);
assert.deepStrictEqual(parent.CLCViewport.read(),expected(0,500,'local'));
const child=frame(win(800),parent);
assert.deepStrictEqual(child.CLCViewport.read(),expected(0,500,'parent'));
parent.visualViewport.height=800;
assert.deepStrictEqual(child.CLCViewport.read(),expected(0,800,'parent'));
parent.visualViewport.height=400;parent.visualViewport.offsetTop=100;
const offset=frame(win(700),parent,40,2);
assert.deepStrictEqual(offset.CLCViewport.read(),expected(58,458,'parent'));
const cross=frame(win(800,800,0,'https://other.example'),parent);
assert.deepStrictEqual(cross.CLCViewport.read(),expected(0,800,'unsupported-frame'));
const nested=frame(win(700),child);
assert.deepStrictEqual(nested.CLCViewport.read(),expected(0,700,'unsupported-frame'));
const scaled=frame(win(700),parent,0,0,{getBoundingClientRect(){return {top:0,height:350,width:200}}});
assert.deepStrictEqual(scaled.CLCViewport.read(),expected(0,700,'unsupported-frame'));
assert.deepStrictEqual(parent.CLCViewport.project({top:200,bottom:500},{top:0,borderTop:0},100),expected(100,100,'parent'));
assert.deepStrictEqual(parent.CLCViewport.project({top:0,bottom:300},{top:400,borderTop:0},500),expected(0,0,'parent'));
let called=0;const stop=child.CLCViewport.subscribe(()=>called++);
parent.listeners.get('resize')();assert.equal(called,1);
stop();assert.equal(parent.listeners.size,0);
console.log('Viewport v1: 11 checks passed');
