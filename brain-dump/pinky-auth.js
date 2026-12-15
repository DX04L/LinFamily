/*! Standalone LinFamily Firebase initialization; no duplicate account or DX auth. */
(function () {
 const fb=window.firebase, config=typeof lfFirebaseConfig==='undefined'?null:lfFirebaseConfig;
 if(!fb||!config||config.projectId!=='linfamily-31cb6')return;
 if(!fb.apps.length)fb.initializeApp(config);
})();
