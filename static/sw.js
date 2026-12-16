/* BizOne service worker.
   Strategy:
   - Navigations: network-first, falling back to the cached page, then the
     offline page.
   - Static assets (/_app/immutable, icons, logo, fonts): cache-first with
     background revalidation (stale-while-revalidate).
   - API calls: network only (never cached — data must stay fresh/private). */
const CACHE = 'bizone-v1';
const CORE = ['/', '/logo.svg', '/manifest.webmanifest', '/offline.html', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(CORE))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
			)
			.then(() => self.clients.claim())
	);
});

function isStaticAsset(url) {
	return (
		url.pathname.startsWith('/_app/immutable/') ||
		url.pathname.startsWith('/icons/') ||
		url.pathname === '/logo.svg' ||
		url.pathname === '/manifest.webmanifest' ||
		url.hostname === 'fonts.gstatic.com'
	);
}

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);

	// API + auth: always network, never cache.
	if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;

	if (request.mode === 'navigate') {
		event.respondWith(
			fetch(request)
				.then((res) => {
					const copy = res.clone();
					caches.open(CACHE).then((cache) => cache.put(url.pathname, copy));
					return res;
				})
				.catch(async () => {
					const cached = await caches.match(url.pathname);
					return cached || caches.match('/offline.html');
				})
		);
		return;
	}

	if (isStaticAsset(url)) {
		event.respondWith(
			caches.match(request).then((cached) => {
				const network = fetch(request)
					.then((res) => {
						if (res.ok) {
							const copy = res.clone();
							caches.open(CACHE).then((cache) => cache.put(request, copy));
						}
						return res;
					})
					.catch(() => cached);
				return cached || network;
			})
		);
	}
});
