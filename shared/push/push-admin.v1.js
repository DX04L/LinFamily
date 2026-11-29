/* 各站共用：後台「推播通知」分類（搭配 shared/admin/admin.v1.js）
   用法：categories: [...CLCPushAdmin.categories({ site: 'lf', db, superusers, seed: [{ key, name, title, body, url }] })]
   ・推播事件：一列＝一種可推播的事件（開關、發給誰、預設開啟、通知文字）。程式裡用 CLCPush.notify('事件代號') 觸發。
   ・推播金鑰：在瀏覽器產生 VAPID 金鑰；公鑰存 Firestore，私鑰只顯示一次，請貼到 Cloudflare 機密變數 VAPID_PRIVATE_KEY。 */
(function () {
  'use strict';
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var b64u = function (u) { var s = ''; new Uint8Array(u).forEach(function (c) { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  var AUD = [{ value: 'test', label: '測試名單' }, { value: 'all', label: '所有登入的人' }];

  function categories(o) {
    var col = function () { return o.db.collection('push_events'); }, cfg = function () { return o.db.collection('push_config').doc(o.site); };
    var now = function () { return firebase.firestore.FieldValue.serverTimestamp(); };
    var emails = function (s) { return String(s || '').split(/[\s,，、]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean); };
    async function seed() { // 預設事件：還沒有就建立（打開「推播事件」或「推播金鑰」任一個都會做）
      var s = await col().where('site', '==', o.site).get(), have = s.docs.map(function (d) { return d.data().key; });
      var add = (o.seed || []).filter(function (e) { return have.indexOf(e.key) < 0; });
      for (var i = 0; i < add.length; i++) await col().doc(o.site + '.' + add[i].key).set(Object.assign({ site: o.site, enabled: true, audience: 'test', testEmails: o.superusers || [], defaultOn: true, url: './' }, add[i], { updatedAt: now() }));
      return add.length ? col().where('site', '==', o.site).get() : s;
    }
    return [{
      id: 'push', icon: '🔔', title: '推播事件', type: 'list', itemName: '推播事件',
      desc: '一列＝一種會發通知的事件。關掉就不發；「發給誰」選測試名單時只發給名單裡的人。每個人也可以在「🔔 通知與紅點」關掉自己不想收的項目。',
      schema: [
        { key: 'key', label: '事件代號（英文小寫，程式用）', type: 'text', required: true, placeholder: 'chat_new' },
        { key: 'name', label: '名稱（使用者看到的）', type: 'text', required: true, placeholder: '留言板新訊息' },
        { key: 'enabled', label: '開啟', type: 'switch' },
        { key: 'audience', label: '發給誰', type: 'select', options: AUD },
        { key: 'testEmails', label: '測試名單（Email，一行一個）', type: 'textarea' },
        { key: 'defaultOn', label: '沒設定過的人預設收到', type: 'switch' },
        { key: 'title', label: '通知標題（{name}＝發送者）', type: 'text', placeholder: '{name}' },
        { key: 'body', label: '通知內容（{text}＝內容）', type: 'text', placeholder: '{text}' },
        { key: 'url', label: '點通知打開的頁面（相對路徑）', type: 'text', placeholder: './' }
      ],
      toggleKey: 'enabled',
      rowTitle: function (it) { return it.name || it.key; },
      rowSub: function (it) { return it.key + '｜' + (it.audience === 'all' ? '所有人' : '測試名單 ' + emails(it.testEmails).length + ' 人'); },
      async load() {
        var s = await seed();
        return s.docs.map(function (d) { var x = d.data(); return Object.assign({}, x, { id: d.id, testEmails: (x.testEmails || []).join('\n') }); });
      },
      async save(it) {
        var p = Object.assign({}, it); delete p.id;
        if ('testEmails' in p) p.testEmails = emails(p.testEmails);
        if (it.id) return col().doc(it.id).set(Object.assign(p, { updatedAt: now() }), { merge: true });
        if (!/^[a-z0-9_]{1,40}$/.test(p.key || '')) throw new Error('事件代號只能用英文小寫、數字、底線');
        return col().doc(o.site + '.' + p.key).set(Object.assign({ enabled: false, audience: 'test', defaultOn: true }, p, { site: o.site, updatedAt: now() }));
      },
      remove: function (id) { return col().doc(id).delete(); }
    }, {
      id: 'pushkey', icon: '🔑', title: '推播金鑰', type: 'custom',
      desc: '推播要一組 VAPID 金鑰。重新產生後，所有裝置要在下次打開 App 時自動重新訂閱，舊的會失效。',
      async load() { await seed(); var d = await cfg().get(); return d.exists ? d.data() : {}; },
      render: function (el, ui, data) {
        var pub = (data && data.vapidPublicKey) || '';
        el.innerHTML = '<p>' + (pub ? '已設定公鑰：<code style="word-break:break-all">' + esc(pub.slice(0, 24)) + '…</code>' : '還沒有金鑰。') + '</p>' +
          '<p><button type="button" class="lfa-btn lfa-btn-primary" data-k="gen">' + (pub ? '重新產生金鑰' : '產生金鑰') + '</button></p><div data-k="out"></div>';
        el.querySelector('[data-k="gen"]').onclick = function () {
          var go = async function () {
            var k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
            var raw = await crypto.subtle.exportKey('raw', k.publicKey), jwk = await crypto.subtle.exportKey('jwk', k.privateKey);
            await cfg().set({ vapidPublicKey: b64u(raw), updatedAt: now() }, { merge: true });
            el.querySelector('[data-k="out"]').innerHTML = '<p><b>私鑰只顯示這一次</b>，請馬上複製，貼到 Cloudflare Pages（linfamily）→ 設定 → 變數和機密 → 新增 <code>VAPID_PRIVATE_KEY</code>（類型選「機密」），儲存後重新部署。不要貼到聊天或其他地方。</p>' +
              '<textarea class="lfa-textarea" readonly style="font-family:monospace">' + esc(jwk.d) + '</textarea><p><button type="button" class="lfa-btn lfa-btn-secondary" data-k="copy">複製私鑰</button></p>';
            el.querySelector('[data-k="copy"]').onclick = function () { navigator.clipboard.writeText(jwk.d).then(function () { ui.toast('已複製'); }); };
            ui.toast('公鑰已儲存');
          };
          if (!pub) return go().catch(function (e) { ui.toast(e.message || '失敗', true); });
          ui.confirm({ title: '重新產生金鑰？', message: '舊金鑰會失效，也要到 Cloudflare 換新的私鑰。', ok: '重新產生', onOk: function () { go().catch(function (e) { ui.toast(e.message || '失敗', true); }); } });
        };
      }
    }];
  }
  window.CLCPushAdmin = { categories: categories };
})();
