const CACHE_NAME = 'meus-livros-v5';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/styles.css',
  '/js/main.js',
  '/js/core/constants.js',
  '/js/core/state.js',
  '/js/core/utils.js',
  '/js/core/series-utils.js',
  '/js/storage/covers-db.js',
  '/js/storage/vault-local.js',
  '/js/services/firebase-auth.js',
  '/js/services/firebase-cloud.js',
  '/js/services/google-drive.js',
  '/js/services/page-importer.js',
  '/js/services/book-search.js',
  '/js/features/library-view.js',
  '/js/features/filters-taxonomy.js',
  '/js/features/series-view.js',
  '/js/features/book-form.js',
  '/js/features/book-detail.js',
  '/js/features/journal.js',
  '/js/features/stats.js',
  '/js/features/import-parsers.js',
  '/js/features/import-ui.js',
  '/js/features/export-backup.js',
  '/js/features/diagnostics.js',
  '/js/ui/modals/modals-books.js',
  '/js/ui/modals/modals-import-drive.js',
  '/js/ui/modals/modals-filters-series.js',
  '/js/ui/modals/modals-account-backup.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});
