/* Full-area connected Pac-Man maze. Randomized spanning tree + loops; never disconnected pellets. */
(function(E){'use strict';
const {base,rect,circle,damage,clamp}=E,D=[[1,0],[0,1],[-1,0],[0,-1]],KEY=['right','down','left','up'],C=['#ff425a','#ff9ece','#43d7ef','#ffb15d'];
function create(id,w,h,seed){const s=base(id,w,h,seed);s.cols=Math.max(13,Math.floor(w/25)|1);s.rows=Math.max(13,Math.floor(h/25)|1);s.cellX=w/s.cols;s.cellY=h/s.rows;setup(s,true);return s}
function setup(s,fresh){const c=s.cols,r=s.rows,idx=(x,y)=>y*c+x;
if(fresh){const m=Array.from({length:r},()=>Array(c).fill(1)),stack=[[1,1]];m[1][1]=0;
while(stack.length){const [x,y]=stack[stack.length-1],opts=D.map(([dx,dy])=>[x+2*dx,y+2*dy,dx,dy]).filter(([a,b])=>a>0&&b>0&&a<c-1&&b<r-1&&m[b][a]);if(!opts.length){stack.pop();continue}const[a,b,dx,dy]=opts[Math.floor(s.random()*opts.length)];m[y+dy][x+dx]=m[b][a]=0;stack.push([a,b])}
// Remove a subset of separating walls to create loops and four-way intersections.
for(let y=1;y<r-1;y++)for(let x=1;x<c-1;x++)if(m[y][x]&&((x%2===0)!==(y%2===0))&&((!m[y][x-1]&&!m[y][x+1])||(!m[y-1][x]&&!m[y+1][x]))&&s.random()<.32)m[y][x]=0;
const tunnel=(Math.floor(r/2)|1);m[tunnel][0]=m[tunnel][c-1]=0;m[tunnel][1]=m[tunnel][c-2]=0;s.tunnel=tunnel;s.map=m;s.wallPath=null;s.food=new Set();s.powerDots=new Set();s.fruits=new Map();
for(let y=1;y<r-1;y++)for(let x=1;x<c-1;x++)if(!m[y][x])s.food.add(idx(x,y));
const power=[[1,1],[c-2,1],[1,r-2],[c-2,r-2]];for(let y=5;y<r-4;y+=12)for(let x=5;x<c-4;x+=12)power.push([x|1,y|1]);for(const [x,y] of power){let k=idx(x,y);s.food.delete(k);s.powerDots.add(k)}
const cells=[...s.food];for(let i=0;i<Math.min(12,Math.max(2,Math.floor(c*r/220)));i++){const k=cells[Math.floor(s.random()*cells.length)];if(k!==undefined)s.fruits.set(k,100+100*(i%3))}}
const px=(Math.floor(c/2)|1),py=r-2;s.p={x:px,y:py,dir:2};s.want=2;s.food.delete(idx(px,py));s.power=0;s.combo=0;s.inv=1.2;s.pClock=0;s.gClock=0;s.round=0;
const count=Math.min(18,Math.max(4,Math.round(c*r/230)));const start=[[1,1],[c-2,1],[1,Math.floor(r/2)|1],[c-2,Math.floor(r/2)|1]];
s.ghosts=Array.from({length:count},(_,i)=>{const [x,y]=start[i%4];return {x,y,dir:i%4,wait:i*.6}});
}
function dest(s,a,d){const [dx,dy]=D[d];let x=a.x+dx,y=a.y+dy;if(y===s.tunnel&&a.y===y){if(x<0)x=s.cols-1;if(x>=s.cols)x=0}return y>=0&&y<s.rows&&x>=0&&x<s.cols&&!s.map[y][x]?[x,y]:null}
function move(a,b,d){a.oldX=a.x;a.oldY=a.y;if(b){[a.x,a.y]=b;a.dir=d}}
function collide(s){for(const a of s.ghosts){if(a.wait>0)continue;const p=s.p;if(a.x===p.x&&a.y===p.y||a.oldX===p.x&&a.oldY===p.y&&p.oldX===a.x&&p.oldY===a.y){if(s.power>0){s.score+=200*2**Math.min(3,s.combo++);a.x=a.oldX=1;a.y=a.oldY=1;a.wait=2}else if(damage(s)){if(!s.event)setup(s,false);return true}}}return !!s.event}
function step(s,dt,k){if(s.event)return;s.t+=dt;s.round+=dt;s.inv=Math.max(0,s.inv-dt);s.power=Math.max(0,s.power-dt);const d=KEY.findIndex(x=>k[x]);if(d>=0)s.want=d;s.pClock-=dt;s.gClock-=dt;const p=s.p;
if(s.pClock<=0){s.pClock+=s.pi=Math.max(.065,.095-s.level*.002);let b=dest(s,p,s.want),dir=s.want;if(!b){dir=p.dir;b=dest(s,p,dir)}move(p,b,dir);let i=p.y*s.cols+p.x;if(s.food.delete(i))s.score+=10;if(s.powerDots.delete(i)){s.score+=50;s.power=7;s.combo=0}if(s.fruits.has(i)){s.score+=s.fruits.get(i);s.fruits.delete(i)}if(collide(s))return}
for(const a of s.ghosts)a.wait=Math.max(0,a.wait-dt);
if(s.gClock<=0){s.gClock+=s.gi=s.power?.18:Math.max(.09,.14-s.level*.003);for(let i=0;i<s.ghosts.length;i++){const a=s.ghosts[i];if(a.wait>0)continue;let dirs=[0,1,2,3].filter(d=>dest(s,a,d));if(dirs.length>1)dirs=dirs.filter(d=>d!==(a.dir+2)%4);if(!dirs.length)continue;let tx=p.x,ty=p.y;if(i%4===1){tx+=D[p.dir][0]*4;ty+=D[p.dir][1]*4}if(i%4===2&&s.round%23<6){tx=s.cols-2;ty=1}const dist=d=>{const[x,y]=dest(s,a,d);return (x-tx)**2+(y-ty)**2};dirs.sort((a,b)=>(s.power?-1:1)*(dist(a)-dist(b)));const d=s.random()<.12?dirs[Math.floor(s.random()*dirs.length)]:dirs[0];move(a,dest(s,a,d),d)}if(collide(s))return}
if(!s.food.size&&!s.powerDots.size){s.level++;setup(s,true)}}
function draw(g,s){rect(g,0,0,s.w,s.h,'#000');const ux=s.cellX,uy=s.cellY,u=Math.min(ux,uy),pt=(x,y)=>[(x+.5)*ux,(y+.5)*uy],wall=(x,y)=>y<0||y>=s.rows||x<0||x>=s.cols||s.map[y][x];
g.strokeStyle='#2855ef';g.lineWidth=Math.max(1.5,u*.13);g.lineJoin='round';const cached=typeof Path2D!=='undefined';let path=cached?s.wallPath:null;if(!path){path=cached?new Path2D():g;if(!cached)g.beginPath();for(let y=0;y<s.rows;y++)for(let x=0;x<s.cols;x++){if(!wall(x,y))continue;let a=x*ux,b=y*uy;if(!wall(x-1,y)){path.moveTo(a+ux*.15,b);path.lineTo(a+ux*.15,b+uy)}if(!wall(x+1,y)){path.moveTo(a+ux*.85,b);path.lineTo(a+ux*.85,b+uy)}if(!wall(x,y-1)){path.moveTo(a,b+uy*.15);path.lineTo(a+ux,b+uy*.15)}if(!wall(x,y+1)){path.moveTo(a,b+uy*.85);path.lineTo(a+ux,b+uy*.85)}}if(cached)s.wallPath=path;}if(cached)g.stroke(path);else g.stroke();
g.fillStyle='#ffdbab';g.beginPath();for(const k of s.food){const[x,y]=pt(k%s.cols,Math.floor(k/s.cols));g.moveTo(x+u*.085,y);g.arc(x,y,u*.085,0,Math.PI*2)}g.fill();
if(Math.floor(s.t*5)%2===0)for(const k of s.powerDots)circle(g,...pt(k%s.cols,Math.floor(k/s.cols)),u*.25,'#ffe0b0');for(const [k,v] of s.fruits){const[x,y]=pt(k%s.cols,Math.floor(k/s.cols));circle(g,x-u*.13,y,u*.18,'#ff4d67');circle(g,x+u*.13,y,u*.18,'#ff4d67');rect(g,x,y-u*.34,2,u*.19,'#6bdc7e')}
function visual(a,f){const x0=a.oldX??a.x,y0=a.oldY??a.y;let dx=a.x-x0;if(Math.abs(dx)>s.cols/2)dx-=Math.sign(dx)*s.cols;if(Math.abs(dx)>1||Math.abs(a.y-y0)>1)return pt(a.x,a.y);return pt(((x0+dx*f+.5)%s.cols+s.cols)%s.cols-.5,y0+(a.y-y0)*f)}
const f=clamp(1-s.pClock/(s.pi||.1),0,1),gf=clamp(1-s.gClock/(s.gi||.14),0,1),[x,y]=visual(s.p,f);
if(s.inv<=0||Math.floor(s.t*10)%2){const a=s.p.dir*Math.PI/2,m=.12+Math.abs(Math.sin(s.t*15))*.38;g.fillStyle='#ffdb30';g.beginPath();g.moveTo(x,y);g.arc(x,y,u*.46,a+m,a+Math.PI*2-m);g.closePath();g.fill()}
for(let i=0;i<s.ghosts.length;i++){const a=s.ghosts[i],[x,y]=visual(a,gf),r=u*.45;g.fillStyle=s.power?'#294bff':C[i%4];g.beginPath();g.arc(x,y-r*.1,r,Math.PI,0);g.lineTo(x+r,y+r*.85);for(let j=0;j<3;j++){g.lineTo(x+r-j*r*.66-r*.33,y+r*.4);g.lineTo(x+r-(j+1)*r*.66,y+r*.85)}g.closePath();g.fill();for(const off of [-r*.33,r*.33]){circle(g,x+off,y-r*.14,r*.23,'#fff');circle(g,x+off+D[a.dir][0]*r*.09,y-r*.14+D[a.dir][1]*r*.09,r*.1,'#1f43a7')}}
}
E.registry.adaptiveMaze={create,step,draw,actions:KEY};
})(GamesEngine);