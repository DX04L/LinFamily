/* Common arcade host. Engine registry stays DOM-independent; host supplies score adapter. */
(function(R){'use strict';
function mount({game,mode='original',cloudAdapter=null,storagePrefix='lf-retro-',onExit=()=>{},onMode=()=>{}}){
const $=id=>document.getElementById(id),stage=$('stage'),canvas=$('game'),ctx=canvas.getContext('2d'),engine=GamesEngine.registry[game.engine];
let state,phase='ready',input,board,frame=0,acc=0,last=0,world,prevHUD='',best=0,bestKey='';
const original=mode==='original';document.body.dataset.mode=mode;document.body.dataset.engine=game.engine;document.body.dataset.game=game.id;
$('game-title').textContent=game.name;$('game-subtitle').textContent=game.zh;$('mode-label').textContent=original?'Original':'Adaptive';$('hint').textContent=game.hint+(engine.actions.includes('action')?' · '+(game.id==='burger-time'?'胡椒':engine.actionLabel||'動作')+'：'+(original?'A':'空白鍵／觸控'):'');$('mode-switch').textContent=original?'Adaptive':'Original';
document.title=game.name+' · Retro Arcade';
const labels={left:'←',right:'→',up:'↑',down:'↓',action:game.id==='burger-time'?'胡椒':engine.actionLabel||'A',alt:'B'};if(engine.upLabel)labels.up=engine.upLabel;if(engine.downLabel)labels.down=engine.downLabel;
for(const b of document.querySelectorAll('[data-action]')){const a=b.dataset.action;b.hidden=!engine.actions.includes(a);b.textContent=original&&a==='action'?'A':original&&a==='alt'?'B':labels[a];b.setAttribute('aria-label',labels[a]);b.title=labels[a];}
if(game.id==='qbert'){for(const [a,l] of Object.entries({left:'↖',right:'↘',up:'↗',down:'↙'}))document.querySelector('[data-action="'+a+'"]').textContent=l}
function size(){return {w:Math.max(1,stage.clientWidth),h:Math.max(1,stage.clientHeight)}}
function currentWorld(){let s=size();return GameViewport.world(game,mode,s.w,s.h)}
world=currentWorld();bestKey=storagePrefix+game.id+'-'+mode+(original?'':'-'+world.w+'x'+world.h)+'-best-v1';try{best=Math.max(0,Number(localStorage.getItem(bestKey))||0)}catch{}
function reset(){state=engine.create(game.id,world.w,world.h,(Date.now()>>>0)||1,mode);prevHUD='';hud();draw()}
function fit(w,h,dpr){if(!world)return; if(!original&&(phase==='playing'||phase==='paused')&&Math.abs((w/h)/(world.w/world.h)-1)>.12){if(phase==='playing')pause();const restart=$('resize-restart');if(restart){restart.hidden=false;restart.onclick=()=>{setPhase('ready');start();restart.hidden=true}}}if(!original&&phase==='ready'){const next=GameViewport.world(game,mode,w,h);if(next.w!==world.w||next.h!==world.h){world=next;updateScoreWorld();reset()}}const r=GameViewport.resolution(mode,w,h,dpr,world);canvas.style.width=r.cw+'px';canvas.style.height=r.ch+'px';if(canvas.width!==r.pw)canvas.width=r.pw;if(canvas.height!==r.ph)canvas.height=r.ph;ctx.imageSmoothingEnabled=!original;draw()}
function draw(){if(!state)return;ctx.setTransform(canvas.width/world.w,0,0,canvas.height/world.h,0,0);engine.draw(ctx,state,acc/(1/60))}
function hud(){if(!state)return;const k=[state.score,state.level,state.lives].join(':');if(k===prevHUD)return;prevHUD=k;$('score').textContent=String(Math.floor(state.score||0)).padStart(6,'0');$('level').textContent=state.level||1;$('lives').textContent=state.lives??1;if(state.score>best){best=Math.floor(state.score);try{localStorage.setItem(bestKey,String(best))}catch{}}$('best').textContent=String(best).padStart(6,'0')}
function overlay(title,detail,button){$('overlay-title').textContent=title;$('overlay-detail').textContent=detail;$('start').textContent=button;$('overlay').hidden=false;$('mode-switch').disabled=phase==='playing'||phase==='paused'}
function setPhase(next){phase=next;document.body.dataset.phase=next;$('pause').textContent=next==='paused'?'▶':'Ⅱ';$('pause').setAttribute('aria-label',next==='paused'?'繼續':'暫停');$('pause').disabled=next==='ready'||next==='over';$('mode-switch').disabled=next==='playing'||next==='paused';input?.clear();if(next==='playing'){$('overlay').hidden=true;if($('resize-restart'))$('resize-restart').hidden=true;document.activeElement?.blur?.();last=performance.now();acc=0}}
function pause(){if(phase!=='playing')return;setPhase('paused');overlay('PAUSED','遊戲進度已保留','繼續')}
function resume(){if(phase==='paused')setPhase('playing')}
function start(){if(phase==='playing')return;if(phase==='paused'){resume();return}const wanted=currentWorld();if(!original&&(wanted.w!==world.w||wanted.h!==world.h)){world=wanted;updateScoreWorld();const z=size();fit(z.w,z.h,devicePixelRatio||1)}reset();setPhase('playing')}
function command(a){if(a==='pause'){if(phase==='playing')pause();else if(phase==='paused')resume()}else if(a==='start')start()}
function end(){setPhase('over');overlay('GAME OVER','SCORE '+Math.floor(state.score||0),'再玩一次');board.finish(Math.floor(state.score||0))}
function toWorld(x,y){const r=canvas.getBoundingClientRect();return {x:(x-r.left)/r.width*world.w,y:(y-r.top)/r.height*world.h}}
reset();
input=GameInput.create({root:document,canvas,mode,engine:game.engine,enabled:()=>!board?.dialogOpen()&&!$('score-dialog').open,playing:()=>phase==='playing',onCommand:command,toWorld});
function scoreId(){return game.id+'-'+mode+(original?'':'-'+world.w+'x'+world.h)}
function updateScoreWorld(){bestKey=storagePrefix+scoreId()+'-best-v1';best=0;try{best=Math.max(0,Number(localStorage.getItem(bestKey))||0)}catch{};board?.setId?.(scoreId());$('board-mode').textContent=original?'Original':('Adaptive · '+world.w+' × '+world.h)}
board=ArcadeEngine.init({id:scoreId(),canvas,resize:fit,onPause:pause,onResume:resume,isPlaying:()=>phase==='playing',storagePrefix,cloudAdapter});updateScoreWorld();
$('board-mode').textContent=original?'Original':('Adaptive · '+world.w+' × '+world.h);
$('start').onclick=start;$('pause').onclick=()=>command('pause');$('mode-switch').onclick=()=>{if(phase==='ready'||phase==='over')onMode(original?'super':'original')};$('exit-game').onclick=onExit;
window.addEventListener('blur',()=>{if(phase==='playing')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='playing')pause()});
window.addEventListener('orientationchange',()=>{input.clear();if(phase==='playing')pause()});
const tilt=$('tilt');if(tilt){tilt.hidden=original||!input.tiltAvailable;tilt.onclick=async()=>{const active=await input.toggleTilt();tilt.setAttribute('aria-pressed',String(active));tilt.textContent=active?'體感 ✓':'體感';};}
function tick(now){let elapsed=Math.min(.1,Math.max(0,(now-last)/1000));last=now;if(phase==='playing'){acc+=elapsed;while(acc>=1/60&&phase==='playing'){engine.step(state,1/60,input.read());acc-=1/60;if(state.event==='over'){end();break}}hud()}draw();frame=requestAnimationFrame(tick)}
overlay('READY?',game.hint,'開始遊戲');setPhase('ready');frame=requestAnimationFrame(tick);
return {getState:()=>state,getPhase:()=>phase,getWorld:()=>({...world}),pause,resume,start};
}
R.GameRuntime={mount};
})(globalThis);