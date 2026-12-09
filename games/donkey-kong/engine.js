/* Independent, deterministic platform physics; no DOM or network. */
(function(root){
'use strict';
const H=560, Y=[518,420,322,224,126], R=12;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function create(width=480,level=1,geometry=null){const ys=geometry?.ys||Y,h=geometry?.height||H;
 const s={w:width,h,ys,super:!!geometry,level,score:0,elapsed:0,spawn:0,barrels:[],p:{x:width*.10,y:ys[0],vy:0,floor:0,climb:null,face:1},event:null};
 return s;
}
function platform(s,i){return [i%2?s.w*.13:0,i>0&&i%2===0?s.w*.87:s.w,s.ys[i]]}
function ladder(s,i){return s.w*(i%2===0?.78:.22)}
function ladders(s,i){const main=ladder(s,i);return s.super&&s.w>=800?[main,s.w*.5].sort((a,b)=>a-b):[main]}
function resize(s,w){const ratio=w/s.w;s.p.x*=ratio;for(const b of s.barrels)b.x*=ratio;if(s.p.climbX!=null)s.p.climbX*=ratio;s.w=w}
function step(s,dt,keys){
 if(s.event)return;dt=clamp(dt,0,.035);s.elapsed+=dt;s.spawn-=dt;
 if(s.spawn<=0){s.barrels.push({x:s.w*.10,y:s.ys.at(-1)-R,vy:0,floor:s.ys.length-1,dir:1,jumped:false});s.spawn=Math.max(1.25,3.2-s.level*.16)/(s.super&&s.w>=1000?1.25:1)}
 const p=s.p, dx=Number(!!keys.right)-Number(!!keys.left),dy=Number(!!keys.down)-Number(!!keys.up);
 const oldY=p.y;
 if(p.climb!==null){
  const i=p.climb;p.x=p.climbX??ladder(s,i);p.y+=dy*112*dt;p.vy=0;
  if(p.y<=s.ys[i+1]){p.y=s.ys[i+1];p.floor=i+1;p.climb=null}
  else if(p.y>=s.ys[i]){p.y=s.ys[i];p.floor=i;p.climb=null}
 }else{
  if(p.floor!==null&&dy){const i=dy<0?p.floor:p.floor-1;const near=i>=0&&i<s.ys.length-1?ladders(s,i).find(x=>Math.abs(p.x-x)<20):undefined;if(near!==undefined){p.climb=i;p.climbX=near;p.floor=null;p.x=near;p.y+=dy*112*dt}}
  if(p.climb===null){
   if(dx){p.x=clamp(p.x+dx*155*dt,10,s.w-10);p.face=dx}
   if(p.floor!==null&&keys.jump){p.vy=-340;p.floor=null}
   if(p.floor!==null){const [a,b]=platform(s,p.floor);if(p.x<a||p.x>b){p.floor=null;p.vy=0}}
   if(p.floor===null){p.vy+=800*dt;p.y+=p.vy*dt;if(p.vy>=0)for(let i=s.ys.length-1;i>=0;i--){const [a,b,y]=platform(s,i);if(oldY<=y&&p.y>=y&&p.x>=a&&p.x<=b){p.y=y;p.vy=0;p.floor=i;break}}}
  }
 }
 if(p.y>s.h+24){s.event='lost';return}
 for(const b of s.barrels){
  if(b.floor!==null){b.x+=b.dir*(86+s.level*11)*dt;const [a,z]=platform(s,b.floor);if(b.x<a||b.x>z){b.floor=null;b.vy=0}}
  else{const prev=b.y;b.vy+=650*dt;b.y+=b.vy*dt;for(let i=s.ys.length-1;i>=0;i--){const [a,z,y]=platform(s,i);if(prev+R<=y&&b.y+R>=y&&b.x>=a&&b.x<=z){b.y=y-R;b.floor=i;b.dir=i%2?-1:1;b.vy=0;break}}}
  if(b.floor===0&&b.x>s.w-1)b.y=s.h+30;
  if(Math.abs(p.x-b.x)<19&&Math.abs(p.y-15-b.y)<23){s.event='lost';return}
  if(!b.jumped&&p.floor===null&&p.climb===null&&Math.abs(p.x-b.x)<17&&p.y<b.y-R&&p.y>b.y-80){b.jumped=true;s.score+=100}
 }
 s.barrels=s.barrels.filter(b=>b.y<s.h+25);
 if(p.floor===s.ys.length-1&&p.x>=s.w*.78){s.score+=500+Math.max(0,Math.floor(600-s.elapsed*8));s.event='next'}
}
const api={create,resize,step,platform,ladder,ladders,Y,H,R};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.KongEngine=api;
})(typeof window!=='undefined'?window:globalThis);
