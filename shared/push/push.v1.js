/* 各站共用：推播通知＋圖示紅點 v1（LF/DX/SR/YA 共用，正本在 LF repo shared/push/）
   用法：CLCPush.init({ site: 'lf', db, auth, toast, store: 'linfamily_', api: 'api/push' })
     site：站名（Firestore 的 push_config/{site}、push_events/{site}.{事件}、push_subs 的 site 欄位）
     store：localStorage key 前綴；api：/api/push 的網址（預設相對路徑，別站填 https://linfamily.pages.dev/api/push）
   預設開啟（autoOn: false 可關）：已允許通知就自動訂閱；還沒問過就在第一次點畫面時跳出允許視窗。
   onOpen(url)：點通知時 App 已開著，切到 url 的頁面（例如 #family）
   CLCPush.mountToggle(el)：在「我的帳號」放「開啟通知與推播」開關（使用者關掉後記在這台裝置）
   CLCPush.openSettings()：選擇通知項目的視窗（一定要在使用者點擊時呼叫，iPhone 才能跳出允許視窗）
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
  var offKey = function () { return o.store + 'push_off_' + (user() ? user().uid : ''); }; // 使用者自己關掉＝'1'；沒設定＝預設開啟
  function userOff() { try { return localStorage.getItem(offKey()) === '1'; } catch (_) { return false; } }
  function setUserOff(v) { try { v ? localStorage.setItem(offKey(), '1') : localStorage.removeItem(offKey()); } catch (_) {} }
  var toast = function (m) { (o && o.toast ? o.toast : console.log)(m); };
  var b64 = function (s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); var b = atob(s + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, function (c) { return c.charCodeAt(0); }); };
  function device() { // 例如「Windows · Brave」「iPhone · 主畫面 App」
    var u = navigator.userAgent, os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /Linux|CrOS/.test(u) ? 'Linux' : '裝置';
    var br = navigator.brave ? 'Brave' : /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /CriOS|Chrome/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : '瀏覽器';
    return os + ' · ' + (standalone() ? (ios ? '主畫面 App' : br + ' App') : br);
  }
  var prefs = function () { return o.db.collection('push_prefs').doc(o.site + '_' + user().email.toLowerCase()); }; // 收哪些項目：跟著帳號（各裝置同步）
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
    var data = { site: o.site, uid: u.uid, email: u.email.toLowerCase(), endpoint: j.endpoint, keys: j.keys, key: key, ua: navigator.userAgent.slice(0, 160), device: device(), at: firebase.firestore.FieldValue.serverTimestamp() };
    if (!old || old.id !== id) { data.off = []; data.on = []; }
    await subs().doc(id).set(data, { merge: true });
    setLocal({ id: id, key: key });
    // Personal reminder consent expires after 30 days; renewal is explicit in Reminder.
  }
  async function enable(auto) {
    if (!user()) return toast('請先登入');
    var s = state();
    // 開不起來時一律跳出說明視窗（不用一閃就不見的提示），使用者看完自己關
    if (s === 'install' || s === 'unsupported' || s === 'denied') return openSettings();
    var p = await Notification.requestPermission(); // 要在點擊當下呼叫
    if (p !== 'granted') { // 自動問的那次只跳一次說明（同一台裝置），之後要開去「我的帳號」的開關
      var hk = o.store + 'push_hint'; try { if (auto && localStorage.getItem(hk)) return; localStorage.setItem(hk, '1'); } catch (_) {}
      return openSettings();
    }
    var key = await pubKey(); if (!key) return toast('管理員還沒設定推播金鑰');
    var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey && btoa(String.fromCharCode.apply(null, new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== key) { await sub.unsubscribe(); sub = null; }
    try { sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }); }
    catch (e) { if (navigator.brave) throw new Error('Brave 要先在 brave://settings/privacy 打開「Use Google services for push messaging」，再重新啟動 Brave'); throw e; }
    await save(sub, key); toast('已開啟通知');
  }
  async function reminderDevice(u,id,action) {
    if(o.site!=='lf'||!u||!id)return;
    const marker='linfamily_reminder_device_'+u.uid;
    try {
      if(localStorage.getItem(marker)!==id)return;
      const token=await u.getIdToken();if(user()!==u)return;
      const endpoint=new URL(location.pathname.startsWith('/lf/')?'/lf/api/reminders':'/api/reminders',location.origin);
      const r=await fetch(endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action,deviceId:id}),signal:AbortSignal.timeout(5000)});
      if(action==='device_disable'&&r.ok)localStorage.removeItem(marker);
    }catch(_){}
  }
  async function forget() {
    var l = user() && local(); if (!l) return;
    await reminderDevice(user(),l.id,'device_disable');
    try { await subs().doc(l.id).delete(); } catch (_) {}
    setLocal(null);
    try { var reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (_) {}
  }
  var armed = false;
  function arm() { // 預設開啟：還沒問過權限時，使用者第一次點畫面就跳出允許視窗（瀏覽器規定要手按）
    if (armed) return; armed = true;
    var go = function () { document.removeEventListener('pointerup', go, true); armed = false;
      if (user() && !userOff() && state() === 'off' && Notification.permission === 'default') enable(true).catch(function () {}); };
    document.addEventListener('pointerup', go, true);
  }
  async function sync() { // 開 App 時：已開啟就更新這台裝置的訂閱（金鑰換過會自動重訂）
    if (!user()) return;
    var s = state();
    if (s === 'off' && !userOff() && o.autoOn !== false) { if (Notification.permission === 'granted') return enable().catch(function () {}); return arm(); }
    if (s !== 'on') return;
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
      return fetch(o.api, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ site: o.site, event: event, data: data || {}, idToken: t }) });
    }).then(function (r) { return r.json().catch(function () { return { ok: false, error: 'HTTP ' + r.status }; }); }).catch(function (e) { console.warn('推播', e); return { ok: false, error: String(e.message || e) }; });
  }
  function badge(n) {
    n = Math.max(0, n | 0);
    try { if (navigator.setAppBadge) n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (_) {}
    try { var c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c) c.postMessage({ type: 'clc-badge', n: n }); } catch (_) {}
  }

  // ---------- 「我的帳號」裡的開關：CLCPush.mountToggle(容器) ----------
  function mountToggle(el) {
    if (!el || !o) return;
    css();
    var draw = function () {
      var s = state(), on = s === 'on' || (s === 'off' && !userOff()), dis = s === 'install' || s === 'unsupported' || s === 'denied';
      var brave = !!navigator.brave;
      var hint = { install: 'iPhone 要先「加入主畫面」，從主畫面圖示打開才能開啟', unsupported: brave ? 'Brave 要先在 brave://settings/privacy 打開「Use Google services for push messaging」，再重新啟動 Brave' : '這個瀏覽器不支援通知',
        denied: '通知被封鎖了：點網址列左邊的圖示 → Site settings → Notifications 改成 Allow，再重新整理' + (brave ? '（Brave 另外要在 brave://settings/privacy 打開「Use Google services for push messaging」）' : '') }[s] || '';
      el.innerHTML = '<label class="clcp-tg"><span>🔔 開啟通知與推播</span><input type="checkbox" role="switch"' + (on && !dis ? ' checked' : '') + (dis ? ' aria-disabled="true" class="clcp-dis"' : '') + '></label>' +
        '<div class="clcp-hint">這台裝置：' + device() + '（每台裝置各自開關；收哪些項目跟著帳號）</div>' +
        (hint || (brave && s !== 'on') ? '<div class="clcp-hint">⚠️ ' + (hint || '如果開不起來：Brave 要先在 brave://settings/privacy 打開「Use Google services for push messaging」，再重新啟動 Brave') + '</div>' : '') + (s === 'on' ? '<button type="button" class="clcp-more">選擇通知項目 ›</button>' : '');
      el.querySelector('input').onclick = function (e) { // 不能開時：按了要有反應（抖一下＋提示怎麼解決）
        if (!dis) return; e.preventDefault(); var lb = el.querySelector('.clcp-tg');
        lb.classList.remove('clcp-shake'); void lb.offsetWidth; lb.classList.add('clcp-shake'); toast(hint);
      };
      el.querySelector('input').onchange = async function (e) {
        var want = e.target.checked; e.target.disabled = true;
        try { if (want) { setUserOff(false); await enable(); } else { setUserOff(true); await forget(); toast('已關閉這台裝置的通知'); } }
        catch (err) { toast('設定失敗：' + (err.code || err.message || err)); }
        draw();
      };
      var m = el.querySelector('.clcp-more'); if (m) m.onclick = openSettings;
    };
    draw();
  }
  function css() { if (!document.getElementById('clcpCss')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'clcpCss', textContent: CSS })); }

  // ---------- 設定視窗 ----------
  var CSS = '.clcp{border:0;border-radius:16px;padding:0;width:min(360px,calc(100vw - 24px));max-height:calc(100dvh - 24px);background:#fff;color:#1f2328;font-family:"CLC Arial",Arial,"Microsoft JhengHei","PingFang TC",sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.25)}' +
    '.clcp::backdrop{background:rgba(0,0,0,.35)}html.dark .clcp{background:#1f2124;color:#e8eaed}.clcp-in{display:flex;flex-direction:column;max-height:calc(100dvh - 24px)}' +
    '.clcp h2{margin:0;padding:16px 18px 8px;font-size:17px}.clcp-b{overflow:auto;padding:0 18px}.clcp p{margin:6px 0 12px;font-size:14px;line-height:1.5;opacity:.8}' +
    '.clcp-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;border-top:1px solid rgba(128,128,128,.2);font-size:15px}.clcp-row input{width:22px;height:22px}' +
    '.clcp-tg{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;font-weight:700;cursor:pointer}.clcp-tg input{appearance:none;width:46px;height:28px;border-radius:14px;background:rgba(128,128,128,.35);position:relative;cursor:pointer;transition:background .2s;flex:none;margin:0}' +
    '.clcp-tg input::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .2s;box-shadow:0 1px 3px rgba(0,0,0,.3)}.clcp-tg input:checked{background:#34c759}.clcp-tg input:checked::after{transform:translateX(18px)}.clcp-tg input:disabled,.clcp-tg input.clcp-dis{opacity:.5}' +
    '@keyframes clcpShake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}.clcp-shake{animation:clcpShake .4s}' +
    '.clcp-hint{font-size:13px;opacity:.7;margin:-4px 0 6px;text-align:left}.clcp-more{border:0;background:none;color:inherit;opacity:.75;font:inherit;font-size:13px;padding:4px 0 8px;cursor:pointer;min-height:32px}' +
    '.clcp-f{position:sticky;bottom:0;display:flex;gap:8px;justify-content:flex-end;padding:12px 18px calc(12px + env(safe-area-inset-bottom))}.clcp button{min-height:44px;padding:0 18px;border:0;border-radius:10px;font:inherit;font-weight:700;cursor:pointer;background:rgba(128,128,128,.15);color:inherit}.clcp button.p{background:#02969B;color:#fff}';
  async function openSettings() {
    if (!o || !user()) return toast('請先登入');
    document.querySelectorAll('dialog[open]').forEach(function (d) { if (!d.hasAttribute('data-stack')) d.close(); }); // 彈窗一次一個
    css();
    var dlg = document.getElementById('clcpDlg');
    if (!dlg) { dlg = Object.assign(document.createElement('dialog'), { id: 'clcpDlg', className: 'clcp' }); document.body.appendChild(dlg); dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); }); }
    await render(dlg); if (!dlg.open) dlg.showModal();
  }
  async function render(dlg) {
    var s = state(), msg = {
      install: 'iPhone／iPad 要先用 Safari 按「分享 ⬆︎ → 加入主畫面」，再從主畫面的圖示打開，才能收到通知和圖示紅點。',
      unsupported: '這個瀏覽器不支援通知，請改用 Chrome、Safari 或 Edge。',
      denied: '通知被關掉了，要到設定裡打開：<br>' + (ios ? '📱 iPhone／iPad：「設定 → 通知 → LinFamily」打開「允許通知」。'
        : /Android/.test(navigator.userAgent) ? '📱 Android：按網址列左邊的鎖頭 🔒（或 App 資訊）→「權限」→「通知」→ 允許。'
        : '💻 電腦：按網址列左邊的鎖頭 🔒 →「通知」改成「允許」，再重新整理。') + '<br>打開後回到這裡就好。',
      off: '開啟後，App 關著也能收到通知，圖示會顯示未讀數字。',
      on: '這台裝置已開啟通知。可以分別關掉不想收的項目：'
    }[s];
    var html = '<div class="clcp-in"><h2>🔔 通知與紅點</h2><div class="clcp-b"><p>' + msg + '</p>';
    if (s === 'on') {
      var l = local(), mine = {}, evs = [];
      try {
        var r = await Promise.all([prefs().get().catch(function () { return null; }), subs().doc(l.id).get(), o.db.collection('push_events').where('site', '==', o.site).get()]);
        mine = r[0] && r[0].exists ? r[0].data() : r[1].exists ? r[1].data() : {}; r = [null, r[2]];
        var me = user().email.toLowerCase();
        evs = r[1].docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); }).filter(function (e) { return e.enabled && (e.audience === 'all' || (e.testEmails || []).indexOf(me) >= 0); });
      } catch (e) { console.warn(e); }
      if (!evs.length) html += '<p>目前還沒有開放的通知項目。</p>';
      evs.forEach(function (e) {
        var on = (mine.off || []).indexOf(e.key) < 0 && (e.defaultOn !== false || (mine.on || []).indexOf(e.key) >= 0);
        html += '<label class="clcp-row"><span>' + String(e.name || e.key).replace(/[<>&]/g, '') + '</span><input type="checkbox" data-ev="' + e.key + '"' + (on ? ' checked' : '') + '></label>';
      });
    }
    if (s === 'on') html += '<p><button type="button" data-a="test">傳送測試通知</button></p>';
    html += '</div><div class="clcp-f">' + (s === 'on' ? '<button type="button" data-a="off">關閉這台的通知</button>' : '') + (s === 'off' ? '<button type="button" class="p" data-a="on">開啟通知</button>' : '') + '<button type="button" data-a="close">完成</button></div></div>';
    dlg.innerHTML = html;
    dlg.onclick = async function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-a'); if (!a || busy) return;
      if (a === 'close') return dlg.close();
      if (a === 'test') { // 診斷：只發給自己這個帳號的裝置，結果直接顯示
        e.target.disabled = true; e.target.textContent = '傳送中…';
        var r = await notify('_test');
        e.target.textContent = r && r.ok ? (r.sent ? '已送出 ' + r.sent + ' 則，請看通知列' : '沒有送出（這個帳號 ' + (r.mine || 0) + ' 台裝置' + (r.fails && r.fails.length ? '，錯誤 ' + r.fails[0] : '') + '）') : '失敗：' + ((r && r.error) || '不明');
        return;
      }
      busy = true;
      try { if (a === 'on') await enable(); else { await forget(); toast('已關閉這台裝置的通知'); } } catch (err) { console.warn(err); toast('設定失敗：' + (err.code || err.message || err)); }
      busy = false; render(dlg);
    };
    dlg.onchange = function (e) {
      var k = e.target.getAttribute('data-ev'); if (!k) return;
      var FV = firebase.firestore.FieldValue, on = e.target.checked;
      var p = { off: on ? FV.arrayRemove(k) : FV.arrayUnion(k), on: on ? FV.arrayUnion(k) : FV.arrayRemove(k) };
      prefs().set(Object.assign({ site: o.site, email: user().email.toLowerCase() }, p), { merge: true })
        .catch(function () { return subs().doc(local().id).update(p); }) // 規則還沒發布時：先存在這台裝置
        .then(function () { toast('已儲存'); }).catch(function (err) { toast('儲存失敗：' + (err.code || err)); });
    };
  }

  window.CLCPush = {
    init: function (opts) {
      o = Object.assign({ store: opts.site + '_' }, opts); if (!o.api) o.api = new URL('api/push', document.baseURI).href;
      if (o.auth) o.auth.onAuthStateChanged(function () { sync(); });
      if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) { // 點通知：切到對應頁面（各站用 onOpen(網址) 自己處理，沒給就直接換頁）
        if (!e.data || e.data.type !== 'clc-open') return;
        if (o.onOpen) o.onOpen(e.data.url); else if (e.data.url && e.data.url !== location.href) location.href = e.data.url;
      });
    },
    state: state, enable: enable, forget: forget, notify: notify, badge: badge, openSettings: openSettings, mountToggle: mountToggle
  };
})();
