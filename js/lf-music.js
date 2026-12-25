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
  var V = '20261216-music-save-v2', BASE = 'https://clc-dx04.pages.dev/shared/';
  // LF 網域掛載 DX（/dx/，2026-12-06 平台搬遷）時同樣是同網域外殼；路徑一律用 DX 的虛擬路徑判斷（clc-dx04 vault.v1.js 的 CLCPath）
  var CP = window.CLCPath || { mount: '', v: function (p) { return p; }, r: function (p) { return p; } };
  var SHELL_OK = location.origin === 'https://clc-dx04.pages.dev' || !!CP.mount;
  var mp = null, shell = null, frame = null, ab = null, mountGeneration = 0;
  // 一進來的網址參數先記下來（開框時會把網址改成 ?app=…，music=1、dump=1 會被洗掉）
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
  function assistLib() { return assistP || (assistP = window.CLCAssist ? Promise.resolve() : js(BASE + 'widgets/assist/assist-bubble.v1.js?v=31')); }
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

  function mount(user, generation) {
    var db = firebase.firestore(), TS = firebase.firestore.FieldValue.serverTimestamp;
    var doc = db.collection('users').doc(user.uid).collection('music').doc('playlists');
    // 家人共用清單：music_shared/{清單id}，每份一個文件，所有 LF 會員都能看、能新增、能改內容；
    // 刪除只限建立者（createdBy）或 Superuser。舊的 music_shared/family 直接當其中一份（沒有建立者，只有 Superuser 能刪）。
    var shared = db.collection('music_shared'), baseline = null, loaded = false, virtual = Object.create(null);
    // One journal per authenticated UID and browser tab, surviving reloads in that tab.
    // Firebase remains authoritative; the journal is only an unacknowledged local delta.
    var journalKey = null;
    try {
      var tabKey = 'lf.music.tab', tabId = sessionStorage.getItem(tabKey);
      if (!tabId) { tabId = Date.now().toString(36) + Math.random().toString(36).slice(2); sessionStorage.setItem(tabKey, tabId); }
      journalKey = 'lf.music.pending.v1:' + user.uid + ':' + tabId;
    } catch (_) {}
    function journalRead() {
      if (!journalKey) return null;
      try { var j = JSON.parse(localStorage.getItem(journalKey) || 'null'); return j && j.uid === user.uid && j.before && j.after && Array.isArray(j.before.lists) && Array.isArray(j.after.lists) ? j : null; }
      catch (e) { console.warn('[音樂] 暫存讀取失敗', e); return null; }
    }
    function journalWrite(j) {
      if (!journalKey) return;
      try { if (j) localStorage.setItem(journalKey, JSON.stringify(j)); else localStorage.removeItem(journalKey); }
      catch (e) { console.warn('[音樂] 暫存寫入失敗', e); }
    }
    function assertOwner() {
      var active = firebase.auth().currentUser;
      if (generation !== mountGeneration || !active || active.uid !== user.uid) throw new Error('音樂清單帳號已切換');
    }
    var copy = function (v) { return JSON.parse(JSON.stringify(v)); };
    var eq = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
    var byId = function (arr) { var m = Object.create(null); (arr || []).forEach(function (v) { m[v.id] = v; }); return m; };
    var conflict = function () { throw new Error('其他裝置已修改相同資料，未覆寫原清單'); };
    // Apply only local changes to the transaction's latest server state.
    function mergeItems(before, after, remote) {
      var b = byId(before), a = byId(after), m = byId(remote);
      Object.keys(b).forEach(function (id) {
        if (!a[id]) { if (m[id] && !eq(b[id], m[id])) conflict(); delete m[id]; }
        else if (!eq(b[id], a[id])) { if (!m[id] || (!eq(b[id], m[id]) && !eq(a[id], m[id]))) conflict(); m[id] = a[id]; }
      });
      Object.keys(a).forEach(function (id) { if (!b[id] && !m[id]) m[id] = a[id]; });
      var common = function (arr) { return arr.filter(function (v) { return b[v.id] && a[v.id] && m[v.id]; }).map(function (v) { return v.id; }); };
      var oldOrder = common(before), newOrder = common(after), remoteOrder = common(remote);
      var reorder = !eq(oldOrder, newOrder);
      if (reorder && !eq(oldOrder, remoteOrder) && !eq(newOrder, remoteOrder)) conflict();
      var ordered = (reorder ? after.concat(remote) : remote.concat(after)).map(function (v) { return v.id; });
      return ordered.filter(function (id, i) { return m[id] && ordered.indexOf(id) === i; }).map(function (id) { return m[id]; });
    }
    function mergeList(b, a, remote) {
      if (!remote) { if (!b || virtual[b.id]) return copy(a); conflict(); }
      if (!b) return Object.assign({}, remote, { items: mergeItems([], a.items, remote.items || []) });
      var result = Object.assign({}, remote);
      if (b.name !== a.name) { if (remote.name !== b.name && remote.name !== a.name) conflict(); result.name = a.name; }
      result.items = mergeItems(b.items, a.items, remote.items || []);
      return result;
    }
    function ownLists(d) { return (d.lists || []).filter(function (l) { return !l.shared && l.id !== 'family'; }); }
    function mergeOwn(before, after, remote) {
      var b = byId(before), a = byId(after), m = byId(remote);
      Object.keys(b).forEach(function (id) {
        if (!a[id]) { if (m[id] && !eq(b[id], m[id])) conflict(); delete m[id]; }
        else if (!eq(b[id], a[id])) m[id] = mergeList(b[id], a[id], m[id]);
      });
      Object.keys(a).forEach(function (id) { if (!b[id]) m[id] = mergeList(null, a[id], m[id]); });
      return Object.keys(m).map(function (id) { return m[id]; });
    }
    var lists = CLCMusicLists.create({
      load: function () {
        loaded = false;
        return Promise.all([doc.get({ source: 'server' }), shared.get({ source: 'server' })]).then(function (r) {
          assertOwner();
          var d = r[0].exists ? r[0].data() : { lists: [], current: '' }, fam = [];
          if (r[0].exists && !Array.isArray(d.lists)) throw new Error('音樂清單格式無效');
          r[1].forEach(function (s) { var f = s.data(); if (!Array.isArray(f.items)) throw new Error('共用清單格式無效'); fam.push({ id: s.id, name: f.name || '家人共用', items: f.items, shared: true, createdBy: f.createdBy || '' }); });
          virtual = Object.create(null);
          if (!fam.some(function (l) { return l.id === 'family'; })) { virtual.family = true; fam.unshift({ id: 'family', name: '家人共用', items: [], shared: true, createdBy: '' }); }
          var own = ownLists(d);
          if (!own.length) { var id = 'my' + Date.now().toString(36); virtual[id] = true; own.push({ id: id, name: '我的清單', items: [] }); }
          var result = { lists: own.concat(fam), current: d.current || '' };
          var pending = journalRead();
          if (pending) { baseline = copy(pending.before); virtual = Object.assign(Object.create(null), pending.virtual || {}); loaded = true; return Object.assign(copy(pending.after), { pending: true }); }
          baseline = copy(result); loaded = true; return result;
        });
      },
      subscribe: function (notify) {
        var timer, stopped = false;
        function changed(s) { if (stopped || (s && s.metadata && (s.metadata.hasPendingWrites || s.metadata.fromCache))) return; clearTimeout(timer); timer = setTimeout(function () { if (!stopped) notify(); }, 180); }
        function error(e) { console.warn('[音樂] 同步監聽失敗', e); }
        var offOwn = doc.onSnapshot({ includeMetadataChanges: true }, changed, error), offShared = shared.onSnapshot({ includeMetadataChanges: true }, changed, error);
        var focus = function () { changed(); };
        window.addEventListener('focus', focus); window.addEventListener('online', focus);
        return function () { stopped = true; clearTimeout(timer); offOwn(); offShared(); window.removeEventListener('focus', focus); window.removeEventListener('online', focus); };
      },
      stage: function (d) { if (loaded) { assertOwner(); journalWrite({ uid: user.uid, before: copy(baseline), after: copy(d), virtual: copy(virtual) }); } },
      save: function (d) {
        if (!loaded) return Promise.reject(new Error('音樂清單尚未成功讀取'));
        try { assertOwner(); } catch (e) { return Promise.reject(e); }
        var before = baseline, b = byId(before.lists.filter(function (l) { return l.shared; })), a = byId(d.lists.filter(function (l) { return l.shared; }));
        var ids = Object.keys(Object.assign({}, b, a)).filter(function (id) { return !eq(b[id], a[id]); });
        var ownChanged = !eq(ownLists(before), ownLists(d)) || before.current !== d.current;
        return db.runTransaction(function (tx) {
          assertOwner();
          return Promise.all((ownChanged ? [tx.get(doc)] : []).concat(ids.map(function (id) { return tx.get(shared.doc(id)); }))).then(function (snaps) {
            assertOwner();
            var offset = ownChanged ? 1 : 0;
            if (ownChanged) {
              var rd = snaps[0].exists ? snaps[0].data() : { lists: [], current: '' };
              if (!Array.isArray(rd.lists)) throw new Error('音樂清單格式無效');
              var merged = mergeOwn(ownLists(before), ownLists(d), ownLists(rd));
              var current = before.current !== d.current ? d.current : rd.current || d.current;
              tx.set(doc, { lists: merged, current: current, updatedAt: TS() }, { merge: true });
            }
            ids.forEach(function (id, i) {
              var ref = shared.doc(id), snap = snaps[i + offset], raw = snap.exists ? snap.data() : null;
              if (raw && !Array.isArray(raw.items)) throw new Error('共用清單格式無效');
              var remote = raw && { id: id, name: raw.name || '家人共用', items: raw.items, shared: true, createdBy: raw.createdBy || '' };
              if (!a[id]) { if (remote) { if (!eq(b[id], remote)) conflict(); tx.delete(ref); } return; }
              var merged = mergeList(b[id], a[id], remote);
              var v = { name: merged.name, items: merged.items, updatedAt: TS(), updatedBy: user.uid };
              if (!snap.exists) { v.createdBy = user.uid; v.createdAt = TS(); }
              tx.set(ref, v, { merge: true });
            });
          });
        }).then(function () {
          ids.forEach(function (id) { delete virtual[id]; });
          if (ownChanged) {
            var oldOwn = byId(ownLists(before));
            ownLists(d).forEach(function (l) { if (!eq(oldOwn[l.id], l)) delete virtual[l.id]; });
          }
          baseline = copy(d);
          var pending = journalRead();
          if (pending) {
            if (eq(pending.after, d)) journalWrite(null);
            else journalWrite({ uid: user.uid, before: copy(baseline), after: pending.after, virtual: copy(virtual) });
          }
        });
      }
    });
    var fz = window.CLCFuzzy ? CLCFuzzy.load('https://clc-dx04.pages.dev/ya/lyrics-db/pinyin-map.json').catch(function (e) { console.warn('[音樂] 拼音表載入失敗，改用一般搜尋', e); return null; }) : Promise.resolve(null);
    return fz.then(function (fuzzy) {
      assertOwner();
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
          var API = SHELL_OK ? CP.r('/ya/api/') : 'https://clc-ya-portal.pages.dev/api/';
          return fetch(API + 'hymn-suggest?q=' + encodeURIComponent(q.slice(0, 60))).then(function (r) { return r.ok ? r.json() : {}; })
            .then(function (j) { return (j.items || []).map(function (it) { return it.title; }).filter(function (t, i, a) { return t && a.indexOf(t) === i; }); });
        },
        onPlayingChange: function (on) {
          a.setActive(on);
          // 播放中不能下拉重新整理（LF 自己的下拉 lf-pull-refresh.js 會看這個 class；瀏覽器內建的用 overscroll-behavior 擋），避免誤觸把音樂關掉
          document.documentElement.classList.toggle('lf-music-playing', on);
          document.documentElement.style.overscrollBehaviorY = document.body.style.overscrollBehaviorY = on ? 'none' : '';
        } });
      a.add({ id: 'music', order: 1, label: '音樂', icon: NOTE, onSelect: function () { if (mp) mp.open(); } });
      if (new URLSearchParams(START).get('music') === '1') mp.open();
    });
  }

  function findLyrics(name) {
    var API = SHELL_OK ? CP.r('/ya/api/') : 'https://clc-ya-portal.pages.dev/api/';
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
  var holds = 0, loaded = false, loadGeneration = 0;
  // 載完後多等 0.15 秒再拿掉骨架：框裡頁面一載完就開始的讀取（verse-wait.js 會改呼叫 lfShellHold）也一起等，只出現一次等待畫面
  var settleT;
  function resetShellLoad(start) {
    // A completion from a departed iframe must not release the next iframe's hold.
    loadGeneration++; clearTimeout(settleT); holds = 0; loaded = false;
    if (start) shell.classList.add('lf-loading');
  }
  function settle() {
    if (!shell || !loaded || holds) return;
    clearTimeout(settleT);
    var generation = loadGeneration;
    settleT = setTimeout(function () { if (generation === loadGeneration && loaded && !holds) shell.classList.remove('lf-loading'); }, 150);
  }
  window.lfShellHold = function (timeout) {
    if (!shell || shell.hidden) return function () {};
    holds++; shell.classList.add('lf-loading');
    var generation = loadGeneration, done = false, t = setTimeout(fin, timeout || 8000);
    function fin() { if (done) return; done = true; clearTimeout(t); if (generation !== loadGeneration) return; holds = Math.max(0, holds - 1); settle(); }
    return fin;
  };
  // 框換網址一律用 location.replace：直接改 frame.src 會在瀏覽紀錄多塞一筆（關框塞 about:blank、開下一個又一筆），
  // 按返回會先退到白頁、要按第二次才回去（2026-11-30 Henry 回報）
  // Keep one Font Studio frame attached while visiting other LF apps.
  var parkedFontFrame = null;
  function fontStudioHref(href) {
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin) return false;
      if (/\/open(?:\.html)?$/.test(u.pathname)) {
        u = new URL(u.searchParams.get('u') || '');
        if (u.origin !== location.origin) return false;
      }
      return /^\/(?:lf\/)?(?:tools\/)?font-studio(?:\/(?:index(?:\.html)?)?)?$/.test(u.pathname);
    } catch (_) { return false; }
  }
  function frameHref(f) {
    if (!f) return '';
    if(f.__lfNavigating)return f.__lfTargetHref||'';
    try { var current=f.contentWindow.location.href; if (current!=='about:blank') return current; } catch (_) {}
    return f.__lfTargetHref || '';
  }
  function makeShellFrame() {
    var nf=document.createElement('iframe');
    nf.title='App';nf.setAttribute('allow','fullscreen; clipboard-write; geolocation; camera; microphone');
    shell.appendChild(nf);bindFrame(nf);return nf;
  }
  function discardParkedFont() {
    if (parkedFontFrame) { parkedFontFrame.remove(); parkedFontFrame=null; }
  }
  function rawNav(href) {
    frame.__lfTargetHref=href;frame.__lfNavigating=true;frame.__loadAt=0;
    try { frame.contentWindow.location.replace(href); } catch (_) { frame.src=href; }
  }
  function navFrame(href, force) {
    var targetFont=fontStudioHref(href), currentFont=fontStudioHref(frameHref(frame));
    if(!force&&targetFont&&currentFont){loaded=!!frame.__loadAt;settle();return;}
    if(!force&&targetFont&&parkedFontFrame){
      var previous=frame;
      frame=parkedFontFrame;parkedFontFrame=null;frame.style.display='';
      previous.remove();showState(frame,true);loaded=!!frame.__loadAt;rememberBg(frame);settle();return;
    }
    if(!force&&currentFont&&!targetFont){
      discardParkedFont();parkedFontFrame=frame;
      parkedFontFrame.style.display='none';showState(parkedFontFrame,false);
      frame=makeShellFrame();
    }
    rawNav(href);
  }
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
      var app = doc.getElementById('appFrame');
      if (app && app.dataset.src && !app.classList.contains('hidden')) {
        try { app.contentWindow.location.reload(); } catch (_) {
          try { app.contentWindow.location.replace(app.dataset.src); } catch (_) {}
        }
      } else { try { win.location.reload(); } catch (_) {} }
      setTimeout(reset, 300);
    });
    doc.addEventListener('touchcancel', reset);
  }
  // 框的底色跟著裡面的頁面（DX 是深色）：換頁時新頁還沒畫出來的那一下，露出的是同色而不是白色，才不會閃
  function siteKey(href) { try { return (CP.v(new URL(href, location.href).pathname).split('/')[1] || 'dx'); } catch (_) { return ''; } }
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
      f.__lfNavigating=false;
      if (f === frame && cur !== 'about:blank') { loaded = true; settle(); }
      if (cur === 'about:blank') { f.__trackPromoting = null; return; }
      if (!homeKey(cur)) f.__trackPromoting = null;
      f.__loadAt = Date.now();
      if (f !== frame && !(swapping && swapping.frame === f)) showState(f, false); // 換站中背後的新框：先暫停影片
      rememberBg(f);
      try { pullToRefresh(f.contentDocument); } catch (_) {}
      // 點框裡的頁面（空白處也算）就收起音樂、Brain Dump、小助理鈕的選單；手機點空白處焦點不會跑進框，光靠 blur 收不到
      try { f.contentDocument.addEventListener('pointerdown', collapse, true); } catch (_) {}
      if (f !== frame) return; // 背後還在載的新框：換到前面時才更新網址
      if (ensureTrack()) return;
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
  // ---------- DX／YA／SR 首頁：開換站軌道（2026-12-01 Henry 定案）----------
  // 2026-12-02：LF 當下已確認 Superuser 才進軌道，不依賴跨入口的 clc_track_ok（SR 連動登出後會清掉）。
  // /sites/ 仍自行確認內層站台權限，才解鎖原生左右滑與預載。
  // LF 自己的滑動、LF overlay、PINKY-L 都在外面，不受影響。
  function homeKey(href) {
    try { var u = new URL(href, location.href); if (u.origin !== location.origin) return ''; var m = /^\/(?:(ya|sr)\/)?(?:index\.html)?$/.exec(CP.v(u.pathname)); return m ? (m[1] || 'dx') : ''; } catch (_) { return ''; }
  }
  function trackKey(href) {
    try {
      var u = new URL(href, location.href);
      if (u.origin === location.origin && /^\/sites\/?$/.test(CP.v(u.pathname))) {
        var k = u.searchParams.get('site');
        return ['dx','ya','sr'].includes(k) ? k : 'dx';
      }
    } catch (_) {}
    return '';
  }
  function mobileTrack() { try { return matchMedia('(pointer:coarse)').matches; } catch (_) { return false; } }
  function trackHref(href) {
    var k = homeKey(href) || trackKey(href); if (!k) return href;
    if (!mobileTrack() || window.isSuperuser !== true || (window.lfRoleState && window.lfRoleState !== 'superuser')) return href;
    var t = new URL(CP.r('/sites/'), location.href);
    t.searchParams.set('site', k); t.searchParams.set('lfhome', new URL(CP.r('/lf/'), location.href).href);
    // Keep the existing track route on reload; track.js validates the page and waits for authorization.
    if (trackKey(href)) {
      var page = new URL(href, location.href).searchParams.get('page');
      if (page) t.searchParams.set('page', page);
    }
    return t.href;
  }
  // 回復或 iframe 直接導航到普通主站首頁時，已確認 LF Superuser 才補進軌道；不觸碰 App／子頁。
  function ensureTrack() {
    if (!shell || shell.hidden || swapping || !mobileTrack() || window.lfRoleState !== 'superuser') return false;
    var href; try { href = frame.contentWindow.location.href; } catch (_) { return false; }
    if (!homeKey(href)) return false;
    var target = trackHref(href);
    if (target === href || frame.__trackPromoting === href) return false;
    frame.__trackPromoting = href;
    resetShellLoad(true);
    presetBg(target); navFrame(target);
    history.replaceState(history.state, '', appUrl(target));
    return true;
  }
  var pendingOpen = null;
  // Only the authenticated LF homepage shell mounts this public document with Pinky.
  function familyPlanHref(href) {
    try { var u=new URL(href,location.href); return location.origin==='https://linfamily.pages.dev' && u.origin===location.origin && /^\/temp\/family-plan(?:\/index\.html|\/)?$/.test(u.pathname); } catch (_) { return false; }
  }
  function mainStation(href) { return !!(homeKey(href) || trackKey(href)); }
  function resumeTrack() {
    if (window.lfRoleState === 'pending') return;
    if (pendingOpen) {
      var request = pendingOpen; pendingOpen = null;
      if (window.lfRoleState !== 'superuser') {
        if (request.replace) closeApp(); // 冷啟動不能用舊網址替未授權帳號恢復主站
        return;
      }
      openApp(request.href, request.replace);
      return;
    }
    if (window.lfRoleState === 'denied' && sbSession?.isActive()) { closeApp(); return; }
    if (window.lfRoleState === 'denied' && shell && !shell.hidden) {
      try { if (mainStation(frame.contentWindow.location.href) || familyPlanHref(frameHref(frame))) closeApp(); } catch (_) {}
      return;
    }
    ensureTrack();
  }
  window.addEventListener('lf-role-settled', resumeTrack);
  window.addEventListener('pageshow', resumeTrack);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) resumeTrack(); });
  window.lfShellSyncUrl = function () { syncUrl(); }; // 軌道換站後更新 LF 網址（重新整理才會回到同一站）
  function showState(f, on) { // 通知框裡的頁面：被藏到背後／換到前面（背景影片暫停／繼續）
    try { f.contentWindow.__clcShellHidden = !on; f.contentWindow.dispatchEvent(new CustomEvent('clc-shell-visibility', { detail: { visible: on } })); } catch (_) {}
  }

  // 左右滑換站（clc-sso.js 在框裡呼叫）：不換頁。新站放在背後另一個框先載，舊框（霧化快照＋經文）一直蓋在上面，
  // 新站全部好了（clc-site-enter.js 呼叫 lfShellSwapReady，含背景影片開始播）才把舊框淡出、拿掉。音樂在外層不受影響。
  var swapping = null;
  window.lfShellSwap = function (href) {
    if (!shell || shell.hidden || swapping) return false;
    if(fontStudioHref(frameHref(frame))||fontStudioHref(href)){openAppShell(href,false);return true;}
    var old = frame, nf, poll = 0;
    {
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
  var sbSession=null;
  function brainPath(href){
    try{
      var u=new URL(href,location.href);
      if(location.origin!=='https://linfamily.pages.dev'||u.origin!==location.origin)return null;
      if(/^\/api\/second-brain\/(?:management|architecture)?$/.test(u.pathname))return u.pathname.slice('/api/second-brain'.length);
    }catch(_){}return null;
  }
  function brainNotice(code){if(window.lfSecondBrainNotice)window.lfSecondBrainNotice(code);else console.warn('[Second Brain]',code)}
  function openApp(href, replace) {
    if (familyPlanHref(href)) {
      if (!window.lfRoleState || window.lfRoleState==='pending') { pendingOpen={href:href,replace:replace}; return; }
      if (window.lfRoleState!=='superuser') { if(replace)closeApp(); return; }
      href=location.origin+'/temp/family-plan/';
    }
    var path=brainPath(href);
    if(path!==null){
      if(!window.lfSecondBrainAuth||!window.lfRoleState||window.lfRoleState==='pending'){pendingOpen={href:href,replace:replace};return}
      pendingOpen=null;
      if(window.lfRoleState!=='superuser'){brainNotice('LF_AUTH_STATE');if(replace)closeApp();return}
      if(!sbSession){
        if(!window.LFSecondBrainSession){brainNotice('RELAY_UNAVAILABLE');return}
        sbSession=window.LFSecondBrainSession.create({getAuth:()=>window.lfSecondBrainAuth(),getRole:()=>window.lfRoleState,fetcher:(u,o)=>fetch(u,o),ready:(url,rep)=>openAppShell(url,rep),error:code=>{closeApp();brainNotice(code)},lost:code=>{closeApp();brainNotice(code)}});
      }
      sbSession.begin(path,replace,brainPlace(href));
      return;
    }
    sbSession?.end();
    openAppShell(href,replace);
  }
  // Legacy same-origin child launchers can ask the native shell to open the fixed portal route.
  window.lfOpenSecondBrain=function(path){if(!['/','/management','/architecture'].includes(path))return false;openApp('/api/second-brain'+path,false);return true};
  // Nexus (framed in "站內開啟") reports clicks inside itself; clicks in a cross-origin frame never reach this page, so tell the Pinky menu as if the page was clicked.
  window.addEventListener('message',function(e){
    if(!['https://nexus.brain2nd.dev','https://second-brain-portal.darren710404.workers.dev'].includes(e.origin)||!e.data||e.data.type!=='nexus-pointerdown')return;
    document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));
  });
  window.addEventListener('clc-entry-logout',function(){discardParkedFont();if(fontStudioHref(frameHref(frame))||familyPlanHref(frameHref(frame))||sbSession?.isActive())closeApp(true)});
  function openAppShell(href, replace) {
    if (mobileTrack() && mainStation(href)) {
      if (window.lfRoleState === 'pending') { pendingOpen = { href: href, replace: replace }; return; }
      if (window.lfRoleState === 'denied' && (replace || trackKey(href))) { closeApp(); return; }
    }
    pendingOpen = null;
    href = trackHref(href);
    buildShell();
    // 框直接滑進來（一進來就開框的不滑）；載完才拿掉骨架
    var slide = shell.hidden && !replace;
    resetShellLoad(true);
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
  // Second Brain keeps its tab, folder and open file in its own query and hash; reopen the same place after a reload.
  function brainPlace(href){
    try{
      var u=new URL(href,location.href);
      if(isSecondBrainLauncher(u))u=new URL(u.searchParams.get('u'));
      var place=u.search+u.hash;
      return place.length<=2048?place:'';
    }catch(_){return ''}
  }
  function closeApp(force) {
    sbSession?.end();
    pendingOpen = null;
    if (!shell) {
      var pendingUrl = new URL(location.href);
      if (pendingUrl.searchParams.has('app')) { pendingUrl.searchParams.delete('app'); history.replaceState(null, '', pendingUrl.href); }
      return;
    }
    if (swapping) swapping.cancel();
    resetShellLoad(false);
    shell.classList.remove('lf-loading');
    shell.hidden = true; navFrame('about:blank',force===true); document.documentElement.style.overflow = '';
    if (ab) ab.remove('home');
    var u = new URL(location.href); u.searchParams.delete('app'); u.searchParams.delete('music');
    history.replaceState(null, '', u.href);
  }
  // 休眠由 LF Sandbox 外層統一發出：關閉子站框，讓 LF Welcome 顯示；音樂留在外層。
  window.addEventListener('clc-entry-sleep', closeApp);
  // Dedicated allowlist: LF's private launcher must stay in the live homepage shell
  // even if the DX mount bootstrap is unavailable. No change to any other App.
  function isSecondBrainLauncher(url) {
    if(location.origin!=='https://linfamily.pages.dev'||url.origin!==location.origin||!['/open','/open.html'].includes(url.pathname))return false;
    try{var t=new URL(url.searchParams.get('u')||'');return ['https://nexus.brain2nd.dev','https://second-brain-portal.darren710404.workers.dev'].includes(t.origin)&&['/','/management','/architecture'].includes(t.pathname)}catch(_){return false}
  }
  function isHymnLauncher(url) {
    if(location.origin!=='https://linfamily.pages.dev'||url.origin!==location.origin||!['/open','/open.html'].includes(url.pathname))return false;
    try { return new URL(url.searchParams.get('u')||'').origin==='https://hymn-system.pages.dev'; } catch (_) { return false; }
  }
  function allowed(url) {
    return familyPlanHref(url.href) || fontStudioHref(url.href) || (parkedFontFrame&&url.origin===location.origin&&/\/open(?:\.html)?$/.test(url.pathname)&&!!url.searchParams.get('u')) || isSecondBrainLauncher(url) || (location.origin==='https://linfamily.pages.dev'&&url.origin===location.origin&&/^\/api\/second-brain\/(?:management|architecture)?$/.test(url.pathname)) || isHymnLauncher(url) || (SHELL_OK && url.origin === location.origin && !/^\/lf\/?(index\.html)?$/.test(CP.v(url.pathname)));
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var url; try { url = new URL(a.href, location.href); } catch (_) { return; }
    if (!allowed(url)) return;
    // This capture listener stops propagation before the folder's own click
    // handler. Release the native modal here, before launching the LF shell.
    var folder = a.closest('dialog.af-folder-dialog');
    if (folder) {
      if (a.classList.contains('dk-entry-trigger') || a.getAttribute('href') === '#') return;
      if (folder.clcAllowAppLaunch && !folder.clcAllowAppLaunch()) {
        e.preventDefault(); e.stopPropagation(); return;
      }
      folder.dispatchEvent(new Event('clc-folder-launch'));
      if (folder.open) folder.close();
    }
    e.preventDefault(); e.stopPropagation();
    openApp(url.href);
  }, true);
  addEventListener('popstate', function (e) {
    if (e.state && e.state.lfShell) {
      var app = new URLSearchParams(location.search).get('app');
      if (!app) return;
      if(brainPath(app)!==null||familyPlanHref(app))return openApp(app,true);
      if (!shell || shell.hidden || (mobileTrack() && mainStation(app) && window.lfRoleState === 'pending')) return openApp(app, true);
      if (mobileTrack() && mainStation(app) && window.lfRoleState === 'denied') return closeApp();
      app = trackHref(app);
      // 滑過站之後按返回：回上一站（重新載入，骨架蓋著）
      var cur = ''; try { cur = frame.contentWindow.location.href; } catch (_) {}
      if (cur && (fontStudioHref(cur)!==fontStudioHref(app) || siteKey(cur) !== siteKey(app) || (trackKey(app) && trackKey(cur) !== trackKey(app)))) { resetShellLoad(true); presetBg(app); navFrame(app); }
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
    var lastAuthUid, mounting = false;
    firebase.auth().onAuthStateChanged(function (user) {
      var next = user && user.uid;
      if (!user || (lastAuthUid && next !== lastAuthUid)) { discardParkedFont(); if (fontStudioHref(frameHref(frame)) || familyPlanHref(frameHref(frame))) closeApp(true); }
      if (next !== lastAuthUid) {
        mountGeneration++; mounting = false;
        if (mp) { if (!mp.destroy) { location.reload(); return; } mp.destroy(); mp = null; }
        if (ab) ab.remove('music');
        lastAuthUid = next;
      }
      if (user && !mp && !mounting) {
        var generation = mountGeneration; mounting = true;
        mount(user, generation).catch(function (e) { console.warn('[音樂] 掛載失敗', e); }).finally(function () { if (generation === mountGeneration) mounting = false; });
      }
    });
  }).catch(function (e) { console.warn('[音樂] 程式載入失敗', e); });
})();
