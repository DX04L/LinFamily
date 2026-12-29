// Hands this LF login to Renee (news admin), which decides on its own server whether to accept it.
// Same pattern as js/cozy-enter.js (Core AI 06-auth.md): posted as a form so the token never appears in
// an address or in the browser history. LF keeps nothing and needs no secret for this.
(() => {
  'use strict';
  const RENEE = 'https://renee.darren710404.workers.dev';
  const asked = new URLSearchParams(location.search).get('return') || '';
  const ret = /^\/(?!\/)[\w\-./?=&%]*$/.test(asked) ? asked : '/news-intelligence-engine/admin/';
  const status = document.querySelector('[role=status]');
  const button = document.getElementById('signin');
  const enter = async (user) => {
    const token = await user.getIdToken(true); // Renee accepts only a token issued a moment ago, once
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = RENEE + '/api/auth/lf';
    for (const [name, value] of Object.entries({ token, return: ret })) {
      const field = document.createElement('input');
      field.type = 'hidden';
      field.name = name;
      field.value = value;
      form.append(field);
    }
    document.body.append(form);
    form.submit();
  };
  const auth = firebase.initializeApp(lfFirebaseConfig).auth();
  const stop = auth.onAuthStateChanged((user) => {
    stop();
    if (user) return enter(user).catch(() => location.replace(RENEE + '/auth/?entry=refused'));
    // Not signed in to LF here: sign in with Google (Firebase popup, LF-000001), then hand it over.
    status.textContent = '請先用 Google 帳號登入 LF。';
    button.hidden = false;
    button.onclick = async () => {
      button.disabled = true;
      try {
        const result = await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
        status.textContent = '正在打開…';
        await enter(result.user);
      } catch (_) {
        button.disabled = false;
        status.textContent = '沒有完成登入，請再試一次。';
      }
    };
  });
})();
