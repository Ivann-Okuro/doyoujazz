// These are filled from the final site by assemblePwa, including locally hosted fonts and artwork.
const prefix = `do-you-jazz:${self.registration.scope}:`
const cacheName = prefix + 'ece6963257c7f43de8e7'
const files = [
  'assets/OFL-lobster.txt',
  'assets/OFL-manrope.txt',
  'assets/OFL-oswald.txt',
  'assets/OFL-playfairdisplay.txt',
  'assets/disc.webp',
  'assets/hide.webp',
  'assets/icon-180.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/manrope1.woff2',
  'assets/manrope3.woff2',
  'assets/mic.webp',
  'assets/nameplate.webp',
  'assets/oswald0.woff2',
  'assets/paper.webp',
  'assets/playfairdisplay0.woff2',
  'assets/print_bass.webp',
  'assets/print_candles.webp',
  'assets/print_city.webp',
  'assets/print_disco.webp',
  'assets/print_drums.webp',
  'assets/print_guitar.webp',
  'assets/print_phones.webp',
  'assets/print_piano.webp',
  'assets/print_tape.webp',
  'assets/print_toast.webp',
  'assets/print_trumpet.webp',
  'assets/print_vinyl.webp',
  'assets/print_violin.webp',
  'assets/print_winter.webp',
  'assets/satin.webp',
  'assets/sax.webp',
  'assets/score.webp',
  'assets/walnut.webp',
  'catalog.js',
  'credits.txt',
  'effects.js',
  'index.html',
  'library.js',
  'manifest.webmanifest',
  'platform.js',
  'studio.css',
  'studio.js'
]
const urls = new Set(files.map(file => new URL(file, self.registration.scope).href))
const index = new URL('index.html', self.registration.scope).href

// Limit simultaneous downloads on mobile networks. The new worker becomes
// eligible for activation only when every file has been saved. If interrupted,
// the next install can resume the same content-addressed cache.
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName)
  const saved = new Set((await cache.keys()).map(key => key.url))
  const pending = [...urls].filter(url => !saved.has(url))
  const mode = self.registration.active ? 'no-cache' : 'default'
  while (pending.length) {
    const batch = pending.splice(0, 5).map(url => new Request(url, {cache:mode}))
    await cache.addAll(batch)
    if (!self.registration.active) {
      const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true})
      for (const client of windows) {
        if (client.url.startsWith(self.registration.scope)) {
          client.postMessage({type:'jazz-progress', done:urls.size - pending.length, total:urls.size})
        }
      }
    }
  }
})()))

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
  }
  await self.clients.claim()
})()))

self.addEventListener('fetch', event => {
  const {request} = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  const url = request.mode === 'navigate' ? index : request.url
  if (!urls.has(url)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const saved = await cache.match(url)
    if (saved) return saved
    const response = await fetch(url)
    if (response.ok) await cache.put(url, response.clone())
    return response
  })())
})

self.addEventListener('message', event => {
  if (event.data !== 'check-offline') return
  event.waitUntil(caches.open(cacheName).then(async cache => {
    const saved = new Set((await cache.keys()).map(key => key.url))
    event.ports[0].postMessage([...urls].every(url => saved.has(url)))
  }))
})
