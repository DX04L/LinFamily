/* 快樂小學堂：登入頁畫面（只負責畫面，登入動作由 school-auth.js 提供）。
   SchoolLogin.show(gateEl, { last, onGoogle(hint|null), msg }) ；固定奶油紙張色，不跟主題。 */
(function () {
  'use strict';
  var css = '#sa-gate.sl{background:#F7EFD9;color:#3A2E22;overflow:auto;-webkit-overflow-scrolling:touch}' +
    '.sl-w{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:clamp(8px,3vw,40px);width:100%;max-width:980px;margin:auto}' +
    '.sl-art{flex:1 1 380px;max-width:520px;min-width:0}.sl-art svg{display:block;border-radius:28px;width:100%;height:auto;max-height:46vh}' +
    '.sl-card{flex:1 1 340px;max-width:420px;text-align:center;padding:8px 4px}' +
    '.sl-card h1{font-size:34px;margin:0 0 6px;color:#2F5D50;letter-spacing:2px}' +
    '.sl-card .sub{font-size:18px;margin:0 0 22px;color:#6B5A45}' +
    '.sl-go{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;min-height:60px;padding:0 20px;border:0;border-radius:18px;background:#F2A33A;color:#3A2410;font:inherit;font-size:20px;font-weight:700;cursor:pointer;box-shadow:0 6px 0 #C97F17;transition:transform .08s,box-shadow .08s}' +
    '.sl-go:active{transform:translateY(5px);box-shadow:0 1px 0 #C97F17}' +
    '.sl-go svg{width:26px;height:26px;flex:none;background:#fff;border-radius:50%;padding:3px}' +
    '.sl-go small{display:block;font-size:14px;font-weight:400;opacity:.8}' +
    '.sl-sw{background:none;border:0;margin-top:18px;padding:10px 14px;font:inherit;font-size:17px;color:#2F5D50;text-decoration:underline;cursor:pointer;min-height:44px}' +
    '.sl-msg{min-height:1.6em;margin:12px 0 0;font-size:16px;color:#B3412E}' +
    '.sl-tags{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:20px}' +
    '.sl-tags span{background:#fff;border-radius:999px;padding:6px 14px;font-size:15px;color:#6B5A45;box-shadow:0 2px 0 #E4D6B5}' +
    '.sl-warn{background:#FFF3CF;border-radius:14px;padding:12px 14px;margin:0 0 16px;font-size:16px;line-height:1.6;text-align:left}' +
    '.sl-warn a{color:#2F5D50;font-weight:700}' +
    '@media(max-width:700px){.sl-art{flex-basis:100%;max-width:340px}.sl-art svg{max-height:30vh}.sl-card h1{font-size:30px}}';
  // 剪紙風插圖：太陽、山丘、校舍、書本、鉛筆火箭、星星（SVG 疊層加陰影）
  var art = '<svg viewBox="0 0 520 400" role="img" aria-label="快樂小學堂插圖"><defs><filter id="sh" x="-10%" y="-10%" width="125%" height="130%"><feDropShadow dx="0" dy="5" stdDeviation="0" flood-color="#000" flood-opacity=".14"/></filter></defs>' +
    '<g filter="url(#sh)"><circle cx="400" cy="90" r="52" fill="#F9C74F"/><path d="M0 300 Q130 210 270 290 T520 270 V400 H0Z" fill="#9BCB8E"/><path d="M0 340 Q160 270 300 330 T520 320 V400 H0Z" fill="#6FB07D"/></g>' +
    '<g filter="url(#sh)"><rect x="150" y="190" width="200" height="120" rx="8" fill="#FFF7E6"/><path d="M135 195 L250 120 L365 195Z" fill="#E4572E"/><rect x="232" y="150" width="36" height="28" rx="4" fill="#fff"/><circle cx="250" cy="164" r="8" fill="#F9C74F"/>' +
    '<rect x="172" y="220" width="40" height="40" rx="6" fill="#8ECAE6"/><rect x="288" y="220" width="40" height="40" rx="6" fill="#8ECAE6"/><rect x="228" y="236" width="44" height="74" rx="8" fill="#B5651D"/></g>' +
    '<g filter="url(#sh)"><path d="M60 320 L125 308 L125 352 L60 364Z" fill="#4D9DE0"/><path d="M190 340 L125 308 L125 352 L190 364Z" fill="#2F7DC0"/><path d="M72 322 L118 314 M72 336 L118 328" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>' +
    '<g filter="url(#sh)" transform="rotate(35 420 240)"><rect x="396" y="180" width="48" height="120" rx="6" fill="#F9C74F"/><path d="M396 180 L420 140 L444 180Z" fill="#E4572E"/><rect x="396" y="300" width="48" height="14" fill="#F2A0A0"/><circle cx="420" cy="222" r="11" fill="#fff"/><path d="M396 280 L372 312 L396 300Z M444 280 L468 312 L444 300Z" fill="#E4572E"/></g>' +
    '<g fill="#F9C74F" filter="url(#sh)"><path d="M70 90 l9 20 22 3 -17 15 5 22 -19 -12 -19 12 5 -22 -17 -15 22 -3z"/><path d="M215 55 l6 13 14 2 -10 10 3 15 -13 -8 -13 8 3 -15 -10 -10 14 -2z"/><path d="M470 330 l6 13 14 2 -10 10 3 15 -13 -8 -13 8 3 -15 -10 -10 14 -2z"/></g></svg>';
  var G = '<svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.800 2.400 30.300 0 24 0 14.600 0 6.500 5.400 2.600 13.200l7.900 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M46.500 24.500c0-1.600-.1-3.100-.4-4.500H24v9h12.700c-.6 3-2.300 5.500-4.800 7.200l7.600 5.900c4.400-4.100 7-10.100 7-17.600z"/><path fill="#FBBC05" d="M10.500 28.600c-.5-1.500-.8-3-.8-4.600s.3-3.100.8-4.600l-7.900-6.200C.9 16.400 0 20.100 0 24s.9 7.600 2.600 10.800l7.900-6.200z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.600-5.900c-2.100 1.400-4.900 2.300-8.300 2.300-6.300 0-11.600-4.200-13.500-9.900l-7.900 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function inApp() { return /Line\/|FBAN|FBAV|Instagram/i.test(navigator.userAgent); }
  function extUrl() { var u = location.href; return u + (u.indexOf('?') < 0 ? '?' : '&') + 'openExternalBrowser=1'; }

  window.SchoolLogin = { show: function (g, o) {
    if (!document.getElementById('sl-css')) { var s = document.createElement('style'); s.id = 'sl-css'; s.textContent = css; document.head.appendChild(s); }
    g.className = 'sl'; g.style.cssText += ';align-items:flex-start;text-align:left;background:#F7EFD9;color:#3A2E22';
    var warn = inApp() ? '<div class="sl-warn">你正在用 LINE 或社群 App 內建的瀏覽器，Google 不讓這裡登入。請改用 Safari 或 Chrome 開啟：<br><a href="' + esc(extUrl()) + '">用瀏覽器開啟</a></div>' : '';
    var main = o.last
      ? '<button class="sl-go" id="sl-main">' + G + '<span>繼續<small>' + esc(o.last) + '</small></span></button><button class="sl-sw" id="sl-sw">換別的帳號</button>'
      : '<button class="sl-go" id="sl-main">' + G + '<span>用 Google 登入</span></button>';
    g.innerHTML = '<div class="sl-w"><div class="sl-art">' + art + '</div><div class="sl-card"><h1>快樂小學堂</h1><p class="sub">國語・數學，一起練習！</p>' + warn + main + '<p class="sl-msg" id="sl-msg" role="status"></p><div class="sl-tags"><span>國語</span><span>數學</span><span>一～六年級</span></div></div></div>';
    var msg = g.querySelector('#sl-msg'); if (o.notice) msg.textContent = o.notice;
    function go(hint) { msg.textContent = ''; o.onGoogle(hint, function (t) { msg.textContent = t; }); }
    g.querySelector('#sl-main').onclick = function () { go(o.last || null); };
    var sw = g.querySelector('#sl-sw'); if (sw) sw.onclick = function () { go(null); };
  } };
})();
