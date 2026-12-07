/* 快樂小學堂：使用說明（對話框）＋右下角黃色「怎麼玩？」按鈕。
   SchoolHelp.open()、SchoolHelp.fab()（顯示浮動按鈕）、SchoolHelp.sync()（注音開關變了時呼叫）、SchoolHelp.autoOpen(email)（第一次自動彈出一次）。
   注音：用源泉注音圓體（Bpmf）字型，和各科一致；注音開關存在 localStorage linfamily_learn_zy（'off' 才是關）。
   破音字用 {n}（同 learn-app.js 的 zy()：字後接 U+E01E0+n）。內容只寫已上線的功能（模擬考還沒有，先不寫）。 */
(function () {
  'use strict';
  var SRC = (document.currentScript && document.currentScript.src) || '';
  var FONT = SRC ? new URL('../../fonts/BpmfGenSenRounded-R.ttf', SRC).href : '';
  var KEYSEEN = 'linfamily_school_help_seen_';
  var PLAIN = '"CLC Arial",Arial,"Microsoft JhengHei","PingFang TC",sans-serif', ZYF = '"Bpmf","PingFang TC","Microsoft JhengHei",sans-serif';
  var css = (FONT ? '@font-face{font-family:"Bpmf";src:url("' + FONT + '") format("truetype");font-display:swap}' : '') +
    '#sh-d{border:0;border-radius:24px;padding:0;max-width:min(580px,calc(100vw - 24px));width:100%;max-height:calc(100dvh - 24px);background:var(--bg,#F6F3EC);color:var(--tx,#1C1C1C);font:18px/1.8 ' + PLAIN + ';box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
    '#sh-d.zy{font-family:' + ZYF + ';font-size:21px;line-height:2.1}#sh-d.zy h3{line-height:1.9}' +
    '#sh-d::backdrop{background:rgba(0,0,0,.45)}' +
    '#sh-d .sh-h{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;background:var(--main,#4E8B7E);color:#fff;font-size:24px;font-weight:700;z-index:1}' +
    'html.dark #sh-d .sh-h{color:#0d1a17}' +
    '#sh-d .sh-x{min-width:48px;min-height:48px;border:0;border-radius:50%;background:rgba(255,255,255,.25);color:inherit;font:inherit;font-size:22px;cursor:pointer}' +
    '#sh-d .sh-b{padding:14px 16px 8px;overflow:auto;max-height:calc(100dvh - 24px - 150px)}' +
    '#sh-d .sh-c{background:var(--card,#fff);border:1px solid var(--line,#E4DCC8);border-radius:18px;padding:12px 16px;margin:0 0 12px}' +
    '#sh-d h3{margin:0 0 4px;font-size:21px}#sh-d p{margin:4px 0}#sh-d ul{margin:4px 0;padding-left:22px}#sh-d li{margin:4px 0}' +
    '#sh-d .sh-lv{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}#sh-d .sh-lv span{flex:1 1 150px;border-radius:14px;padding:8px 12px;background:var(--main-soft,#E6EFEA)}' +
    '#sh-d .sh-f{position:sticky;bottom:0;padding:10px 16px calc(12px + env(safe-area-inset-bottom));background:var(--bg,#F6F3EC)}' +
    '#sh-d .sh-ok{width:100%;min-height:56px;border:0;border-radius:16px;background:var(--main,#4E8B7E);color:#fff;font:inherit;font-size:21px;font-weight:700;cursor:pointer}' +
    'html.dark #sh-d .sh-ok{color:#0d1a17}' +
    '.sh-fab{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:900;display:flex;align-items:center;gap:8px;min-height:56px;padding:0 20px 0 8px;border:0;border-radius:28px;background:#F9C74F;color:#3A2410;font:700 19px/1 ' + PLAIN + ';cursor:pointer;box-shadow:0 5px 0 #D9A21E,0 8px 18px rgba(0,0,0,.25);transition:transform .1s,box-shadow .1s}' +
    '.sh-fab.zy{font-family:' + ZYF + ';font-size:20px;line-height:1.5}' +
    '.sh-fab:active{transform:translateY(4px);box-shadow:0 1px 0 #D9A21E,0 3px 8px rgba(0,0,0,.25)}' +
    '.sh-fab i{display:flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;background:#fff;font:700 26px/1 ' + PLAIN + ';font-style:normal;color:#E4572E}' +
    '@media(max-width:600px){.sh-fab{right:12px;bottom:calc(12px + env(safe-area-inset-bottom));min-height:44px;padding:0 14px 0 6px;border-radius:22px;font-size:15px;gap:6px;box-shadow:0 3px 0 #D9A21E,0 5px 12px rgba(0,0,0,.25)}.sh-fab.zy{font-size:15px}.sh-fab i{width:32px;height:32px;font-size:20px}body.sh-has-fab{padding-bottom:72px}}' +
    'body.sh-has-fab{padding-bottom:96px}';
  function zyOn() { try { return localStorage.getItem('linfamily_learn_zy') !== 'off' && !document.documentElement.classList.contains('nozy'); } catch (e) { return true; } }
  function t(s) { return s.replace(/\{(\d)\}/g, function (m, n) { return String.fromCodePoint(0xE01E0 + Number(n)); }); }
  var C = [
    ['🎮 怎麼開始', '<p>先選年級、科目，再選單元。每個單元有三關：<b>簡單、中級、高級</b>。想先玩哪一{2}關都可以，不{1}用照順序。中途離開也沒關係，成績會記住。</p>'],
    ['🌟 星星', '<ul><li>每一{2}關<b>答對 50 題</b>，就得到 1 顆大星星。</li><li>三關都拿到星星，這個單元就完成了！</li></ul>'],
    ['❤️ 愛心', '<ul><li>每一{2}關有 <b>3 顆愛心</b>。</li><li>答錯時，先看提示，再選：<b>用 1 顆愛心</b>，保住成績繼續玩；或是<b>不{1}用愛心</b>，這一{2}關的成績歸零，重{1}新開始（星星不{1}會不{1}見）。</li><li>3 顆愛心用完後再答錯，這一{2}關也會重{1}新開始，愛心回到 3 顆。</li><li>答對<b>不{1}會</b>補愛心，所以要用心想喔！</li></ul>'],
    ['🧩 題目怎麼出', '<p>題目是依照課本出的（國語是南一{2}版，數學是康軒版），也參考很多學校的期末考卷。同一{2}種題目，會換數字、圖形、選項，所以不能只背答案，要真的學會。</p>'],
    ['📶 簡單、中級、高級', '<div class="sh-lv"><span><b>簡單</b><br>課本裡的基本題</span><span><b>中級</b><br>多一{2}點變化</span><span><b>高級</b><br>比較難，考試常常會出</span></div>'],
    ['🔁 答對、答錯會怎樣', '<ul><li>答對：題目會慢慢變難。</li><li>答錯：題目會變簡單一{2}點，讓你多練習。</li><li>答錯的題目類型，會比較常再出現（數字或情境會換，不{1}是同一{2}題），直到你學會為止。</li></ul>'],
    ['💬 小提醒', '<ul><li>每答 5 題，Pinky、Blues 會幫你加油。</li><li>覺得{1}題目怪怪的？按「題目有問題」告訴我們。</li><li>右上角的 ⚙️ 可以換畫面顏色，也可以開關注音。</li></ul>']
  ];
  function style() { if (!document.getElementById('sh-css')) { var s = document.createElement('style'); s.id = 'sh-css'; s.textContent = css; document.head.appendChild(s); } }
  function body() { return C.map(function (c) { return '<div class="sh-c"><h3>' + c[0] + '</h3>' + c[1] + '</div>'; }).join(''); }
  var api = window.SchoolHelp = {
    open: function () {
      style();
      var d = document.getElementById('sh-d');
      if (!d) {
        d = document.createElement('dialog'); d.id = 'sh-d'; d.setAttribute('aria-label', '使用說明');
        d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('.sh-x,.sh-ok')) d.close(); });
        document.body.appendChild(d);
      }
      d.className = zyOn() ? 'zy' : '';
      d.innerHTML = t('<div class="sh-h"><span>📖 怎麼玩？</span><button class="sh-x" aria-label="關閉" type="button">✕</button></div><div class="sh-b">' + body() + '</div><div class="sh-f"><button class="sh-ok" type="button">我知道了</button></div>');
      var m = document.getElementById('menu'); if (m) m.hidden = true;   // 彈窗一次只能一個：先關齒輪選單
      if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
      d.querySelector('.sh-b').scrollTop = 0;
    },
    fab: function () {
      style();
      var b = document.getElementById('sh-fab');
      if (!b) {
        b = document.createElement('button'); b.id = 'sh-fab'; b.type = 'button'; b.className = 'sh-fab'; b.setAttribute('aria-label', '怎麼玩？使用說明');
        b.innerHTML = '<i aria-hidden="true">？</i><span>怎麼玩？</span>'; b.onclick = api.open;
        document.body.appendChild(b); document.body.classList.add('sh-has-fab');
      }
      if (window.MutationObserver) new MutationObserver(api.sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });   // 各科的注音開關改 html.nozy → 同步
      api.sync(); return b;
    },
    sync: function () { var b = document.getElementById('sh-fab'); if (b) b.classList.toggle('zy', zyOn()); },
    show: function (v) { var b = document.getElementById('sh-fab'); if (b) { b.hidden = !v; document.body.classList.toggle('sh-has-fab', !!v); } },
    autoOpen: function (email) {   // 每個帳號、每個瀏覽器第一次進首頁自動彈出一次
      try { var k = KEYSEEN + String(email || '').toLowerCase(); if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch (e) {}
      setTimeout(api.open, 600);
    }
  };
})();
