(()=>{
// Use the native popover's light dismiss and keyboard handling where available.
const menu=document.getElementById('vx-menu');
const trigger=document.querySelector('[popovertarget="vx-menu"]');
const nativeMenu=typeof menu.hidePopover==='function';
function dismiss(){
  if(nativeMenu)menu.hidePopover();
  else {menu.hidden=true;trigger.setAttribute('aria-expanded','false');}
}
if(!nativeMenu){
  dismiss();
  trigger.onclick=()=>{
    menu.hidden=!menu.hidden;
    trigger.setAttribute('aria-expanded',String(!menu.hidden));
  };
  document.addEventListener('click',e=>{if(!trigger.contains(e.target)&&!menu.contains(e.target))dismiss();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss();});
}
menu.addEventListener('click',e=>{if(e.target.closest('[data-act]'))dismiss();});
window.addEventListener('pagehide',dismiss);
})();
