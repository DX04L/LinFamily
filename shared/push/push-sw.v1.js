/* 各站共用：Service Worker 端的推播（在各站 sw.js 用 importScripts('./shared/push/push-sw.v1.js?v=1') 載入）
   收到推播 → 顯示通知（iOS 規定每則都要顯示）→ 圖示紅點＋1；點通知 → 打開／切回該站。
   前端 CLCPush.badge(n) 會把實際未讀數傳進來，讓紅點以 App 裡算的為準。 */
(function () {
  var KEY = 'clc-push-badge-' + self.registration.scope; // 同網域各站（/lf/、/sr/…）分開算
  function getN() { return caches.open(KEY).then(function (c) { return c.match('n'); }).then(function (r) { return r ? r.text() : '0'; }).then(Number).catch(function () { return 0; }); }
  function setN(n) {
    n = Math.max(0, n | 0);
    try { if (self.navigator.setAppBadge) n ? self.navigator.setAppBadge(n) : self.navigator.clearAppBadge(); } catch (_) {}
    return caches.open(KEY).then(function (c) { return c.put('n', new Response(String(n))); }).catch(function () {});
  }
  self.addEventListener('push', function (e) {
    var d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
    e.waitUntil(getN().then(function (n) {
      return Promise.all([setN(n + 1), self.registration.showNotification(d.title || '新通知', {
        body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag, renotify: !!d.tag,
        vibrate: [120, 60, 120], data: { url: d.url || './' }
      })]);
    }));
  });
  self.addEventListener('notificationclick', function (e) {
    e.notification.close();
    var url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) if (list[i].url.indexOf(self.registration.scope) === 0 && 'focus' in list[i]) { list[i].postMessage({ type: 'clc-open', url: url }); return list[i].focus(); } // App 開著：叫它切到對應頁面
      return self.clients.openWindow(url);
    }));
  });
  self.addEventListener('message', function (e) { if (e.data && e.data.type === 'clc-badge') e.waitUntil(setN(e.data.n)); });
})();
