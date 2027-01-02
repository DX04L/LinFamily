(()=>{
// Use the native popover's light dismiss and keyboard handling where available.
const menu=document.getElementById('vx-menu');
const trigger=document.querySelector('[popovertarget="vx-menu"]');
const nativeMenu=typeof menu.hidePopover==='function';
// The header height varies with the window, so line the menu up with its button.
function place(){
  const r=trigger.getBoundingClientRect();
  menu.style.top=r.bottom+6+'px';
  menu.style.right=document.documentElement.clientWidth-r.right+'px';
  menu.style.maxHeight=innerHeight-r.bottom-18+'px';
}
menu.addEventListener('beforetoggle',e=>{if(e.newState==='open')place();});
window.addEventListener('resize',place);
function dismiss(){
  if(nativeMenu)menu.hidePopover();
  else {menu.hidden=true;trigger.setAttribute('aria-expanded','false');}
}
if(!nativeMenu){
  dismiss();
  trigger.onclick=()=>{
    place();
    menu.hidden=!menu.hidden;
    trigger.setAttribute('aria-expanded',String(!menu.hidden));
  };
  document.addEventListener('click',e=>{if(!trigger.contains(e.target)&&!menu.contains(e.target))dismiss();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss();});
}
menu.addEventListener('click',e=>{if(e.target.closest('[data-act]'))dismiss();});
window.addEventListener('pagehide',dismiss);
})();
