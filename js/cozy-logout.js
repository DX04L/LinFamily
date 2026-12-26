// Signing out of LF signs out every App under it (Core AI 06-auth.md). Cozy Reader is on another
// domain, so its sign-out page is loaded in a hidden frame (OIDC front-channel logout). This runs
// when LF's home page loads, because signing out anywhere in LF reloads or returns to it.
(() => {
  'use strict';
  const COZY = 'https://cozy-reader.darren710404.workers.dev';
  const ENTERED = 'lf_cozy_entered';
  let entered, logout;
  try {
    entered = Number(localStorage.getItem(ENTERED));
    logout = JSON.parse(localStorage.getItem('clc_logout')); // written by vault.v1.js
  } catch (_) { return; }
  if (!entered || !logout || logout.entry !== 'lf' || !(logout.t > entered)) return;
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.title = 'Cozy Reader';
  frame.src = COZY + '/clc-logout';
  // Without an answer the mark stays, and the next load of this page tries again.
  addEventListener('message', (event) => {
    if (event.origin !== COZY || event.source !== frame.contentWindow || event.data !== 'cozy-signed-out') return;
    // Entered again meanwhile: that login has its own mark.
    if (Number(localStorage.getItem(ENTERED)) === entered) localStorage.removeItem(ENTERED);
    frame.remove();
  });
  document.body.append(frame);
})();
