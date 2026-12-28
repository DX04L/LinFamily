/* 快樂小學堂共用（每個頁面都載入）：登入閘門、隱藏各科自己的顏色鈕、分享鈕（複製本頁網址）。
   用法：<script src="…/school/school-shared.js?v=2" data-share="learn-hannah/math/"></script>（沒有 data-share 就不放分享鈕）
   主題只有三種（白色／黑色／紙張），在首頁齒輪選；各科只讀 linfamily_theme、linfamily_learn_paper。 */
(function () {
  var me = document.currentScript, ORIGIN = 'https://linfamily.pages.dev/';
  var root = document.documentElement;
  // LINE／FB／IG 內建瀏覽器：自動改用手機預設瀏覽器開啟（共用 open-external.js，跳不出去會顯示提示條）
  if (/\bLine\/|FBAN|FBAV|FB_IAB|Instagram/i.test(navigator.userAgent)) { var oe = document.createElement('script'); oe.src = 'https://clc-dx04.pages.dev/open-external.js?v=1'; document.head.appendChild(oe); }
  // 先鎖住畫面，等 school-auth.js 確認有權限再放行（避免閃出內容）
  var st = document.createElement('style');
  st.textContent = 'html.sa-lock body>*:not(#sa-gate){display:none!important}#themeBtn,#mathTheme,#zyBtn{display:none!important}.g3-share{width:44px;height:44px;border-radius:50%;border:0;background:transparent;color:var(--main,#4E8B7E);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.g3-share:hover{background:var(--main-soft,#DCEBE6)}.g3-share svg{width:22px;height:22px}';
  document.head.appendChild(st);
  var pc = document.createElement('link'); pc.rel = 'preconnect'; pc.href = 'https://www.gstatic.com'; document.head.appendChild(pc);
  var _r; window.SchoolAuth = { ready: new Promise(function (r) { _r = r; }), _r: function (v) { _r(v); }, signOut: function () { return window.firebase ? firebase.auth().signOut() : Promise.resolve(); } };
  if (!me || me.getAttribute('data-gate') !== 'off') {
    root.classList.add('sa-lock');
    var s = document.createElement('script'); s.src = me.src.replace(/school-shared\.js.*$/, 'school-auth.js?v=8-nav'); s.onerror = function () { window.SA_FAIL && window.SA_FAIL(); };
    document.head.appendChild(s);
  }
  /* One persistent school navigation shell; page-specific headers stay intact. */
(function () {
  var source=me, base=new URL('.',source.src), root=document.documentElement;
  var css=`
#school-nav{--nav-height:calc(56px + env(safe-area-inset-top));position:sticky;top:0;z-index:45;box-sizing:border-box;display:flex;align-items:center;gap:4px;padding:calc(6px + env(safe-area-inset-top)) 16px 6px;height:var(--nav-height);background:var(--bg,var(--lfa-bg,#F6F3EC));color:var(--tx,var(--text,var(--lfa-text,#1C1C1C)));font:14px/1.5 Arial,"Microsoft JhengHei",sans-serif;border-bottom:1px solid var(--line,var(--lfa-border,#ddd))}
html.dark #school-nav{background:var(--bg,#141414);color:var(--tx,var(--text,#EDEDED))}
#school-nav *{box-sizing:border-box}#school-nav [hidden]{display:none!important}
#school-nav .school-nav-brand{display:flex;align-items:center;gap:10px;min-width:0;min-height:44px;margin-right:auto;text-decoration:none;color:inherit;font-size:20px;font-weight:700;white-space:nowrap}
#school-nav .school-nav-brand img{width:34px;height:34px;border-radius:10px;flex:none}
#school-nav .school-nav-brand span{overflow:hidden;text-overflow:ellipsis}
#school-nav .school-nav-actions{display:inline-flex;align-items:center;gap:4px;flex:none}
#school-nav .school-nav-gear{width:44px;height:44px;flex:none;border-radius:50%;border:0;background:transparent;color:var(--main,#4E8B7E);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
#school-nav .school-nav-gear svg{width:22px;height:22px}
#school-nav .school-nav-gear:hover,#school-nav .it:hover{background:var(--main-soft,#DCEBE6)}
html.dark #school-nav .school-nav-gear:hover,html.dark #school-nav .it:hover{background:var(--main-soft,#24342F)}
#school-nav .school-nav-menu{position:absolute;right:16px;top:100%;width:min(300px,calc(100vw - 32px));max-height:calc(100dvh - var(--nav-height) - 8px);overflow:auto;background:var(--card,#fff);border:1px solid var(--line,#ddd);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:8px}
html.dark #school-nav .school-nav-menu{background:var(--card,#161924);border-color:var(--line,#333)}
#school-nav .who{padding:6px 10px 10px;color:var(--sub,#777);font-size:14px;overflow-wrap:anywhere;border-bottom:1px solid var(--line,#ddd);margin-bottom:8px}
#school-nav h3{margin:8px 10px 6px;font-size:14px;color:var(--sub,#777);font-weight:400}
#school-nav .themes{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:0 4px 6px}
#school-nav .themes button{min-height:64px;border:2px solid var(--line,#ddd);border-radius:12px;background:var(--bg,#F6F3EC);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;cursor:pointer;font:inherit;color:inherit}
html.dark #school-nav .themes button{background:var(--bg,#141414);border-color:var(--line,#333)}
#school-nav .themes button i{width:22px;height:22px;border-radius:50%;border:1px solid #0003}
#school-nav .themes button[aria-pressed=true]{border-color:var(--main,#4E8B7E)}
#school-nav .it{display:flex;width:100%;min-height:44px;align-items:center;gap:10px;padding:0 10px;border:0;border-radius:8px;background:transparent;cursor:pointer;text-align:left;text-decoration:none;color:inherit;font:600 15px/1.5 Arial,"Microsoft JhengHei",sans-serif}
#school-nav .sw{justify-content:space-between}#school-nav .knob{position:relative;width:52px;height:30px;border-radius:15px;background:var(--line,#ddd);flex:none}
#school-nav .knob:after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff}
#school-nav .sw[aria-checked=true] .knob{background:var(--main,#4E8B7E)}#school-nav .sw[aria-checked=true] .knob:after{transform:translateX(22px)}
#school-nav .s-install{height:36px;padding:0 10px;border:1px solid var(--line,#ddd);border-radius:18px;background:transparent;color:var(--main,#4E8B7E);font:700 13px/1 Arial,sans-serif;cursor:pointer;white-space:nowrap}
body.school-nav-mounted>.top{top:calc(56px + env(safe-area-inset-top));padding-top:8px}
body.school-nav-mounted .lfa-top{top:calc(56px + env(safe-area-inset-top))}
body.school-nav-mounted .lfa-side{top:calc(138px + env(safe-area-inset-top))}
@media(min-width:600px){#school-nav{padding-left:24px;padding-right:24px}#school-nav .school-nav-menu{right:24px}}
@media(max-width:380px){#school-nav .school-nav-brand{font-size:17px;gap:6px}#school-nav{padding-left:12px;padding-right:12px}}
`;
  var style=document.createElement('style');style.textContent=css;document.head.appendChild(style);
  var mounted=false, identity=null;
  function syncIdentity(user) {
    identity=user||null;
    if(!mounted)return;
    var who=document.getElementById('who'), admin=document.getElementById('adm');
    who.textContent=identity?((identity.name?identity.name+'・':'')+identity.email):'';
    if(identity && identity.isAdmin===true) {
      if(!admin){admin=document.createElement('a');admin.id='adm';admin.className='it';admin.href=new URL('../admin-users.html',base).href;admin.textContent='📋 管理後台';document.getElementById('out').before(admin);}
    } else if(admin)admin.remove();
  }
  // ready is retained for existing consumers; account changes immediately revoke the menu item.
  window.addEventListener('school-auth-change',function(e){syncIdentity(e.detail)});
  // Identity is supplied by school-auth-change only; no stale ready-promise result.
  function mount() {
    if(mounted)return;
    var header=document.createElement('header');header.id='school-nav';
    header.innerHTML=`<a class="school-nav-brand" aria-label="回快樂小學堂首頁"><img alt=""><span>快樂小學堂</span></a><div class="school-nav-actions"></div><button class="school-nav-gear" id="gear" aria-label="設定" title="設定" aria-haspopup="true" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button><div class="school-nav-menu" id="menu" hidden role="menu">
  <div class="who" id="who"></div>
  <h3>畫面顏色</h3>
  <div class="themes" id="themes"><button data-m="light"><i style="background:#F6F3EC"></i>白色</button><button data-m="dark"><i style="background:#141414"></i>黑色</button><button data-m="paper"><i style="background:#F3EAD6"></i>紙張</button></div>
  <h3>注音</h3>
  <button class="it sw" id="zy" role="switch" aria-checked="true" type="button"><span>顯示注音</span><i class="knob"></i></button>
  <button class="it" id="helpIt" type="button">📖 使用說明</button>
  <button class="it" id="out">↩ 登出</button>
</div>`;
    var brand=header.querySelector('.school-nav-brand');brand.href=new URL('../',base).href;brand.querySelector('img').src=new URL('icon.svg',base).href;
    if(source.hasAttribute('data-nav-home')) {
      var install=document.createElement('button');install.type='button';install.id='installBtn';install.className='s-install';install.hidden=true;install.textContent='📲 安裝';header.querySelector('.school-nav-actions').appendChild(install);
    }
    document.body.prepend(header);document.body.classList.add('school-nav-mounted');mounted=true;syncIdentity(identity);
    var gear=header.querySelector('#gear'),menu=header.querySelector('#menu'),th=header.querySelector('#themes'),zy=header.querySelector('#zy');
    function open(v){menu.hidden=!v;gear.setAttribute('aria-expanded',String(v))}
    gear.onclick=function(){open(menu.hidden)};
    document.addEventListener('click',function(e){if(!menu.hidden&&!menu.contains(e.target)&&!gear.contains(e.target))open(false)});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!menu.hidden){open(false);gear.focus()}});
    function cur(){return root.classList.contains('dark')?'dark':root.classList.contains('paper')?'paper':'light'}
    function sync(){Array.prototype.forEach.call(th.children,function(b){b.setAttribute('aria-pressed',String(b.dataset.m===cur()))});zy.setAttribute('aria-checked',String(!root.classList.contains('nozy')))}
    try{root.classList.toggle('nozy',localStorage.getItem('linfamily_learn_zy')==='off')}catch(e){}
    th.onclick=function(e){var b=e.target.closest('button');if(!b)return;var m=b.dataset.m;root.classList.toggle('dark',m==='dark');root.classList.toggle('paper',m==='paper');try{localStorage.setItem('linfamily_theme',m==='dark'?'dark':'light');localStorage.setItem('linfamily_learn_paper',m==='paper'?'1':'0')}catch(e){}var mt=document.querySelector('meta[name="theme-color"]');if(mt)mt.content=m==='dark'?'#141414':m==='paper'?'#5B7D6C':'#4E8B7E';sync()};
    zy.onclick=function(){var off=root.classList.toggle('nozy');try{localStorage.setItem('linfamily_learn_zy',off?'off':'on')}catch(e){}sync();if(window.SchoolHelp)SchoolHelp.sync()};
    sync();
    header.querySelector('#helpIt').onclick=function(){open(false);if(window.SchoolHelp){SchoolHelp.open();return}var s=document.createElement('script');s.src=new URL('school-help.js?v=4',base).href;s.onload=function(){SchoolHelp.open()};s.onerror=function(){gear.focus()};document.head.appendChild(s)};
    header.querySelector('#out').onclick=function(){open(false);syncIdentity(null);window.SchoolAuth.signOut()};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();

  var path = me && me.getAttribute('data-share');
  if (!path) return;
  var I_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg>';
  var I_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  function copy(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (ok, no) { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy') ? ok() : no(); } catch (e) { no(e); } a.remove(); });
  }
  function mount() {
    var host = (me.hasAttribute('data-nav-home') && document.querySelector('#school-nav .school-nav-actions')) || document.querySelector('.top-r') || document.querySelector('header'); if (!host) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'g3-share icon-btn'; b.setAttribute('aria-label', '複製分享網址'); b.title = '複製分享網址'; b.innerHTML = I_SHARE;
    b.onclick = function () {
      var url = ORIGIN + path;
      copy(url).then(function () { b.innerHTML = I_OK; setTimeout(function () { b.innerHTML = I_SHARE; }, 1200); }, function () { window.prompt('請手動複製網址', url); });
    };
    host.appendChild(b);
  }
  window.SchoolShare = { mount: mount };
  if (me.getAttribute('data-share-auto') !== 'off') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount(); }
})();
