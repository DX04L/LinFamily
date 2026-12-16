/*! Pinky-L canonical LF homepage link to the isolated text intake. */
(function () {
  'use strict';
  if (location.origin === 'https://linfamily.pages.dev') {
    var home = location.pathname === '/' || location.pathname === '/index.html';
    if (!home) return;
    var flag = new URLSearchParams(location.search).get('dump');
    if (flag === '1') { location.assign('/brain-dump/'); return; }
    var homeEntry = document.createElement('a');
    homeEntry.href = '/brain-dump/';
    homeEntry.textContent = 'Brain Dump';
    homeEntry.id = 'lf-native-brain-dump';
    var toolbar = document.querySelector('#lfToolbar');
    if (toolbar) toolbar.appendChild(homeEntry);
    else document.body.prepend(homeEntry);
    // Optionally add the same navigation to the already available shell; never load it here.
    var join = function () {
      // An unmounted shared library is not a dependency: never instantiate its avatar here.
      if (!document.querySelector('.cab-main')) return false;
      var bubble = window.CLCAssist && window.CLCAssist.get({key:'clc_assist'});
      if (!bubble) return false;
      bubble.add({
        id:'dump',order:2,label:'Brain Dump',
        icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Zm-7 8v1a7 7 0 1 0 14 0v-1m-7 8v3"/></svg>',
        onSelect:function () { location.assign('/brain-dump/'); }
      });
      return true;
    };
    var tries=0;
    (function waitForExistingShell(){if(join() || ++tries>=20)return;setTimeout(waitForExistingShell,200);})();
  }
})();
