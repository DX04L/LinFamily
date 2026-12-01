/*!
 * LF 音樂播放器接線 — js/lf-music.js
 * 播放器本體是共用的 clc-dx04/shared/widgets/music/；這裡只管 LF 自己的事：
 *   1. 清單存在 Firestore users/{uid}/music/playlists（每人一份）；「家人共用」清單存 music_shared/{清單id}（可多份，所有會員共用；刪除限建立者或 Superuser）。規則見 firestore.rules。
 *   2. 外殼模式：在 clc-dx04.pages.dev/lf/（同網域）點 App 一律不換頁（2026-11-30 起不再只限音樂播放中），
 *      改開在全螢幕框裡，桌面、播放器、小助理鈕都留著（🎵、🎙️ 不用再載入），音樂不斷。框從右邊滑進來，還沒載好時顯示淡灰骨架（不再用經文畫面）。
 *      左下 🏠 關掉框回桌面；瀏覽器返回鍵也可以。外部網站能內嵌的經 open.html 也在框裡；不能內嵌的（Google 等）照舊直接開。
 *      從 linfamily.pages.dev 打開時不用外殼，照舊換頁（音樂會停）。
 *   3. 網址帶 ?app=<網址>：直接開在框裡；再加 &music=1 會展開播放器。
 *   4. 小助理鈕（共用 clc-dx04/shared/widgets/assist）：🎵 打開播放器（一直都有，不看有沒有在播）；開在框裡時多一顆 🏠 回桌面。
 *      播放中小助理鈕顯示跳動音波。只剩一項時點一下直接執行。
 */
(function () {
  'use strict';
  var V = '20261201v32', BASE = 'https://clc-dx04.pages.dev/shared/';
  var SHELL_OK = location.origin === 'https://clc-dx04.pages.dev';
  var mp = null, shell = null, frame = null, ab = null;
  // 一進來的網址參數先記下來（開框時會把網址改成 ?app=…，music=1、dump=1 會被洗掉）；lf-dump.js 也看這個
  var START = window.lfStartSearch = location.search;
  var SV = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var HOME = SV('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>');
  var NOTE = SV('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>');

  function css(href) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }
  function js(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function libs() {
    css(BASE + 'widgets/music/music-player.v1.css?v=' + V);
    // 模糊搜尋可有可無：載不到也照樣出現 PINKY-L 和音樂（以前任一個載失敗，整顆鈕就不見）
    return Promise.all([js(BASE + 'search/fuzzy-search.v1.js?v=' + V).catch(function () {}), js(BASE + 'widgets/music/music-lists.v1.js?v=' + V),
      js(BASE + 'widgets/music/music-dock.v1.js?v=' + V), assistLib()]).then(function () { return js(BASE + 'widgets/music/music-player.v1.js?v=' + V); });
  }
  var assistP = null;
  function assistLib() { return assistP || (assistP = window.CLCAssist ? Promise.resolve() : js(BASE + 'widgets/assist/assist-bubble.v1.js?v=17')); }
  // 小助理鈕：預設貼左邊、和以前 🏠 同高；位置跟 clc-dx04 各站共用（同網域同一份）
  function assist() {
    if (!ab) ab = CLCAssist.get({ key: 'clc_assist' });
    return ab;
  }
  function whenFirebase() {
    return new Promise(function (res) {
      (function wait() { if (window.firebase && firebase.apps && firebase.apps.length) res(); else setTimeout(wait, 200); })();
    });
  }

  function mount(user) {
    var db = firebase.firestore(), TS = firebase.firestore.FieldValue.serverTimestamp;
    var doc = db.collection('users').doc(user.uid).collection('music').doc('playlists');
    // 家人共用清單：music_shared/{清單id}，每份一個文件，所有 LF 會員都能看、能新增、能改內容；
    // 刪除只限建立者（createdBy）或 Superuser。舊的 music_shared/family 直接當其中一份（沒有建立者，只有 Superuser 能刪）。
    var shared = db.collection('music_shared'), famJson = {};
    var pack = function (l) { return JSON.stringify({ name: l.name, items: l.items }); };
    var lists = CLCMusicLists.create({
      load: function () {
        return Promise.all([doc.get(), shared.get().catch(function () { return null; })]).then(function (r) {
          var d = r[0].exists ? r[0].data() : { lists: [], current: '' }, fam = [];
          if (r[1]) r[1].forEach(function (s) { var f = s.data(); fam.push({ id: s.id, name: f.name || '家人共用', items: f.items || [], shared: true, createdBy: f.createdBy || '' }); });
          famJson = {}; fam.forEach(function (l) { famJson[l.id] = pack(l); });
          // 原本那份「家人共用」還沒加過歌時資料庫裡沒有文件：照樣顯示，第一次加歌才建立
          if (r[1] && !fam.some(function (l) { return l.id === 'family'; })) fam.unshift({ id: 'family', name: '家人共用', items: [], shared: true, createdBy: '' });
          var own = (d.lists || []).filter(function (l) { return l.id !== 'family' && !l.shared; });
          if (!own.length) own.push({ id: 'my' + Date.now().toString(36), name: '我的清單', items: [] });
          return { lists: own.concat(fam), current: d.current || '' };
        });
      },
      save: function (d) {
        var jobs = [], seen = {};
        d.lists.forEach(function (l) {
          if (!l.shared) return; seen[l.id] = 1; var j = pack(l);
          if (famJson[l.id] === j) return;
          var v = { name: l.name, items: l.items, updatedAt: TS(), updatedBy: user.uid };
          if (famJson[l.id] == null) { v.createdBy = l.createdBy = user.uid; v.createdAt = TS(); }
          famJson[l.id] = j; jobs.push(shared.doc(l.id).set(v, { merge: true }));
        });
        Object.keys(famJson).forEach(function (id) { if (!seen[id]) { delete famJson[id]; jobs.push(shared.doc(id).delete()); } });
        jobs.push(doc.set({ lists: d.lists.filter(function (l) { return !l.shared; }), current: d.current, updatedAt: TS() }));
        return Promise.all(jobs);
      }
    });
    var fz = window.CLCFuzzy ? CLCFuzzy.load('https://clc-dx04.pages.dev/ya/lyrics-db/pinyin-map.json').catch(function (e) { console.warn('[音樂] 拼音表載入失敗，改用一般搜尋', e); return null; }) : Promise.resolve(null);
    return fz.then(function (fuzzy) {
      var a = assist();
      mp = CLCMusicPlayer.mount({ lists: lists, fuzzy: fuzzy,
        anchor: { rect: a.rect, pos: a.pos, focus: function () { a.el.focus(); } },
        onOpenChange: function (v) { a.hide(v); },
        // 打字搜歌：按 Enter 才搜（DX Worker /api/yt-search，金鑰 YT_API_KEY_LF 只在 Worker）
        searchYouTube: function (q) {
          return fetch('https://clc-dx04.pages.dev/api/yt-search?site=lf&q=' + encodeURIComponent(q))
            .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { return j.items || []; });
        },
        // 歌詞：用 YA 歌詞庫比對（clc-dx04/lf 走同網域 /ya/api；linfamily.pages.dev 直接跨網域讀 YA，YA 已開白名單）
        findLyrics: findLyrics,
        sharedLists: true,
        canDeleteList: function (l) { return !l.shared || (l.id !== 'family' && l.createdBy === user.uid) || !!window.isSuperuser; },
        // 打字時的下拉建議：YA 歌詞庫歌名（不花 YouTube 額度），點了才搜 YouTube
        suggest: function (q) {
          var API = SHELL_OK ? '/ya/api/' : 'https://clc-ya-portal.pages.dev/api/';
          return fetch(API + 'hymn-suggest?q=' + encodeURIComponent(q.slice(0, 60))).then(function (r) { return r.ok ? r.json() : {}; })
            .then(function (j) { return (j.items || []).map(function (it) { return it.title; }).filter(function (t, i, a) { return t && a.indexOf(t) === i; }); });
        },
        onPlayingChange: function (on) {
          a.setActive(on);
          // 播放中不能下拉重新整理（LF 自己的下拉 lf-pull-refresh.js 會看這個 class；瀏覽器內建的用 overscroll-behavior 擋），避免誤觸把音樂關掉
          document.documentElement.classList.toggle('lf-music-playing', on);
          document.documentElement.style.overscrollBehaviorY = document.body.style.overscrollBehaviorY = on ? 'none' : '';
        } });
      a.add({ id: 'music', order: 1, label: '音樂', icon: NOTE, onSelect: function () { mp.open(); } });
      if (new URLSearchParams(START).get('music') === '1') mp.open();
    });
  }

  function findLyrics(name) {
    var API = SHELL_OK ? '/ya/api/' : 'https://clc-ya-portal.pages.dev/api/';
    var get = function (u) { return fetch(u).then(function (r) { return r.ok ? r.json() : {}; }); };
    return get(API + 'hymn-suggest?q=' + encodeURIComponent(name.slice(0, 60))).then(function (r) {
      var it = (r.items || [])[0];
      if (!it || (it.score || 0) < 300) return null;
      var q = /^[a-f0-9]{24}$/.test(it.id) ? 'id=' + it.id : 'title=' + encodeURIComponent(it.title);
      return get(API + 'hymn-search?source=1&' + q).then(function (d) {
        if (!d.found || !d.lyrics) return null;
        var text = String(d.lyrics).replace(/\r\n?/g, '\n').split('\n')
          .filter(function (l) { return !/^\s*【.*】\s*$/.test(l); })
          .map(function (l) { return /^\s*(verse|chorus|bridge|pre-?chorus)\s*\d*\s*$|^\s*(副歌|主歌)/i.test(l) ? '' : l.trim(); })
          .join('\n').replace(/\n{3,}/g, '\n\n').trim();
        return { title: it.title, lyrics: text };
      });
    });
  }

  // ---------- 外殼模式 ----------
  function buildShell() {
    if (shell) return;
    var st = document.createElement('style');
    // 大廠做法：框直接從右邊滑進來；頁面還沒好時先放淡灰骨架（0.2 秒內載好就不出現），載好淡入內容
    st.textContent = '#lfShell{position:fixed;inset:0;z-index:2147482000;background:var(--bg,#fff);transition:transform .28s cubic-bezier(.2,.8,.2,1)}#lfShell[hidden]{display:none}' +
      '#lfShell.lf-in{transform:translateX(100%)}' +
      '#lfShell iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;transition:opacity .2s}' +
      '#lfShell.lf-loading iframe{opacity:0}' +
      '.lf-skel{position:absolute;inset:0;padding:0 16px;opacity:0;pointer-events:none;transition:opacity .2s}' +
      '#lfShell.lf-loading .lf-skel{opacity:1;transition-delay:.2s}' +
      '.lf-skel i{display:block;border-radius:10px;background:rgba(128,128,128,.14);animation:lfSk 1.4s ease-in-out infinite}' +
      '.lf-skel .h{height:56px;margin:0 -16px 20px;border-radius:0}.lf-skel .t{height:24px;width:55%;margin-bottom:16px}' +
      '.lf-skel .l{height:14px;margin-bottom:12px}.lf-skel .s{width:70%}.lf-skel .b{height:120px;margin:20px 0}' +
      '@keyframes lfSk{50%{opacity:.5}}' +
      '@media (prefers-reduced-motion:reduce){#lfShell{transition:none}.lf-skel i{animation:none}}';
    document.head.appendChild(st);
    shell = document.createElement('div'); shell.id = 'lfShell'; shell.hidden = true;
    shell.innerHTML = '<div class="lf-skel" aria-hidden="true"><i class="h"></i><i class="t"></i><i class="l"></i><i class="l"></i><i class="l s"></i><i class="b"></i><i class="l"></i><i class="l s"></i></div><iframe title="App" allow="fullscreen; clipboard-write; geolocation; camera; microphone"></iframe>';
    document.body.appendChild(shell);
    frame = shell.querySelector('iframe');
    // 框裡換頁時，網址列跟著更新（同網域才讀得到），重新整理會回到同一頁
    // 點框裡的頁面時（焦點跑進框裡）播放器也要縮回去
    addEventListener('blur', function () { setTimeout(function () { if (document.activeElement === frame) collapse(); }, 0); });
    bindFrame(frame);
  }
  // 骨架什麼時候收：框裡頁面載完（load）、而且頁面自己的等待（verse-wait.js 在框裡改呼叫這裡）都結束
  var holds = 0, loaded = false;
  // 載完後多等 0.15 秒再拿掉骨架：框裡頁面一載完就開始的讀取（verse-wait.js 會改呼叫 lfShellHold）也一起等，只出現一次等待畫面
  var settleT;
  function settle() {
    if (!shell || !loaded || holds) return;
    clearTimeout(settleT);
    settleT = setTimeout(function () { if (loaded && !holds) shell.classList.remove('lf-loading'); }, 150);
  }
  window.lfShellHold = function (timeout) {
    if (!shell || shell.hidden) return function () {};
    holds++; shell.classList.add('lf-loading');
    var done = false, t = setTimeout(fin, timeout || 8000);
    function fin() { if (done) return; done = true; clearTimeout(t); holds = Math.max(0, holds - 1); settle(); }
    return fin;
  };
  // 框換網址一律用 location.replace：直接改 frame.src 會在瀏覽紀錄多塞一筆（關框塞 about:blank、開下一個又一筆），
  // 按返回會先退到白頁、要按第二次才回去（2026-11-30 Henry 回報）
  function navFrame(href) { try { frame.contentWindow.location.replace(href); } catch (_) { frame.src = href; } }
  // 框裡的下拉重新整理：瀏覽器內建的在 iframe 裡不會動（2026-12-01 Henry 回報 YA 不能下拉），所以自己接。
  // 頁面捲到頂、手指往下拉夠遠放開 → 只重新載入框裡這一頁（音樂在外面，不會斷）
  var ptrInd;
  function pullToRefresh(doc) {
    if (!doc || doc.__lfPull) return; doc.__lfPull = 1;
    if (!ptrInd) {
      ptrInd = document.createElement('div'); ptrInd.setAttribute('aria-hidden', 'true'); ptrInd.textContent = '↻';
      ptrInd.style.cssText = 'position:absolute;left:50%;top:calc(8px + env(safe-area-inset-top));z-index:3;width:36px;height:36px;margin-left:-18px;border-radius:50%;display:grid;place-items:center;font-size:20px;font-weight:700;background:#E6E7E9;color:#4E8B7E;box-shadow:0 2px 10px rgba(0,0,0,.18);opacity:0;transform:translateY(-50px);pointer-events:none';
      shell.appendChild(ptrInd);
    }
    var TRIGGER = 70, MAX = 110, startY = null, startX = 0, dy = 0, win = doc.defaultView;
    function atTop(el) {
      if ((win.scrollY || doc.scrollingElement && doc.scrollingElement.scrollTop || 0) > 0) return false;
      for (; el && el !== doc.body && el.nodeType === 1; el = el.parentElement) {
        if (el.scrollTop > 0) return false;
        if (/^(input|textarea|select|dialog)$/i.test(el.tagName) || el.isContentEditable) return false;
      }
      return !doc.querySelector('dialog[open]');
    }
    function reset() { startY = null; dy = 0; ptrInd.style.transition = 'opacity .15s, transform .2s'; ptrInd.style.opacity = 0; ptrInd.style.transform = 'translateY(-50px)'; }
    doc.addEventListener('touchstart', function (e) { startY = e.touches.length === 1 && atTop(e.target) ? e.touches[0].clientY : null; startX = startY === null ? 0 : e.touches[0].clientX; dy = 0; }, { passive: true });
    doc.addEventListener('touchmove', function (e) {
      if (startY === null) return;
      if (e.defaultPrevented || e.touches.length !== 1) return reset();
      if (Math.abs(e.touches[0].clientX - startX) > Math.abs(e.touches[0].clientY - startY)) return reset(); // 左右滑（換站）不算
      dy = Math.min(MAX, Math.max(0, (e.touches[0].clientY - startY) * 0.6));
      ptrInd.style.transition = 'opacity .15s'; ptrInd.style.opacity = dy > 10 ? Math.min(1, dy / TRIGGER) : 0;
      ptrInd.style.transform = 'translateY(' + (dy - 40) + 'px) rotate(' + (dy * 4) + 'deg)';
    }, { passive: true });
    doc.addEventListener('touchend', function () {
      if (startY === null) return;
      if (dy < TRIGGER) return reset();
      startY = null; ptrInd.style.opacity = 0;
      try { win.location.reload(); } catch (_) {}
      setTimeout(reset, 300);
    });
    doc.addEventListener('touchcancel', reset);
  }
  // 框的底色跟著裡面的頁面（DX 是深色）：換頁時新頁還沒畫出來的那一下，露出的是同色而不是白色，才不會閃
  function siteKey(href) { try { return (new URL(href, location.href).pathname.split('/')[1] || 'dx'); } catch (_) { return ''; } }
  function rememberBg(f) {
    f = f || frame;
    try {
      var d = f.contentDocument, c = getComputedStyle(d.body).backgroundColor;
      if (/rgba\(0, 0, 0, 0\)|transparent/.test(c)) c = getComputedStyle(d.documentElement).backgroundColor;
      if (/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return;
      f.style.background = c; if (f === frame) shell.style.background = c;
      localStorage.setItem('lf_shell_bg_' + siteKey(f.contentWindow.location.href), c);
    } catch (_) {}
  }
  function presetBg(href) {
    var c = ''; try { c = localStorage.getItem('lf_shell_bg_' + siteKey(href)) || ''; } catch (_) {}
    shell.style.background = frame.style.background = c;
  }
  function collapse() { if (mp) mp.close(); if (window.CLCDump) CLCDump.close(); if (ab) ab.close(); }
  function bindFrame(f) {
    f.addEventListener('load', function () {
      var cur = 'x'; try { cur = f.contentWindow.location.href; } catch (_) {}
      if (f === frame && cur !== 'about:blank') { loaded = true; settle(); }
      if (cur === 'about:blank') return;
      f.__loadAt = Date.now();
      if (f !== frame && !(swapping && swapping.frame === f)) showState(f, false); // 背後預載的框：暫停影片
      rememberBg(f);
      try { pullToRefresh(f.contentDocument); } catch (_) {}
      // 點框裡的頁面（空白處也算）就收起音樂、Brain Dump、小助理鈕的選單；手機點空白處焦點不會跑進框，光靠 blur 收不到
      try { f.contentDocument.addEventListener('pointerdown', collapse, true); } catch (_) {}
      if (f !== frame) return; // 背後還在載的新框：換到前面時才更新網址
      syncUrl();
      // 換到別的頁面時：正在播才留著播放器把手，沒在播就藏起來（回桌面會再出現）
      if (mp) mp.close();
    });
  }
  // 框裡換頁時，網址列跟著更新（同網域才讀得到），重新整理會回到同一頁
  function syncUrl() {
    try {
      var href = frame.contentWindow.location.href; if (!/^https?:/.test(href)) return;
      document.title = frame.contentDocument.title || document.title;
      history.replaceState(history.state, '', appUrl(href));
    } catch (_) {}
  }
  // ---------- 左右兩站預載＋滑真的頁面（2026-12-01 Henry 定案）----------
  // 像手機 App 的左右滑頁（ViewPager、IG 限動）：DX／YA／SR 首頁在背後的框先載好，手指拖的是真的頁面，放手就到。
  // 背後的框不能用 display:none（寬度變 0，首頁卡片排版會亂）：保持全尺寸、藏起來、移到畫面外。
  // 背後的框不會多加瀏覽紀錄（建立時就設好 src）；返回鍵回上一站時直接換回那個框。
  function homeKey(href) {
    try { var u = new URL(href, location.href); if (u.origin !== location.origin) return ''; var m = /^\/(?:(ya|sr)\/)?(?:index\.html)?$/.exec(u.pathname); return m ? (m[1] || 'dx') : ''; } catch (_) { return ''; }
  }
  function frameUrl(f) { try { return f.contentWindow.location.href; } catch (_) { return ''; } }
  function poolFrame(k) {
    if (!shell || !k) return null;
    var list = shell.querySelectorAll('iframe');
    for (var i = 0; i < list.length; i++) if (list[i] !== frame && homeKey(frameUrl(list[i]) === 'about:blank' ? list[i].getAttribute('src') : frameUrl(list[i])) === k) return list[i];
    return null;
  }
  function hideStyle(f) { f.style.transition = 'none'; f.style.visibility = 'hidden'; f.style.transform = 'translate3d(100%,0,0)'; f.style.pointerEvents = 'none'; f.inert = true; }
  // 背後的框載好後就先「畫出來」（還在畫面外、不能點）：滑動時不用等它第一次畫，才不會露出底下的白縫（2026-12-01 Henry 回報）
  function warm(f) { if (f && f !== frame && f.style.visibility === 'hidden' && !drag) f.style.visibility = 'visible'; }
  function showState(f, on) { // 通知框裡的頁面：被藏到背後／換到前面（背景影片暫停／繼續）
    try { f.contentWindow.__clcShellHidden = !on; f.contentWindow.dispatchEvent(new CustomEvent('clc-shell-visibility', { detail: { visible: on } })); } catch (_) {}
  }
  function isReady(f) {
    if (!f || !f.__loadAt || Date.now() - f.__loadAt < 600) return false;
    // 頁面自己的經文等待（讀 App 清單、登入）還在：還沒好，不然滑過去會看到暗暗的等待畫面
    try { var d = f.contentDocument, w = f.contentWindow, vw = w.clcVerseWait; return !d.getElementById('clc-site-enter') && !d.getElementById('clc-sso-busy') && !d.documentElement.classList.contains('clc-site-entering') && !(vw && vw.pending && vw.pending() > 0); } catch (_) { return false; }
  }
  window.lfShellPreload = function (urls) {
    if (!shell || shell.hidden) return;
    try { if (navigator.connection && navigator.connection.saveData) return; } catch (_) {} // 省數據模式不預載
    (urls || []).forEach(function (href, i) {
      setTimeout(function () {
        var k = homeKey(href);
        if (!shell || shell.hidden || !k || homeKey(frameUrl(frame)) === k || poolFrame(k)) return;
        var f = document.createElement('iframe');
        f.title = frame.title; f.setAttribute('allow', frame.getAttribute('allow') || '');
        hideStyle(f);
        try { f.style.background = localStorage.getItem('lf_shell_bg_' + siteKey(href)) || ''; } catch (_) {}
        f.src = href; // 建立時就設好：不會多一筆瀏覽紀錄
        shell.insertBefore(f, frame);
        bindFrame(f);
      }, i * 1500);
    });
  };
  window.lfShellReady = function (href) { var f = poolFrame(homeKey(href)), ok = !!shell && !shell.hidden && !swapping && isReady(f); if (ok) warm(f); return ok; };
  // 換到背後的框（f）：f 變成眼前的頁面，原本的框藏到背後留著（再滑回來也是瞬間）
  function promote(f, href) {
    var old = frame;
    frame = f;
    f.style.transition = 'none'; f.style.transform = ''; f.style.visibility = ''; f.style.pointerEvents = ''; f.inert = false; shell.style.background = '';
    hideStyle(old);
    showState(f, true); showState(old, false);
    if (href) history.pushState({ lfShell: 1 }, '', appUrl(href)); // 返回鍵回上一站
    syncUrl(); rememberBg(f);
    if (mp) mp.close();
  }
  var drag = null;
  // 框裡的 clc-sso.js 在滑動時呼叫：phase＝move（跟著手指）、cancel（彈回）、commit（換過去）
  window.lfShellDrag = function (href, dx, phase) {
    var f = poolFrame(homeKey(href));
    if (!f || !shell || shell.hidden) return false;
    // 兩個框重疊 1px、位置取整數：手機螢幕倍率不是整數時，兩頁中間才不會露出一條白縫（2026-12-01 Henry 回報）
    var W = shell.clientWidth - 1, side = dx < 0 ? W : -W;
    dx = Math.round(dx);
    if (drag && drag.f !== f) hideStyle(drag.f); // 滑到一半換方向
    drag = { f: f, side: drag && drag.f === f ? drag.side : side };
    if (phase === 'move') drag.side = side;
    // 兩頁中間萬一還沒畫好，露出的是新站的底色，不是白色
    if (!shell.style.background) try { shell.style.background = f.style.background || getComputedStyle(f.contentDocument.body).backgroundColor || '#0f1117'; } catch (_) { shell.style.background = '#0f1117'; }
    var t = phase === 'move' ? 'none' : 'transform 220ms cubic-bezier(.2,.7,.3,1)';
    frame.style.transition = t; f.style.transition = t; f.style.visibility = 'visible';
    if (phase === 'move') {
      frame.style.transform = 'translate3d(' + dx + 'px,0,0)';
      f.style.transform = 'translate3d(' + (drag.side + dx) + 'px,0,0)';
      return true;
    }
    var d = drag; drag = null;
    if (phase === 'cancel') {
      frame.style.transform = 'translate3d(0,0,0)'; f.style.transform = 'translate3d(' + d.side + 'px,0,0)';
      setTimeout(function () { if (!drag && f !== frame) { hideStyle(f); frame.style.transition = 'none'; frame.style.transform = ''; shell.style.background = ''; } }, 240);
      return true;
    }
    frame.style.transform = 'translate3d(' + (-(d.side + (d.side > 0 ? 1 : -1))) + 'px,0,0)'; f.style.transform = 'translate3d(0,0,0)';
    setTimeout(function () { promote(f, frameUrl(f)); }, 230);
    return true;
  };
  function dropPool() {
    drag = null;
    if (shell) Array.prototype.slice.call(shell.querySelectorAll('iframe')).forEach(function (f) { if (f !== frame) f.remove(); });
  }

  // 左右滑換站（clc-sso.js 在框裡呼叫）：不換頁。新站放在背後另一個框先載，舊框（霧化快照＋經文）一直蓋在上面，
  // 新站全部好了（clc-site-enter.js 呼叫 lfShellSwapReady，含背景影片開始播）才把舊框淡出、拿掉。音樂在外層不受影響。
  var swapping = null;
  window.lfShellSwap = function (href) {
    if (!shell || shell.hidden || swapping) return false;
    var old = frame, nf = poolFrame(homeKey(href)), poll = 0;
    if (nf) { // 背後已經在預載這一站（還沒好）：直接用它，好了就換
      nf.style.transition = 'none'; nf.style.transform = ''; nf.style.visibility = ''; nf.style.pointerEvents = ''; showState(nf, true);
      poll = setInterval(function () { if (isReady(nf)) reveal(); }, 100);
    } else {
      nf = document.createElement('iframe');
      nf.title = old.title; nf.setAttribute('allow', old.getAttribute('allow') || '');
      nf.src = href; // 新框第一次載入不會多一筆瀏覽紀錄
      nf.style.background = old.style.background;
      old.parentNode.insertBefore(nf, old); // 放在舊框後面（被蓋住，但在畫面上，影片才會照常開始播）
      bindFrame(nf);
    }
    var done = false, t = setTimeout(reveal, 10000); // 最多等 10 秒：卡住也要讓人看到實際狀況
    function reveal() {
      if (done) return; done = true; clearTimeout(t); clearInterval(poll);
      frame = nf; swapping = null;
      history.pushState({ lfShell: 1 }, '', appUrl(href)); // 返回鍵回上一站
      syncUrl();
      old.style.transition = 'opacity .3s ease-out'; old.style.opacity = '0'; old.style.pointerEvents = 'none';
      setTimeout(function () { old.remove(); }, 340);
      if (mp) mp.close();
    }
    swapping = { frame: nf, reveal: reveal, cancel: function () { done = true; clearTimeout(t); clearInterval(poll); nf.remove(); swapping = null; } };
    return true;
  };
  window.lfShellSwapReady = function (win) { if (swapping && swapping.frame.contentWindow === win) swapping.reveal(); };
  function appUrl(href) { var u = new URL(location.href); u.search = '?app=' + encodeURIComponent(href); u.hash = ''; return u.href; }
  function openApp(href, replace) {
    buildShell();
    // 框直接滑進來（一進來就開框的不滑）；載完才拿掉骨架
    var slide = shell.hidden && !replace;
    holds = 0; loaded = false; shell.classList.add('lf-loading');
    if (slide) shell.classList.add('lf-in');
    presetBg(href); navFrame(href); shell.hidden = false; document.documentElement.style.overflow = 'hidden';
    if (slide) { void shell.offsetWidth; shell.classList.remove('lf-in'); }
    history[replace ? 'replaceState' : 'pushState']({ lfShell: 1, root: !!replace }, '', appUrl(href));
    // 小助理鈕多一顆 🏠：關框回桌面
    assistLib().then(function () {
      // 直接關框，不用「返回」：框裡換過頁的話，返回只會在框裡退一頁（2026-11-30 Henry 回報 🏠 沒反應）
      assist().add({ id: 'home', order: 0, label: '回 LinFamily 主畫面', icon: HOME, onSelect: closeApp });
    });
  }
  function closeApp() {
    if (!shell) return;
    if (swapping) swapping.cancel();
    dropPool();
    shell.classList.remove('lf-loading');
    shell.hidden = true; navFrame('about:blank'); document.documentElement.style.overflow = '';
    if (ab) ab.remove('home');
    var u = new URL(location.href); u.searchParams.delete('app'); u.searchParams.delete('music');
    history.replaceState(null, '', u.href);
  }
  function allowed(url) {
    return SHELL_OK && url.origin === location.origin && !/^\/lf\/?(index\.html)?$/.test(url.pathname);
  }

  document.addEventListener('click', function (e) {
    if (!SHELL_OK || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var url; try { url = new URL(a.href, location.href); } catch (_) { return; }
    if (!allowed(url)) return;
    e.preventDefault(); e.stopPropagation();
    openApp(url.href);
  }, true);
  addEventListener('popstate', function (e) {
    if (e.state && e.state.lfShell) {
      var app = new URLSearchParams(location.search).get('app');
      if (!app || !shell) return;
      if (shell.hidden) return openApp(app, true);
      // 滑過站之後按返回：回上一站（重新載入，骨架蓋著）
      var cur = ''; try { cur = frame.contentWindow.location.href; } catch (_) {}
      var pf = poolFrame(homeKey(app));
      if (cur && siteKey(cur) !== siteKey(app) && pf && pf.__loadAt) { drag = null; promote(pf); return; } // 背後留著上一站：直接換回去
      if (cur && siteKey(cur) !== siteKey(app)) { holds = 0; loaded = false; shell.classList.add('lf-loading'); presetBg(app); navFrame(app); }
    }
    else closeApp();
  });

  // 帶 ?app= 進來（例如 App 頁上的播放器把手）：直接開在框裡
  (function () {
    var app = new URLSearchParams(location.search).get('app');
    if (!app) return;
    var url; try { url = new URL(app, location.href); } catch (_) { return; }
    if (allowed(url)) openApp(url.href, true);
  })();

  libs().then(whenFirebase).then(function () {
    firebase.auth().onAuthStateChanged(function (user) { if (user && !mp) mount(user).catch(function (e) { console.warn('[音樂] 掛載失敗', e); }); });
  }).catch(function (e) { console.warn('[音樂] 程式載入失敗', e); });
})();
