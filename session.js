import {native,android,programCopy} from './platform.js'

const endpoint = 'https://zwqurgsbrvshnouoploz.supabase.co/functions/v1/club'
const storageKey = `JazzPass:${new URL('.',location.href).pathname}`
const errors = {
  invalid:'Проверьте введённые данные.',
  name:'Укажите имя до 24 символов.',
  duplicate:'Это имя уже занято.',
  full:'Все семь мест заняты. Сначала отключите один из профилей.',
  inactive:'Профиль неактивен. Обновите список и попросите новый билет.',
  forbidden:'Недостаточно прав. Обновите список участников.',
  revoked:'Сеанс завершён. Войдите заново.',
  ticket:'Билет не найден, истёк или уже погашен.',
  rate:'Слишком много попыток. Повторите через 10 минут.',
  program:'Проверьте название, дату и песни. До 64 сетов и 256 песен без повторов.',
  tooLarge:'Программа слишком большая. Сократите список и повторите.',
  conflict:'В клубе уже другая редакция. Сверьте её с черновиком перед новой публикацией.',
  stale:'Участники уже обновили выбор. Сверьте варианты ещё раз.',
  review:'Сначала согласуйте варианты в «Программе группы».',
  offline:'Нет связи с клубом. Проверьте интернет и повторите попытку.'
}
let session, checking, closing = false, lastActive = Date.now(), checkedActivity = 0
export const personal = () => !!session?.personal
export const canEdit = () => personal() && !!session.member.canEdit && !closing
export const active = () => !!session && !closing
export const memberId = () => session?.member.id
export const receipt = () => Array.from(crypto.getRandomValues(new Uint8Array(32)),
  v => v.toString(16).padStart(2,'0')).join('')

async function save(value) {
  if (native) return android('sessionWrite',value)
  if (value) localStorage.setItem(storageKey,JSON.stringify(value))
  else localStorage.removeItem(storageKey)
}
// Partition the offline copy by the remembered login, not the public member ID.
export async function savedProgram(value) {
  if (!personal()) return
  const bytes = new TextEncoder().encode('program:'+session.token)
  const key = await crypto.subtle.digest('SHA-256',bytes)
  if (!closing || value === null) return programCopy('program:'+new Uint8Array(key).join('.'),value)
}
async function forget() {
  if (!personal()) return
  await save(null)
  await savedProgram(null).catch(() => {})
}
async function lock() {
  closing = true
  document.body.hidden = true
  await forget()
  session = null
  location.reload()
}
export async function request(action, data = {}, timeout = 15000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(),timeout)
  let result
  try {
    const res = await fetch(endpoint,{
      method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',
      headers:{'Content-Type':'application/json','x-region':'eu-central-1'},
      body:JSON.stringify({action,...data,token:session?.token}),signal:controller.signal
    })
    result = await res.json()
    if (res.status >= 500) throw new Error()
    if (!res.ok && !result.error) throw new Error()
  } catch {
    result = {error:'offline'}
  } finally {
    clearTimeout(timer)
  }
  if (result.error === 'revoked' && session && !closing) await lock()
  if (!result.error || result.error === 'wrong') return result
  const code = result.error
  const message = code === 'wait' ? `Повторите через ${result.seconds} с.` : errors[code] || errors.offline
  throw Object.assign(new Error(message),{code})
}

export async function authenticate(login, data) {
  let result
  try {
    result = await request(login ? 'login' : 'activate',data)
  } catch (e) {
    // Don't automatically count an uncertain password attempt twice.
    if (login || e.code !== 'offline') throw e
    result = await request('activate',data)
  }
  if (!result.member) return result
  session = {...result,personal:data.personal}
  if (personal()) {
    try { await save(session) }
    catch { session.personal = false; session.unsaved = true }
  }
  lastActive = Date.now()
  return session
}
export async function logout() {
  closing = true
  const remote = request('logout').catch(() => {})
  await forget()
  session = null
  await Promise.race([remote,new Promise(resolve => setTimeout(resolve,2500))])
  await lock()
}
export async function restore() {
  try { session = native ? await android('sessionRead') : JSON.parse(localStorage.getItem(storageKey)) }
  catch { session = null }
  if (!session?.personal || !session.token || !session.member?.id) {
    session = null
    return null
  }
  try {
    if (!navigator.onLine) return session
    // Check for a revocation first when connected, but don't block the local
    // programme for a full request timeout on a Wi-Fi network without internet.
    const {member} = await request('me',{},2500)
    session.member = member
    await save(session)
  } catch (error) {
    if (closing || !['offline','unavailable'].includes(error.code)) throw error
    // The last trusted local copy remains usable during a network outage.
  }
  return session
}
export function watchSession(rightsChanged,activityChanged) {
  const idle = () => !personal() && Date.now()-lastActive >= 30*60_000
  function touch() {
    if (closing) return
    if (idle()) return void logout()
    lastActive = Date.now()
  }
  async function verify() {
    if (closing || document.hidden) return
    if (idle()) return logout()
    if (checking || !navigator.onLine) return
    checking = true
    try {
      const activity = lastActive
      const {member,activity:clubActivity} = await request('me',{active:activity > checkedActivity,collab:true})
      checkedActivity = activity
      if (closing) return
      if (member.canEdit !== session.member.canEdit || member.canInvite !== session.member.canInvite) {
        Object.assign(session.member,member)
        if (personal()) await save(session)
        rightsChanged()
      } else if (clubActivity) activityChanged(clubActivity)
    } catch { /* Only an explicit revocation closes a personal session. */ }
    finally { checking = false }
  }
  for (const name of ['pointerdown','keydown','wheel']) addEventListener(name,touch,{passive:true})
  addEventListener('online',verify)
  addEventListener('pageshow',e => { if (e.persisted) location.reload() })
  addEventListener('storage',async e => {
    if (!personal() || closing || e.key !== storageKey || JSON.parse(e.newValue)?.token === session.token) return
    closing = true
    document.body.hidden = true
    await savedProgram(null).catch(() => {})
    location.reload()
  })
  document.addEventListener('visibilitychange',verify)
  setInterval(verify,60_000)
}
