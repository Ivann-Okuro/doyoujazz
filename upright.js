// One-shot CC0 upright-piano recordings. Only user input can trigger a key.
const roots = [61,65,69]
const names = ['До','До-диез','Ре','Ре-диез','Ми','Фа','Фа-диез','Соль','Соль-диез','Ля','Ля-диез','Си']
const labels = ['до','','ре','','ми','фа','','соль','','ля','','си']
const shortcuts = 'AWSEDFTGYHUJ'
let context, samples, voice

export function preloadKeys() {
  if (!samples) {
    samples = Promise.all(roots.map(async root => {
      const r = await fetch(`assets/upright-${root}.wav`)
      if (!r.ok) throw new Error('sample')
      return r.arrayBuffer()
    }))
    samples.catch(() => { samples = null })
  }
  return samples
}

let decoded
function silence() {
  if (!voice) return
  const {gain,source} = voice
  voice = null
  gain.gain.setTargetAtTime(0,context.currentTime,.017)
  source.stop(context.currentTime+.11)
}
async function playKey(note, current) {
  if (!context) context = new AudioContext({latencyHint:'interactive'})
  const ready = context.resume()
  decoded ??= preloadKeys().then(files => Promise.all(files.map(b => context.decodeAudioData(b.slice(0)))))
    .catch(error => { decoded = null; throw error })
  const [buffers] = await Promise.all([decoded,ready])
  if (!current()) return
  silence()
  const index = note < 4 ? 0 : note < 8 ? 1 : 2
  const source = context.createBufferSource()
  source.buffer = buffers[index]
  source.playbackRate.value = 2 ** ((60 + note - roots[index]) / 12)
  const gain = context.createGain()
  source.connect(gain).connect(context.destination)
  voice = {source,gain}
  source.start()
}

export function keyboard() {
  let whites = 0
  const keys = names.map((name,i) => {
    const white = labels[i]
    const position = whites * 100 / 7
    if (white) whites++
    return `<button type="button" class="ivory ${white ? '' : 'ebony'}" style="left:${position}%"
      data-note="${i}" aria-label="${name}" aria-keyshortcuts="${shortcuts[i]}">
      <span>${white}</span><small>${shortcuts[i]}</small></button>`
  }).join('')
  return `<section class="upright walnut">
    <div class="keyrail"><i></i><span>◆ &nbsp; CLUB PIANO &nbsp; ◆</span><i></i></div>
    <div class="manual" role="group" aria-label="Пианино, одна октава">${keys}</div>
    <div class="piano-base"></div></section>`
}

export function mountKeys(root, enter, warn) {
  const buttons = [...root.querySelectorAll('[data-note]')]
  const controller = new AbortController()
  const on = (node,type,fn) => node.addEventListener(type,fn,{signal:controller.signal})
  let sequence = 0, preview = false, timer, finish, releaseTimer
  const held = new Set()
  function up() { buttons.forEach(b => b.classList.remove('pressed')) }
  function sound(i) {
    const id = ++sequence
    clearTimeout(releaseTimer)
    up()
    buttons[i].classList.add('pressed')
    playKey(i,() => id === sequence).catch(() => {
      if (id === sequence) warn('Звук недоступен. Проверьте громкость и попробуйте снова.')
    })
  }
  function down(key,i) {
    if (preview || held.has(key)) return
    held.add(key)
    if (held.size > 1) {
      warn('Только одноголосье. Отпустите клавиши и играйте по одной.')
      return
    }
    if (enter(i)) sound(i)
  }
  function release(key) {
    // On touch screens the first user activation may only arrive at pointerup.
    if (context?.state === 'suspended') context.resume().catch(() => warn('Звук недоступен.'))
    if (held.delete(key) && !held.size) releaseTimer = setTimeout(up,65)
  }
  buttons.forEach((button,i) => {
    on(button,'pointerdown',e => {
      if (e.button !== 0) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      down(e.pointerId,i)
    })
    for (const type of ['pointerup','pointercancel','lostpointercapture'])
      on(button,type,e => release(e.pointerId))
    on(button,'contextmenu',e => e.preventDefault())
    on(button,'click',e => {
      if (e.detail === 0 && !e.pointerType) { down('access',i); release('access') }
    })
  })
  on(window,'keydown',e => {
    if (document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey ||
        e.target.matches('input,textarea,select')) return
    const i = e.code.startsWith('Key') ? shortcuts.indexOf(e.code.slice(3)) : -1
    if (i < 0) return
    e.preventDefault()
    if (!e.repeat) down(e.code,i)
  })
  on(window,'keyup',e => release(e.code))
  function stop() {
    sequence++
    clearTimeout(timer)
    clearTimeout(releaseTimer)
    held.clear()
    up()
    silence()
    preview = false
    const callback = finish
    finish = null
    callback?.()
  }
  on(window,'blur',stop)
  on(document,'visibilitychange',() => { if (document.hidden) stop() })
  return {
    stop,
    destroy() { controller.abort(); stop() },
    listen(notes,done) {
      stop()
      preview = true
      finish = done
      let pos = 0
      function next() {
        if (pos === notes.length) { stop(); return }
        sound(notes[pos++])
        releaseTimer = setTimeout(up,290)
        timer = setTimeout(next,400)
      }
      next()
    }
  }
}
