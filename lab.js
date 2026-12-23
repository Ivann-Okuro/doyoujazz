import {android, native, pulse} from './platform.js'

const publicKey = 'BAtF5WFb-0kkzF97_kQy0jeUz-WLcy-M2sNdSoYzcmIIAlgaDq4tuPuIudko84tnv7zb2GpRpsR9Tbk5qPFr-IQ'
const canNotify = 'Notification' in window && 'serviceWorker' in navigator &&
  'showNotification' in ServiceWorkerRegistration.prototype
const canPair = !native && canNotify && publicKey && 'PushManager' in window
const $ = id => document.getElementById(id)
const records = [
  ['Свинг', 'soundcheck.mp3'],
  ['Босса-нова', 'soundcheck-bossa.mp3'],
  ['Вальс', 'soundcheck-waltz.mp3']
]
const audio = native ? null : new Audio()
let timer, signal = '', subscription, state = 'stopped', track = 0
export const busy = () => !!timer || (audio && !audio.paused)

async function worker() {
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration?.active) throw new Error()
  return registration
}
function status(text) {
  signal = text
  if ($('signal')) $('signal').textContent = text
  if (!native && $('cancelAlert')) $('cancelAlert').hidden = !timer
}
async function notify() {
  const reg = await worker()
  await reg.showNotification('Do You Jazz? · Саундчек', {
    body:'Пробное уведомление. Нажмите, чтобы вернуться к концертам.',
    icon:'assets/icon-192.png',tag:'jazz-local'
  })
  status('Сигнал передан системе. Проверьте уведомления.')
}
function cancelTimer() {
  clearTimeout(timer)
  timer = null
  status('Отсчёт отменён.')
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && timer) {
    cancelTimer()
    status('Приложение свёрнуто. Для фонового теста нужен сигнал с компьютера.')
  }
})
async function webTest(action) {
  if (action === 'allow') return Notification.requestPermission()
  if (action === 'alert') return notify()
  if (action === 'cancelAlert') return cancelTimer()
  if (action === 'later') {
    clearTimeout(timer)
    status('Сигнал через 30 с. Оставьте приложение открытым.')
    timer = setTimeout(() => {
      timer = null
      notify().catch(() => status('Телефон не принял сигнал. Проверьте разрешение.'))
    },30000)
  }
  if (action === 'subscribe') {
    const manager = (await worker()).pushManager
    const key = atob(publicKey.replaceAll('-','+').replaceAll('_','/') + '=')
    subscription = await manager.getSubscription() ||
      await manager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(key,c => c.charCodeAt(0))})
    status('Подписка создана. Скопируйте код для компьютера.')
  }
  if (action === 'copyCode') {
    await navigator.clipboard.writeText(JSON.stringify(subscription))
    status('Код скопирован. Передайте его лично на компьютер.')
  }
  if (action === 'unsubscribe') {
    await subscription.unsubscribe()
    subscription = null
    status('Подписка отключена.')
  }
}
function playerState(next) {
  state = next
  if (!$('transport')) return
  $('transport').classList.toggle('playing',state === 'playing')
  $('record').textContent = `0${track + 1} / 03 · ${records[track][0]}`
  $('playback').textContent = {
    playing:'ИГРАЕТ · ПО КРУГУ',paused:'ПАУЗА',stopped:'САУНДЧЕК',
    loading:'ЗАГРУЗКА…',error:'НЕТ ЗВУКА · ПОВТОРИТЕ'
  }[state]
  $('play').textContent = state === 'playing' ? 'Пауза' : 'Играть'
  $('play').disabled = state === 'loading'
  $('stop').disabled = state === 'stopped'
}
if (audio) {
  audio.loop = true
  audio.preload = 'none'
  audio.src = 'assets/' + records[track][1]
  audio.onplaying = () => playerState('playing')
  audio.onpause = () => { if (audio.paused && state === 'playing') playerState('paused') }
  audio.onerror = () => playerState('error')
}
function mediaInfo() {
  if (!navigator.mediaSession) return
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title:records[track][0],artist:'Do You Jazz?',album:'Саундчек',
      artwork:[{src:'assets/disc.webp',sizes:'720x720',type:'image/webp'}]
    })
  } catch { /* Playback works even without artwork support. */ }
  for (const [key,command] of Object.entries({
    play:'play',pause:'pause',previoustrack:'previousTrack',nexttrack:'nextTrack',stop:'stop'
  })) {
    try {
      navigator.mediaSession.setActionHandler(key, () => webPlayer(command).catch(() => playerState('error')))
    } catch { /* Some phones support only a subset of the controls. */ }
  }
}
async function webPlayer(action) {
  if (action === 'previousTrack' || action === 'nextTrack') {
    const step = action === 'previousTrack' ? -1 : 1
    track = (track + step + records.length) % records.length
    audio.src = 'assets/' + records[track][1]
    if (state === 'paused') {
      mediaInfo()
      playerState('paused')
      return
    }
    action = 'play'
  }
  if (action === 'play') {
    if (state === 'error') audio.load()
    mediaInfo()
    playerState('loading')
    try { await audio.play() }
    catch (error) { if (error.name !== 'AbortError') throw error }
    return
  }
  audio.pause()
  if (action === 'stop') {
    track = 0
    audio.src = 'assets/' + records[track][1]
    playerState('stopped')
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = null
  } else playerState('paused')
}
export function openLab(sheet, back) {
  const button = (id,label,brass = false) =>
    `<button type="button" class="key${brass?' brass':''}" id="${id}">${label}</button>`
  const transportKey = (id,label,path) =>
    `<button type="button" class="key" id="${id}" aria-label="${label}" title="${label}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`
  let lock, tick, closed = false
  function exit() {
    closed = true
    clearInterval(tick)
    document.removeEventListener('visibilitychange', refresh)
    if (native) android('keepScreen',false).catch(() => {})
    else lock?.release().catch(() => {})
    back()
  }
  sheet('Временные тесты', `
    <section class="lab">
      <h3>Уведомления</h3>
      <p class="hint" id="access"></p>
      ${button('allow','Разрешить уведомления',true)}
      <div class="actions">${button('alert','Сейчас',true)}${button('later',native ? 'Через ≈30 с' : 'Через 30 с')}</div>
      ${button('cancelAlert','Отменить отсчёт')}
      <p class="hint">${native
        ? 'Запустите отсчёт и заблокируйте экран, сверните приложение или смахните его из недавних. Подождите около минуты: Android может задержать сигнал.'
        : 'Отсчёт работает только с открытым приложением. Для заблокированного экрана и закрытого приложения нужен Web Push.'}</p>
      ${canPair ? `<details><summary>Сигнал с компьютера</summary><div id="pair">
        <p class="hint">Включите подписку, передайте код лично на компьютер и попросите запустить тест. Есть 30 с, чтобы закрыть приложение или погасить экран. Нужен интернет.</p>
        ${button('subscribe','Включить подписку')}
        ${button('copyCode','Скопировать код')}
        ${button('unsubscribe','Отключить подписку')}</div></details>` : ''}
      <output id="signal" role="status"></output>
    </section>
    <section class="lab">
      <h3>Фоновый плеер</h3>
      <div class="reels" id="transport"><i></i><span role="status"><b id="record"></b><small id="playback"></small></span><i></i></div>
      <div class="deck">
        ${transportKey('previousTrack','Назад','M4 5h3v14H4zM19 5v14L8 12z')}
        ${button('play','Играть',true)}
        ${transportKey('nextTrack','Вперёд','M17 5h3v14h-3zM5 5v14l11-7z')}
        ${transportKey('stop','Стоп','M5 5h14v14H5z')}
      </div>
      <p class="hint">Каждая запись играет по кругу. Сверните приложение, заблокируйте экран. Проверьте паузу и переключение записей на экране блокировки.</p>
    </section>
    <section class="lab">
      <h3>На сцене</h3>
      <div class="actions">${button('pulse','Вибрация')}${button('light','Не гасить экран')}</div>
      <output id="stageTest" role="status"></output>
      <p class="hint">Экран останется включённым до выхода из тестов или отключения режима. На выключенном телефоне ни один тест не работает.</p>
    </section>`,null,null,exit)
  const root = $('transport').closest('form')
  playerState(state)
  function display(allowed) {
    $('access').textContent = !native && !canNotify ? 'На iPhone нужен iOS 16.4 или новее. Добавьте сайт на экран «Домой» и откройте с иконки.'
      : allowed ? 'Уведомления разрешены.' : 'Дайте разрешение. Если запроса нет, проверьте настройки уведомлений телефона.'
    $('allow').hidden = allowed || !native && !canNotify
    $('alert').disabled = $('later').disabled = !allowed
    $('cancelAlert').hidden = !native && !timer
    if (canPair) {
      $('subscribe').disabled = !allowed
      $('subscribe').hidden = !!subscription
      $('copyCode').hidden = $('unsubscribe').hidden = !subscription
    }
    $('signal').textContent = signal
  }
  async function refresh() {
    if (closed || document.hidden) return
    if (!native) {
      display(canNotify && Notification.permission === 'granted')
      return
    }
    try {
      const info = await android('labState')
      if (closed) return
      display(info.allowed)
      $('cancelAlert').hidden = !info.pending
      if (info.message) status(info.message)
      track = info.track
      playerState(info.playback)
    } catch { if (!closed) status('Не удалось проверить состояние телефона.') }
  }
  if (canPair) {
    worker().then(reg => reg.pushManager.getSubscription()).then(sub => {
      if (!closed && sub) { subscription = sub; refresh() }
    }).catch(() => {})
  }
  function light(active) {
    if (closed) return
    $('light').textContent = active ? 'Вернуть таймер' : 'Не гасить экран'
    $('stageTest').textContent = active ? 'Экран останется включённым.' : 'Обычный таймер экрана.'
  }
  root.addEventListener('click', async event => {
    const control = event.target.closest('button')
    if (!control?.id || closed) return
    let action = control.id
    if (action === 'pulse') {
      if (native || navigator.vibrate) {
        pulse('pickup')
        $('stageTest').textContent = 'Проверьте короткий отклик и настройки вибрации.'
      } else $('stageTest').textContent = 'Вибрация в этом браузере недоступна.'
      return
    }
    if (action === 'light') {
      try {
        if (native) {
          lock = await android('keepScreen',!lock)
          light(lock)
        } else if (lock) await lock.release()
        else {
          lock = await navigator.wakeLock.request('screen')
          if (closed) return lock.release()
          lock.onrelease = () => { lock = null; light(false) }
          light(true)
        }
      } catch { if (!closed) $('stageTest').textContent = 'Удержать экран включённым не удалось.' }
      return
    }
    if (action === 'play' && state === 'playing') action = 'pause'
    const music = ['play','pause','stop','previousTrack','nextTrack'].includes(action)
    try {
      if (native) await android(action)
      else if (music) await webPlayer(action)
      else await webTest(action)
      refresh()
    } catch {
      if (music) playerState('error')
      else status('Сигнал не отправлен. Проверьте разрешение, доступ к сети и готовность приложения.')
    }
  })
  document.addEventListener('visibilitychange', refresh)
  refresh()
  if (native) tick = setInterval(refresh,1500)
}
