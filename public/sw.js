// Keeps the app working in gyms with no signal: network first for pages, saved copy first for everything else.
const CACHE = 'huehold-1'
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/wall.jpg', '/icon.svg']))) })
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  const fresh = () => fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)) } return r })
  e.respondWith(url.pathname.startsWith('/assets/')
    ? caches.match(e.request, { ignoreVary: true }).then((hit) => hit ?? fresh())
    : fresh().catch(() => caches.match(e.request, { ignoreSearch: true, ignoreVary: true })))
})
