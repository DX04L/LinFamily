/* 各站共用：推播通知＋圖示紅點 v1（LF/DX/SR/YA 共用，正本在 LF repo shared/push/）
   用法：CLCPush.init({ site: 'lf', db, auth, toast, store: 'linfamily_', api: 'api/push' })
     site：站名（Firestore 的 push_config/{site}、push_events/{site}.{事件}、push_subs 的 site 欄位）
     store：localStorage key 前綴；api：/api/push 的網址（預設相對路徑，別站填 https://linfamily.pages.dev/api/push）
   CLCPush.openSettings()：「通知與紅點」設定視窗（一定要在使用者點擊時呼叫，iPhone 才能跳出允許視窗）
   CLCPush.notify('chat_new', { name, text })：請伺服器發推播；事件要先在後台登錄並開啟才會發
   CLCPush.badge(n)：更新圖示紅點（App 開著時以 App 算的數字為準）
   CLCPush.forget()：登出前呼叫，這台裝置不再收這個帳號的通知
   各站 sw.js 要載入 shared/push/push-sw.v1.js。 */
(function () {
  'use strict';
  var o = null, busy = false;
  var ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = function () { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; };
  var supported = function () { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; };
  var user = function () { return o && o.auth && o.auth.currentUser; };
  var subs = function () { return o.db.collection('push_subs'); };
  var lsKey = function () { return o.store + 'push_' + (user() ? user().uid : ''); };
  var toast = function (m) { (o && o.toast ? o.toast : console.log)(m); };
  var b64 = function (s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); var b = atob(s + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, function (c) { return c.charCodeAt(0); }); };
  function local() { try { return JSON.parse(localStorage.getItem(lsKey())) || null; } catch (_) { return null; } }
  function setLocal(v) { try { v ? localStorage.setItem(lsKey(), JSON.stringify(v)) : localStorage.removeItem(lsKey()); } catch (_) {} }
  async function docId(endpoint) {
    var h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user().uid + endpoint)));
    return Array.from(h.slice(0, 20), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }
  async function pubKey() { var d = await o.db.collection('push_config').doc(o.site).get(); return d.exists ? d.data().vapidPublicKey || '' : ''; }

  // 'unsupported' | 'install'（iPhone 要先加入主畫面）| 'denied' | 'off' | 'on'
  function state() {
    if (ios && !standalone()) return 'install';
    if (!supported()) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    return Notification.permission === 'granted' && local() ? 'on' : 'off';
  }

  async function save(sub, key) {
    var j = sub.toJSON(), u = user(), id = await docId(j.endpoint), old = local();
    var data = { site: o.site, uid: u.uid, email: u.email.toLowerCase(), endpoint: j.endpoint, keys: j.keys, key: key, ua: navigator.userAgent.slice(0, 160), at: firebase.firestore.FieldValue.serverTimestamp() };
    if (!old || old.id !== id) { data.off = []; data.on = []; }
    await subs().doc(id).set(data, { merge: true });
    setLocal({ id: id, key: key });
  }
  async function enable() {
    if (!user()) return toast('請先登入');
    var s = state();
    if (s === 'install') return toast('iPhone 要先「加入主畫面」，從主畫面圖示打開才能開啟通知');
    if (s === 'unsupported') return toast('這個瀏覽器不支援通知');
    var p = await Notification.requestPermission(); // 要在點擊當下呼叫
    if (p !== 'granted') return toast('沒有允許通知，可以到手機或瀏覽器設定裡打開');
    var key = await pubKey(); if (!key) return toast('管理員還沒設定推播金鑰');
    var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey && btoa(String.fromCharCode.apply(null, new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== key) { await sub.unsubscribe(); sub = null; }
    sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    await save(sub, key); toast('已開啟通知');
  }
  async function forget() {
    var l = user() && local(); if (!l) return;
    try { await subs().doc(l.id).delete(); } catch (_) {}
    setLocal(null);
    try { var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (_) {}
  }
  async function sync() { // 開 App 時：已開啟就更新這台裝置的訂閱（金鑰換過會自動重訂）
    if (!user() || state() !== 'on') return;
    try {
      var key = await pubKey(), reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (!key) return;
      if (!sub || local().key !== key) { if (sub) await sub.unsubscribe(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }); }
      await save(sub, key);
    } catch (e) { console.warn('推播', e); }
  }

  function notify(event, data) {
    var u = user(); if (!u || !o) return Promise.resolve();
    return u.getIdToken().then(function (t) {
      return fetch(o.api, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ site: o.site, event: event, data: data || {} }) });
    }).catch(function (e) { console.warn('推播', e); });
  }
  function badge(n) {
    n = Math.max(0, n | 0);
    try { if (navigator.setAppBadge) n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (_) {}
    try { var c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c) c.postMessage({ type: 'clc-badge', n: n }); } catch (_) {}
  }

  // ---------- 設定視窗 ----------
  var CSS = '.clcp{border:0;border-radius:16px;padding:0;width:min(360px,calc(100vw - 24px));max-height:calc(100dvh - 24px);background:#fff;color:#1f2328;font-family:"CLC Arial",Arial,"Microsoft JhengHei","PingFang TC",sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.25)}' +
    '.clcp::backdrop{background:rgba(0,0,0,.35)}html.dark .clcp{background:#1f2124;color:#e8eaed}.clcp-in{display:flex;flex-direction:column;max-height:calc(100dvh - 24px)}' +
    '.clcp h2{margin:0;padding:16px 18px 8px;font-size:17px}.clcp-b{overflow:auto;padding:0 18px}.clcp p{margin:6px 0 12px;font-size:14px;line-height:1.5;opacity:.8}' +
    '.clcp-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;border-top:1px solid rgba(128,128,128,.2);font-size:15px}.clcp-row input{width:22px;height:22px}' +
    '.clcp-f{position:sticky;bottom:0;display:flex;gap:8px;justify-content:flex-end;padding:12px 18px calc(12px + env(safe-area-inset-bottom))}.clcp button{min-height:44px;padding:0 18px;border:0;border-radius:10px;font:inherit;font-weight:700;cursor:pointer;background:rgba(128,128,128,.15);color:inherit}.clcp button.p{background:#02969B;color:#fff}';
  async function openSettings() {
    if (!o || !user()) return toast('請先登入');
    document.querySelectorAll('dialog[open]').forEach(function (d) { if (!d.hasAttribute('data-stack')) d.close(); }); // 彈窗一次一個
    if (!document.getElementById('clcpCss')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'clcpCss', textContent: CSS }));
    var dlg = document.getElementById('clcpDlg');
    if (!dlg) { dlg = Object.assign(document.createElement('dialog'), { id: 'clcpDlg', className: 'clcp' }); document.body.appendChild(dlg); dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); }); }
    await render(dlg); if (!dlg.open) dlg.showModal();
  }
  async function render(dlg) {
    var s = state(), msg = {
      install: 'iPhone／iPad 要先用 Safari 按「分享 ⬆︎ → 加入主畫面」，再從主畫面的圖示打開，才能收到通知和圖示紅點。',
      unsupported: '這個瀏覽器不支援通知，請改用 Chrome、Safari 或 Edge。',
      denied: '通知被封鎖了。請到手機「設定 → 通知」或瀏覽器的網站設定裡允許通知，再回來這裡。',
      off: '開啟後，App 關著也能收到通知，圖示會顯示未讀數字。',
      on: '這台裝置已開啟通知。可以分別關掉不想收的項目：'
    }[s];
    var html = '<div class="clcp-in"><h2>🔔 通知與紅點</h2><div class="clcp-b"><p>' + msg + '</p>';
    if (s === 'on') {
      var l = local(), mine = {}, evs = [];
      try {
        var r = await Promise.all([subs().doc(l.id).get(), o.db.collection('push_events').where('site', '==', o.site).get()]);
        mine = r[0].exists ? r[0].data() : {};
        var me = user().email.toLowerCase();
        evs = r[1].docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); }).filter(function (e) { return e.enabled && (e.audience === 'all' || (e.testEmails || []).indexOf(me) >= 0); });
      } catch (e) { console.warn(e); }
      if (!evs.length) html += '<p>目前還沒有開放的通知項目。</p>';
      evs.forEach(function (e) {
        var on = (mine.off || []).indexOf(e.key) < 0 && (e.defaultOn !== false || (mine.on || []).indexOf(e.key) >= 0);
        html += '<label class="clcp-row"><span>' + String(e.name || e.key).replace(/[<>&]/g, '') + '</span><input type="checkbox" data-ev="' + e.key + '"' + (on ? ' checked' : '') + '></label>';
      });
    }
    html += '</div><div class="clcp-f">' + (s === 'on' ? '<button type="button" data-a="off">關閉這台的通知</button>' : '') + (s === 'off' ? '<button type="button" class="p" data-a="on">開啟通知</button>' : '') + '<button type="button" data-a="close">完成</button></div></div>';
    dlg.innerHTML = html;
    dlg.onclick = async function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-a'); if (!a || busy) return;
      if (a === 'close') return dlg.close();
      busy = true;
      try { if (a === 'on') await enable(); else { await forget(); toast('已關閉這台裝置的通知'); } } catch (err) { console.warn(err); toast('設定失敗：' + (err.code || err.message || err)); }
      busy = false; render(dlg);
    };
    dlg.onchange = function (e) {
      var k = e.target.getAttribute('data-ev'); if (!k) return;
      var FV = firebase.firestore.FieldValue, on = e.target.checked;
      subs().doc(local().id).update({ off: on ? FV.arrayRemove(k) : FV.arrayUnion(k), on: on ? FV.arrayUnion(k) : FV.arrayRemove(k) })
        .then(function () { toast('已儲存'); }).catch(function (err) { toast('儲存失敗：' + (err.code || err)); });
    };
  }

  window.CLCPush = {
    init: function (opts) {
      o = Object.assign({ store: opts.site + '_' }, opts); if (!o.api) o.api = new URL('api/push', document.baseURI).href;
      if (o.auth) o.auth.onAuthStateChanged(function () { sync(); });
    },
    state: state, enable: enable, forget: forget, notify: notify, badge: badge, openSettings: openSettings
  };
})();
