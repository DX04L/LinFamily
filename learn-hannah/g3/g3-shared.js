/* G3 Studies 共用：整站配色（在入口頁選）、隱藏各科自己的顏色鈕、分享鈕（複製本頁網址）。
   用法：<script src="…/g3/g3-shared.js?v=1" data-share="learn-hannah/math/"></script>（沒有 data-share 就不放分享鈕） */
(function () {
  var K = 'linfamily_g3_color', ORIGIN = 'https://linfamily.pages.dev/';
  var P = {
    teal:   { n: '青綠', l: ['#4E8B7E', '#DCEBE6', '#E8836B', '#FBE3DC'], d: ['#8FBFB0', '#24342F', '#F0A08B', '#3A2924'] },
    blue:   { n: '天藍', l: ['#4A7FB5', '#DCE8F5', '#E8A04B', '#FBEBD3'], d: ['#8DB8E2', '#1F2D3D', '#F0B96F', '#3A3020'] },
    pink:   { n: '粉紅', l: ['#D9708F', '#FADDE6', '#5FA89A', '#D8EEE9'], d: ['#EE9DB5', '#3D2430', '#86C7BA', '#1F3430'] },
    purple: { n: '紫色', l: ['#8168C0', '#E6DFF5', '#E8A04B', '#FBEBD3'], d: ['#B3A0E3', '#2B2540', '#F0B96F', '#3A3020'] },
    orange: { n: '橘色', l: ['#E08B3C', '#FBE6D0', '#4E8B7E', '#DCEBE6'], d: ['#F2AE72', '#3D2D1E', '#8FBFB0', '#24342F'] },
    green:  { n: '草綠', l: ['#5E9A4A', '#E0EFD8', '#D9708F', '#FADDE6'], d: ['#9BCB88', '#28361F', '#EE9DB5', '#3D2430'] }
  };
  var root = document.documentElement;
  function get() { try { var c = localStorage.getItem(K); if (P[c]) return c; } catch (e) {} return 'teal'; }
  function apply() {
    var v = P[get()], dark = root.classList.contains('dark'), a = dark ? v.d : v.l, s = root.style;
    if (root.classList.contains('paper')) return;
    s.setProperty('--main', a[0]); s.setProperty('--main-soft', a[1]); s.setProperty('--accent', a[2]); s.setProperty('--accent-soft', a[3]);
    s.setProperty('--pri', a[0]);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = a[0];
  }
  function setColor(c) { if (!P[c]) return; try { localStorage.setItem(K, c); } catch (e) {} apply(); }
  window.G3 = { palettes: P, get: get, setColor: setColor, apply: apply };
  apply();
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('storage', function (e) { if (e.key === K || e.key === 'linfamily_theme') apply(); });

  // 各科自己的「畫面顏色」鈕收掉（顏色統一在 G3 Studies 入口選）
  var st = document.createElement('style'); st.textContent = '#themeBtn,#mathTheme{display:none!important}.g3-share{width:44px;height:44px;border-radius:50%;border:0;background:transparent;color:var(--main,#4E8B7E);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.g3-share:hover{background:var(--main-soft,#DCEBE6)}.g3-share svg{width:22px;height:22px}'; document.head.appendChild(st);

  var me = document.currentScript, path = me && me.getAttribute('data-share');
  if (!path) return;
  var I_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg>';
  var I_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  function copy(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (ok, no) { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy') ? ok() : no(); } catch (e) { no(e); } a.remove(); });
  }
  function mount() {
    var host = document.querySelector('.top-r') || document.querySelector('header'); if (!host) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'g3-share icon-btn'; b.setAttribute('aria-label', '複製分享網址'); b.title = '複製分享網址'; b.setAttribute('data-no-lf-menu', ''); b.innerHTML = I_SHARE;
    b.onclick = function () {
      var url = ORIGIN + path;
      copy(url).then(function () { b.innerHTML = I_OK; setTimeout(function () { b.innerHTML = I_SHARE; }, 1200); }, function () { window.prompt('請手動複製網址', url); });
    };
    host.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
