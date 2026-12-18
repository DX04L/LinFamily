(function(R){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=(v,n)=>(v%n+n)%n,hit=(a,b,r)=>Math.hypot(a.x-b.x,a.y-b.y)<r;
function rng(seed=1){let n=seed>>>0;return()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function circle(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
function label(g,t,x,y,size=15,c='#e6efff'){g.fillStyle=c;g.font='bold '+size+'px Arial';g.textAlign='center';g.fillText(t,x,y)}
function base(id,w,h,seed){return{id,w,h,level:1,score:0,lives:3,event:null,t:0,random:rng(seed),cool:0,inv:0}}
function damage(s){if(s.inv>0)return false;s.lives--;s.inv=1.2;if(s.lives<=0)s.event='over';return true}
const axis=(k,a,b)=>Number(!!k[b])-Number(!!k[a]);
function repeat(s,dt,fn,delay=.14){s.cool=Math.max(0,s.cool-dt);if(s.cool===0&&fn()){s.cool=delay;return true}return false}
function bg(g,s){rect(g,0,0,s.w,s.h,'#080e20')}
const E={clamp,wrap,hit,rng,rect,circle,label,base,damage,axis,repeat,bg,registry:{}};R.GamesEngine=E;if(typeof module!=='undefined')module.exports=E;
})(globalThis);