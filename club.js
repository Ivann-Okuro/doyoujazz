import {minimum,maximum,cleanCode,displayCode,ticketInput} from './membership.js'
import {request,receipt,authenticate,restore,logout,personal} from './session.js'
import {mountKeys,keyboard,preloadKeys} from './upright.js'
import {noteSheet,liveSheet,invitation,exportImage} from './club-image.js'
import {copyText,native} from './platform.js'

const stage = document.querySelector('#stage')
const find = id => document.getElementById(id)
const button = (id,label,brass = false) => `<button class="key${brass ? ' brass' : ''}" type="button" id="${id}">${label}</button>`
const link = (id,label) => `<button id="${id}" type="button" class="club-link">${label}</button>`
const tag = title => `<p class="filigree">${title}</p>`
const version = document.querySelector('meta[name=version]').content
const footer = `<div class="proof">${version} &nbsp; · &nbsp; Закрытый клуб</div>`
const status = '<p id="clubMessage" role="status" aria-live="polite"></p>'
const field = (value = '') => `<label class="member-name">Имя<input id="memberName" maxlength="24" placeholder="Имя музыканта" value="${value}" autocomplete="off"></label>`
const backArrow = '<svg class="icon" aria-hidden="true"><use href="#i-back"/></svg>'
const undoArrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 2.5 9.5 8 15M3 9.5h12.5a5.25 5.25 0 0 1 0 10.5H10"/></svg>'
const hintTitles = ['В траве сидел кузнечик','Во поле берёза стояла','Хэппи бёздей','Маленькой ёлочке холодно зимой']
let sheet, openStudio, esc, previous, keys, checkVersion, tryUpdate, busy = false
let current

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
function cue(el,frames,duration = 430) {
  if (reducedMotion.matches) return
  el.animate(frames,{duration,easing:'ease-out'})
}
function warning(text) {
  const out = find('clubMessage')
  if (!out || (!text && !out.textContent)) return
  out.textContent = text
  if (text) cue(out,[{opacity:.3,transform:'translateX(-9px)'},{transform:'translateX(5px)',color:'#fff'},{transform:'none'}])
  else if (find('directions') && !find('directions').hidden) revealPrompt()
}
function revealPrompt() {
  cue(find('directions'),[{opacity:.15,transform:'translateY(13px) rotateX(-45deg)'},
    {opacity:1,transform:'translateY(-3px)',color:'#ffda8f'},{transform:'none'}],560)
}
function action(id,fn) {
  const el = find(id)
  if (el) el.onclick = () => run(fn)
}
async function run(fn) {
  if (busy) return
  busy = true
  try { await fn() }
  catch (e) {
    if (e.name !== 'AbortError') warning(e instanceof DOMException || e.message === 'failed'
      ? 'Не удалось выполнить действие. Проверьте свободное место и повторите попытку.' : e.message)
  } finally { busy = false }
}
function layout(html,back) {
  keys?.destroy()
  keys = null
  previous = back
  stage.innerHTML = `<div class="scroll entry"><section class="club-page">${html}${footer}</section></div>`
  stage.focus({preventScroll:true})
  document.title = 'Do You Jazz? — Вход в клуб'
}
function showCard(name,code) {
  return `<article class="pass">
    <div class="pass-top"><span>DO YOU JAZZ?</span><span>ADMIT ONE</span></div>
    <img src="assets/print_piano.webp" alt="">
    <h2>${esc(name)}</h2>
    <p>Пригласительный билет</p>
    <div class="perforation">${code ? `<strong>${displayCode(code)}</strong>` : 'Вход для музыкантов'}</div>
  </article>`
}

export async function enterClub(app) {
  ;({sheet,openStudio,esc,checkVersion,tryUpdate} = app)
  layout(`${tag('Закрытый клуб')}<p class="hint">Открываем клуб…</p>`)
  const saved = await restore()
  if (saved) return admit(saved.member)
  preloadKeys().catch(() => {})
  await landing()
}
export function idleEntry() {
  return !busy && !!find('refresh') && !find('anotherTicket')?.disabled &&
    find('member')?.getAttribute('aria-expanded') !== 'true' && !find('clearNotes')?.matches(':enabled')
}
function versionButton() {
  if (native) return
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'check-version'
  el.textContent = 'Проверить обновления'
  el.onclick = () => checkVersion(el)
  stage.querySelector('.proof').append(el)
  tryUpdate()
}
function admit(member) {
  current = member
  keys?.destroy()
  keys = previous = null
  return openStudio(member.unsaved)
}
export function clubBack() {
  if (busy) return true
  if (find('member')?.getAttribute('aria-expanded') === 'true') {
    find('member').click()
    return true
  }
  if (!previous) return false
  previous()
  return true
}
async function landing() {
  layout(`${tag('Закрытый клуб')}<p class="hint">Загружаем список музыкантов…</p>`)
  try {
    const {members} = await request('list')
    if (members.length) return piano(members.find(m => m.active) || members[0],members,null)
    throw new Error('Клуб ещё не открылся. Обратитесь к администратору.')
  } catch (e) {
    layout(`${tag('Закрытый клуб')}<p class="hint">${esc(e.message)}</p>${button('refresh','Повторить',true)}`)
    action('refresh',landing)
    versionButton()
  }
}
function codeEntry(back,profile,remember) {
  layout(`${tag('Закрытый клуб')}${showCard(profile?.name || 'Ваш билет','')}
    <label class="member-name">Код приглашения<input id="inviteCode" enterkeyhint="done"
      inputmode="numeric" autocomplete="off" spellcheck="false"></label>
    <p class="hint">Введите восемь цифр или вставьте код с билета целиком.</p>
    ${status}${button('redeem','Предъявить билет',true)}
    <div class="actions">${link('returnEntry','Назад')}</div>`,back)
  const input = find('inviteCode')
  let previousValue
  function mask(value = '') {
    previousValue = input.value = ticketInput(value)
    input.setSelectionRange(input.value.length,input.value.length)
    warning('')
  }
  mask()
  function replaceCode(value) {
    if (!value) return false
    if (value.replace(/\D/g,'').length < 8) return false
    mask(value)
    return true
  }
  input.onpaste = e => {
    if (replaceCode(e.clipboardData?.getData('text'))) e.preventDefault()
  }
  input.oninput = e => {
    // Some Android keyboards insert a clipboard suggestion as a single text edit.
    if (replaceCode(e.data)) return
    let value = input.value, pos = input.selectionStart
    // Backspace immediately after a separator removes the preceding digit.
    if (e.inputType === 'deleteContentBackward' && ticketInput(value) === previousValue &&
        previousValue[pos] === '-') {
      value = value.slice(0,pos-1) + value.slice(pos)
      pos--
    }
    const before = ticketInput(value.slice(0,pos))
    input.value = ticketInput(value)
    input.setSelectionRange(before.length,before.length)
    previousValue = input.value
    warning('')
  }
  input.onbeforeinput = () => { previousValue = input.value }
  input.onclick = () => {
    if (input.selectionStart < 5 && input.selectionStart === input.selectionEnd)
      input.setSelectionRange(5,5)
  }
  action('returnEntry',back)
  action('redeem',async () => {
    const code = cleanCode(input.value)
    if (code.length !== 12) return warning('После JAZZ нужны восемь цифр.')
    warning('Проверяем билет…')
    const m = await request('check',{ticket:code,id:profile?.id})
    piano({...m,ticket:code},[],back,remember)
  })
  input.onkeydown = e => { if (e.key === 'Enter') find('redeem').click() }
}
function hints() {
  sheet('Что сыграть?',`<p class="hint">Попробуйте подобрать знакомый мотив на слух и изменить его по-своему.</p>
    <ol class="tunes">${hintTitles.map(title => `<li>${title}</li>`).join('')}</ol>
    <p class="hint">От шести нот, по одной клавише. Паузы и темп не важны.</p>`)
}

function musicianList(members,member,choose) {
  const roll = stage.querySelector('.roll')
  roll.innerHTML = `<button type="button" id="member" role="combobox" aria-label="Музыкант"
      aria-expanded="false" aria-controls="musicians" aria-haspopup="listbox">
      <span>${esc(member.name)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
    <div id="closeList" hidden></div>
    <div id="musicians" role="listbox" aria-label="Музыканты" hidden>${members.map((m,i) =>
      `<div role="option" id="musician-${i}" aria-selected="${m.id === member.id}" class="${m.active ? 'active' : 'pending'}">
        <span>${esc(m.name)}</span><small>${m.active ? 'Активен' : m.pending ? 'По билету' : 'Нужен билет'}</small></div>`).join('')}</div>`
  const trigger = find('member'), list = find('musicians')
  let index = members.indexOf(member)
  function point(i) {
    index = Math.max(0,Math.min(members.length-1,i))
    const option = list.children[index]
    list.querySelector('.pointed')?.classList.remove('pointed')
    option.classList.add('pointed')
    trigger.setAttribute('aria-activedescendant',option.id)
    option.scrollIntoView({block:'nearest'})
  }
  function toggle(open) {
    list.hidden = find('closeList').hidden = !open
    trigger.setAttribute('aria-expanded',open)
    if (open) {
      trigger.focus({preventScroll:true})
      point(members.indexOf(member))
    } else {
      trigger.removeAttribute('aria-activedescendant')
      tryUpdate()
    }
  }
  function select(i) {
    toggle(false)
    if (!members[i].active) return choose(members[i])
    list.children[members.indexOf(member)].setAttribute('aria-selected','false')
    member = members[i]
    list.children[i].setAttribute('aria-selected','true')
    trigger.firstElementChild.textContent = member.name
    choose(member)
  }
  trigger.onclick = () => toggle(list.hidden)
  find('closeList').onclick = () => toggle(false)
  Array.from(list.children).forEach((el,i) => { el.onclick = () => select(i) })
  trigger.onkeydown = e => {
    if (list.hidden) {
      if (!['ArrowDown','ArrowUp'].includes(e.key)) return
      e.preventDefault()
      return toggle(true)
    }
    e.stopPropagation()
    if (e.key === 'Tab') return toggle(false)
    e.preventDefault()
    if (e.key === 'Escape') toggle(false)
    if (e.key === 'Enter' || e.key === ' ') select(index)
    if (e.key === 'Home') point(0)
    if (e.key === 'End') point(members.length-1)
    if (e.key === 'ArrowDown') point(index+1)
    if (e.key === 'ArrowUp') point(index-1)
  }
}

const prompts = {
  practice:['Проба','В этом приложении пароль музыкальный. Сочините свой, а когда будете готовы — запишите.'],
  record:['Запись',''],
  review:['Прослушивание','Прослушайте запись. Если всё верно, нажмите «Подтвердить» и сыграйте пароль по памяти.'],
  repeat:['Подтверждение','Сыграйте пароль ещё раз. Важен только порядок клавиш.'],
  login:['Вход','Сыграйте музыкальный пароль в любом темпе.'],
  pending:['Вход','Выберите имя в списке или предъявите билет.']
}
function piano(member,members,back,remember = native || navigator.standalone || matchMedia('(display-mode: standalone)').matches) {
  let mode = !members.length ? 'practice' : member.active ? 'login' : 'pending'
  let nonce
  let notes = [], original = [], playing = false, write
  layout(`<div class="club-title">
      ${back ? `<button id="pianoBack" class="touch" aria-label="Назад">${backArrow}</button>` : ''}
      <h1>${members.length ? 'Музыкальный пароль' : 'Выберите пароль'}</h1>
      <button type="button" id="pianoHints" class="touch" aria-label="Примеры мелодий">?</button></div>
    <div class="roll"><span class="identity">${esc(member.name)}</span></div>
    <section class="music-rack">
      <div class="counter"><b id="mode"></b><span id="countNotes" role="status"></span></div>
      <div id="rackBody"><p id="directions" aria-live="polite"></p>
        <div class="paper" hidden><div id="staves" role="img" aria-label="Запись на нотном стане"></div></div>
        ${status}</div>
    </section>
    ${keyboard()}
    <div id="transportKeys"></div>
    <label class="toggle trust"><input id="trust" type="checkbox" ${remember ? 'checked' : ''}>
      <span>Запомнить вход<small>Без отметки — временно, только чтение</small></span></label>
    ${members.length ? `<div class="entry-links">${link('anotherTicket','У меня есть билет')}${link('refresh','Обновить список')}</div>` : ''}`,back)
  action('pianoBack',back)
  action('pianoHints',() => { keys.stop(); hints() })
  function present(profile) {
    const remember = find('trust').checked
    notes = []
    codeEntry(() => piano(member,members,back,remember),profile,remember)
  }
  action('anotherTicket',() => present())
  action('refresh',landing)
  if (members.length) musicianList(members,member,chosen => {
    if (busy) return
    if (chosen.active) {
      member = chosen
      switchMode('login')
    } else if (chosen.pending) present(chosen)
    else {
      clear()
      warning(`${chosen.name}: попросите администратора выдать новый билет.`)
    }
  })
  function count(erase = false) {
    const n = mode === 'review' ? original.length : notes.length
    const target = mode === 'repeat' ? original.length : n < minimum ? minimum : 0
    find('countNotes').textContent = mode === 'practice' ? 'БЕЗ ЗАПИСИ' : mode === 'pending' ? '' :
      `НОТ: ${n}${target ? ` / ${target}` : ''}`
    rack.classList.toggle('matching',mode === 'repeat' && n > 0)
    if (mode === 'record') write(notes,erase)
    const undo = find('undoNote')
    if (undo) undo.disabled = !n
    if (find('clearNotes')) find('clearNotes').disabled = !n
    if (!n && members.length) tryUpdate()
  }
  function record(i) {
    if (busy || playing || mode === 'pending' || find('member')?.getAttribute('aria-expanded') === 'true') return false
    if (mode === 'review') { warning('Для новой записи нажмите «Записать заново».'); return true }
    if (mode === 'practice') { warning(''); return true }
    if (notes.length === maximum) { warning(`Предел — ${maximum} ноты.`); return false }
    if (mode === 'repeat' && original[notes.length] !== i) {
      clear()
      warning('Не та нота. Начните сначала.')
      cue(rack,[{background:'#8a271c',transform:'translateX(-7px)'},{transform:'translateX(6px)'},{transform:'translateX(-3px)'},{transform:'none'}])
      return true
    }
    notes.push(i)
    warning('')
    count()
    if (mode === 'repeat') {
      cue(find('countNotes'),[{transform:'scale(1.15)',color:'#fff'},{transform:'none'}],260)
      if (notes.length === original.length) run(finish)
    }
    return true
  }
  const rack = stage.querySelector('.music-rack')
  keys = mountKeys(stage,record,text => {
    if (!busy && !find('clubMessage').textContent) warning(text)
  })
  const clear = () => { notes = []; count(true); warning('') }
  function switchMode(next) {
    keys.stop()
    notes = []
    mode = next
    draw()
  }
  function draw() {
    warning('')
    find('mode').textContent = prompts[mode][0]
    rack.dataset.mode = mode
    find('directions').textContent = prompts[mode][1]
    find('directions').hidden = mode === 'record'
    rack.querySelector('.paper').hidden = mode !== 'record'
    find('staves').replaceChildren()
    if (mode === 'record') write = liveSheet(find('staves'))
    else revealPrompt()
    const controls = find('transportKeys')
    if (mode === 'pending') {
      controls.replaceChildren()
    } else if (mode === 'practice') {
      controls.innerHTML = button('record','<i class="rec-dot"></i>Запись',true)
      action('record',() => switchMode('record'))
    } else if (mode === 'review') {
      controls.innerHTML = `<div class="actions">${button('listen','Прослушать')}${button('repeat','Подтвердить',true)}</div>${link('again','Записать заново')}`
      action('listen',() => {
        if (playing) return keys.stop()
        playing = true
        find('listen').textContent = 'Стоп'
        keys.listen(original,() => {
          playing = false
          if (find('listen')) find('listen').textContent = 'Прослушать'
        })
      })
      action('repeat',() => switchMode('repeat'))
    } else {
      controls.innerHTML = `<div class="actions">
        <button type="button" class="key" id="undoNote" aria-label="Стереть последнюю ноту">${undoArrow}</button>
        ${mode === 'repeat' ? button('review','К записи') :
          button('finishNotes',mode === 'record' ? '■ &nbsp; Стоп' : 'Войти',true)}
        ${button('clearNotes','Сброс')}</div>`
      action('review',() => switchMode('review'))
      action('clearNotes',clear)
      action('undoNote',() => { notes.pop(); count(); warning('') })
      action('finishNotes',finish)
    }
    action('again',() => { original = []; switchMode('practice') })
    count()
  }
  async function finish() {
    if (notes.length < minimum) return warning('Сыграйте не меньше шести нот.')
    if (mode === 'record') {
      nonce = receipt()
      original = notes
      return switchMode('review')
    }
    if (mode === 'repeat' && notes.length !== original.length) return
    const login = mode === 'login'
    const trust = find('trust').checked
    warning(login ? 'Проверяем…' : 'Верно! Все ноты совпали.')
    if (!login) {
      rack.dataset.mode = 'matched'
      cue(rack,[{transform:'scale(.97)'},{transform:'scale(1.025)',boxShadow:'0 0 26px #aada72aa'},{transform:'none'}],650)
    }
    find('trust').disabled = true
    if (login) find('finishNotes').disabled = find('member').disabled = true
    try {
      const [result] = await Promise.all([authenticate(login,{id:member.id,notes,personal:trust,
        ...(!login && {ticket:member.ticket,confirm:original,nonce})}),
        login || reducedMotion.matches ? null : new Promise(resolve => setTimeout(resolve,780))])
      notes.fill(0)
      if (result.member) {
        if (result.unsaved) result.member.unsaved = true
        return login ? admit(result.member) : souvenir(result.member,original)
      }
      clear()
      if (result.left) return warning(`Не совпало. Осталось попыток: ${result.left}.`)
      layout(`${tag('Вход приостановлен')}<h1>Нужен новый билет</h1><p>После десяти ошибок пароль сброшен. Профиль и библиотека сохранены. Попросите администратора выдать новый билет.</p>
        ${button('restore','Ко входу',true)}`)
      action('restore',landing)
    } catch (error) {
      if (!login) switchMode('repeat')
      else if (error.code !== 'wait') clear()
      throw error
    } finally {
      if (find('finishNotes')) find('finishNotes').disabled = false
      if (find('trust')) find('trust').disabled = false
      if (find('member')) find('member').disabled = false
    }
  }
  draw()
  if (members.length) versionButton()
}

function souvenir(member,original) {
  const done = () => { original.fill(0); return admit(member) }
  layout(`${tag('Добро пожаловать')}<h1>Пароль сохранён</h1>
    <div class="manuscript"></div>
    <p class="hint">Нотная памятка — копия пароля. Сохраняйте только для себя. После выхода с этого экрана она исчезнет.</p>
    ${status}${button('saveSheet','Сохранить в галерею')}${button('done','Я запомнил пароль',true)}`,done)
  const canvas = noteSheet(original)
  stage.querySelector('.manuscript').append(canvas)
  action('saveSheet',async () => {
    if (await exportImage(canvas)) {
      warning('Нотная памятка сохранена.')
    }
  })
  action('done',done)
}

function passActions(m) {
  action('copyPass',async () => { await copyText(displayCode(m.ticket)); warning('Код скопирован.') })
  action('savePass',async () => { if (await exportImage(await invitation(m))) warning('Билет сохранён.') })
}

export function clubPanel(back,hasEdits) {
  const refresh = () => clubPanel(back,hasEdits)
  const rights = (m = {}) => `
    <label class="toggle"><input type="checkbox" id="canEdit" ${m.canEdit ? 'checked' : ''}>Редактировать репертуар и концерты</label>
    <label class="toggle"><input type="checkbox" id="canInvite" ${m.canInvite ? 'checked' : ''}>Приглашать новых музыкантов</label>`
  const flags = () => ({canInvite:!!find('canInvite')?.checked,canEdit:!!find('canEdit')?.checked})
  const state = m => m.disabled ? 'Отключён' : m.active ? 'Активен' : m.pending ? 'По билету' : 'Нужен билет'
  function confirm(m,disable) {
    sheet(disable ? 'Отключить участника?' : 'Новый билет?',`
      <p>${esc(m.name)}: прежний пароль, билет и вход на всех устройствах перестанут действовать. Права и данные сохранятся.</p>
      ${status}${button('proceed',disable ? 'Отключить' : 'Выпустить билет',true)}
      ${button('cancelAction','Отмена')}`,null,null,() => manage(m))
    action('cancelAction',() => manage(m))
    action('proceed',async () => {
      const result = await request(disable ? 'disable' : 'reissue',{id:m.id})
      if (disable) refresh()
      else ticket(result)
    })
  }
  function manage(m) {
    sheet(m.name,`<p class="hint">${state(m)} · Чтение доступно всем активным участникам.</p>
      ${rights(m)}${status}${button('saveRights','Сохранить права',true)}
      ${button('reissue',m.active ? 'Сбросить пароль по билету' : m.pending ? 'Заменить билет' : 'Новый билет')}
      ${m.disabled ? '' : '<button type="button" class="danger" id="disable">Отключить участника</button>'}`,null,null,refresh)
    action('saveRights',async () => {
      await request('rights',{id:m.id,...flags()})
      refresh()
      warning('Права сохранены.')
    })
    action('reissue',() => confirm(m,false))
    action('disable',() => confirm(m,true))
  }
  function create() {
    sheet('Новый музыкант',`${field()}<p class="hint">Чтение доступно каждому участнику.</p>
      ${current.admin ? rights() : ''}${status}${button('addMember','Выпустить билет',true)}`,null,null,refresh)
    find('modal').querySelector('form').onsubmit = e => { e.preventDefault(); find('addMember').click() }
    action('addMember',async () => ticket(await request('create',{name:find('memberName').value,...flags()})))
  }
  function ticket(m) {
    sheet('Приглашение',`${showCard(m.name,m.ticket)}
      <p class="hint">Передайте лично. Билет действует семь дней, до первого подтверждения пароля. После закрытия окна код нельзя посмотреть повторно.</p>
      <div class="actions">${button('copyPass','Копировать',true)}${button('savePass','Сохранить')}</div>
      ${status}${button('finishPass','Готово')}`,null,null,refresh)
    passActions(m)
    action('finishPass',refresh)
  }
  sheet('Участники',`<p class="club-intro">${esc(current.name)}${current.admin ? ' · Администратор' : ''}</p>
    <p class="hint">${personal() ? 'Вход сохранён' : 'Временный вход · 30 минут без действий'} · ${current.canEdit && personal() ? 'Редактирование' : 'Только чтение'}.</p>
    ${current.admin || current.canInvite ? button('newMember','Пригласить музыканта',true) : ''}
    <div id="roster">${current.admin ? 'Загружаем состав…' : ''}</div>
    ${status}${button('endOthers','Выйти на других устройствах')}
    ${button('leaveClub','Выйти из аккаунта')}`,null,null,back)
  action('leaveClub',async () => {
    if (!await hasEdits()) return logout()
    sheet('Есть неотправленные правки',`<p>При выходе удалятся ваши правки общей программы на этом устройстве. Чтобы сохранить их, вернитесь в «Концерты» и завершите обмен.</p>`,
      logout,'Выйти и удалить',refresh)
  })
  action('endOthers',async () => {
    await request('others')
    warning('Другие сеансы завершены.')
  })
  action('newMember',create)
  const roster = find('roster')
  if (current.admin) request('roster').then(({members}) => {
    if (!roster.isConnected) return
    const others = members.filter(m => !m.admin)
    roster.innerHTML = others.map(m => `<button type="button" class="roster" id="manage-${m.id}">
      <span>${esc(m.name)}<small>${state(m)}</small></span><b>Настроить ›</b></button>`).join('')
    for (const m of others) action(`manage-${m.id}`,() => manage(m))
  }).catch(e => { roster.textContent = e.message })
}
