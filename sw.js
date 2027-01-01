// Public cache namespace remains 5-integration; program assets follow release version.
importScripts('./shared/offline/public-reading.v1.js', './shared/offline/offline-navigation.v2.js?v=site-home-20261213');
importScripts('./shared/push/push-sw.v1.js?v=2'); // 推播通知＋圖示紅點（各站共用）

installOfflineNavigation({
  title: 'LinFamily',
  version: '11-desk-sync-v1',
  exclude: ['dx', 'games', 'sg-discussion'],
  mountedReading: [{"path":"dx/","label":"離線閱讀｜DX Desktop"},{"path":"dx/ya/","label":"離線閱讀｜YA Portal"},{"path":"dx/sr/","label":"離線閱讀｜SR Portal"},{"path":"dx/hymn/","label":"離線閱讀｜Hymn System"}],
  publicReading: [{path:'offline/',kind:'page',label:'離線閱讀說明'}, {path:'temp/2026christmas-hannah/',kind:'page',label:'聖誕朗讀（文字）'}, {path:'QT/offline/',kind:'page',label:'每日靈修（公開離線）'}, {path:'ebooks/kids-proverbs/',kind:'page',label:'兒童箴言電子書'}, {path:'learn-hannah/offline/',kind:'page',label:'快樂小學堂離線複習入口'}],
  family: true,
  assets: [
    'js/vendor/firebase-app-compat.10.8.0.js',
    'js/vendor/firebase-auth-compat.10.8.0.js',
    'js/firebase-config.js?v=1',
    'js/offline-desktop-policy.js?v=1',
    'js/offline-desktop.js?v=3',
    'js/vendor/firebase-firestore-compat.10.8.0.js',
    'js/desk-merge.js?v=1',
    'js/desk-sync.js?v=1'
  ]
});
