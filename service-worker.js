const CACHE_NAME = 'gran-tour-2026-v1';

// Archivos a cachear para uso offline
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  'https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;700&family=Nunito:wght@300;400;600&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/docx/8.5.0/docx.umd.min.js'
];

// ── Instalación: cachear todos los assets ──
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Cachear assets locales obligatoriamente
      return cache.addAll(['./', './index.html', './manifest.json'])
        .then(() => {
          // Intentar cachear externos (pueden fallar si no hay red)
          return Promise.allSettled(
            ['https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;700&family=Nunito:wght@300;400;600&display=swap']
              .map(url => cache.add(url).catch(() => {}))
          );
        });
    }).then(() => self.skipWaiting())
  );
});

// ── Activación: limpiar caches viejos ──
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME)
            .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: cache-first para assets, network-first para API ──
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Siempre red para APIs de tasas de cambio
  if (url.hostname.includes('open.er-api.com')) {
    event.respondWith(
      fetch(event.request).catch(() => new Response('{}', { headers: { 'Content-Type': 'application/json' } }))
    );
    return;
  }

  // Cache-first para todo lo demás
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        // Guardar en cache si es una respuesta válida
        if (response && response.status === 200 && response.type !== 'opaque') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => {
        // Offline fallback para navegación
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
      });
    })
  );
});
