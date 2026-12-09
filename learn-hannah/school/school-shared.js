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
    var s = document.createElement('script'); s.src = me.src.replace(/school-shared\.js.*$/, 'school-auth.js?v=6'); s.onerror = function () { window.SA_FAIL && window.SA_FAIL(); };
    document.head.appendChild(s);
  }
  if(me){var challenge=document.createElement('script');challenge.src=me.src.replace(/school-shared\.js.*$/, 'parent-challenge.js?v=1');document.head.appendChild(challenge);}
  var path = me && me.getAttribute('data-share');
  if (!path) return;
  var I_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg>';
  var I_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  function copy(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (ok, no) { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy') ? ok() : no(); } catch (e) { no(e); } a.remove(); });
  }
  function mount() {
    var host = document.querySelector('.top-r') || document.querySelector('header'); if (!host) return;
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
