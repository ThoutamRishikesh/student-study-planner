// Service Worker for Student Study Planner - Enables offline support
// This file handles caching and offline functionality

const CACHE_NAME = 'studentplanner-v1';
const urlsToCache = [
    './',
    './index.html',
    './login.html',
    './dashboard.html',
    './features.html',
    './styles.css',
    './script.js',
    './dashboard.js',
    './manifest.json',
    'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">📚</text></svg>'
];

// Install Service Worker
self.addEventListener('install', (event) => {
    console.log('📥 Installing Service Worker...');

    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('✓ Cache opened');
                return cache.addAll(urlsToCache);
            })
            .catch((error) => {
                console.log('⚠ Cache installation failed:', error);
            })
    );

    self.skipWaiting();
});

// Activate Service Worker
self.addEventListener('activate', (event) => {
    console.log('🚀 Activating Service Worker...');

    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('🗑️  Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );

    self.clients.claim();
});

// Fetch event - Network first, fallback to cache
self.addEventListener('fetch', (event) => {
    // Don't cache API calls or non-GET requests
    if (event.request.method !== 'GET') {
        return;
    }

    event.respondWith(
        fetch(event.request)
            .then((response) => {
                // Don't cache non-200 responses
                if (!response || response.status !== 200) {
                    return response;
                }

                // Clone the response
                const responseToCache = response.clone();
                caches.open(CACHE_NAME)
                    .then((cache) => {
                        cache.put(event.request, responseToCache);
                    });

                return response;
            })
            .catch(() => {
                // Network failed, try cache
                return caches.match(event.request)
                    .then((response) => {
                        if (response) {
                            console.log('📦 Serving from cache:', event.request.url);
                            return response;
                        }

                        // No cache, return offline page
                        console.log('📡 Offline - no cache for:', event.request.url);
                        return new Response('Offline - Content not available', {
                            status: 503,
                            statusText: 'Service Unavailable',
                            headers: new Headers({
                                'Content-Type': 'text/plain'
                            })
                        });
                    });
            })
    );
});

// Handle messages from clients
self.addEventListener('message', (event) => {
    console.log('💬 Message from client:', event.data);

    if (event.data.action === 'clearCache') {
        caches.delete(CACHE_NAME).then(() => {
            event.ports[0].postMessage({ success: true });
        });
    }

    if (event.data.action === 'getCacheSize') {
        caches.open(CACHE_NAME).then((cache) => {
            cache.keys().then((keys) => {
                event.ports[0].postMessage({ count: keys.length });
            });
        });
    }
});

console.log('✓ Service Worker loaded successfully');
