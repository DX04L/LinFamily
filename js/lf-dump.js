/*!
 * LF Brain Dump 接線 — js/lf-dump.js
 * 小助理鈕加一顆 🎙️ Brain Dump（共用 clc-dx04/shared/widgets/dump）：錄音或打字，經 LF 專用 relay 進入個人 Core AI 收件匣／Reminder Engine。
 * 外觀和音樂播放器一樣：先從小助理鈕那側長出小 widget，☰ 展開大卡片（電腦側邊滑出、手機全螢幕）。
 * 誰看得到：登入後問 LF /api/brain-dump（probe），有權限（Cloudflare 變數 DUMP_EMAILS）才加；結果記在本機一天，
 *   同網域（clc-dx04）各站的 lf-back.js 看 clc_dump_ok 決定要不要顯示 🎙️（點了回 LF 帶 ?dump=1 打開）。
 * 網址帶 ?dump=1：登入後自動打開滑出卡（沒權限也打開，存檔時會顯示原因，方便查設定）。沒權限的原因寫在 console。
 */
(function () {
  'use strict';
  var V = '20261214-lf-dump-candidate', BASE = 'https://clc-dx04.pages.dev/shared/', OK = 'clc_dump_ok';
  var API = location.origin === 'https://clc-dx04.pages.dev' ? '/lf/api/brain-dump' : '/api/brain-dump';
  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1"/><path d="M12 18v4"/></svg>';
  var libP = null, opened = false;

  function js(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
  function lib() {
    if (libP) return libP;
    // 外觀和音樂播放器同一套：音樂的 CSS 通常 lf-music.js 已經載了，沒有才載
    var css = function (f) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = BASE + f + '?v=' + V; document.head.appendChild(l); };
    if (!document.querySelector('link[href*="music-player.v1.css"]')) css('widgets/music/music-player.v1.css');
    css('widgets/dump/brain-dump.v1.css');
    return (libP = js(BASE + 'widgets/dump/brain-dump.v1.js?v=' + V));
  }
  function token() { var u = firebase.auth().currentUser; return u ? u.getIdToken() : Promise.resolve(''); }
  // 和音樂一樣：面板打開時藏小助理鈕，收起再出現
  function open() {
    lib().then(function () {
      var a = window.CLCAssist ? CLCAssist.get({ key: 'clc_assist' }) : null;
      CLCDump.open({ getToken: token, api: API, anchor: a, onOpenChange: function (v) { if (a) a.hide(v); } });
    });
  }
  function mem(v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(OK) || 'null'); if (v) localStorage.setItem(OK, JSON.stringify(v)); else localStorage.removeItem(OK); } catch (_) { return null; } }

  // 有沒有權限：同一個人一天內不重問
  function allowed(user) {
    var m = mem();
    if (m && m.uid === user.uid && m.endpoint === API && m.t > Date.now() - 864e5) return Promise.resolve(true);
    return user.getIdToken().then(function (t) {
      return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: t, probe: true }) });
    }).then(function (r) {
      if (!r.ok) r.json().then(function (d) { console.warn('[Brain Dump] 沒有權限：', r.status, d && d.why); }).catch(function () {});
      return r.ok;
    }).catch(function (e) { console.warn('[Brain Dump] 問權限失敗：', e); return false; })
      .then(function (ok) { mem(ok ? { uid: user.uid, t: Date.now(), endpoint: API } : null); return ok; });
  }

  // 小助理鈕由 lf-music.js 載入；等它出現再加，等不到（5 秒）才自己載，避免同一頁載兩份
  function assist() {
    return new Promise(function (res) {
      var n = 0;
      (function wait() {
        if (window.CLCAssist) return res();
        if (++n > 25) return js(BASE + 'widgets/assist/assist-bubble.v1.js?v=31').then(res, res);
        setTimeout(wait, 200);
      })();
    });
  }

  (function wait() {
    if (!(window.firebase && firebase.apps && firebase.apps.length)) return setTimeout(wait, 200);
    firebase.auth().onAuthStateChanged(function (user) {
      if (!user) { mem(null); if (window.CLCAssist) CLCAssist.get({ key: 'clc_assist' }).remove('dump'); return; }
      // 開框時 lf-music.js 會把網址改掉，所以看它先記下的 lfStartSearch；只打開一次
      if (!opened && new URLSearchParams(window.lfStartSearch || location.search).get('dump') === '1') {
        opened = true;
        var u = new URL(location.href);
        if (u.searchParams.has('dump')) { u.searchParams.delete('dump'); history.replaceState(history.state, '', u.href); }
        assist().then(open);
      }
      allowed(user).then(function (ok) {
        if (!ok || firebase.auth().currentUser?.uid !== user.uid) return;
        assist().then(function () {
          if (firebase.auth().currentUser?.uid !== user.uid) return;
          CLCAssist.get({ key: 'clc_assist' }).add({ id: 'dump', order: 2, label: 'Brain Dump', icon: MIC, onSelect: open });
        });
      });
    });
  })();
})();
