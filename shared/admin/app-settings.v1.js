/* 共用 App 設定頁 v1（齒輪打開的全螢幕設定頁；只管畫面，不碰資料庫）
 * 網址：https://clc-dx04.pages.dev/lf/shared/admin/app-settings.v1.js
 * 外觀＝共用後台 admin.v1.js／admin.v1.css（自動載入）：電腦左側分類＋右邊內容；手機 iPhone 設定式清單，點 › 進下一層、「‹ 返回」。
 * 編輯一筆才用滑出面板（ui.openDrawer）：電腦右側滑出、手機全螢幕。
 *
 * 用法：
 *   CLCSettings.open({
 *     title: 'Serve 設定', brand: 'DX',
 *     categories: [                       // 跟 LFAdmin 的 categories 一樣（users／form／list／custom）
 *       CLCAssign.category({...}),        // 例：權限（assign-editors.v1.js）
 *       { id: 'import', icon: '📥', title: '匯入', type: 'custom', render: (el, ui) => {...} }
 *     ],
 *     start: 'import',                    // 選用：一打開就進哪個分類
 *     onClose: () => {}                   // 選用
 *   }).then(s => { s.close(); s.ui; s.el; });
 * 每個分類可加 beforeLeave()：回傳 false／Promise<false> 時不關閉（例如有未存修改要先問）。
 * Esc：關確認窗 → 關編輯面板 → 手機回清單 → 關閉設定頁。
 */
(function () {
  'use strict';
  var BASE = 'https://clc-dx04.pages.dev/lf/shared/admin/';
  var CSS_V = 7, JS_V = 2;
  var STYLE = '.cls-wrap{position:fixed;inset:0;z-index:2000;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}' +
    '.cls-wrap .lfa{min-height:100%}.cls-wrap .lfa-main{min-width:0;flex:1}html.cls-open,html.cls-open body{overflow:hidden}';

  function loadCss(href) {
    if (document.querySelector('link[href*="shared/admin/admin.v1.css"]')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l);
  }
  function loadJs(src) {
    if (window.LFAdmin) return Promise.resolve();
    return new Promise(function (ok, bad) {
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { bad(new Error('設定頁載入失敗')); };
      document.head.appendChild(s);
    });
  }

  function open(o) {
    loadCss(BASE + 'admin.v1.css?v=' + CSS_V);
    if (!document.getElementById('cls-style')) { var st = document.createElement('style'); st.id = 'cls-style'; st.textContent = STYLE; document.head.appendChild(st); }
    return loadJs(BASE + 'admin.v1.js?v=' + JS_V).then(function () {
      var meta = document.querySelector('meta[name="theme-color"]'), oldTheme = meta && meta.getAttribute('content');
      var wrap = document.createElement('div'); wrap.className = 'cls-wrap';
      var root = document.createElement('div'); wrap.appendChild(root);
      document.body.appendChild(wrap);
      document.documentElement.classList.add('cls-open');
      var cats = o.categories || [], closed = false, ui;

      async function close() {
        if (closed) return;
        for (var i = 0; i < cats.length; i++) if (cats[i].beforeLeave && (await cats[i].beforeLeave()) === false) return;
        closed = true;
        document.removeEventListener('keydown', onKey, true);
        try { ui.closeDrawer(); } catch (_) {}
        wrap.remove(); document.documentElement.classList.remove('cls-open');
        if (meta && oldTheme != null) meta.setAttribute('content', oldTheme);
        o.onClose && o.onClose();
      }
      function onKey(e) {
        if (e.key !== 'Escape' || e.isComposing) return;
        var m = root.querySelector('.lfa-modal');
        if (m) { e.preventDefault(); e.stopPropagation(); m.remove(); return; }
        if (ui.isDrawerOpen()) return; // 交給 admin.v1.js 關面板
        e.preventDefault(); e.stopPropagation();
        var lay = root.querySelector('.lfa-layout');
        if (window.matchMedia('(max-width: 767px)').matches && lay && lay.getAttribute('data-view') === 'detail') root.querySelector('.lfa-back').click();
        else close();
      }
      document.addEventListener('keydown', onKey, true);

      ui = LFAdmin.mount(root, {
        brand: o.brand || 'DX', title: o.title || '設定', backHref: '#', themeToggle: false, noHash: true,
        sideTitle: o.sideTitle, categories: cats, onBack: close
      });
      root.classList.add('lfa-vars');
      ui.setAccess(true);
      if (o.start && cats.some(function (c) { return c.id === o.start; })) ui.go(o.start, true);
      return { close: close, ui: ui, el: wrap };
    });
  }

  window.CLCSettings = { version: 1, open: open };
})();
