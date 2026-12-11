/* 1981-style first barrel stage. Original geometry and mechanics are recreated;
   pixel artwork is drawn locally, without ROMs or extracted sprites. */
(function(E){'use strict';
const {base,clamp,axis,rect,label,circle,bg,damage}=E;
function create(id,w,h,seed,mode){
const s=base(id,w,h,seed);s.adaptive=mode?mode!=='original':w!==336||h!==448;s.n=s.adaptive?Math.max(3,Math.round((h-120)/66)+1):6;s.gap=(h-120)/(s.n-1);s.slope=Math.min(17,s.gap*.23);s.barrels=[];s.spawn=1.7;s.bonus=5000;setup(s);return s}
function span(s,i){if(i===s.n)return [s.w*.42,s.w*.72];if(i===0)return [4,s.w-4];return i%2?[4,s.w*.91]:[s.w*.09,s.w-4]}
function surface(s,i,x){if(i===s.n)return 49;let [a,b]=span(s,i),y=s.h-25-i*s.gap;if(i===0)return y-s.slope*Math.max(0,(x-s.w*.45)/(s.w*.55));return y+(i%2?1:-1)*s.slope*((x-a)/(b-a)-.5)*2}
function ladders(s,i){if(i===s.n-1)return [s.w*.59];let a=[s.w*(i%2?.19:.81)];if(i>0&&i<s.n-2)a.push(s.w*(i%2?.48:.61));if(s.adaptive&&s.w>650)for(let x=110;x<s.w-90;x+=220)if(!a.some(v=>Math.abs(v-x)<50))a.push(x);return a}
function setup(s){s.p={x:s.w*.095,y:surface(s,0,s.w*.095),floor:0,vy:0,climb:null,face:1,walk:0};s.barrels=[];s.spawn=1.7;s.bonus=5000;s.inv=0;s.hammer=0;s.hammers=[{i:Math.min(2,s.n-2),x:s.w*.32},{i:Math.min(4,s.n-2),x:s.w*.68}];if(s.adaptive){s.bonus=Math.max(5000,s.n*850+Math.round(s.w*4));for(let i=5;i<s.n-1;i+=4)s.hammers.push({i,x:s.w*.5})}}
function resetPlayer(s){s.p={x:s.w*.095,y:surface(s,0,s.w*.095),floor:0,vy:0,climb:null,face:1,walk:0};s.barrels=[];s.spawn=1.2}
function step(s,dt,k){if(s.event)return;s.t+=dt;s.inv=Math.max(0,s.inv-dt);s.bonus=Math.max(0,s.bonus-dt*50);s.hammer=Math.max(0,(s.hammer||0)-dt);s.spawn-=dt;
const p=s.p,dx=axis(k,'left','right'),dy=axis(k,'up','down'),oldX=p.x,oldY=p.y;
if(p.climb){const c=p.climb;p.x=c.x;p.y+=dy*96*dt;const top=surface(s,c.i+1,c.x),bottom=surface(s,c.i,c.x);if(p.y<=top){p.y=top;p.floor=c.i+1;p.climb=null}else if(p.y>=bottom){p.y=bottom;p.floor=c.i;p.climb=null}}
else{if(p.floor!==null&&dy&&!s.hammer){const i=dy<0?p.floor:p.floor-1;if(i>=0&&i<s.n){const x=ladders(s,i).find(x=>Math.abs(x-p.x)<12);if(x!==undefined){p.climb={i,x};p.x=x;p.floor=null;p.vy=0;p.y+=dy*96*dt}}}
if(!p.climb){p.x=clamp(p.x+dx*112*dt,9,s.w-9);if(dx){p.face=dx;p.walk+=dt*9}if(p.floor!==null&&k.pressed?.action&&!s.hammer){p.vy=-265;p.floor=null}
if(p.floor!==null){let[a,b]=span(s,p.floor);if(p.x<a||p.x>b){p.floor=null;p.vy=0}else p.y=surface(s,p.floor,p.x)}
if(p.floor===null){p.vy+=690*dt;p.y+=p.vy*dt;if(p.vy>=0)for(let i=s.n;i>=0;i--){let[a,b]=span(s,i),y=surface(s,i,p.x);if(p.x>=a&&p.x<=b&&oldY<=surface(s,i,oldX)+2&&p.y>=y){p.floor=i;p.y=y;p.vy=0;break}}}}}
for(const a of s.hammers)if(!a.used&&p.floor===a.i&&Math.abs(p.x-a.x)<15){a.used=true;s.hammer=6}
if(p.y>s.h+20||s.bonus<=0){if(damage(s)&&!s.event){resetPlayer(s);s.bonus=s.adaptive?Math.max(5000,s.n*850+Math.round(s.w*4)):5000}}
if(s.spawn<=0){const f=s.n-1,dir=f%2?1:-1,x=dir===1?s.w*.21:s.w*.79;s.barrels.push({x,y:surface(s,f,x)-8,floor:f,dir,vy:0,passed:false});s.spawn=Math.max(.9,2.6-s.level*.15)}
for(const b of s.barrels){const prevY=b.y,prevX=b.x;if(b.floor!==null){b.x+=b.dir*(75+s.level*8)*dt;const[a,z]=span(s,b.floor);if(b.x<a||b.x>z){b.floor=null;b.vy=0}else b.y=surface(s,b.floor,b.x)-8}else{b.vy+=530*dt;b.y+=b.vy*dt;for(let i=s.n-1;i>=0;i--){let[a,z]=span(s,i),y=surface(s,i,b.x);if(b.x>=a&&b.x<=z&&prevY+8<=surface(s,i,prevX)+2&&b.y+8>=y){b.floor=i;b.y=y-8;b.dir=i%2?1:-1;b.vy=0;break}}}
if(!b.passed&&p.floor===null&&!p.climb&&Math.abs(p.x-b.x)<13&&p.y<b.y-7&&p.y>b.y-75){b.passed=true;s.score+=100}
if(s.hammer>0&&Math.abs(p.x-b.x)<23&&Math.abs(p.y-10-b.y)<22){b.dead=true;s.score+=300;continue}if(Math.abs(p.x-b.x)<14&&Math.abs(p.y-10-b.y)<14&&damage(s)&&!s.event){resetPlayer(s);break}}
s.barrels=s.barrels.filter(b=>!b.dead&&b.y<s.h+25);
if(p.floor===s.n&&p.x>=s.w*.61&&!s.event){s.score+=Math.round(s.bonus/100)*100;s.level++;setup(s)}
}
const palette={'r':'#fb3c30','b':'#236fc9','s':'#ffc082','w':'#f8f2dd','d':'#683424','o':'#bd6e37','p':'#ff75a5','y':'#ffd76a'};
const hero=['..rrrrr...','.rrrrrrrr.','..dddss...','.dsdssss..','.dssdsdd..','..ssssss..','..rbrb....','.rrbrbrr..','rrrbbbrr..','ssbbbbss..','..bb.bb...','.ddd.ddd..'];
const ape=['....oooooo....','...oddddddo...','..odssssdddo..','.odsdssdssddo.','.odsssssssddo.','ooddssssdddooo','oodddddddddooo','oodooooooddooo','oodooodooooodo','oodddddddddodo','.oddddddddddo.','..oooo..oooo..','.ooooo..ooooo.'];
const rescue=['..yyyy..','.yyyyyy.','.ysssyy.','..ssss..','...pp...','..pppp..','.pppppp.','pppppppp','..p..p..','.ss..ss.'];
function sprite(g,rows,x,y,scale,flip=false){for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){const c=palette[rows[j][i]];if(c)rect(g,x+(flip?rows[j].length-1-i:i)*scale,y+j*scale,scale,scale,c)}}
function draw(g,s){rect(g,0,0,s.w,s.h,'#000');const p=s.p;
for(let i=0;i<s.n;i++)for(const x of ladders(s,i)){const a=surface(s,i+1,x),b=surface(s,i,x);rect(g,x-7,a,2,b-a,'#35cbd3');rect(g,x+6,a,2,b-a,'#35cbd3');for(let y=a+6;y<b;y+=8)rect(g,x-7,y,15,2,'#35cbd3')}
for(let i=0;i<=s.n;i++){let[a,b]=span(s,i);for(let x=a;x<b;x+=14){let z=Math.min(b,x+14),y=surface(s,i,x),yz=surface(s,i,z);g.strokeStyle='#e63874';g.lineWidth=2;g.beginPath();g.moveTo(x,y);g.lineTo(z,yz);g.lineTo(z,yz+9);g.lineTo(x,y+9);g.closePath();g.moveTo(x,y);g.lineTo(z,yz+9);g.moveTo(x,y+9);g.lineTo(z,yz);g.stroke()}}
const top=s.n-1,ax=s.w*.15,ay=surface(s,top,ax);sprite(g,ape,ax-21,ay-39,3);
sprite(g,rescue,s.w*.63-8,surface(s,s.n,s.w*.63)-20,2);label(g,'HELP!',s.w*.73,24,10,'#fcd26e');
const oilx=s.w*.035,oily=surface(s,0,oilx);rect(g,oilx-7,oily-19,14,19,'#3c70b8');rect(g,oilx-9,oily-21,18,3,'#b4c4d9');label(g,'OIL',oilx,oily-6,8,'#fff');if(Math.floor(s.t*8)%2)rect(g,oilx-4,oily-29,8,7,'#ff962f');
for(const a of s.hammers)if(!a.used){let y=surface(s,a.i,a.x)-26;rect(g,a.x-1,y,3,17,'#c69f60');rect(g,a.x-8,y-5,16,7,'#f7c750')}if(s.hammer>0){rect(g,p.x+p.face*11-1,p.y-37,3,20,'#e9bd6e');rect(g,p.x+p.face*11-8,p.y-40,16,7,'#f7c750')}for(const b of s.barrels){g.strokeStyle='#e89949';g.lineWidth=2;g.strokeRect(b.x-7,b.y-7,14,14);rect(g,b.x-3,b.y-5,6,10,'#a75e2c');rect(g,b.x-7,b.y-2,14,2,'#f5ba64')}
if(s.inv<=0||Math.floor(s.t*12)%2){sprite(g,hero,p.x-10,p.y-24,2,p.face<0);if(p.climb){rect(g,p.x-10,p.y-18,3,7,'#ffc082');rect(g,p.x+7,p.y-18,3,7,'#ffc082')}}
label(g,'BONUS '+Math.ceil(s.bonus/100)*100,s.w*.82,15,11,'#f8cf52')
}
E.registry.kong={create,step,draw,actions:['left','right','up','down','action'],actionLabel:'跳躍'};
})(GamesEngine);