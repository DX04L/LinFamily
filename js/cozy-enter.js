// Hands this LF login to Cozy Reader, which decides on its own server whether to accept it.
// Posted as a form so the token never appears in an address or in the browser history.
(() => {
  'use strict';
  const COZY = 'https://cozy-reader.darren710404.workers.dev';
  const open = (entry) => location.replace(COZY + '/auth?entry=' + entry);
  // Cozy Reader goes on with this verse, so the two pages look like one wait.
  const verses = window.clcVerseWait ? window.clcVerseWait.count : 0;
  const verse = Math.floor(Math.random() * verses);
  if (verses) window.clcVerseWait({ index: verse, delay: 0 });
  const enter = async (user) => {
    if (!user) return open('absent');
    // Cozy Reader accepts only a token issued a moment ago, and each one only once.
    const token = await user.getIdToken(true);
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = COZY + '/api/cozy/entry';
    for (const [name, value] of Object.entries({ token, ...(verses && { verse }) })) {
      const field = document.createElement('input');
      field.type = 'hidden';
      field.name = name;
      field.value = value;
      form.append(field);
    }
    document.body.append(form);
    // Read by js/cozy-logout.js. Kept only in this browser.
    try { localStorage.setItem('lf_cozy_entered', String(Date.now())); } catch (_) {}
    form.submit();
  };
  const auth = firebase.initializeApp(lfFirebaseConfig).auth();
  const stop = auth.onAuthStateChanged((user) => {
    stop();
    // Could not be read just now, which is not the same as signed out.
    enter(user).catch(() => open('refused'));
  });
})();
