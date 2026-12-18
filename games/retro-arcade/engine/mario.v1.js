/* Mario Bros. 1983-style single-screen platform play: pipes, underside bump, POW. */
(function(E){'use strict';const {base,clamp,wrap,rect,circle,label,bg,damage,axis}=E;
function create(id,w,h,seed,mode){const s=base(id,w,h,seed);s.adaptive=mode?mode!=='original':w!==448||h!==416;s.n=s.adaptive?Math.max(3,Math.ceil((h-98)/96)+1):4;s.p={x:w*.5,y:h-30,vy:0,ground:0,face:1};s.enemies=[];s.timer=.8;s.spawned=0;s.kills=0;s.pow=3;return s}
function decks(s){let out=[{a:0,b:s.w,y:s.h-29,i:0}];for(let i=1;i<s.n;i++){let y=s.h-29-i*(s.h-98)/(s.n-1);if(s.adaptive&&s.w>700){const n=Math.max(3,Math.round(s.w/240)),span=s.w/n;for(let j=0;j<n;j++){let a=j*span+(i%2?0:span*.25),b=Math.min(s.w,a+span*.70);if(b-a>25)out.push({a,b,y,i})}}else if(i%2){out.push({a:0,b:s.w*.39,y,i});out.push({a:s.w*.61,b:s.w,y,i})}else out.push({a:s.w*.20,b:s.w*.80,y,i})}return out}
function reset(s){s.p={x:s.w*.5,y:s.h-29,vy:0,ground:0,face:1};s.inv=1.6}
function step(s,dt,k){if(s.event)return;s.t+=dt;s.inv=Math.max(0,s.inv-dt);s.timer-=dt;const p=s.p,ds=decks(s),dx=axis(k,'left','right'),oldY=p.y,oldX=p.x;
if(dx)p.face=dx;p.x=wrap(p.x+dx*165*dt,s.w);if(p.ground!==null&&k.pressed?.action){p.vy=-445;p.ground=null}
if(p.ground!==null&&!ds.some(d=>d.i===p.ground&&p.x>=d.a&&p.x<=d.b)){p.ground=null;p.vy=0}
if(p.ground===null){p.vy+=780*dt;p.y+=p.vy*dt;
if(p.vy<0){const hit=ds.find(d=>d.i>0&&oldY-24>=d.y+7&&p.y-24<=d.y+7&&p.x>=d.a-8&&p.x<=d.b+8);if(hit){p.y=hit.y+31;p.vy=35;for(const e of s.enemies)if(e.ground===hit.i&&Math.abs(e.x-p.x)<64){if(e.stun>0){e.stun=0;continue}e.hp--;if(e.hp<=0){e.stun=7;s.score+=50}else e.dir*=-1}}if(s.pow>0&&Math.abs(p.x-s.w*.5)<25&&oldY-24>=s.h-80&&p.y-24<s.h-80){s.pow--;p.vy=60;for(const e of s.enemies){e.hp=0;e.stun=e.stun?0:7}}}
if(p.vy>=0){const d=ds.filter(d=>oldY<=d.y&&p.y>=d.y&&p.x>=d.a&&p.x<=d.b).sort((a,b)=>a.y-b.y)[0];if(d){p.y=d.y;p.vy=0;p.ground=d.i}}}
if(p.y>s.h+20&&damage(s)&&!s.event)reset(s);
const total=3+s.level*2+(s.adaptive?Math.floor(s.w*s.h/180000):0);if(s.timer<=0&&s.spawned<total){const side=s.spawned%2,top=s.n-1,x=side?s.w-18:18,y=38;s.enemies.push({x,y,dir:side?-1:1,ground:null,vy:0,hp:s.level>2&&s.spawned%3===0?2:1,stun:0,type:s.level>2&&s.spawned%3===0?'crab':'shell'});s.spawned++;s.timer=Math.max(.9,2-s.level*.10)}
for(const e of s.enemies){if(e.stun>0){e.stun=Math.max(0,e.stun-dt);if(e.stun===0){e.hp=e.type==='crab'?2:1;e.dir*=-1}}
const old=e.y;if(!e.stun)e.x=wrap(e.x+e.dir*(55+s.level*8)*dt,s.w);
if(e.ground!==null&&!ds.some(d=>d.i===e.ground&&e.x>=d.a&&e.x<=d.b)){e.ground=null;e.vy=0}
if(e.ground===null){e.vy+=500*dt;e.y+=e.vy*dt;const d=ds.filter(d=>old<=d.y&&e.y>=d.y&&e.x>=d.a&&e.x<=d.b).sort((a,b)=>a.y-b.y)[0];if(d){e.y=d.y;e.ground=d.i;e.vy=0}}
if(e.ground===0&&!e.stun&&((e.x<12&&e.dir<0)||(e.x>s.w-12&&e.dir>0))){e.y=38;e.ground=null;e.vy=0;e.dir*=-1}
if(Math.abs(e.x-p.x)<18&&Math.abs(e.y-p.y)<24){if(e.stun>0){e.dead=true;s.kills++;s.score+=800}else if(damage(s)&&!s.event)reset(s)}}
s.enemies=s.enemies.filter(e=>!e.dead);if(s.kills>=total&&!s.event){s.score+=1000;s.level++;s.spawned=0;s.kills=0;s.timer=1;s.pow=Math.min(3,s.pow+1);reset(s)}}
function draw(g,s){rect(g,0,0,s.w,s.h,'#000');for(const d of decks(s)){rect(g,d.a,d.y,d.b-d.a,10,'#3162c9');for(let x=d.a;x<d.b;x+=12){rect(g,x,d.y,11,3,'#6094ee');rect(g,x,d.y+4,1,5,'#18295b')}}
for(const side of [0,1]){const x=side?s.w-45:0;rect(g,x,15,45,28,'#248a4d');rect(g,x,15,45,6,'#60e684');rect(g,x+8,21,5,22,'#42bd67');rect(g,x,s.h-47,30,18,'#248a4d')}
rect(g,s.w*.5-21,s.h-95,42,15,s.pow?'#3162c9':'#3b3b45');label(g,'POW',s.w*.5,s.h-83,12,'#fff');for(let i=0;i<s.pow;i++)rect(g,s.w*.5-15+i*12,s.h-77,8,3,'#fbd960');
for(const e of s.enemies){let y=e.y-10;circle(g,e.x,y,11,e.stun?'#91cfef':e.type==='crab'?'#e96251':'#67b855');rect(g,e.x-12,y+5,7,4,'#e6c58b');rect(g,e.x+5,y+5,7,4,'#e6c58b');circle(g,e.x+e.dir*5,y-3,3,'#fff')}
const p=s.p;if(s.inv<=0||Math.floor(s.t*12)%2){rect(g,p.x-9,p.y-29,18,7,'#ef3e32');rect(g,p.x-7,p.y-22,14,9,'#efb97b');rect(g,p.x-9,p.y-13,18,9,'#276ccb');rect(g,p.x-11,p.y-4,9,4,'#a4633e');rect(g,p.x+2,p.y-4,9,4,'#a4633e')}label(g,'PHASE '+s.level,s.w/2,16,13,'#ffdc6f')}
E.registry.mario={create,step,draw,actions:['left','right','action'],actionLabel:'跳躍'};
})(GamesEngine);