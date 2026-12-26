// Hands this LF login to Cozy Reader, which decides on its own server whether to accept it.
// Posted as a form so the token never appears in an address or in the browser history.
(() => {
  'use strict';
  const COZY = 'https://cozy-reader.darren710404.workers.dev';
  const openSignedOut = () => location.replace(COZY + '/auth?entry=absent');
  const enter = async (user) => {
    if (!user) return openSignedOut();
    // Cozy Reader accepts only a token issued a moment ago, and each one only once.
    const token = await user.getIdToken(true);
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = COZY + '/api/cozy/entry';
    const field = document.createElement('input');
    field.type = 'hidden';
    field.name = 'token';
    field.value = token;
    form.append(field);
    document.body.append(form);
    form.submit();
  };
  const auth = firebase.initializeApp(lfFirebaseConfig).auth();
  const stop = auth.onAuthStateChanged((user) => {
    stop();
    enter(user).catch(openSignedOut);
  });
})();
