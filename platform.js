import {day, encodeTape, decodeTape} from './library.js'

export const native = location.origin === 'https://appassets.androidplatform.net'
const pending = new Map()
let requestId = 0
if (native && window.JazzNative) {
  window.JazzNative.onmessage = event => {
    const {id, value, error} = JSON.parse(event.data)
    const request = pending.get(id)
    if (!request) return
    pending.delete(id)
    if (error) request.reject(new Error(error))
    else request.resolve(value)
  }
}
export function android(action, data) {
  return new Promise((resolve, reject) => {
    if (!window.JazzNative) throw new Error('Нет доступа к библиотеке Android')
    const id = ++requestId
    pending.set(id, {resolve, reject})
    window.JazzNative.postMessage(JSON.stringify({id, action, data}))
  })
}
export function pulse(data) {
  if (native) window.JazzNative.postMessage(JSON.stringify({action:'pulse', data}))
  else navigator.vibrate?.(data === 'slot' ? 10 : 23)
}

// One transaction per edit. A stale second tab cannot overwrite the newer library.
let database, revision
export let upgraded = false
function openDatabase() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(`DoYouJazz:${new URL('.', location.href).pathname}`, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('library')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close()
      resolve(req.result)
    }
  })
}

// One record per login contains the confirmed copy, local edits and outbox.
// Read/modify/write in the same transaction, including across browser tabs.
export async function programCopy(key, change) {
  const db = await openDatabase()
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction('library',change === undefined ? 'readonly' : 'readwrite')
      const store = tx.objectStore('library')
      // Older tabs cannot erase a downloaded comparison on refresh. Migrate
      // the 0.0.9 queue (including a frozen request) before falling back to 0.0.8.
      const current = key + ':reviews'
      const previousKey = key + ':edits'
      let result, failure
      function update(previous) {
        try {
          result = change ? change(previous) : previous
          if (change && result !== previous) {
            store.put(result,current)
            store.delete(previousKey)
            store.delete(key)
          }
        } catch (e) {
          failure = e
          tx.abort()
        }
      }
      if (change === null) {
        store.delete(current)
        store.delete(previousKey)
        store.delete(key)
      } else {
        const read = store.get(current)
        read.onsuccess = () => {
          if (read.result !== undefined) return update(read.result)
          const prior = store.get(previousKey)
          prior.onsuccess = () => {
            if (prior.result !== undefined) return update(prior.result)
            const legacy = store.get(key)
            legacy.onsuccess = () => update(legacy.result)
          }
        }
      }
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(failure || tx.error)
    })
  } finally { db.close() }
}
function transaction(next, version) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction('library', 'readwrite')
    const store = tx.objectStore('library')
    const read = store.get('current')
    let record, conflict = false
    read.onsuccess = () => {
      record = read.result
      if (!next) {
        const seen = store.get('seenVersion')
        seen.onsuccess = () => {
          // 0.0.4 has a library but no marker. Keep metadata outside the tape.
          upgraded = !!read.result && seen.result !== version
          if (seen.result !== version) store.put(version,'seenVersion')
        }
      }
      if (next && record?.revision !== revision) {
        conflict = true
        tx.abort()
      } else if (next || !record) {
        record = {revision:(record?.revision || 0) + 1, library:next ||
          {tags:[],songs:[],concerts:[],currentId:null,version:1}}
        store.put(record, 'current')
      }
    }
    tx.oncomplete = () => {
      revision = record.revision
      resolve(record.library)
    }
    tx.onabort = () => reject(conflict ? new Error('Библиотека изменилась в другой вкладке. Откройте её заново.') : tx.error)
  })
}
export async function load(version,temporary = false) {
  if (native) {
    const result = await android('load')
    upgraded = result.upgraded
    return result.library
  }
  database = await openDatabase()
  if (temporary) {
    return new Promise((resolve,reject) => {
      const read = database.transaction('library').objectStore('library').get('current')
      read.onerror = () => reject(read.error)
      read.onsuccess = () => resolve(read.result?.library ||
        {tags:[],songs:[],concerts:[],currentId:null,version:1})
    })
  }
  const library = await transaction(null, version)
  if (library?.version !== 1) throw new Error('Неизвестная версия библиотеки')
  return library
}
export function persist(next) {
  return native ? android('write', next) : transaction(next)
}
export async function copyText(text) {
  if (native) return android('copy', text)
  return navigator.clipboard.writeText(text)
}

function choose(accept) {
  return new Promise(resolve => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = () => resolve(input.files[0])
    input.oncancel = () => resolve(null)
    input.click()
  })
}
export async function choosePhoto() {
  if (native) return android('photo')
  const file = await choose('image/*')
  if (!file) return null
  const image = new Image()
  image.src = URL.createObjectURL(file)
  try {
    await image.decode()
    const w = image.naturalWidth, h = image.naturalHeight
    const side = Math.min(w, h)
    if (!side) throw new Error()
    const canvas = document.createElement('canvas')
    const size = canvas.width = canvas.height = Math.min(side, 384)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#f9eacf'
    ctx.fillRect(0, 0, size, size)
    ctx.drawImage(image, (w-side)/2, (h-side)/2, side, side, 0, 0, size, size)
    for (let q = 88; q >= 18; q -= 10) {
      const jpg = canvas.toDataURL('image/jpeg', q/100).split(',')[1]
      if (jpg?.length <= 81920) return jpg
    }
    throw new Error()
  } finally {
    URL.revokeObjectURL(image.src)
  }
}
export async function importTape() {
  if (native) return android('import')
  const file = await choose('.json,application/json,text/plain,application/octet-stream')
  if (!file) return null
  const library = decodeTape(await file.text())
  for (const {photo} of library.concerts) {
    if (!photo) continue
    const image = new Image()
    image.src = `data:image/jpeg;base64,${photo}`
    await image.decode()
    if (image.naturalWidth !== image.naturalHeight || image.naturalWidth > 384) throw new Error()
  }
  return library
}
export async function exportTape(library, share) {
  if (native) return android('export')
  const name = `Do-You-Jazz-${day()}.json`
  const file = new File([encodeTape(library)], name, {type:'application/json'})
  if (share && navigator.canShare?.({files:[file]})) {
    await navigator.share({files:[file]})
    return
  }
  const download = document.createElement('a')
  download.href = URL.createObjectURL(file)
  download.download = name
  document.body.append(download)
  download.click()
  download.remove()
  setTimeout(() => URL.revokeObjectURL(download.href), 60000)
}

function activated(worker) {
  return new Promise((resolve, reject) => {
    if (!worker) return reject(new Error())
    const timer = setTimeout(() => {
      worker.removeEventListener('statechange',check)
      reject(new Error())
    },60000)
    function check() {
      if (worker.state === 'activated') resolve(worker)
      else if (worker.state === 'redundant') reject(new Error())
      else return
      clearTimeout(timer)
      worker.removeEventListener('statechange', check)
    }
    worker.addEventListener('statechange', check)
    check()
  })
}
function ask(worker, message) {
  return new Promise((resolve,reject) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => { channel.port1.close(); reject(new Error()) },5000)
    channel.port1.onmessage = e => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(e.data)
    }
    worker.postMessage(message, [channel.port2])
  })
}

const webRevision = document.querySelector('meta[name=revision]')?.content
const register = id => navigator.serviceWorker.register(`./sw.js?rev=${id}`,{updateViaCache:'all'})
let checking, onRelease
async function inspect(worker) {
  const release = await ask(await activated(worker),'release')
  if (worker !== navigator.serviceWorker.controller) return
  onRelease(release.revision === webRevision ? null : release)
  return release
}
async function checkRelease() {
  if (!navigator.onLine) throw new Error()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(),12000)
  try {
    // A fresh marker also detects a hotfix with the same visible version.
    const response = await fetch(`./version.json?check=${Date.now()}`,{
      cache:'no-store',signal:controller.signal
    })
    if (!response.ok) throw new Error()
    const next = await response.json()
    if (!/^[a-f0-9]{20}$/.test(next.revision)) throw new Error()
    const worker = navigator.serviceWorker.controller
    if (worker && (await inspect(worker).catch(() => null))?.revision === next.revision) return
    // Give each build its own CDN key. Only the installed worker can confirm readiness.
    const reg = await register(next.revision)
    const release = await inspect(reg.installing || reg.waiting || reg.active)
    if (release?.revision !== next.revision) throw new Error()
  } finally { clearTimeout(timer) }
}
const daily = 24*60*60*1000
const lastCheckKey = `JazzUpdate:${new URL('.',location.href).pathname}`
let lastCheck = 0, nextCheck
function reserveCheck(manual) {
  if (!navigator.onLine || document.hidden) return false
  const now = Date.now()
  try { lastCheck = Number(localStorage.getItem(lastCheckKey)) || lastCheck } catch { /* memory only */ }
  const due = manual || now < lastCheck || now-lastCheck >= daily
  if (due) {
    lastCheck = now
    try { localStorage.setItem(lastCheckKey,String(now)) } catch { /* memory only */ }
  }
  // One deadline for a continuously open window. Never wake a hidden page.
  clearTimeout(nextCheck)
  nextCheck = setTimeout(() => checkUpdate().catch(() => {}),lastCheck + daily - now)
  return due
}
export function checkUpdate(manual = false) {
  if (checking) return checking
  if (native || !navigator.onLine || !('serviceWorker' in navigator)) return Promise.reject(new Error())
  // Serialize only the timestamp reservation, never the network request.
  const reserve = () => reserveCheck(manual)
  const slot = navigator.locks ? navigator.locks.request(lastCheckKey,reserve) : Promise.resolve(reserve())
  checking = slot.then(due => { if (due) return checkRelease() }).finally(() => { checking = null })
  return checking
}
export async function prepareOffline(ready) {
  if (native) return true
  if (!('serviceWorker' in navigator)) return false
  navigator.storage?.persist?.().catch(() => {})
  onRelease = ready
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(nextCheck) })
  const sw = navigator.serviceWorker
  sw.addEventListener('controllerchange', () => {
    if (sw.controller) inspect(sw.controller).catch(() => {})
  })
  const scope = new URL('.',location.href).href
  let registration = await sw.getRegistration(scope)
  if (!registration?.active || registration.scope !== scope)
    registration = await register(webRevision)
  const active = await activated(registration.active || registration.waiting || registration.installing)
  if (sw.controller) inspect(sw.controller).catch(() => {})
  return ask(active,'check-offline')
}
