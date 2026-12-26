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
    function check() {
      if (worker.state === 'activated') resolve(worker)
      else if (worker.state === 'redundant') reject(new Error())
      else return
      worker.removeEventListener('statechange', check)
    }
    worker.addEventListener('statechange', check)
    check()
  })
}
let registration, changed = false, checking = false
export function applyUpdate() {
  if (changed) location.reload()
  else registration?.waiting?.postMessage('apply-update')
}
export async function checkUpdate() {
  if (!registration || checking || registration.installing || !navigator.onLine) return
  checking = true
  try { await registration.update() } catch { /* The active cache remains usable offline. */ }
  finally { checking = false }
}
export async function prepareOffline(ready) {
  if (native) return true
  if (!('serviceWorker' in navigator)) return false
  navigator.storage?.persist?.().catch(() => {})
  const sw = navigator.serviceWorker
  let controller = sw.controller
  sw.addEventListener('controllerchange', () => {
    if (controller && sw.controller !== controller) {
      changed = true
      ready()
    }
    controller = sw.controller
  })
  const reg = registration = await sw.register('./sw.js', {updateViaCache:'none'})
  function watch() {
    const worker = reg.installing
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed' && reg.active) ready()
    })
  }
  reg.addEventListener('updatefound', watch)
  watch()
  if (reg.waiting && reg.active) ready()
  else if (controller) checkUpdate()
  // Safari may still be activating. If install fails, ready would never resolve.
  const active = await activated(reg.active || reg.waiting || reg.installing)
  return new Promise(resolve => {
    const channel = new MessageChannel()
    channel.port1.onmessage = e => { channel.port1.close(); resolve(e.data) }
    active.postMessage('check-offline', [channel.port2])
  })
}
