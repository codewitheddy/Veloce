/**
 * Self-Destructing / Cache-Clearing Service Worker
 * 
 * Automatically unregisters any stale, legacy, or corrupted service workers
 * and deletes old browser caches to prevent TypeError: Failed to convert value to 'Response'
 * and navigation network errors.
 */

self.addEventListener('install', (event) => {
  // Activate immediately without waiting for existing clients to close
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    // 1. Delete all cached responses in CacheStorage
    caches.keys().then((keys) => {
      return Promise.all(keys.map((key) => caches.delete(key)));
    }).then(() => {
      // 2. Unregister this service worker registration
      return self.registration.unregister();
    }).then(() => {
      // 3. Take control of all open client tabs and reload
      return self.clients.claim();
    })
  );
});

// Pass-through fetch handler that guarantees a valid Response object is ALWAYS returned
self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request).catch((err) => {
      console.warn('[SW Pass-through] Network fetch failed, falling back gracefully:', err);
      // Return valid Response so the browser never throws "Failed to convert value to 'Response'"
      return new Response(null, {
        status: 503,
        statusText: 'Service Unavailable',
      });
    })
  );
});
