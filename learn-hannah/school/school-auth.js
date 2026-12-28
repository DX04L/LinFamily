/* 快樂小學堂：Google 登入閘門＋權限名單＋作答統計。
   允許：Superuser、school_users 名單（active）、LF 家人（admin_users active）。LF 登入同網域共用，自動帶入。
   SchoolAuth.ready → Promise<{email,role,isSuper,isAdmin}>；SchoolAuth.signOut()；SchoolStats.log({k,ok})。 */
(function () {
  'use strict';
  var FB = { apiKey: 'AIzaSyBPcURIjgwtEVi_nTaZT569e_nwJb4IsUs', authDomain: 'linfamily-31cb6.firebaseapp.com', projectId: 'linfamily-31cb6', storageBucket: 'linfamily-31cb6.firebasestorage.app', messagingSenderId: '299667187224', appId: '1:299667187224:web:8df32264698caad761c56d' };
  var SUPERS = /*@identity superusers:lf*/['darren710404@gmail.com', 'darren.lin@twclc.org', 'henrylin710404@gmail.com']/*@end*/;
  var root = document.documentElement, V = 'https://www.gstatic.com/firebasejs/10.8.0/';
  function load(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function gate(html) {
    var g = document.getElementById('sa-gate');
    if (!g) { g = document.createElement('div'); g.id = 'sa-gate'; g.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--bg,#F6F3EC);color:var(--text,var(--tx,#1C1C1C));font:16px/1.6 "CLC Arial",Arial,"Microsoft JhengHei","PingFang TC",sans-serif;text-align:center'; document.body.appendChild(g); }
    g.innerHTML = '<div style="max-width:340px"><div style="font-size:56px">🏫</div><h1 style="font-size:24px;margin:8px 0">快樂小學堂</h1>' + html + '</div>';
  }
  var btn = 'style="min-height:48px;padding:0 24px;border:0;border-radius:14px;background:var(--main,#4E8B7E);color:#fff;font:inherit;font-weight:700;cursor:pointer"';
  var resolveReady = function (v) { window.SchoolAuth._r(v); };
  window.SA_FAIL = function () { onBody(function () { gate('<p>登入元件載入失敗，請檢查網路後重新整理。</p>'); }); };
  function onBody(f) { if (document.body) f(); else document.addEventListener('DOMContentLoaded', f); }
  var timer = setTimeout(window.SA_FAIL, 12000), denied = '';

  var have = window.firebase && firebase.auth && firebase.firestore;
  (have ? Promise.resolve() : load(V + 'firebase-app-compat.js').then(function () { return Promise.all([load(V + 'firebase-auth-compat.js'), load(V + 'firebase-firestore-compat.js')]); })).then(function () {
    if (!firebase.apps.length) firebase.initializeApp(FB);
    var auth = firebase.auth(), db = firebase.firestore();
    db.enablePersistence({ synchronizeTabs: true }).catch(function () {});
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function () {});
    window.SchoolAuth.db = db;
    // Explicit offline preparation: never authorize from Firestore's persistent cache.
    window.SchoolAuth.verifyOfflineAccess = async function () {
      var u=auth.currentUser;if(!u||!u.email||!u.emailVerified)return null;
      var decision;try { await u.getIdToken(true); decision=await check(db,u.email.toLowerCase(),true); } catch(e) {
        if(/permission-denied|unauthenticated|user-disabled|user-token-expired|invalid-user-token/.test(e?.code||''))return null;
        throw e;
      }
      if(!decision||auth.currentUser?.uid!==u.uid)return null;
      return {uid:u.uid,emailVerified:true,verifiedAt:Date.now()};
    };
    auth.onAuthStateChanged(function (u) {
      window.dispatchEvent(new CustomEvent('school-auth-change',{detail:null}));
      // School static review packs are one-UID-only; never carry them across an account switch.
      try { const scope=new URL(location.pathname.replace(/learn-hannah\/.*$/,''),location.origin);const key='clc-offline-authorized-v1:'+scope.origin+scope.pathname+':school-review';const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&(!u?.emailVerified||saved.uid!==u.uid))localStorage.removeItem(key); } catch (_) {}
      clearTimeout(timer);
      onBody(function () {
        if (!u || !u.email) {
          root.classList.add('sa-lock');
          var LK = 'linfamily_school_last', last = ''; try { last = localStorage.getItem(LK) || ''; } catch (_) {}
          var showLogin = function () {
            var g = document.getElementById('sa-gate') || (gate(''), document.getElementById('sa-gate'));
            var notice = denied ? denied.replace(/</g, '') + ' 還沒有開通使用權限。請換別的帳號登入，或聯絡管理員開通。' : ''; denied = '';
            window.SchoolLogin.show(g, { last: last, notice: notice, onGoogle: function (hint, say) {
              var pv = new firebase.auth.GoogleAuthProvider();
              if (hint) pv.setCustomParameters({ login_hint: hint }); else pv.setCustomParameters({ prompt: 'select_account' });   // 換帳號＝一定讓人選
              auth.signInWithPopup(pv).catch(function (e) {
                var c = (e && e.code) || '';
                say(/popup-closed|cancelled-popup|user-cancelled/.test(c) ? '登入視窗已關閉或逾時，請再按一次。' : /popup-blocked/.test(c) ? '瀏覽器擋住了登入視窗，請允許彈出視窗後再試。' : '登入沒有完成（' + (c || '未知原因') + '），請再按一次。');
              });
            } });
          };
          if (window.SchoolLogin) showLogin(); else load(location.pathname.replace(/learn-hannah\/.*$/, 'learn-hannah/') + 'school/school-login.js?v=3').then(showLogin).catch(function () { gate('<p>請用 Google 帳號登入</p><button id="sa-in" ' + btn + '>用 Google 登入</button>'); document.getElementById('sa-in').onclick = function () { var pv = new firebase.auth.GoogleAuthProvider(); pv.setCustomParameters({ prompt: 'select_account' }); auth.signInWithPopup(pv); }; });
          return;
        }
        var email = u.email.toLowerCase();
        check(db, email).then(function (r) {
          if(!auth.currentUser || auth.currentUser.uid!==u.uid)return;
          if (!r) {
            root.classList.add('sa-lock');
            denied = email; auth.signOut();   // 沒開通：馬上登出，回到登入頁顯示說明；下次一樣會出現帳號清單
            return;
          }
          try { localStorage.setItem('linfamily_school_last', email); } catch (_) {}
          var g = document.getElementById('sa-gate'); if (g) g.remove();
          root.classList.remove('sa-lock');
          r.email = email; r.name = u.displayName || '';
          window.SchoolAuth.user = r; resolveReady(r);
          window.dispatchEvent(new CustomEvent('school-auth-change',{detail:Object.assign({},r,{isAdmin:r.isAdmin===true && (!r.isSuper || u.emailVerified===true)})}));
          backup(db, email);
        });
      });
    });
  }).catch(window.SA_FAIL);

  function check(db, email, serverOnly) {
    if (SUPERS.indexOf(email) >= 0) return Promise.resolve({ role: 'admin', isSuper: true, isAdmin: true });
    var read=function(ref){return serverOnly?ref.get({source:'server'}):ref.get()};
    var result=read(db.collection('school_users').doc(email)).then(function (d) {
      if (d.exists && d.data().active !== false) { var role = d.data().role || 'student'; return { role: role, isAdmin: role === 'admin' }; }
      return read(db.collection('admin_users').doc(email)).then(function (m) { return m.exists && m.data().active !== false ? { role: 'student', lf: true, isAdmin: false } : null; });
    });
    return serverOnly?result:result.catch(function () { return null; });
  }
  // 第一次登入（之後每天一次）把本機學習進度備份上雲端；不改本機資料
  function backup(db, email) {
    try {
      var k = 'linfamily_school_backup_' + email, today = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem(k) === today) return;
      var data = {}, size = 0;
      for (var i = 0; i < localStorage.length; i++) { var key = localStorage.key(i); if (/^linfamily_(learn|math)/.test(key)) { var v = localStorage.getItem(key); size += v.length; data[key] = v; } }
      if (!size || size > 800000) return;
      db.collection('school_backup').doc(email).set({ data: data, at: firebase.firestore.FieldValue.serverTimestamp() }).then(function () { localStorage.setItem(k, today); }).catch(function () {});
    } catch (_) {}
  }

  // ---- 作答統計：每個帳號每個題型的答對／答錯次數（彙總，不存逐題明細，省讀取量）----
  var pend = {}, n = 0, timerF = null;
  function sub() { var p = location.pathname; return /\/chinese\//.test(p) ? 'chinese' : /\/math\//.test(p) ? 'math' : 'other'; }
  function lesson() { var m = location.pathname.match(/learn-hannah\/(?:math|chinese\/3gd)\/?([^\/]*)/); var h = (location.hash.match(/#\/(?:u\/)?((?:b-)?l\d+|[a-z]\d+)/i) || [])[1]; return (m && m[1] && m[1] !== 'index.html' ? m[1].replace(/\.html$/, '') : '') || h || 'home'; }
  function flush() {
    clearTimeout(timerF); timerF = null;
    var keys = Object.keys(pend); if (!keys.length || !window.SchoolAuth.user) return;
    var db = window.SchoolAuth.db, F = firebase.firestore.FieldValue, patterns = {};
    keys.forEach(function (k) { patterns[k] = { r: F.increment(pend[k].r), w: F.increment(pend[k].w), t: F.serverTimestamp() }; });
    pend = {}; n = 0;
    db.collection('school_stats').doc(window.SchoolAuth.user.email).set({ patterns: patterns, updatedAt: F.serverTimestamp() }, { merge: true }).catch(function () {});
  }
  window.SchoolStats = { log: function (o) {
    try {
      if (!o || !o.k) return;
      var key = (sub() + '__' + lesson() + '__' + String(o.k)).replace(/[^\w一-鿿-]/g, '_').slice(0, 120);
      var e = pend[key] || (pend[key] = { r: 0, w: 0 }); o.ok ? e.r++ : e.w++; n++;
      if (n >= 15) flush(); else if (!timerF) timerF = setTimeout(flush, 20000);
    } catch (_) {}
  }, flush: flush };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
})();
