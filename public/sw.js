/*
 Offline-first Service Worker for Week Calendar.
 Pre-caches all core local assets on install and serves stale-while-revalidate
 so the app opens instantaneously with zero internet connection.
*/
var CACHE_NAME = 'week-calendar-v48';
var CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './rhythm-detail.css',
  './icon.svg',
  './manifest.webmanifest',
  './js/i18n.js',
  './js/icons.js',
  './js/dates.js',
  './js/lunar.js',
  './js/colors.js',
  './js/state.js',
  './js/gestures.js',
  './js/sheet.js',
  './js/week-sheet.js',
  './js/settings-sheet.js',
  './js/walkthrough.js',
  './js/moon-texture.js',
  './js/rhythm-detail.js',
  './js/app.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(CORE_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then(function (cached) {
      var networkFetch = fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var clone = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, clone); });
        }
        return res;
      }).catch(function () {
        return cached;
      });
      return cached || networkFetch;
    })
  );
});
