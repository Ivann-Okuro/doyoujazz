// These are filled from the final site by assemblePwa, including locally hosted fonts and artwork.
const prefix = `do-you-jazz:${self.registration.scope}:`
const release = {revision:'b7269ba29e421afb47d4',version:'0.0.9-alfa'}
const cacheName = prefix + release.revision
const files = {
  'assets/OFL-lobster.txt': '73e006e6fc23df5f07e0976d78d49c94aece9ce90cdb2522279a6d79eaa7bbd3',
  'assets/OFL-manrope.txt': 'd6a309fcfb963d329a93baf9df66fa5f3c23a4be2b5f67edf24d6cafecde12ac',
  'assets/OFL-oswald.txt': '0b2472b17e950b9967818f169f2618b091c0c259d250d2dd8208961c7f5700e1',
  'assets/OFL-playfairdisplay.txt': '0bb2b43ffd21233963b5d0c0eb6f1abffa776ec53c56131b5818708f2730ffd6',
  'assets/disc.webp': '2032552f6fab085c9f26bdbac2e4089c89250f31225d3a48b30030954fec5a01',
  'assets/hide.webp': 'f6b9556f6d4985bf4fad8acc57ff5b0488f8bcd39b46870869983b1caafd5fe6',
  'assets/icon-180.png': 'a70d075051e093ef1495bff2883944db73a8f57cd24e15f57cda1eb0c3dbaa7c',
  'assets/icon-192.png': '001c074045353f33bd14863026949b6faf59bfdf0998b6c7ad62affe49b1f36c',
  'assets/icon-512.png': '534d1ef1c31047811b5d64199b34f82d9d6fd044cdcd17967b3508736ead2142',
  'assets/manrope1.woff2': '475190ac1d7bc0bb07fbf4e22a885ef24de0b00eb002c7a74c293298dbf9c166',
  'assets/manrope3.woff2': 'd3484fc63c69c1c15759c122c749a46ea41a36e46a6bea9e3dd5527888b19ab6',
  'assets/mic.webp': '5bb0b758ff70f616d9cf8d0e173c6a8ad585afbb6a8ddd434eea2b6a93b28b70',
  'assets/nameplate.webp': '6e8d7a876bc3be116b564e9a5e46b3e2c57fc5e5de45456659aa59823a2497d9',
  'assets/oswald0.woff2': '17b5c8383b39ec100364ab82bdc5d2fd11fb3bd34c1949ff756cf731e14bb9d2',
  'assets/paper.webp': '2f7a42f3c21edac8b51116375801614c52599666f7ebcddca32ac5f17143c809',
  'assets/playfairdisplay0.woff2': 'd641f177791a653b9bd465efe2fd5d7408c7fc646f4553696a290328da088da8',
  'assets/print_bass.webp': 'ef9e173423fd914017720be5a173570ac9a109ea41541baffb5d593851bd123e',
  'assets/print_candles.webp': '86a3924283ad9dce426c0184b98e45ada95488dc994e01f09a203d05c9058925',
  'assets/print_city.webp': '69ba59cca81650ff374a1c52b1bf9c971db8669eeca764a82582e6d2c79cdb21',
  'assets/print_disco.webp': '174a5003bcd6fa1955c246635ce964c9039a694dbf1585b467bb57c9a2a3aac3',
  'assets/print_drums.webp': '35be1d84f3e1f0a04c1f561a364d5b416a523fc12c2d8a0adae2900066622c74',
  'assets/print_guitar.webp': 'e1d5e18e04c80d9982a8ed66260e9869596634b9ba7627612fb0b45a34b5f8f9',
  'assets/print_phones.webp': 'b7bf08d72df1df721f88f1aa9169e3cddd90d4d752d445d672f8be4d8a47d00a',
  'assets/print_piano.webp': '639a9722eba358bf6d06a3bf636ffc87474514b40470b2d5678b579dea78c795',
  'assets/print_tape.webp': '523b885429155ce5e18919c9397f0a9beeedb18e847353e50e3da62a5b51d512',
  'assets/print_toast.webp': '0419e7f80f967d92daeafdd1c7efe02f0e5513aa05e97fe03d2dc26fad50e1a4',
  'assets/print_trumpet.webp': 'a17d1e00f09780ce19e8eb05f7c1e870e5b7abaac88a5c06e1f1bc736cb775a7',
  'assets/print_vinyl.webp': '83b1385df6ce7e54184cc08cde2bd7ac88ac4d43908e68b87323bdc44f448e8a',
  'assets/print_violin.webp': '49e2f5844520ee1df380c4c16cba82cc1ae2dbdb1b23f6dea1af331c11bf8fa4',
  'assets/print_winter.webp': '8e1d45ff26055acf664f1103f6c1bfd7aedb4456055e675450b6c3acf9908495',
  'assets/satin.webp': '9f24f69905e557a2904f5d95e1830e9ed516cebf954a3b0cc4cbf9348445ecd0',
  'assets/sax.webp': '359e79e7b81312e50a60179194fc6880beb6f4cfbf98267eee21f3a661370655',
  'assets/score.webp': '8b4c974eeff5a4c354c5b3c1852be862916f3654934195d53ef9c5ce3686b5ca',
  'assets/soundcheck-bossa.mp3': '7a8d54b25a7efcc5e222cb17c6e37f05674f0ed27ef89479c44fa9c68c9893e7',
  'assets/soundcheck-waltz.mp3': '651d7db7a7a437af0f0088e9d117bd62fe2da48618cc5ae026ad7ce2b3f383e6',
  'assets/soundcheck.mp3': '34e53d118b11da99815d563fb200a2e688db7560f915e53383357c7b9356d521',
  'assets/upright-61.wav': '2bbaa6ae8ace96b06d8a19521d859683375bd5d2193603aad20749d135bb3ba9',
  'assets/upright-65.wav': '3198a666a1b7290780bb2ac77f9c879b296c43eedee2feb64ac87c6744786b25',
  'assets/upright-69.wav': '15bcce675fc07dd80780dcd46ae2dc2d1ebc304feae7593ae85c786a1f0b4a5e',
  'assets/walnut.webp': 'fb4990aa282641e5021bc4cd05a5cae21f4ea59add26b50761b3863700cae447',
  'club-image.js': '6424b166cd0bbde46771f59d290ace342ad9d7c0aff1fe08ea2fc5aa9ca27c42',
  'club.css': '640352cc5e91e372c431831bcf20d118c19de6df2bb995dc6212b5a61fcf8537',
  'club.js': 'be5840395bb2fb64f3b63bdc31d140dff432715da8b0208f49fad113f91ba317',
  'credits.txt': '041715419bbcdf8b0b1bbf2b1a3187a3fa801b79335a0f82a225130d653a597e',
  'edits.js': 'c621f53bfce5418b6bc552f9480bc4030d68f62276d6a5b72a6beabfd1222d17',
  'effects.js': 'b3f735137c6fc88f865887438c568019baf653b31de186ecc6b730a04be68825',
  'index.html': '4b4aa77566da28b44f65dbe2141326ba8d43b33c585600ff97bf92d237a1648d',
  'lab.js': '523589c123519d109159eb7b18e95c4fa8c3e968f4ef6887d69fbca4f2f10d0d',
  'library.js': 'd4b94dcbe4441d06990738dff7d6643db8191e88c500a5905e56d88accb45d95',
  'manifest.webmanifest': 'bff87824f6dc77dfb7c8d59640cc5a278ed80de8e290a4f505cbd94ac855d9cf',
  'membership.js': '2376014d8e80ed56e5625418befd40e4a43485e2cf2418796141df81790f3a33',
  'platform.js': '3c2d1bdd23adf877d4cc5b461526d237cde6450624fdd7a26666b5cc1dc52144',
  'program.js': '41ea2608649c79c40eb8bbf29f7b6629bf8695897c4e4a7d97d63a3d3ebede70',
  'reviews.js': '4506c24e7224bec739ca18d28b40071626672b3529a70af2630ea5298414cf40',
  'session.js': '5f57e1e9860f649259e595a9deeb3bfff286b8d6d7289406548aa7b932e5e235',
  'studio.css': 'df316fddf612789be023570f112d25623cdf54a81e1da050d200a8489a8c7f2f',
  'studio.js': '760b720077d6d6b7f1d93b1d516a5bdfbc3cb29fa3eb3b3c6c627837112fdac2',
  'upright.js': '4e7290f2b2460ad5050c4d42ebd3fdc8abaf8da164e948bdf4e47a66b0ca3542'
}
const urls = new Map(Object.entries(files).map(([path,sha]) => [new URL(path, self.registration.scope).href,sha]))
const index = new URL('index.html', self.registration.scope).href

// Only complete, matching bytes enter this revision. Reuse unchanged artwork
// even on the first upgrade from 0.0.4, whose cache had no digest manifest.
async function matches(response, sha) {
  if (!response?.ok || response.status !== 200) return false
  const bytes = await response.clone().arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, b => b.toString(16).padStart(2,'0')).join('') === sha
}
async function retrieve(url, previous) {
  const sha = urls.get(url)
  for (const source of previous) {
    const saved = await source.match(url)
    if (await matches(saved, sha)) return saved
  }
  try {
    const response = await fetch(url, {cache:previous.length ? 'reload' : 'default'})
    if (await matches(response, sha)) return response
  } catch { /* Give a transient network failure one retry. */ }
  // A CDN may still serve the previous bytes even on a browser cache reload.
  const retry = await fetch(`${url}?rev=${sha}`, {cache:'no-store'})
  if (await matches(retry, sha)) return retry
  throw new Error('Incomplete release')
}
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName)
  const previous = await Promise.all((await caches.keys()).filter(k => k.startsWith(prefix) && k !== cacheName)
    .map(k => caches.open(k)))
  const saved = new Set((await cache.keys()).map(key => key.url))
  const pending = [...urls.keys()].filter(url => !saved.has(url))
  let done = urls.size - pending.length
  async function download() {
    while (pending.length) {
      const url = pending.shift()
      await cache.put(url, await retrieve(url, previous))
      done++
      if (self.registration.active || done % 5 && done !== urls.size) continue
      const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true})
      for (const client of windows) {
        if (client.url.startsWith(self.registration.scope)) {
          client.postMessage({type:'jazz-progress', done, total:urls.size})
        }
      }
    }
  }
  await Promise.all(Array.from({length:6}, download))
  // A legacy window (notably 0.0.4) can never approve a waiting worker.
  // Switch the cached release for future navigations, never navigate a client.
  await self.skipWaiting()
})()))

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
  }
  await self.clients.claim()
})()))

// Safari probes a media URL with bytes=0-1 before requesting the rest.
async function audioRange(response, header) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header)
  if (!match || !(match[1] || match[2])) return response
  const data = await response.arrayBuffer()
  const size = data.byteLength
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(size-1, Number(match[2])) : size-1
  if (start > end) return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}})
  return new Response(data.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/mpeg','Accept-Ranges':'bytes',
    'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':String(end-start+1)
  }})
}
self.addEventListener('fetch', event => {
  const {request} = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  const url = request.mode === 'navigate' ? index : request.url
  if (!urls.has(url)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const saved = await cache.match(url)
    const response = saved || await retrieve(url, [])
    if (!saved) await cache.put(url, response.clone())
    const range = request.headers.get('range')
    return range && url.endsWith('.mp3') ? audioRange(response, range) : response
  })())
})

self.addEventListener('message', event => {
  if (event.data === 'release') {
    event.ports[0]?.postMessage(release)
    return
  }
  if (event.data !== 'check-offline') return
  event.waitUntil(caches.open(cacheName).then(async cache => {
    const saved = new Set((await cache.keys()).map(key => key.url))
    event.ports[0].postMessage([...urls.keys()].every(url => saved.has(url)))
  }))
})

self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification('Do You Jazz? · Саундчек', {
    body:'Сигнал с компьютера. Нажмите, чтобы открыть приложение.',
    icon:'assets/icon-192.png', tag:'jazz-push'
  }))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({type:'window'})
    const app = tabs.find(tab => tab.url.startsWith(self.registration.scope))
    if (app) return app.focus()
    return self.clients.openWindow(self.registration.scope)
  })())
})
