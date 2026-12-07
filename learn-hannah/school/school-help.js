/* 快樂小學堂：使用說明（首頁按鈕開啟的對話框）。SchoolHelp.open()。
   內容只寫已上線的功能（模擬考還沒有，先不寫）。規則來源：Core AI EDUCATION-ENGINE.md。 */
(function () {
  'use strict';
  var css = '#sh-d{border:0;border-radius:24px;padding:0;max-width:min(560px,calc(100vw - 24px));width:100%;max-height:calc(100dvh - 24px);background:var(--bg,#F6F3EC);color:var(--tx,#1C1C1C);font:17px/1.7 "CLC Arial",Arial,"Microsoft JhengHei","PingFang TC",sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
    '#sh-d::backdrop{background:rgba(0,0,0,.45)}' +
    '#sh-d .sh-h{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;background:var(--main,#4E8B7E);color:#fff;font-size:22px;font-weight:700;z-index:1}' +
    'html.dark #sh-d .sh-h{color:#0d1a17}' +
    '#sh-d .sh-x{min-width:44px;min-height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.25);color:inherit;font-size:22px;cursor:pointer}' +
    '#sh-d .sh-b{padding:14px 16px 8px;overflow:auto;max-height:calc(100dvh - 24px - 140px)}' +
    '#sh-d .sh-c{background:var(--card,#fff);border:1px solid var(--line,#E4DCC8);border-radius:18px;padding:12px 16px;margin:0 0 12px}' +
    '#sh-d h3{margin:0 0 4px;font-size:19px}#sh-d p{margin:4px 0}#sh-d ul{margin:4px 0;padding-left:22px}#sh-d li{margin:3px 0}' +
    '#sh-d .sh-lv{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}#sh-d .sh-lv span{flex:1 1 140px;border-radius:14px;padding:8px 10px;background:var(--main-soft,#E6EFEA);font-size:16px}' +
    '#sh-d .sh-f{position:sticky;bottom:0;padding:10px 16px calc(12px + env(safe-area-inset-bottom));background:var(--bg,#F6F3EC)}' +
    '#sh-d .sh-ok{width:100%;min-height:52px;border:0;border-radius:16px;background:var(--main,#4E8B7E);color:#fff;font:inherit;font-size:19px;font-weight:700;cursor:pointer}' +
    'html.dark #sh-d .sh-ok{color:#0d1a17}';
  var html = '<div class="sh-h"><span>📖 怎麼玩？</span><button class="sh-x" aria-label="關閉" type="button">✕</button></div><div class="sh-b">' +
    '<div class="sh-c"><h3>🎮 怎麼開始</h3><p>先選年級和科目，再選一個單元，最後選一關：<b>簡單、中級、高級</b>。三關不用照順序，想從哪關開始都可以，中途離開也沒關係，成績會自己記住。</p></div>' +
    '<div class="sh-c"><h3>🌟 星星</h3><ul><li>每一關<b>答對 50 題</b>，就拿到 1 顆大星星。</li><li>三關都拿到星星，這個單元就完成了！</li></ul></div>' +
    '<div class="sh-c"><h3>❤️ 愛心</h3><ul><li>每一關有 <b>3 顆愛心</b>。</li><li>答錯時會先給你提示，你可以選：<b>用 1 顆愛心</b>保住目前的成績繼續，或<b>不用</b>，這一關的成績就歸零重來（已經拿到的星星不會不見）。</li><li>3 顆愛心都用完以後再答錯，這一關也會歸零重來，愛心回到 3 顆。</li><li>答對<b>不會</b>補愛心，所以要用心想喔。</li></ul></div>' +
    '<div class="sh-c"><h3>🧩 題目怎麼出</h3><p>題目依課本出（國語：南一版，數學：康軒版），也參考各校期末考卷常考的題型。同一種題型會換數字、圖形和選項，所以不能只背答案，要真的會。</p></div>' +
    '<div class="sh-c"><h3>📶 簡單、中級、高級</h3><div class="sh-lv"><span><b>簡單</b><br>課本裡的基本題</span><span><b>中級</b><br>多一點變化</span><span><b>高級</b><br>綜合應用、考試常見的難題</span></div></div>' +
    '<div class="sh-c"><h3>🔁 答對、答錯會怎樣</h3><ul><li>答對：題目會一步一步變難。</li><li>答錯：題目會變簡單一點，讓你多練習。</li><li>答錯的題型會<b>比較常再出現</b>（會換數字或情境，不是一模一樣的題目），直到你學會為止。</li></ul></div>' +
    '<div class="sh-c"><h3>💬 小提醒</h3><ul><li>每答 5 題，Pinky 和 Blues 會來幫你加油。</li><li>覺得題目怪怪的？按「題目有問題」告訴我們。</li><li>右上角的 ⚙️ 可以換畫面顏色、開關注音。</li></ul></div>' +
    '</div><div class="sh-f"><button class="sh-ok" type="button">我知道了</button></div>';
  window.SchoolHelp = { open: function () {
    var d = document.getElementById('sh-d');
    if (!d) {
      var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
      d = document.createElement('dialog'); d.id = 'sh-d'; d.setAttribute('aria-label', '使用說明'); d.innerHTML = html;
      d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('.sh-x,.sh-ok')) d.close(); });
      document.body.appendChild(d);
    }
    var m = document.getElementById('menu'); if (m) m.hidden = true;   // 彈窗一次只能一個：先關齒輪選單
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    d.querySelector('.sh-b').scrollTop = 0;
  } };
})();
