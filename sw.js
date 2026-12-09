importScripts('./shared/offline/public-reading.v1.js', './shared/offline/offline-navigation.v2.js');
importScripts('./shared/push/push-sw.v1.js?v=2'); // 推播通知＋圖示紅點（各站共用）

installOfflineNavigation({
  title: 'LinFamily',
  version: '4-pilot',
  exclude: ['dx', 'games', 'sg-discussion'],
  publicReading: [{path:'offline/',kind:'page'}, {path:'family/temp/',kind:'page'}],
  family: true,
  assets: [
    'js/vendor/firebase-app-compat.10.8.0.js',
    'js/vendor/firebase-auth-compat.10.8.0.js',
    'js/firebase-config.js?v=1',
    'js/offline-desktop.js?v=1'
  ]
});
