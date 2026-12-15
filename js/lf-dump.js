/*!
 * LF Brain Dump 接線 — js/lf-dump.js
 * 小助理鈕加一顆 🎙️ Brain Dump（共用 clc-dx04/shared/widgets/dump）：錄音或打字，經 LF 專用 relay 進入個人 Core AI 收件匣／Reminder Engine。
 * 外觀和音樂播放器一樣：先從小助理鈕那側長出小 widget，☰ 展開大卡片（電腦側邊滑出、手機全螢幕）。
 * 誰看得到：登入後問 LF /api/brain-dump（probe），有權限（Cloudflare 變數 DUMP_EMAILS）才加；結果記在本機一天，
 *   同網域（clc-dx04）各站的 lf-back.js 看 clc_dump_ok 決定要不要顯示 🎙️（點了回 LF 帶 ?dump=1 打開）。
 * 網址帶 ?dump=1：登入後先確認服務授權；未授權或服務不可用時顯示狀態。正向快取僅供舊 DX 入口辨識，不作授權。
 */
(function () {
  'use strict';
  var V = '20261216-lf-text-status', BASE = 'https://clc-dx04.pages.dev/shared/', OK = 'clc_dump_ok';
  var mount = location.origin === 'https://clc-dx04.pages.dev' ? '/lf' : '';
  var API = mount + '/api/brain-dump';
  var RECEIPT_WIDGET = mount + '/js/brain-dump-receipts.lf.v1.js';
  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1"/><path d="M12 18v4"/></svg>';
  var libP = null, assistP = null, generation = 0, attempt = 0, hrefHandled = false;
  var deepLink = false, notice = null, loading = false;

  function js(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  function lib() {
    if (libP) return libP;
    // 外觀和音樂播放器同一套：音樂的 CSS 通常 lf-music.js 已經載了，沒有才載
    var css = function (f) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = BASE + f + '?v=' + V; document.head.appendChild(l); };
    if (!document.querySelector('link[href*="music-player.v1.css"]')) css('widgets/music/music-player.v1.css');
    if (!document.querySelector('link[href*="brain-dump.v1.css"]')) css('widgets/dump/brain-dump.v1.css');
    return (libP = js(RECEIPT_WIDGET + '?v=' + V).catch(function (e) { libP = null; throw e; }));
  }
  function isCurrent(user, turn) {
    return generation === turn && firebase.auth().currentUser?.uid === user.uid;
  }
  function anchor() { return window.CLCAssist ? window.CLCAssist.get({ key: 'clc_assist' }) : null; }
  function mem(v) { try { if (v) localStorage.setItem(OK, JSON.stringify(v)); else localStorage.removeItem(OK); } catch (_) {} }

  function status(message, retry) {
    if (notice) notice.remove();
    notice = null;
    if (!message || !document.body) return;
    notice = document.createElement('div');
    notice.setAttribute('role', 'status');
    notice.textContent = message;
    if (retry) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = '重試 Brain Dump';
      button.onclick = retry;
      notice.appendChild(button);
    }
    document.body.prepend(notice);
  }

  function within(work, ms, message, cancel) {
    var timer;
    return Promise.race([Promise.resolve().then(work), new Promise(function (_, reject) {
      timer = setTimeout(function () { reject(new Error(message)); if (cancel) cancel(); }, ms);
    })]).finally(function () { clearTimeout(timer); });
  }
  async function probe(user, turn) {
    var t;
    try {
      t = await within(function () { return user.getIdToken(); }, 4000, 'auth_timeout');
    } catch (_) { return 'auth-timeout'; }
    if (!t || !isCurrent(user, turn)) return 'signin';
    const controller = new AbortController();
    try {
      return await within(async function () {
        var r = await fetch(API, {
          method: 'POST', cache: 'no-store', redirect: 'error', signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: t, probe: true })
        });
        if (r.status === 401) return 'signin';
        if (r.status === 403) return 'denied';
        if (!r.ok) return 'unavailable';
        var reply = await r.json();
        if (reply?.ok !== true) return 'unavailable';
        return reply.mode === 'authorization-only' ? 'authorization-only' : 'allowed';
      }, 6000, 'probe_timeout', function () { controller.abort(); });
    } catch (_) { return 'unavailable'; }
  }

  // 小助理鈕由 lf-music.js 載入；共用已開始的載入。
  function assist() {
    if (window.CLCAssist) return Promise.resolve(anchor());
    if (assistP) return assistP;
    assistP = new Promise(function (resolve) {
      var n = 0;
      (function wait() {
        if (window.CLCAssist) return resolve(anchor());
        if (++n > 25) {
          return js(BASE + 'widgets/assist/assist-bubble.v1.js?v=31')
            .then(function () { resolve(anchor()); }, function () { resolve(null); });
        }
        setTimeout(wait, 200);
      })();
    }).then(function (value) { if (!value) assistP = null; return value; });
    return assistP;
  }

  async function open(user, turn) {
    await lib();
    if (!isCurrent(user, turn)) return;
    var a = anchor();
    if (window.LFReceiptDump?.textCaptureReceipts !== 1) throw new Error('Brain Dump 文字收件元件尚未更新');
    window.LFReceiptDump.open({
      getToken: async function () {
        if (!isCurrent(user, turn)) return '';
        var t = await user.getIdToken();
        return isCurrent(user, turn) ? t : '';
      },
      api: API, captureScope: user.uid, anchor: a, onOpenChange: function (v) { if (a) a.hide(v); }
    });
  }

  async function refresh(user, turn, shouldOpen) {
    var check = ++attempt;
    if (shouldOpen) status('正在檢查 Brain Dump 連線與授權…');
    var access = await probe(user, turn);
    if (!isCurrent(user, turn) || check !== attempt) return;
    if (access !== 'allowed') {
      mem(null);
      anchor()?.remove('dump');
      if (shouldOpen) {
        if (access === 'authorization-only') status('這個帳號已通過個人 Brain Dump 權限驗證。此模式不會錄音或寫入資料。');
        else if (access === 'denied') status('這個帳號尚未獲得 Brain Dump 的使用權限。');
        else if (access === 'signin') status('登入已失效，請重新登入 LinFamily 後再試。');
        else if (access === 'auth-timeout') status('無法及時確認 LinFamily 的登入狀態，沒有送出資料。', function () { if (isCurrent(user, turn)) refresh(user, turn, true); });
        else status('目前無法連線至 Brain Dump，請稍後重試。', function () { if (isCurrent(user, turn)) refresh(user, turn, true); });
      }
      return;
    }
    mem({ uid: user.uid, t: Date.now(), endpoint: API });
    var a = await assist();
    if (!isCurrent(user, turn) || check !== attempt) return;
    if (a) a.add({
      id: 'dump', order: 2, label: 'Brain Dump', icon: MIC,
      onSelect: function () { if (isCurrent(user, turn)) refresh(user, turn, true); }
    });
    status('');
    if (shouldOpen && !loading) {
      loading = true;
      try { await open(user, turn); }
      catch (_) {
        if (isCurrent(user, turn)) status('Brain Dump 介面載入失敗，請重試。', function () { if (isCurrent(user, turn)) refresh(user, turn, true); });
      } finally { if (isCurrent(user, turn)) loading = false; }
    }
  }

  var started = Date.now(), initExpired = false;
  var requested = new URLSearchParams(window.lfStartSearch || location.search).get('dump') === '1';
  if (requested) status('正在等候 LinFamily 登入狀態…');
  var initTimeout = setTimeout(function () {
    initExpired = true;
    if (requested) status('無法及時取得 LinFamily 的登入狀態，沒有送出資料。', function () { location.reload(); });
  }, 8000);
  (function wait() {
    if (initExpired || Date.now() - started >= 8000) return;
    if (!(window.firebase && firebase.apps && firebase.apps.length)) return setTimeout(wait, 200);
    firebase.auth().onAuthStateChanged(function (user) {
      if (initExpired) return;
      clearTimeout(initTimeout);
      var turn = ++generation;
      loading = false;
      anchor()?.remove('dump');
      if (window.LFReceiptDump?.isOpen()) window.LFReceiptDump.close();
      mem(null);
      status('');
      if (!hrefHandled) {
        deepLink = new URLSearchParams(window.lfStartSearch || location.search).get('dump') === '1';
        var u = new URL(location.href);
        if (u.searchParams.has('dump')) { u.searchParams.delete('dump'); history.replaceState(history.state, '', u.href); }
        hrefHandled = true;
      }
      if (!user) { if (deepLink) status('請先登入 LinFamily 以使用 Brain Dump。'); return; }
      var shouldOpen = deepLink;
      deepLink = false;
      refresh(user, turn, shouldOpen);
    });
  })();
})();
