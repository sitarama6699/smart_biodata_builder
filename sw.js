const CACHE_NAME = 'sbb-cache-v7';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './firebase.js',
  './default_avatar.png',
  './company.html',
  './dashboard.html',
  './login.html',
  './marriage.html',
  './payment.html',
  './pdf.html',
  './manifest.json',
  './about.html',
  './howto.html',
  './cv.html',
  './lesson-plan.html',
  './report-card.html',
  './school-notice.html',
  './fee-receipt.html',
  './transfer-certificate.html'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.map(key => {
      if (key !== CACHE_NAME) return caches.delete(key);
      return null;
    })))
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request).then(cached => cached || caches.match('./index.html')))
  );
});