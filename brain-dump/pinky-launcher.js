/*! Pinky-L canonical LF Brain Dump: existing avatar -> compact card -> same-origin side panel. */
(function () {
  'use strict';
  if(location.origin!=='https://linfamily.pages.dev'||!['/','/index.html'].includes(location.pathname))return;
  const MIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Zm-7 8v1a7 7 0 1 0 14 0v-1m-7 8v3"/></svg>';
  let anchor, dock, frame, registered=false, auth, off, lastRect;
  let requested=new URLSearchParams(window.lfStartSearch||location.search).get('dump')==='1';
  const allowed=()=>window.lfRoleState==='superuser'&&!!auth?.currentUser?.emailVerified;
  function place(){
    if(!dock||dock.hidden)return;
    if(dock.classList.contains('lf-bd-expanded')){dock.style.top='';dock.style.left='';return;}
    const pos=anchor?.pos?.()||{},r=anchor?.rect?.();
    if(r?.width)lastRect=r;
    const rect=lastRect||{bottom:innerHeight-100};
    dock.classList.toggle('lf-bd-left',pos.side==='left');
    dock.style.top=Math.max(12,Math.min(innerHeight-dock.offsetHeight-12,rect.bottom-dock.offsetHeight))+'px';
  }
  function expand(value){
    if(!dock)return;
    dock.classList.toggle('lf-bd-expanded',value);
    const toggle=dock.querySelector('[data-lf-bd-expand]');
    toggle.setAttribute('aria-expanded',String(value));
    toggle.querySelector('span').textContent=value?'收合':'展開';
    frame.hidden=!value;
    if(value&&!frame.getAttribute('src')){
      const dark=document.documentElement.classList.contains('dark');
      frame.src='/brain-dump/?embedded=1&theme='+(dark?'dark':'light');
    }
    place();
  }
  function close(reset=false){
    if(!dock)return;
    expand(false);dock.hidden=true;anchor?.hide?.(false);
    if(reset){dock.remove();dock=null;frame=null;lastRect=null;}
    else anchor?.el?.focus?.();
  }
  function build(){
    const style=document.createElement('style');
    style.textContent=`
      .lf-bd-dock{position:fixed;z-index:2147483001;right:0;top:12px;width:min(380px,calc(100vw - 24px));box-sizing:border-box;padding:12px;border:1px solid var(--mp-line,rgba(127,127,127,.2));border-radius:18px 0 0 18px;background:var(--mp-glass,#f6fafb);color:var(--mp-fg,#17262a);box-shadow:0 10px 30px rgba(0,0,0,.24);backdrop-filter:blur(16px);font:inherit;}
      html.dark .lf-bd-dock{background:var(--mp-glass,#1a2427);color:var(--mp-fg,#e6eef0);}
      .lf-bd-dock[hidden],.lf-bd-dock iframe[hidden]{display:none!important}
      .lf-bd-dock.lf-bd-left{left:0;right:auto;border-radius:0 18px 18px 0}
      .lf-bd-head{display:flex;align-items:center;gap:8px;flex:none;min-height:50px}
      .lf-bd-head button{border:0;border-radius:12px;background:transparent;color:inherit;font:inherit;cursor:pointer;min-height:44px}
      .lf-bd-toggle{display:flex;align-items:center;gap:12px;flex:1;text-align:left;padding:8px}
      .lf-bd-toggle svg{width:30px;height:30px;color:var(--mp-accent,#007e8a);flex:none}
      .lf-bd-toggle span{margin-left:auto;font-size:.85rem;color:var(--mp-muted,#64748b)}
      .lf-bd-close{width:44px;font-size:24px!important}
      .lf-bd-dock.lf-bd-expanded{top:0!important;bottom:0;width:min(400px,100vw);height:100dvh;max-height:none;border-radius:0;display:flex;flex-direction:column;gap:8px;padding:12px;overflow:hidden;animation:lfBdIn .18s ease-out}
      .lf-bd-dock iframe{flex:1;min-height:0;width:100%;border:0;border-radius:12px;color-scheme:inherit;background:transparent}
      @keyframes lfBdIn{from{opacity:.75}to{opacity:1}}
      @media(max-width:600px){.lf-bd-dock.lf-bd-expanded{width:100vw}}
      @media(prefers-reduced-motion:reduce){.lf-bd-dock{animation:none!important}}
    `;
    if(!document.getElementById('lf-bd-style')){style.id='lf-bd-style';document.head.appendChild(style);}
    dock=document.createElement('aside');dock.className='lf-bd-dock';dock.hidden=true;
    dock.setAttribute('role','dialog');dock.setAttribute('aria-label','Brain Dump');
    dock.innerHTML='<div class="lf-bd-head"><button type="button" class="lf-bd-toggle" data-lf-bd-expand aria-expanded="false">'+MIC+'<b>Brain Dump</b><span>展開</span></button><button type="button" class="lf-bd-close" aria-label="關閉 Brain Dump">×</button></div><iframe title="Brain Dump 文字收件" hidden></iframe>';
    document.body.appendChild(dock);frame=dock.querySelector('iframe');
    dock.querySelector('[data-lf-bd-expand]').onclick=()=>expand(!dock.classList.contains('lf-bd-expanded'));
    dock.querySelector('.lf-bd-close').onclick=()=>close();
  }
  function open(){
    if(!allowed())return;
    if(!dock)build();
    const r=anchor?.rect?.();if(r?.width)lastRect=r;
    dock.hidden=false;expand(false);anchor?.hide?.(true);
    dock.querySelector('[data-lf-bd-expand]').focus();
  }
  function sync(){
    if(!auth&&window.firebase?.apps?.length){
      auth=window.firebase.auth();
      off=auth.onAuthStateChanged(()=>{close(true);sync();});
    }
    if(!allowed()){
      if(registered)anchor?.remove?.('dump');registered=false;close(true);return;
    }
    if(!document.querySelector('.cab-main')||!window.CLCAssist)return;
    anchor=window.CLCAssist.get({key:'clc_assist'});
    if(!anchor)return;
    if(!registered){anchor.add({id:'dump',order:2,label:'Brain Dump',icon:MIC,onSelect:open});registered=true;}
    if(requested){requested=false;const u=new URL(location.href);u.searchParams.delete('dump');history.replaceState(history.state,'',u.href);open();}
  }
  window.addEventListener('lf-role-settled',sync);
  window.addEventListener('resize',place);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dock&&!dock.hidden)close();});
  let tries=0;(function wait(){sync();if(!anchor&&++tries<60)setTimeout(wait,200);})();
})();
