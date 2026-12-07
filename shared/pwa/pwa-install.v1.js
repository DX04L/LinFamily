/* pwa-install.v1.js — 共用「安裝成桌面／主畫面 App（PWA）」按鈕。
 * 行為（照 LF／DX 現行做法整理）：
 *  - 載入時就接住 beforeinstallprompt（放在 <head>，才不會錯過事件）。
 *  - 已從 App 開啟（standalone）或剛裝完（appinstalled）→ 按鈕消失，並記下「已安裝」。
 *  - 按鈕按下：有原生安裝提示就直接跳；沒有或失敗 → 跳出說明視窗（iPhone／Android／Edge／Brave／Chrome 分別寫步驟）。
 *  - 在 LINE／FB／IG 內建瀏覽器不能安裝：改顯示「請用瀏覽器開啟」（搭配 open-external.js）。
 * 用法：
 *   <script src="pwa-install.v1.js"></script>（放 <head>）
 *   ClcPwaInstall.mount({ button: '#installBtn', appName: '快樂小學堂', storageKey: 'learn_installed' });
 *   或讓它自己做按鈕：ClcPwaInstall.mount({ into: '#topRight', appName: '…', label: '安裝', className: '…' })
 * 站台要自備：manifest（link rel=manifest）與 service worker（有 fetch 處理才能裝）。本檔不碰登入、不連網。
 * 版本：1.0.0（候選，待實機驗收）。
 */
(function (root) {
  'use strict';
  if (root.ClcPwaInstall) return;
  var deferred = null, installedNow = false, pending = false, opts = null, btn = null, dlg = null, prevFocus = null;
  var mq = root.matchMedia ? root.matchMedia('(display-mode: standalone)') : null;
  var ua = root.navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (root.navigator.platform === 'MacIntel' && root.navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var inApp = /\bLine\/|FBAN|FBAV|FB_IAB|Instagram/i.test(ua);

  function standalone() { return (mq && mq.matches) || root.navigator.standalone === true; }
  function known() { try { return localStorage.getItem(key()) === '1'; } catch (_) { return false; } }
  function mark(v) { try { v ? localStorage.setItem(key(), '1') : localStorage.removeItem(key()); } catch (_) {} }
  function key() { return (opts && opts.storageKey) || 'clc_pwa_installed'; }

  // 越早接越好：mount 之前事件就可能來了
  root.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e; installedNow = false;
    if (opts) mark(false); // 又能安裝＝已被解除安裝
    refresh();
  });
  root.addEventListener('appinstalled', function () {
    installedNow = true; deferred = null; if (opts) mark(true); refresh();
    if (opts && typeof opts.onInstalled === 'function') opts.onInstalled();
  });
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', refresh); else if (mq.addListener) mq.addListener(refresh); }

  function refresh() {
    if (!btn) return;
    if (standalone() && !known()) mark(true);
    var done = standalone() || installedNow;
    btn.hidden = done; btn.style.display = done ? 'none' : '';
    btn.disabled = pending;
    if (done) closeHelp();
  }

  function steps() {
    var name = (opts && opts.appName) || '這個網站';
    if (inApp) return ['你正在用 LINE、Facebook 或 Instagram 內建的瀏覽器，不能安裝。', '請點右上角「⋯」，選「用瀏覽器開啟」（Safari 或 Chrome），再按一次「安裝」。'];
    if (isIOS) return ['請用 Safari 或 Chrome 開啟這一頁。', '按瀏覽器的「分享」⬆︎，再選「加入主畫面」。', '確認名稱後按「新增」，之後從主畫面開啟「' + name + '」。'];
    if (isAndroid) return ['請用 Android 的 Chrome 開啟這一頁。', '按右上角「⋮」，選「安裝應用程式」或「加入主畫面」。', '依畫面確認；完成後從主畫面開啟「' + name + '」。'];
    if (/Edg\//.test(ua)) return ['在 Edge 網址列右側按安裝圖示；或按右上角「⋯」。', '選「應用程式」→「將此網站安裝為應用程式」，再確認。', '完成後從桌面或應用程式清單開啟「' + name + '」。'];
    if (root.navigator.brave) return ['Brave 沒有讓網頁直接跳出安裝。請看網址列右側的安裝圖示，或主選單的「安裝 ' + name + '」。', '選單裡找不到的話，改用 Chrome 或 Edge 開啟這一頁安裝。'];
    if (/Chrome\//.test(ua)) return ['在 Chrome 網址列右側按安裝圖示（螢幕加向下箭頭）；或按右上角「⋮」。', '選「安裝 ' + name + '」或「投放、儲存和分享」裡的安裝項目。', '完成後從桌面或應用程式清單開啟「' + name + '」。'];
    return ['在瀏覽器的網址列或選單找「安裝應用程式」或「加入主畫面」。', '找不到的話，改用 Chrome 或 Edge 開啟這一頁。'];
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function openHelp(reason) {
    if (!dlg) {
      dlg = document.createElement('div');
      dlg.style.cssText = 'display:none;position:fixed;inset:0;z-index:2147483646;padding:16px;box-sizing:border-box;background:rgba(0,0,0,.6);align-items:center;justify-content:center';
      dlg.addEventListener('click', function (e) { if (e.target === dlg) closeHelp(); });
      document.body.appendChild(dlg);
    }
    var name = (opts && opts.appName) || '';
    dlg.innerHTML = '<section role="dialog" aria-modal="true" aria-label="安裝說明" style="box-sizing:border-box;width:100%;max-width:440px;max-height:calc(100% - 16px);overflow:auto;padding:20px;border-radius:16px;background:#fff;color:#222;font:15px/1.6 system-ui,-apple-system,\'PingFang TC\',\'Microsoft JhengHei\',sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.35)">' +
      '<h2 style="margin:0 0 8px;font-size:19px">安裝' + esc(name) + '</h2>' +
      (reason ? '<p style="margin:0 0 8px;color:#8a5a00">' + esc(reason) + '</p>' : '') +
      '<ol style="margin:8px 0 12px;padding-left:22px">' + steps().map(function (t) { return '<li style="margin-bottom:6px">' + esc(t) + '</li>'; }).join('') + '</ol>' +
      '<p style="margin:0 0 14px;color:#666;font-size:13px">已經裝過的話，從桌面或應用程式清單開啟即可。</p>' +
      '<button type="button" data-x style="width:100%;min-height:44px;border:0;border-radius:12px;background:#376D62;color:#fff;font-weight:700;font-size:15px;font-family:inherit;cursor:pointer">知道了</button></section>';
    dlg.querySelector('[data-x]').onclick = closeHelp;
    prevFocus = document.activeElement; dlg.style.display = 'flex';
    dlg.querySelector('[data-x]').focus();
    document.addEventListener('keydown', onKey, true);
  }
  function closeHelp() {
    if (!dlg || dlg.style.display === 'none') return;
    dlg.style.display = 'none'; document.removeEventListener('keydown', onKey, true);
    if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus();
  }
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeHelp(); } }

  function install() {
    if (standalone() || installedNow) { refresh(); return Promise.resolve(); }
    if (pending) return Promise.resolve();
    if (inApp || !deferred) { openHelp(); return Promise.resolve(); }
    var ev = deferred; deferred = null; pending = true; refresh();
    var p;
    try { p = Promise.resolve(ev.prompt()).then(function (r) { return r && typeof r.outcome === 'string' ? r : ev.userChoice; }); }
    catch (err) { p = Promise.reject(err); }
    return p.catch(function (err) {
      var reason = '這次安裝提示沒有跳出來，請照下面的方式安裝，或稍後再試。';
      if (err && err.name === 'NotAllowedError') reason = '瀏覽器現在不允許直接安裝，請照下面的方式安裝。';
      openHelp(reason);
    }).then(function () { pending = false; refresh(); });
  }

  function mount(o) {
    opts = o || {};
    btn = typeof opts.button === 'string' ? document.querySelector(opts.button) : opts.button;
    if (!btn) {
      var host = typeof opts.into === 'string' ? document.querySelector(opts.into) : opts.into;
      if (!host) return null;
      btn = document.createElement('button'); btn.type = 'button';
      btn.className = opts.className || '';
      btn.innerHTML = '<span aria-hidden="true">📲</span> <span>' + esc(opts.label || '安裝') + '</span>';
      btn.setAttribute('aria-label', opts.ariaLabel || ('安裝' + (opts.appName || '')));
      host.insertBefore(btn, host.firstChild);
    }
    btn.addEventListener('click', install);
    if (standalone()) mark(true);
    refresh();
    // 支援的瀏覽器直接問系統是否已裝（只採用「已裝」的結果）
    if (!standalone() && typeof navigator.getInstalledRelatedApps === 'function') {
      navigator.getInstalledRelatedApps().then(function (a) { if (a && a.length) { installedNow = true; mark(true); refresh(); } }).catch(function () {});
    }
    return btn;
  }

  root.ClcPwaInstall = { mount: mount, install: install, refresh: refresh, isInstalled: function () { return standalone() || installedNow; } };
})(window);
