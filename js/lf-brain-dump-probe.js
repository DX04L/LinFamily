/*! LF Brain Dump · canonical authorization-only entry. No capture widget or data writes. */
(function () {
  'use strict';
  var SITE = 'https://linfamily.pages.dev';
  var url = new URL(location.href);
  if (url.origin !== SITE || url.pathname !== '/' || url.search !== '?dump=probe') return;
  var output = document.createElement('p');
  output.setAttribute('role', 'status');
  output.setAttribute('aria-live', 'polite');
  output.textContent = '正在等候 LinFamily 登入狀態…';
  document.body.prepend(output);
  function status(text) { output.textContent = text; }
  function within(work, time, message, cancel) {
    var timer;
    return Promise.race([Promise.resolve().then(work), new Promise(function (_, reject) {
      timer = setTimeout(function () { reject(new Error(message)); if (cancel) cancel(); }, time);
    })]).finally(function () { clearTimeout(timer); });
  }
  var ready = false, expired = false, generation = 0;
  var timer = setTimeout(function () {
    if (!ready) { expired = true; status('無法及時取得 LinFamily 的登入狀態；沒有寫入。'); }
  }, 8000);
  (function wait() {
    if (expired) return;
    if (!window.firebase?.apps?.length) { setTimeout(wait, 200); return; }
    var auth = window.firebase.auth();
    auth.onAuthStateChanged(async function (user) {
      if (expired) return;
      ready = true;
      clearTimeout(timer);
      var turn = ++generation;
      if (!user) { status('請先登入 LinFamily，再重新開啟 Brain Dump 驗證入口。'); return; }
      var current = function () { return turn === generation && auth.currentUser?.uid === user.uid; };
      status('正在確認 LinFamily 登入狀態…');
      var token;
      try { token = await within(function () { return user.getIdToken(); }, 4000, 'token'); }
      catch (_) { if (current()) status('無法確認 LinFamily 登入；沒有寫入。'); return; }
      if (!current()) return;
      if (!token) { status('LinFamily 登入已失效；沒有寫入。'); return; }
      status('正在檢查個人 Brain Dump 權限…');
      var controller = new AbortController();
      try {
        var result = await within(async function () {
          var reply = await fetch('/api/brain-dump', {
            method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
            referrer: SITE + '/?dump=probe', referrerPolicy: 'same-origin',
            headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
            body: JSON.stringify({idToken: token, probe: true})
          });
          return {ok: reply.ok, body: await reply.json()};
        }, 8000, 'timeout', function () { controller.abort(); });
        if (!current()) return;
        if (result.ok && result.body?.ok === true && result.body.mode === 'authorization-only')
          status('目前登入帳號已通過個人 Brain Dump 權限檢查。沒有錄音、送出文字或寫入。');
        else if (result.body?.error === 'window_closed') status('目前不在權限驗證時段；沒有寫入。');
        else if (result.body?.error === 'authorization_denied') status('目前帳號未獲得個人 Brain Dump 授權；沒有寫入。');
        else status('個人 Brain Dump 暫時無法確認；沒有寫入。');
      } catch (_) { if (current()) status('未收到個人 Brain Dump 驗證結果；沒有寫入。'); }
    });
  })();
})();
