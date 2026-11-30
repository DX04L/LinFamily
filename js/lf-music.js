/*!
 * LF 音樂播放器接線 — js/lf-music.js
 * 播放器本體是共用的 clc-dx04/shared/widgets/music/；這裡只管 LF 自己的事：
 *   1. 清單存在 Firestore users/{uid}/music/playlists（每人一份）；「家人共用」清單存 music_shared/{清單id}（可多份，所有會員共用；刪除限建立者或 Superuser）。規則見 firestore.rules。
 *   2. 外殼模式：只在 clc-dx04.pages.dev/lf/（同網域）而且音樂正在播的時候，點 App 不換頁，
 *      改開在全螢幕框裡，桌面和播放器留著，音樂不斷。左下 🏠 關掉框回桌面；瀏覽器返回鍵也可以。
 *      從 linfamily.pages.dev 打開時不用外殼，照舊換頁（音樂會停）。
 *   3. 網址帶 ?app=<網址>：直接開在框裡；再加 &music=1 會展開播放器。
 *   4. 播放器把手：在桌面一直顯示；框裡換頁時，正在播才留著，沒在播就藏起來。
 */
(function () {
  'use strict';
  var V = '20261130v15', BASE = 'https://clc-dx04.pages.dev/shared/';
  var SHELL_OK = location.origin === 'https://clc-dx04.pages.dev';
  var mp = null, shell = null, frame = null;

  function css(href) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }
  function js(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function libs() {
    css(BASE + 'widgets/music/music-player.v1.css?v=' + V);
    return Promise.all([js(BASE + 'search/fuzzy-search.v1.js?v=' + V), js(BASE + 'widgets/music/music-lists.v1.js?v=' + V),
      js(BASE + 'widgets/music/music-dock.v1.js?v=' + V)]).then(function () { return js(BASE + 'widgets/music/music-player.v1.js?v=' + V); });
  }
  function whenFirebase() {
    return new Promise(function (res) {
      (function wait() { if (window.firebase && firebase.apps && firebase.apps.length) res(); else setTimeout(wait, 200); })();
    });
  }

  // 右邊要讓開多少：所有頁面都固定停在「有 Messenger 那頁」的位置＝聊天圓圈（離底 16px、高 54px）上方 8px，換頁不跳動；使用者拖過就照他放的
  var probe = null;
  function safeBottom() {
    if (!probe) { probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none'; document.body.appendChild(probe); }
    return probe.offsetHeight || 0;
  }
  function chatGap() { return 78 + safeBottom(); }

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
    return CLCFuzzy.load('https://clc-dx04.pages.dev/ya/lyrics-db/pinyin-map.json').then(function (fuzzy) {
      mp = CLCMusicPlayer.mount({ lists: lists, fuzzy: fuzzy, key: 'linfamily_music_dock2', avoid: { right: chatGap, left: 140 },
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
          if (on) mp.hideTab(false);
          // 播放中不能下拉重新整理（LF 自己的下拉 lf-pull-refresh.js 會看這個 class；瀏覽器內建的用 overscroll-behavior 擋），避免誤觸把音樂關掉
          document.documentElement.classList.toggle('lf-music-playing', on);
          document.documentElement.style.overscrollBehaviorY = document.body.style.overscrollBehaviorY = on ? 'none' : '';
        } });
      var p = new URLSearchParams(location.search);
      if (p.get('music') === '1') mp.open();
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
    st.textContent = '#lfShell{position:fixed;inset:0;z-index:2147482000;background:var(--bg,#fff)}#lfShell[hidden]{display:none}' +
      '#lfShell iframe{width:100%;height:100%;border:0;display:block}' +
      '#lfShellHome{position:fixed;z-index:2147482001;left:0;bottom:calc(86px + env(safe-area-inset-bottom,0px));width:34px;height:44px;border-radius:0 22px 22px 0;' +
      'display:grid;place-items:center;background:rgba(28,28,28,.45);color:#fff;opacity:.28;border:0;padding:0;cursor:pointer;' +
      '-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);transition:opacity .2s}#lfShellHome:hover,#lfShellHome:active,#lfShellHome:focus-visible{opacity:.9}' +
      '#lfShellHome svg{width:22px;height:22px}';
    document.head.appendChild(st);
    shell = document.createElement('div'); shell.id = 'lfShell'; shell.hidden = true;
    shell.innerHTML = '<iframe title="App" allow="fullscreen; clipboard-write; geolocation; camera; microphone"></iframe>' +
      '<button id="lfShellHome" type="button" aria-label="回 LinFamily 主畫面"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg></button>';
    document.body.appendChild(shell);
    frame = shell.querySelector('iframe');
    shell.querySelector('#lfShellHome').addEventListener('click', function () {
      if (history.state && history.state.lfShell && !history.state.root) history.back(); else closeApp();
    });
    // 框裡換頁時，網址列跟著更新（同網域才讀得到），重新整理會回到同一頁
    // 點框裡的頁面時（焦點跑進框裡）播放器也要縮回去
    addEventListener('blur', function () { setTimeout(function () { if (mp && document.activeElement === frame) mp.close(); }, 0); });
    frame.addEventListener('load', function () {
      try {
        var href = frame.contentWindow.location.href; if (!/^https?:/.test(href)) return;
        document.title = frame.contentDocument.title || document.title;
        history.replaceState(history.state, '', appUrl(href));
      } catch (_) {}
      // 換到別的頁面時：正在播才留著播放器把手，沒在播就藏起來（回桌面會再出現）
      if (mp) mp.hideTab(!mp.playing());
    });
  }
  function appUrl(href) { var u = new URL(location.href); u.search = '?app=' + encodeURIComponent(href); u.hash = ''; return u.href; }
  function openApp(href, replace) {
    buildShell();
    frame.src = href; shell.hidden = false; document.documentElement.style.overflow = 'hidden';
    // replace＝一進來就開在框裡（前面沒有桌面那一頁），🏠 不能用「返回」，要直接關框
    history[replace ? 'replaceState' : 'pushState']({ lfShell: 1, root: !!replace }, '', appUrl(href));
    align();
  }
  function closeApp() {
    if (!shell) return;
    shell.hidden = true; frame.src = 'about:blank'; document.documentElement.style.overflow = '';
    if (mp) mp.hideTab(false);
    align();
    var u = new URL(location.href); u.searchParams.delete('app'); u.searchParams.delete('music');
    history.replaceState(null, '', u.href);
  }
  function allowed(url) {
    return SHELL_OK && url.origin === location.origin && !/^\/lf\/?(index\.html)?$/.test(url.pathname);
  }

  // 框的 🏠 和右邊播放器把手同高
  function align() {
    if (mp) mp.refresh();
    var h = document.getElementById('lfShellHome'), t = document.querySelector('.mp-tab');
    if (!h || !t) return;
    var r = t.getBoundingClientRect(); if (!r.height) return;
    h.style.bottom = Math.round(innerHeight - r.bottom + (r.height - 44) / 2) + 'px';
  }
  addEventListener('resize', align);
  document.addEventListener('click', function () { setTimeout(align, 350); });
  document.addEventListener('click', function (e) {
    if (!SHELL_OK || !mp || !mp.playing() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var url; try { url = new URL(a.href, location.href); } catch (_) { return; }
    if (!allowed(url)) return;
    e.preventDefault(); e.stopPropagation();
    openApp(url.href);
  }, true);
  addEventListener('popstate', function (e) {
    if (e.state && e.state.lfShell) { var app = new URLSearchParams(location.search).get('app'); if (app && shell && shell.hidden) openApp(app, true); }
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
    firebase.auth().onAuthStateChanged(function (user) { if (user && !mp) mount(user).catch(function () {}); });
  }).catch(function () {});
})();
