/* LF arcade adapter and original pixel-inspired artwork. */
'use strict';
const $=id=>document.getElementById(id),canvas=$('game'),g=canvas.getContext('2d'),E=KongEngine;
const superMode=ArcadeSuper.active(location.search),modeId=superMode?'donkey-kong-super':'donkey-kong',bestKey='lf-arcade-'+modeId+'-best';document.body.dataset.supergame=superMode?'on':'off';let dimensions={w:480,h:560},modeControl;
let state='ready',score=0,best=0,lives=3,level=1,world=E.create(),arcade,last=0,scale=1,dpr=1;
const held=new Set(),keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'jump'};
try{best=Number(localStorage.getItem(bestKey))||0}catch{}
function stats(){if(score>best){best=score;try{localStorage.setItem(bestKey,String(best))}catch{}}for(const [k,v] of Object.entries({score,best,lives,level}))$(k).textContent=v}
function overlay(message,label,next){state=next;held.clear();$('message').textContent=message;$('start').textContent=label;$('overlay').hidden=false}
function play(){state='playing';$('overlay').hidden=true;if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur()}
function pause(){if(state==='playing')overlay('已暫停','繼續','paused');else if(state==='paused')play()}
function start(){if(state==='paused'){play();return}if(state==='ready'||state==='over'){score=0;level=1;lives=3}else if(state==='next')level++;world=makeWorld();arcade?.fit();stats();play()}
$('start').onclick=start;$('pause').onclick=pause;
function update(dt){const prev=world.score;E.step(world,dt,Object.fromEntries([...held].map(k=>[k,true])));score+=world.score-prev;if(world.score!==prev)stats();if(world.event==='lost'){lives--;stats();overlay(lives?'再接再厲！':'遊戲結束',lives?'繼續':'重新開始',lives?'lost':'over');if(!lives)arcade.finish(score)}else if(world.event==='next')overlay('救援成功！','下一關','next')}
function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
function makeWorld(){if(!superMode)return E.create(world.w,level);const a=ArcadeSuper.platformSize(dimensions.w,dimensions.h);return E.create(a.width,level,a)}
function draw(){
 g.setTransform(dpr*scale,0,0,dpr*scale,0,0);
 const w=world.w,h=world.h,p=world.p;rect(0,0,w,h,'#080d1d');
 for(let x=10;x<w;x+=26)for(let y=16;y<h;y+=38)rect(x,y,2,2,'#22314c');
 for(let i=0;i<world.ys.length-1;i++)for(const x of E.ladders(world,i)){const top=world.ys[i+1],bottom=world.ys[i];rect(x-10,top,3,bottom-top,'#5ed3e1');rect(x+7,top,3,bottom-top,'#5ed3e1');for(let y=top+10;y<bottom;y+=13)rect(x-10,y,20,3,'#5ed3e1')}
 for(let i=0;i<world.ys.length;i++){const [a,b,y]=E.platform(world,i);rect(a,y,b-a,12,'#b74456');rect(a,y,b-a,3,'#ff8c9a');for(let x=a+3;x<b-10;x+=20){g.strokeStyle='#742e47';g.lineWidth=2;g.beginPath();g.moveTo(x,y+3);g.lineTo(x+12,y+10);g.stroke()}}
 // Original stylized ape and rescue target; no borrowed sprites.
 const ax=w*.10,ay=world.ys.at(-1)-31;
 rect(ax-23,ay-7,46,33,'#925437');rect(ax-32,ay+5,14,23,'#925437');rect(ax+18,ay+5,14,23,'#925437');rect(ax-18,ay-19,36,23,'#a96640');rect(ax-12,ay-9,24,12,'#e8bc86');rect(ax-8,ay-13,4,4,'#111827');rect(ax+4,ay-13,4,4,'#111827');
 const gx=w*.81,gy=world.ys.at(-1);rect(gx-8,gy-29,16,14,'#f7ce9e');rect(gx-10,gy-15,20,15,'#f880bc');rect(gx-12,gy-33,24,6,'#f9dd70');
 g.fillStyle='#ffd76b';g.font='bold 12px Arial';g.textAlign='center';g.fillText('RESCUE',gx,gy-43);
 for(const b of world.barrels){g.fillStyle='#a76b35';g.beginPath();g.arc(b.x,b.y,E.R,0,Math.PI*2);g.fill();g.strokeStyle='#f3bf70';g.lineWidth=3;g.stroke();g.beginPath();g.moveTo(b.x-8,b.y-5);g.lineTo(b.x+8,b.y-5);g.moveTo(b.x-8,b.y+5);g.lineTo(b.x+8,b.y+5);g.stroke()}
 rect(p.x-9,p.y-30,18,8,'#ff4b54');rect(p.x-7,p.y-22,14,10,'#f7c590');rect(p.x-9,p.y-12,18,8,'#52a9f4');rect(p.x-10,p.y-4,8,4,'#e5e7eb');rect(p.x+2,p.y-4,8,4,'#e5e7eb');rect(p.x+p.face*4-2,p.y-20,3,3,'#171c2b');
}
function fit(w,h,pixelRatio){dpr=pixelRatio;dimensions={w,h};if(superMode){if(state==='ready')world=makeWorld()}else{const logical=Math.max(350,Math.min(800,w/h*E.H));E.resize(world,logical)}scale=Math.min(w/world.w,h/world.h);const cw=world.w*scale,ch=world.h*scale;canvas.style.width=cw+'px';canvas.style.height=ch+'px';canvas.width=Math.max(1,Math.round(cw*dpr));canvas.height=Math.max(1,Math.round(ch*dpr));draw()}
function frame(t){const dt=Math.min(.035,(t-last)/1000||0);last=t;if(state==='playing')update(dt);modeControl?.update();draw();requestAnimationFrame(frame)}
window.addEventListener('keydown',e=>{if(arcade?.dialogOpen()||['INPUT','TEXTAREA'].includes(e.target?.tagName)||(e.target?.tagName==='BUTTON'&&e.code==='Space'&&state!=='playing'))return;if(e.code==='Escape'){e.preventDefault();if(!e.repeat)pause();return}const k=keyMap[e.code];if(k){e.preventDefault();if(k==='jump'&&state!=='playing'&&!e.repeat){start();return}held.add(k)}});
window.addEventListener('keyup',e=>{if(keyMap[e.code])held.delete(keyMap[e.code])});
for(const b of document.querySelectorAll('[data-key]')){const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.add(k)});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>held.delete(k))}
window.addEventListener('blur',()=>{held.clear();if(state==='playing')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){held.clear();if(state==='playing')pause()}});
modeControl=ArcadeSuper.bind($('supergame-mode'),{enabled:superMode,canSwitch:()=>['ready','over'].includes(state)&&!arcade?.dialogOpen()});
arcade=ArcadeEngine.init({...window.LFArcadeOptions,...(superMode?{cloudAdapter:null}:{}),id:modeId,canvas,resize:fit,onPause:()=>{if(state==='playing')pause()},onResume:()=>{if(state==='paused')play()},isPlaying:()=>state==='playing'});
stats();requestAnimationFrame(frame);if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
