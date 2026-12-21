// These are filled from the final site by assemblePwa, including locally hosted fonts and artwork.
const prefix = `do-you-jazz:${self.registration.scope}:`
const cacheName = prefix + 'f37b4ee439587f0f2374'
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

self.addEventListener('install', event => {
  // Keep the last working version active until a complete replacement is ready
  // and all windows using the old code have closed.
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...urls].map(url => new Request(url, {cache: 'reload'})))))
})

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
