/* Unified keyboard, touch, swipe and opt-in orientation input. */
(function(R){'use strict';
const map={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'action',KeyZ:'action',KeyX:'alt',Enter:'start',Escape:'pause',KeyP:'pause'};
function create({root=document,canvas,mode='original',engine,enabled=()=>true,playing=()=>true,onCommand=()=>{},toWorld=(x,y)=>({x,y})}){
const keys=new Set(),pointers=new Map(),edges=new Set();let target=null,gesture=null,tiltOn=false,neutral=null,tilt=new Set(),lastTilt=0;const adaptive=mode!=='original';
const tiltAvailable=adaptive&&typeof window.DeviceOrientationEvent!=='undefined'&&matchMedia('(any-pointer:coarse)').matches;
const blocked=e=>e.target?.closest?.('input,textarea,select,dialog,[contenteditable=true]')||e.target?.tagName==='BUTTON'&&(e.code==='Space'||e.code==='Enter');
function active(a){return keys.has(a)||[...pointers.values()].includes(a)||tilt.has(a)}
function edge(a){if(!active(a))edges.add(a)}
function clear(){keys.clear();pointers.clear();edges.clear();tilt.clear();target=null;gesture=null;neutral=null;root.querySelectorAll('[data-action]').forEach(b=>b.classList.remove('held'))}
function down(e){if(blocked(e)||!enabled())return;const a=map[e.code];if(!a)return;e.preventDefault();if(a==='pause'||a==='start'){if(!e.repeat)onCommand(a);return}edge(a);keys.add(a)}
function up(e){const a=map[e.code];if(a)keys.delete(a)}
function release(e){const a=pointers.get(e.pointerId);pointers.delete(e.pointerId);if(a&&!active(a))root.querySelectorAll('[data-action="'+a+'"]').forEach(b=>b.classList.remove('held'))}
function buttonDown(e){const b=e.target.closest?.('[data-action]');if(!b||!enabled()||b.disabled)return;const a=b.dataset.action;e.preventDefault();edge(a);pointers.set(e.pointerId,a);b.classList.add('held');try{b.setPointerCapture(e.pointerId)}catch{}}
function point(e){return toWorld(e.clientX,e.clientY)}
const direct=['paddle','shooter'];
function surfaceDown(e){if(!adaptive||!enabled()||!playing()||e.pointerType==='mouse')return;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};try{canvas.setPointerCapture(e.pointerId)}catch{}if(direct.includes(engine)){target=point(e);edge('action');pointers.set(e.pointerId,'action')}}
function surfaceMove(e){if(!gesture||gesture.id!==e.pointerId||!playing())return;if(direct.includes(engine)){target=point(e);gesture.moved=true;return}const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.max(Math.abs(dx),Math.abs(dy))<14)return;const a=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');edge(a);pointers.set(e.pointerId,a);gesture.x=e.clientX;gesture.y=e.clientY;gesture.moved=true}
function surfaceUp(e){if(!gesture||gesture.id!==e.pointerId)return;if(e.type==='pointerup'&&!gesture.moved&&!direct.includes(engine)){if(engine==='blocks')edges.add('up');else if(['kong','platform','mario','vector','racing','grid'].includes(engine))edges.add('action')}else if(gesture.moved&&engine==='blocks'&&pointers.get(e.pointerId)==='down')edges.add('action');gesture=null;target=null;release(e)}
function orientation(e){if(!tiltOn||!playing()||!enabled()||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;const a=(screen.orientation?.angle??window.orientation??0)*Math.PI/180;const x=e.gamma*Math.cos(a)+e.beta*Math.sin(a),y=e.beta*Math.cos(a)-e.gamma*Math.sin(a);if(!neutral){neutral={x,y};return}const dx=x-neutral.x,dy=y-neutral.y;let next=new Set();if(Math.abs(dx)>9)next.add(dx>0?'right':'left');if(!['blocks','mario','paddle','racing','vector'].includes(engine)&&Math.abs(dy)>12)next.add(dy>0?'down':'up');if(next.size===2&&['maze','grid','crossing','kong','platform'].includes(engine))next=new Set([Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up')]);for(const k of next)if(!tilt.has(k))edges.add(k);tilt=next;lastTilt=performance.now()}
async function toggleTilt(){if(!tiltAvailable)return false;if(tiltOn){tiltOn=false;tilt.clear();neutral=null;window.removeEventListener('deviceorientation',orientation);return false}try{if(typeof DeviceOrientationEvent.requestPermission==='function'&&await DeviceOrientationEvent.requestPermission()!=='granted')return false;tiltOn=true;neutral=null;window.addEventListener('deviceorientation',orientation);return true}catch{return false}}
root.addEventListener('keydown',down);root.addEventListener('keyup',up);root.addEventListener('pointerdown',buttonDown);root.addEventListener('pointerup',release);root.addEventListener('pointercancel',release);root.addEventListener('lostpointercapture',release,true);
canvas.addEventListener('pointerdown',surfaceDown);canvas.addEventListener('pointermove',surfaceMove);canvas.addEventListener('pointerup',surfaceUp);canvas.addEventListener('pointercancel',surfaceUp);window.addEventListener('blur',clear);
function read(){if(performance.now()-lastTilt>500)tilt.clear();let out={pressed:{},target};for(const a of ['left','right','up','down','action','alt']){out[a]=active(a)||edges.has(a);out.pressed[a]=edges.has(a)}edges.clear();return out}
return {read,clear,toggleTilt,tiltAvailable};
}
R.GameInput={create};
})(globalThis);