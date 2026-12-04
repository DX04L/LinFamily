/* Math-only pull refresh. Reload this document, never its LinFamily parent. */
(function () {
  'use strict';
  const TRIGGER = 78, SLOP = 12;
  const root = document.documentElement;
  const ind = document.createElement('div');
  ind.setAttribute('aria-hidden','true');
  ind.textContent = '↻';
  ind.style.cssText = 'position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top));z-index:79;width:42px;height:42px;margin-left:-21px;border-radius:50%;display:grid;place-items:center;font:700 24px/1 Arial,sans-serif;background:var(--card,#fff);color:var(--main,#4E8B7E);box-shadow:0 2px 10px rgba(0,0,0,.2);opacity:0;transform:translateY(-54px);pointer-events:none;';
  document.body.appendChild(ind);
  // Own the gesture in this document; avoid browser-level or parent refresh.
  root.style.overscrollBehaviorY = 'contain';
  document.body.style.overscrollBehaviorY = 'contain';
  let gesture = null, refreshing = false;
  const busy = () => !!document.querySelector('dialog[open], .cb-ov, .lf-menu:not([hidden])');
  function atTop(target) {
    if ((document.scrollingElement || root).scrollTop > 1 || window.scrollY > 1) return false;
    for (let el=target; el && el!==root; el=el.parentElement) {
      if (el.scrollTop > 1) return false;
    }
    return true;
  }
  function reset() {
    gesture = null;
    ind.style.opacity = '0';
    ind.style.transform = 'translateY(-54px)';
  }
  document.addEventListener('touchstart', e => {
    if (refreshing || e.touches.length!==1 || busy()) { reset(); return; }
    const target = e.target;
    // Never intercept drawing, selection, form inputs, or dialog interactions.
    if (!target.closest || target.closest('svg, canvas, input, textarea, select, [contenteditable], dialog, #qa, #hintBox, #fb, .top-r, #backBtn, [data-lf-menu-ignore]') || !atTop(target)) { reset(); return; }
    const t=e.touches[0];
    gesture={x:t.clientX,y:t.clientY,id:t.identifier,dy:0,active:false,target};
  }, {passive:true});
  document.addEventListener('touchmove', e => {
    if (!gesture) return;
    if (busy() || e.touches.length!==1 || e.defaultPrevented || !atTop(gesture.target)) { reset(); return; }
    const t=e.touches[0];
    if (t.identifier!==gesture.id) { reset(); return; }
    const dx=t.clientX-gesture.x, dy=t.clientY-gesture.y;
    if (!gesture.active) {
      if (Math.abs(dx)>SLOP && Math.abs(dx)>=Math.abs(dy) || dy < -SLOP) { reset(); return; }
      if (dy<SLOP || dy<Math.abs(dx)*1.25) return;
      gesture.active=true;
    }
    if (e.cancelable) e.preventDefault();
    gesture.dy=Math.max(0,dy);
    const pull=Math.min(112,gesture.dy*.7);
    ind.style.opacity=String(Math.min(1,gesture.dy/TRIGGER));
    ind.style.transform='translateY('+(pull-25)+'px) rotate('+pull*4+'deg)';
  }, {passive:false});
  document.addEventListener('touchend', e => {
    if (!gesture) return;
    const g=gesture;
    const end=Array.from(e.changedTouches||[]).some(t=>t.identifier===g.id);
    if (!end || busy() || !g.active || g.dy<TRIGGER || e.defaultPrevented) { reset(); return; }
    gesture=null; refreshing=true;
    if (e.cancelable) e.preventDefault();
    // Keep pathname, search and hash. In an iframe this reloads only the math app.
    window.location.reload();
  }, {passive:false});
  document.addEventListener('touchcancel', reset, {passive:true});
})();
