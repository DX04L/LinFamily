/* Shared input; game host controls lifecycle and direct gestures. */
(function(R){'use strict';
const map={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'action',KeyZ:'action',KeyX:'alt',Enter:'start',Escape:'pause',KeyP:'pause'};
function create({root=document,canvas,mode='original',engine,enabled=()=>true,onCommand=()=>{},toWorld=(x,y)=>({x,y})}){
const keys=new Set(),pointers=new Map(),edges=new Set();let target=null,gesture=null;
const blocked=e=>e.target?.closest?.('input,textarea,select,dialog,[contenteditable=true]')||e.target?.tagName==='BUTTON'&&(e.code==='Space'||e.code==='Enter');
function press(a){if(!a)return;if(a==='pause'||a==='start'){onCommand(a);return}if(!active(a))edges.add(a);keys.add(a)}
function active(a){return keys.has(a)||[...pointers.values()].includes(a)}
function clear(){keys.clear();pointers.clear();edges.clear();target=null;gesture=null;root.querySelectorAll('[data-action]').forEach(b=>b.classList.remove('held'))}
function down(e){if(blocked(e)||!enabled())return;const a=map[e.code];if(!a)return;e.preventDefault();if(e.repeat&&(a==='pause'||a==='start'))return;press(a)}
function up(e){const a=map[e.code];if(a)keys.delete(a)}
function release(e){const a=pointers.get(e.pointerId);pointers.delete(e.pointerId);if(a&&!active(a))root.querySelectorAll('[data-action="'+a+'"]').forEach(b=>b.classList.remove('held'))}
function buttonDown(e){const b=e.target.closest?.('[data-action]');if(!b||!enabled()||b.disabled)return;const a=b.dataset.action;e.preventDefault();if(!active(a))edges.add(a);pointers.set(e.pointerId,a);b.classList.add('held');try{b.setPointerCapture(e.pointerId)}catch{}}
function point(e){return toWorld(e.clientX,e.clientY)}
function surfaceDown(e){if(mode!=='super'||!enabled())return;const p=point(e);gesture={id:e.pointerId,x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId)}catch{}if(['paddle','shooter'].includes(engine)){target=p;if(!active('action'))edges.add('action');pointers.set(e.pointerId,'action')}else if(engine==='platform'){if(!active('action'))edges.add('action');pointers.set(e.pointerId,'action')}else if(engine==='blocks'){gesture.x=e.clientX;gesture.y=e.clientY}}
function surfaceMove(e){if(mode!=='super'||!gesture||gesture.id!==e.pointerId||!enabled())return;if(['paddle','shooter'].includes(engine)){target=point(e);return}const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.max(Math.abs(dx),Math.abs(dy))<18)return;const a=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');if(['maze','grid','crossing','blocks'].includes(engine)){if(!active(a))edges.add(a);pointers.set(e.pointerId,a)}gesture.x=e.clientX;gesture.y=e.clientY}
function surfaceUp(e){if(!gesture||gesture.id!==e.pointerId)return;if(engine==='blocks'&&Math.abs(e.clientX-gesture.x)<8&&Math.abs(e.clientY-gesture.y)<8&&!pointers.has(e.pointerId))edges.add('up');gesture=null;target=null;release(e)}
root.addEventListener('keydown',down);root.addEventListener('keyup',up);root.addEventListener('pointerdown',buttonDown);root.addEventListener('pointerup',release);root.addEventListener('pointercancel',release);root.addEventListener('lostpointercapture',release,true);
canvas.addEventListener('pointerdown',surfaceDown);canvas.addEventListener('pointermove',surfaceMove);canvas.addEventListener('pointerup',surfaceUp);canvas.addEventListener('pointercancel',surfaceUp);window.addEventListener('blur',clear);
function read(){let out={pressed:{},target};for(const a of ['left','right','up','down','action','alt']){out[a]=active(a)||edges.has(a);out.pressed[a]=edges.has(a)}edges.clear();return out}
return {read,clear};
}
R.GameInput={create};
})(globalThis);