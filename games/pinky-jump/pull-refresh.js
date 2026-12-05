/* Pinky Jump idle pull-to-refresh. Adapted from LF Math's scoped pull-refresh.
 * Native overscroll stays blocked in every state, including standalone PWA.
 * Only idle Start/Game Over can reload; never during play, pause, dialogs, pairing or score entry.
 */
(() => {
  'use strict';
  const TRIGGER=78,SLOP=12,root=document.documentElement;
  const ind=document.createElement('div');
  ind.id='pinky-refresh-indicator';ind.setAttribute('aria-hidden','true');ind.textContent='↻';
  document.body.appendChild(ind);
  let gesture=null,refreshing=false;
  const idle=()=>['start','gameover'].includes(window.pinkyUI?.current()) &&
    !document.getElementById('game-wrapper')?.hidden &&
    !document.querySelector('dialog[open], #pinky-splash:not(.sp-done), .lf-menu:not([hidden])');
  function atTop(target){
    if(window.scrollY>1)return false;
    for(let el=target;el&&el!==root;el=el.parentElement)if(el.scrollTop>1)return false;
    return true;
  }
  function reset(){
    gesture=null;ind.style.opacity='0';ind.style.transform='translate(-50%,-50px)';
  }
  document.addEventListener('touchstart',e=>{
    if(refreshing||!idle()||e.touches.length!==1){reset();return;}
    const target=e.target;
    if(!target.closest?.('#game-wrapper')||target.closest('button,a,input,textarea,select,[role="button"],[contenteditable],dialog')||!atTop(target)){reset();return;}
    const t=e.touches[0];gesture={id:t.identifier,x:t.clientX,y:t.clientY,dy:0,active:false,target,screen:window.pinkyUI.current()};
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(!gesture)return;
    if(!idle()||window.pinkyUI.current()!==gesture.screen||e.touches.length!==1||e.defaultPrevented||!atTop(gesture.target)){reset();return;}
    const t=e.touches[0];if(t.identifier!==gesture.id){reset();return;}
    const dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;
    if(!gesture.active){
      if((Math.abs(dx)>SLOP&&Math.abs(dx)>=Math.abs(dy))||dy<-SLOP){reset();return;}
      if(dy<SLOP||dy<Math.abs(dx)*1.25)return;
      gesture.active=true;
    }
    if(e.cancelable)e.preventDefault();
    gesture.dy=Math.max(0,dy);
    const dist=Math.min(110,gesture.dy*.7);
    ind.style.opacity=String(Math.min(1,gesture.dy/TRIGGER));
    ind.style.transform='translate(-50%,'+(dist-32)+'px) rotate('+dist*4+'deg)';
  },{passive:false});
  document.addEventListener('touchend',e=>{
    if(!gesture)return;
    const g=gesture;
    if(!idle()||window.pinkyUI.current()!==g.screen||!g.active||g.dy<TRIGGER||e.defaultPrevented||!Array.from(e.changedTouches||[]).some(t=>t.identifier===g.id)){reset();return;}
    gesture=null;refreshing=true;
    if(e.cancelable)e.preventDefault();
    window.location.reload();
  },{passive:false});
  document.addEventListener('touchcancel',reset,{passive:true});
  document.addEventListener('pinky-play-start',reset);
})();
