import {
  covers, kinds, day, currentShow, newId, replace, saveShow, removeShow, updateSongs, updateTags,
  selectSongs, moveSong, programText, programSnapshot
} from './library.js'
import * as platform from './platform.js'
import {colorWheel, depart} from './effects.js'
import {enterClub,clubBack,clubPanel,idleEntry} from './club.js'
import {canEdit,personal,watchSession} from './session.js'
import {clubProgram} from './program.js'
import {reviewSheets} from './reviews.js'

const $ = (q, area = document) => area.querySelector(q)
const $$ = (q, area = document) => Array.from(area.querySelectorAll(q))
const stage = $('#stage')
const dialog = $('#modal')
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`
const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
const hex = color => '#' + (color & 0xffffff).toString(16).padStart(6, '0')
const version = $('meta[name=version]').content
const plural = (n, forms) => `${n} ${forms[n % 100 > 10 && n % 100 < 20 ? 2 : n % 10 === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 ? 1 : 2]}`
const songsCount = n => plural(n, ['песня', 'песни', 'песен'])
const setsCount = n => plural(n, ['сет', 'сета', 'сетов'])
const dates = new Intl.DateTimeFormat('ru', {day:'numeric', month:'long', year:'numeric'})
const dateLabel = date => dates.format(new Date(`${date}T12:00:00`)).replace(/\s*г\.$/, '')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let db, saving = false
const current = () => currentShow(db)
let noticeTimer
function notice(text) {
  clearTimeout(noticeTimer)
  $('#notice').textContent = text
  noticeTimer = setTimeout(() => { $('#notice').textContent = '' }, 2500)
}
async function commit(next, done) {
  if (!canEdit()) return notice('Только чтение')
  if (saving) return
  saving = true
  try {
    await platform.persist(next)
  } catch (error) {
    const message = error.message?.includes('другой вкладке') ? error.message :
      'Не удалось записать изменения. Проверьте свободное место и повторите попытку.'
    const target = $('#confirm[open]') || $('#modal[open]')
    if (target) feedback(target, message)
    else notice(message)
    return
  } finally {
    saving = false
  }
  db = next
  done?.()
}
let page = 'home', archive = false, dateRendered, onStage, jointView
const group = clubProgram(renderGroup)
function updateArchive() {
  if (!db || dateRendered === day() || saving || dragging) return
  if (page === 'home') renderTickets()
  else if ((page === 'picker' || page === 'editor') && current()?.date < day()) {
    closeSheets()
    show('editor')
  }
  dateRendered = day()
}
window.addEventListener('focus', updateArchive)
document.addEventListener('visibilitychange', updateArchive)
setInterval(updateArchive, 60_000)
let query = '', filters = new Set(), onlyChosen = false
const titles = { home:'Концерты', library:'Репертуар', editor:'Сет-лист', picker:'Выбор песен',
  shared:'Программа группы', joint:'Правки группы' }

function show(next, scroll = 0) {
  const changed = next !== page
  if (changed) {
    filters.clear()
    query = ''
    onlyChosen = false
  }
  page = next
  document.title = `Do You Jazz? — ${titles[page]}`
  $$('nav button').forEach(button => {
    if (button.dataset.page === (['shared','joint'].includes(next) ? 'editor' : next)) button.setAttribute('aria-current', 'page')
    else button.removeAttribute('aria-current')
  })
  $('nav').hidden = page === 'picker'
  if (page === 'home') home()
  else if (page === 'shared') sharedProgram()
  else if (page === 'joint') jointEditor()
  else if (page === 'editor') editor()
  else catalog()
  const list = $('.scroll', stage)
  if (list) list.scrollTop = scroll
  stage.focus({ preventScroll: true })
  if (changed && !reducedMotion.matches) {
    stage.animate([{opacity:.65,transform:`translateX(${page==='home'?-8:8}px)`},{opacity:1,transform:'none'}],
      {duration:170,easing:'ease-out'})
  }
  if (page === 'home') tryUpdate()
}
// Scroll the list, never the viewport or the console behind it.
function revealTicket(index) {
  const ticket = $(`[data-edit="${index}"]`)?.closest('.ticket')
  if (!ticket) return
  const cards = $('#cards')
  const top = ticket.offsetTop
  const end = top + ticket.offsetHeight + 12
  if (top < cards.scrollTop || end > cards.scrollTop + cards.clientHeight) {
    cards.scrollTop = Math.max(0,top-15)
  }
}
function goHome() {
  if (page === 'shared' || page === 'joint') archive = false
  const concert = page === 'editor' && current()
  if (concert) archive = concert.date < day()
  show('home')
  if (concert) revealTicket(db.concerts.indexOf(concert))
}
function artSource(art, photo) {
  if (photo) return `data:image/jpeg;base64,${photo}`
  return `assets/${art === 'Sax' || art === 'Mic' ? '' : 'print_'}${art.toLowerCase()}.webp`
}
function home() {
  stage.innerHTML = `
    <div class="heading"><h1>Концерты</h1>
      <button class="key brass" id="new" aria-label="Новый концерт">${icon('plus')}<span class="longTitle">Новый концерт</span><span class="shortTitle">Создать</span></button>
    </div>
    <div class="selector" role="group" aria-label="Концерты по дате">
      <button aria-pressed="${!archive}"><i class="light"></i>Предстоящие</button>
      <button aria-pressed="${archive}">${icon('archive')}Архив</button>
    </div>
    <section class="scroll" id="cards" aria-label="${archive ? 'Архив' : 'Предстоящие концерты'}"></section>`
  $('#new').onclick = () => concertForm()
  $('#new').hidden = !canEdit()
  $('#cards').onscroll = () => { if ($('#cards')?.scrollTop === 0) tryUpdate() }
  $$('.selector button').forEach((b,i) => b.onclick = () => {
    archive = !!i
    renderTickets()
  })
  renderTickets()
}
function renderTickets() {
  const {concerts} = db
  const today = day()
  dateRendered = today
  const ids = concerts.map((c, i) => i)
    .filter(i => (concerts[i].date < today) === archive)
    .sort((a,b) => (archive ? -1 : 1) * concerts[a].date.localeCompare(concerts[b].date) || b - a)
  $$('.selector button').forEach((b,i) => b.setAttribute('aria-pressed', !!i === archive))
  $('#cards').setAttribute('aria-label', archive ? 'Архив' : 'Предстоящие концерты')
  const groupBoard = archive ? '' : `<section id="groupBoard" aria-label="Программа группы">
    <div class="group-label"><h2>Программа группы</h2>${refreshButton()}</div>
    <div id="publishedCard"></div>
    <p class="group-status" role="status"></p>
    ${jointButton()}
    </section>${ids.length ? '<h2 class="local-label">На устройстве</h2>' : ''}`
  const tickets = ids.map((i,position) => {
    const c = concerts[i], name = esc(c.name)
    return `<article class="ticket ${c.mic ? 'mic' : ''}" aria-label="${name}">
      <div class="stock">
        <button class="face" data-open="${i}" aria-label="${name}, ${dateLabel(c.date)}. Открыть сет-лист">
          <img class="${c.photo ? 'snapshot' : ''}" alt="" src="${artSource(c.art,c.photo)}" draggable="false"
            decoding="async" loading="${position < 3 ? 'eager' : 'lazy'}">
          <span class="caption">
          <span class="date">${dateLabel(c.date)}</span>
          <span class="event">${name}</span>
          <span class="stats">${icon('notes')}${setsCount(c.sets.length)}<span>·</span>${songsCount(c.sets.flat().length)}</span>
          <span class="kind">#${kinds[c.kind]} ${c.example ? '<small>Пример</small>' : ''}</span>
          </span>
        </button>
        <div class="stub">
          <button data-edit="${i}" ${canEdit() ? '' : 'hidden'} aria-label="Изменить концерт: ${name}">${icon('edit')}Изменить</button>
          <button data-open="${i}" aria-label="Сет-лист: ${name}">Сет-лист ${icon('arrow')}</button>
        </div>
      </div></article>`
  }).join('')
  $('#cards').innerHTML = groupBoard + (tickets || (archive ? `<div class="empty"><h2>Архив пуст</h2>
    <p>После выступления программа появится здесь.</p></div>` : ''))
  renderGroup()
  $('#cards').scrollTop = 0
  $$('[data-open]').forEach(b => b.onclick = () => {
    const currentId = concerts[Number(b.dataset.open)].id
    if (!canEdit()) { db = {...db,currentId}; show('editor') }
    else if (currentId === db.currentId) show('editor')
    else commit({...db, currentId}, () => show('editor'))
  })
  $$('[data-edit]').forEach(b => b.onclick = () => concertForm(concerts[Number(b.dataset.edit)]))
}
const stamp = new Intl.DateTimeFormat('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const when = date => stamp.format(new Date(date))
const reviews = reviewSheets({group,sheet,esc,when,dateLabel,feedback,notice,dialog,copyText:platform.copyText,
  stageVariant(head,showing,author) {
    dialog.close()
    onStage = {...head,show:showing,variant:author}
    show('shared')
  }
})
function refreshButton() {
  return `<button type="button" id="refreshProgram" aria-label="Обновить программу группы">${icon('sync')}Обновить</button>`
}
function jointButton() {
  return `${reviewButtons()}<button type="button" class="key" id="joint" hidden></button>`
}
function reviewButtons() {
  return `<button type="button" class="key brass" id="discuss" hidden></button>
    <button type="button" class="key" id="journal" hidden></button>`
}
function renderGroup() {
  const {latest,checked,saved,busy,error,work,seen} = group.state
  const pending = Object.keys(latest?.reviews || {}).length
  const check = $('#modal[open] #checkReview')
  if (check && Number(check.dataset.activity)!==latest?.activity)
    check.textContent = 'Есть изменения · обновить'
  if ($('#discuss')) {
    $('#discuss').hidden = !pending
    $('#discuss').textContent = pending>1 ? `Нужно согласовать · ${pending}` : 'Нужно согласовать · 2 варианта'
    $('#discuss').onclick = () => reviews.discuss()
    $('#journal').hidden = !latest?.history?.length
    const unread = latest && latest.revision>seen
    $('#journal').textContent = 'Что изменилось' + (unread ? (seen ? ` · +${latest.revision-seen}` : ' · новое') : '')
    $('#journal').onclick = () => reviews.journal()
  }
  const conflict = work?.conflicts
  const joint = $('#joint')
  if (joint) {
    joint.hidden = !canEdit() || !latest || (!saved && !work) ||
      (page === 'shared' && (onStage.variant || onStage.revision !== latest.revision))
    joint.classList.toggle('brass',!!conflict)
    joint.textContent = conflict ? 'Сравнить варианты' : work ? 'Мои правки' : 'Изменить программу'
    joint.onclick = () => conflict ? review(work) : show('joint')
  }
  const draft = $('#publishState')
  if (draft) {
    const c = current()
    const matches = latest?.show.id === c.id
    draft.hidden = !matches
    if (matches) {
      const same = JSON.stringify(programSnapshot(c)) === JSON.stringify(programSnapshot(latest.show))
      draft.textContent = same ? `Опубликовано · №${latest.revision}` : `Черновик отличается от №${latest.revision}`
    }
  }
  const refresh = $('#refreshProgram')
  if (refresh) {
    refresh.disabled = busy
    refresh.onclick = group.refresh
  }
  const status = $('.group-status')
  if (status) {
    const sync = !navigator.onLine ? 'Нет сети' : busy ? 'Проверяем…' : error
    const local = !latest ? '' : !personal() ? 'Временный вход' :
      !saved ? 'Копия не сохранена' : !offlineReady ? 'Офлайн-запуск не подтверждён' :
      page === 'shared' && latest.revision !== onStage.revision ? `№${latest.revision} доступна без сети` : 'Доступна без сети'
    const last = checked ? `Сверено ${when(checked)}` : ''
    const progress = !work ? '' : !canEdit() ? 'Правки ожидают права на запись' :
      conflict ? 'Нужен выбор редактора' : work.waiting ? 'Мои правки ждут согласования' :
      busy ? 'Отправляем правки…' : 'Правки ждут отправки'
    status.textContent = [progress,busy && progress ? '' : sync,
      page === 'shared' && sync ? '' : last,local].filter(Boolean).join(' · ')
  }
  const host = $('#publishedCard')
  if (host && host.dataset.edition !== String(latest?.revision || 0)) {
    host.dataset.edition = latest?.revision || 0
    if (latest) {
      const {show:c,revision,author,published} = latest
      host.innerHTML = `<button type="button" id="openProgram" class="club-bill">
        <span class="date">${dateLabel(c.date)} · №${revision}</span>
        <span class="event">${esc(c.name)}</span>
        <span class="stats">${setsCount(c.sets.length)} · ${songsCount(c.sets.flat().length)}</span>
        <span class="byline">${esc(author)} · ${when(published)}</span>
        <span class="bill-open">Открыть сет-лист ${icon('arrow')}</span>
      </button>`
      $('#openProgram').onclick = () => { onStage = group.state.latest; show('shared') }
    } else host.innerHTML = '<p class="group-empty"></p>'
  }
  if ($('.group-empty')) $('.group-empty').textContent = !checked ?
    (busy ? 'Получаем программу…' : 'Для первой загрузки нужна связь с клубом.') :
    canEdit() ? 'Откройте сет-лист концерта и нажмите «Опубликовать группе».' : 'Программу ещё не опубликовали.'
  if ($('#openNew')) {
    const newer = latest && (onStage.variant || latest.revision > onStage.revision)
    $('#openNew').hidden = !newer
    $('#refreshProgram').hidden = !!newer
    if (newer) $('#openNew').textContent = `Открыть №${latest.revision}`
  }
  if (page === 'joint') renderJoint()
}
function sharedProgram() {
  const {show:c,revision,author,published,variant} = onStage
  stage.innerHTML = `<div class="bar concert">
    <button class="touch" id="goBack" aria-label="К концертам">${icon('back')}</button>
    <div><small>${dateLabel(c.date)}</small><h2>${esc(c.name)}</h2></div>
    <button class="touch" id="copyShared" aria-label="Копировать сет-лист">${icon('copy')}</button>
    </div>
    <div class="group-label stage-edition"><b>${variant?'Вариант':'Для группы · №'+revision}</b>${refreshButton()}
      <button id="openNew" type="button" class="key brass" hidden></button></div>
    <div id="program" class="scroll">
      <p class="byline">${variant ? `Вариант · ${esc(variant)} · на основе №${revision}` : `${esc(author)} · ${when(published)}`}</p>
      <p class="group-status" role="status"></p>
      <div id="sets"></div>
      ${jointButton()}
    </div>`
  $('#goBack').onclick = goHome
  $('#copyShared').onclick = () => copyProgram(c)
  $('#openNew').onclick = () => { onStage = group.state.latest; show('shared') }
  renderGroup()
  renderSets(c)
}

// This editor always works on the published snapshot, even on a phone with
// no local repertoire. Stage and local tickets keep their own selection.
function jointEditor() {
  jointView = null
  stage.innerHTML = `<div class="bar concert">
    <button class="touch" id="goBack" aria-label="К концертам">${icon('back')}</button>
    <div><small></small><h2></h2></div>
    <button class="touch" id="renameJoint" aria-label="Название и дата">${icon('edit')}</button>
    </div>
    <div class="group-label stage-edition"><b>Правки группы</b>${refreshButton()}</div>
    <div id="program" class="scroll">
      <p id="editProgress" role="status"></p>
      <button type="button" class="key brass" id="compare" hidden>Сравнить варианты</button>
      ${reviewButtons()}
      <p class="joint-hint">Карандаш — название и дата. Меняйте порядок внутри сета. При наличии сети правки отправятся автоматически.</p>
      <div id="sets"></div>
      <button class="key brass" id="finishJoint">${icon('check')}Готово</button>
    </div>`
  $('#goBack').onclick = $('#finishJoint').onclick = goHome
  $('#compare').onclick = () => review(group.state.work)
  $('#renameJoint').onclick = () => {
    const view = jointView
    sheet('Название и дата',`${nameField('Название концерта',view.show.name)}
      <label>Дата<input name="date" type="date" required value="${view.show.date}" max="9999-12-31"></label>`,
      form => saveJoint(view,{...view.show,name:form.get('title').trim(),date:form.get('date')}))
  }
  preventDragScroll()
  renderGroup()
}
function renderJoint() {
  const {latest,work,busy,error} = group.state
  const blocked = !!work?.conflicts || !!work?.waiting || !canEdit()
  $('#compare').hidden = !work?.conflicts || !canEdit()
  $('#renameJoint').disabled = blocked || !!(latest.reviews?.name && latest.reviews?.date)
  $('#editProgress').textContent = !canEdit() ? 'Только чтение' :
    work?.conflicts ? 'Есть разные варианты. Обе версии сохранены.' :
    work?.waiting ? 'Мой вариант сохранён здесь. Отправим после согласования при следующем обмене.' :
    work ? !navigator.onLine ? 'Сохранено на устройстве · ждём сеть' :
      busy ? 'Отправляем правки…' : error || 'Сохранено на устройстве · ждём отправки' :
    error || `${navigator.onLine ? 'В группе' : 'Нет сети · копия'} · №${latest.revision}`
  if (dragging || dialog.open) return
  if (jointView && jointView.revision === latest.revision && jointView.id === work?.id &&
      jointView.blocked === blocked && jointView.activity === latest.activity) return
  jointView = {revision:latest.revision,id:work?.id,show:work?.show || latest.show,blocked,activity:latest.activity}
  $('.concert h2').textContent = jointView.show.name
  $('.concert small').textContent = dateLabel(jointView.show.date)
  renderSets(jointView.show)
}
async function saveJoint(view,show,done) {
  if (saving) return
  saving = true
  try {
    await group.edit(view,show)
    if (dialog.open) dialog.close()
    renderJoint()
    done?.()
  } catch (e) {
    const message = e instanceof DOMException ? 'Не удалось записать правку на устройство.' : e.message
    if (dialog.open) feedback(dialog,message)
    else notice(message)
  } finally { saving = false }
}
function review(work) {
  if (!work?.conflicts || !canEdit()) return
  const {against,conflicts} = work
  const replaced = conflicts.includes('program')
  const heading = key => key === 'name' ? 'Название' : key === 'date' ? 'Дата' : `Сет ${Number(key.slice(3))+1}`
  const value = (show,key) => {
    if (key === 'name') return show.name
    if (key === 'date') return dateLabel(show.date)
    if (key === 'program') return `${show.name} · ${dateLabel(show.date)}\n${programText(show,false)}`
    return show.sets[Number(key.slice(3))].map((s,j)=>`${j+1}. ${s.title}`).join('\n')
  }
  const option = (key,local) => `<label class="choice">
    ${replaced ? '' : `<input type="radio" name="${key}" value="${local?'mine':'club'}" required>`}
    <span><b>${local ? 'На устройстве' : `В группе · №${against.revision} · ${esc(against.author)}`}</b>
    <span>${esc(value(local ? work.show : against.show,key))}</span></span></label>`
  const choices = conflicts.map(key => `<fieldset class="variants">
    <legend>${replaced ? 'Программы' : heading(key)}</legend>${option(key,false)}${option(key,true)}</fieldset>`).join('')
  sheet(work.unknownAuthor ? 'Неизвестен автор' : replaced ? 'Программу заменили' : 'Сравните варианты',
    `<p>${work.unknownAuthor ? 'По старым данным нельзя определить второго автора. Скопируйте свой список и сверьте его с группой.' :
    replaced ? 'Эти правки относятся к прежней публикации. Скопируйте свой список перед удалением правок.' :
    'Выберите один вариант в каждом разделе. Остальные правки объединятся автоматически.'}</p>
    ${choices}${replaced ? '<button class="key" type="button" id="copyPending">Копировать мой вариант</button>' : ''}`,
    async form => {
      if (saving) return
      saving = true
      try {
        await group.resolve(work.id,conflicts.filter(k=>form.get(k)==='mine'))
        dialog.close()
        if (page === 'joint') renderJoint()
        notice(group.state.work ? 'Выбор сохранён на устройстве' : 'Оставлен вариант группы')
      } catch (e) { feedback(dialog,e.message) }
      finally { saving = false }
    },replaced ? 'Удалить мои правки' : 'Применить')
  if (replaced) $('#copyPending').onclick = async () => {
    try { await platform.copyText(value(work.show,'program')); feedback(dialog,'Скопировано') }
    catch { feedback(dialog,'Выделите и скопируйте текст своего варианта.') }
  }
}
function publishPreview() {
  const snapshot = programSnapshot(current())
  const head = group.state.latest
  const base = head?.revision || 0
  const replacing = head && head.show.id !== snapshot.id
  const warning = replacing ? `Вместо «${esc(head.show.name)}» №${base} группа увидит этот концерт.` :
    head ? `Вы замените всю программу №${base} от ${when(head.published)}, включая правки других редакторов. Для совместной работы выберите «Изменить программу» в «Концертах».` : 'Программа станет доступна всем участникам клуба.'
  sheet('Опубликовать группе?',`
    <p>${warning}</p>
    <section class="bulletin preview-program"><h3>${esc(snapshot.name)}</h3>
      <p class="edition">${dateLabel(snapshot.date)}</p>
      <div>${esc(programText(snapshot,false))}</div></section>
    <p class="hint">Отправим только название, дату, сеты и песни. Обложка, теги и остальной репертуар останутся на устройстве.</p>`,
    async () => {
      if (saving || !canEdit()) return
      saving = true
      const submit = $('button[type=submit]',dialog)
      const label = submit.textContent
      submit.disabled = true
      submit.textContent = 'Отправляем…'
      try {
        const revision = await group.publish(snapshot,base)
        dialog.close()
        notice(`Опубликовано для группы · №${revision}`)
      } catch (e) {
        if (e.code === 'conflict') group.refresh()
        submit.disabled = e.code === 'conflict' || e.code === 'forbidden'
        submit.textContent = label
        feedback(dialog,e.code === 'offline' ? 'Нет подтверждения от клуба. Проверьте программу или повторите отправку.' : e.message)
      } finally { saving = false }
    },replacing ? 'Заменить' : 'Опубликовать')
}
function feedback(target, text) {
  const info = $('.feedback', target)
  info.textContent = text
  if (text) info.scrollIntoView({block:'nearest'})
}
function closeSheets() {
  for (const el of $$('dialog[open]').reverse()) el.close()
}
// Общий лист действий. Поля именованы, нативный dialog удерживает фокус.
function sheet(title, html, submit, apply = 'Сохранить', cancel, dialog = $('#modal')) {
  dialog.innerHTML = `<form>
    <div class="bar"><h2 id="${dialog.getAttribute('aria-labelledby')}">${esc(title)}</h2>
      <button type="button" class="touch dismiss" aria-label="Закрыть">${icon('close')}</button></div>
    ${html}
    <p class="feedback" role="alert"></p>
    ${submit ? `<div class="actions">
      <button type="button" class="key cancel">Отмена</button>
      <button type="submit" class="key brass">${apply}</button></div>` : ''}
  </form>`
  const close = () => {
    if (saving || dialog.classList.contains('closing')) return
    const form = $('form', dialog)
    function finish() {
      dialog.classList.remove('closing')
      if (!form.isConnected || !dialog.open) return
      dialog.close()
      cancel?.()
      tryUpdate()
    }
    if (reducedMotion.matches || cancel) return finish()
    dialog.classList.add('closing')
    dialog.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(9px) scale(.978)'}],
      {duration:110,easing:'ease-in'}).finished.then(finish,finish)
  }
  $('.dismiss',dialog).onclick = close
  if (submit) {
    $('.cancel',dialog).onclick = close
    $('form', dialog).onsubmit = event => {
      event.preventDefault()
      submit(new FormData(event.target))
    }
  }
  dialog.oncancel = e => { e.preventDefault(); close() }
  dialog.onclick = e => { if (e.target === dialog) close() }
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function nameField(label, value = '', placeholder = '') {
  return `<label>${label}<input name="title" type="text" placeholder="${placeholder}"
    required pattern=".*\\S.*" maxlength="120" autocomplete="off" value="${esc(value)}"></label>`
}
function deletion(what, name, warning, perform) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'danger'
  button.innerHTML = icon('trash') + what
  button.onclick = () => sheet(`Удалить «${name}»?`, `<p>${warning}</p>`, perform, 'Удалить', null, $('#confirm'))
  $('form',dialog).append(button)
}
function concertForm(c) {
  const past = c && c.date < day()
  const prints = Object.keys(covers)
  let art = c?.art || prints[db.concerts.length % prints.length]
  let photo = c?.photo ?? null, kind = c?.kind || 'Concert'
  sheet(c ? 'Изменить концерт' : 'Новый концерт', `
    ${nameField('Название концерта', c?.name, 'Например, Джаз на крыше')}
    <label>Дата <input name="date" type="date" required value="${c?.date || day()}"
      ${past ? 'disabled' : `min="${day()}"`} max="9999-12-31"></label>
    <p class="hint" id="past">${past ? 'Сыгранный концерт · архив' : ''}</p>
    ${c ? '' : `<div class="stepper"><label for="setcount">Количество сетов</label><div>
      <button class="touch" id="minusSet" type="button" aria-label="Уменьшить">${icon('minus')}</button>
      <input id="setcount" name="count" type="number" inputmode="numeric" min="1" max="999" value="2" required>
      <button class="touch" id="plusSet" type="button" aria-label="Увеличить">${icon('plus')}</button>
    </div></div>`}
    <div class="kinds" role="group" aria-label="Тип выступления"><p>Тип выступления</p>
      ${Object.entries(kinds).map(([key, label]) => `<button type="button" class="key" data-kind="${key}"
        aria-pressed="${kind === key}">#${label}</button>`).join('')}</div>
    <button type="button" id="chooseArt"></button>`, form => {
    const name = form.get('title').trim(), date = past ? c.date : form.get('date')
    if (!name) return invalid('Введите название.')
    if (!past && date < day()) return feedback(dialog, 'Выберите сегодняшнюю или будущую дату.')
    const sets = c?.sets || Array.from({length:Number(form.get('count'))}, () => [])
    const mic = ['Mic','Bass','Trumpet','City','Winter','Tape'].includes(art)
    const updated = {id:c?.id || newId(), name, date, sets, art, photo, kind, mic, example:false}
    commit(saveShow(db,updated), () => {
      dialog.close()
      archive = date < day()
      if (!c) return pick(updated)
      show(page)
      revealTicket(db.concerts.indexOf(updated))
      if (page !== 'home') notice('Концерт сохранён')
    })
  }, c ? 'Сохранить' : `Выбрать песни ${icon('arrow')}`)
  $$('[data-kind]').forEach(b => b.onclick = () => {
    kind = b.dataset.kind
    $$('[data-kind]').forEach(el => el.setAttribute('aria-pressed', el === b))
  })
  const preview = () => {
    $('#chooseArt').innerHTML = `<img alt="" src="${artSource(art,photo)}">
      <span>Выбрать обложку<small>${photo ? 'Своя картинка' : covers[art]}</small></span>${icon('arrow')}`
  }
  preview()
  $('#chooseArt').onclick = () => {
    const gallery = $('#art')
    sheet('Обложка', `<button type="button" class="key brass" id="upload">${icon('import')}Выбрать из файлов</button>
      <p class="hint">Снимок обрежем по центру и сохраним в билете.</p>
      <div class="prints">${prints.map(key => `<button type="button" aria-pressed="${key === art && !photo}"
        data-print="${key}" title="${covers[key]}"><img src="${artSource(key)}" alt="${covers[key]}"></button>`).join('')}</div>`,
      null, null, null, gallery)
    $$('[data-print]').forEach(b => b.onclick = () => {
      art = b.dataset.print
      photo = null
      preview()
      gallery.close()
    })
    $('#upload').onclick = async e => {
      const button = e.currentTarget
      try {
        const file = await platform.choosePhoto()
        if (!file || !button.isConnected || !gallery.open) return
        photo = file
        preview()
        gallery.close()
      } catch {
        feedback(gallery, 'Не удалось открыть картинку. Попробуйте другой файл.')
      }
    }
  }
  const date = $('[name=date]')
  date.oninput = () => {
    $('#past').textContent = date.value && date.value < day() ? 'Выберите сегодняшнюю или будущую дату.' : ''
  }
  if (!c) {
    const count = $('#setcount')
    count.oninput = () => {
      $('#minusSet').disabled = Number(count.value) <= 1
      $('#plusSet').disabled = Number(count.value) >= 999
    }
    $('#plusSet').onclick = () => { count.stepUp(); count.oninput() }
    $('#minusSet').onclick = () => { count.stepDown(); count.oninput() }
  } else {
    deletion('Удалить концерт', c.name, 'Удалится концерт на этом устройстве. Песни в репертуаре и публикация в клубе сохранятся.', () => {
      const index = db.concerts.indexOf(c)
      commit(removeShow(db,c), () => {
        closeSheets()
        const ticket = $(`[data-edit="${index}"]`)?.closest('.ticket')
        if (!ticket) { archive = past; show('home'); return }
        const scroll = $('#cards').scrollTop
        depart(ticket, true)
        show('home', scroll)
      })
    })
  }
}

// В режиме выбора отметки — это черновик. Порядок уже составленных сетов сохраняется.
let draft, chosen, targetSet
function pick(concert, set = 0) {
  draft = concert
  chosen = new Set(draft.sets.flat().map(s => s.id))
  targetSet = set
  query = ''
  filters.clear()
  show('picker')
}
function applySelection() {
  if (draft.date < day()) return show('editor')
  const updated = selectSongs(draft, db.songs, chosen, targetSet)
  commit(saveShow(db,updated), () => {
    show('editor')
    if (targetSet) $(`[data-set="${targetSet}"]`).scrollIntoView({block:'start'})
  })
}
function dots(song) {
  const items = song.tags
  return `<span class="dots" aria-label="${esc(items.map(t => t.name).join(', '))}">${items.map(t =>
    `<span class="dot" style="--color:${hex(t.color)}" title="${esc(t.name)}">${esc(t.emoji)}</span>`
  ).join('')}</span>`
}
function tagButtons(selection) {
  return db.tags.map((t, i) => `
    <button type="button" class="tag" data-tag="${i}" aria-pressed="${selection.has(t.id)}" style="--color:${hex(t.color)}">
      <span>${esc(t.emoji)}</span>${esc(t.name)}
    </button>`).join('')
}
function connectTags(selection) {
  $$('.tag', dialog).forEach(b => b.onclick = () => {
    const id = db.tags[Number(b.dataset.tag)].id
    if (selection.has(id)) selection.delete(id)
    else selection.add(id)
    b.setAttribute('aria-pressed', selection.has(id))
  })
}
function catalog() {
  const picking = page === 'picker'
  stage.innerHTML = `
    ${picking ? `<div class="bar picking">
      <button class="touch" id="goBack" aria-label="Назад">${icon('back')}</button>
      <div><h2>Выбор песен</h2><small>${esc(draft.name)}</small></div>
    </div>` : `<div class="heading"><h1>Репертуар</h1>
      <button class="key brass" id="addTrack">${icon('plus')}Трек</button></div>`}
    <div class="controls">
      <label class="search">${icon('search')}<input id="search" type="search" placeholder="Поиск" aria-label="Найти песню" value="${esc(query)}"></label>
      <button class="key ${filters.size ? 'brass' : ''}" id="filter">${icon('filter')}Фильтр${filters.size ? ` · ${filters.size}` : ''}</button>
    </div>
    <div class="label"><span id="count"></span>
      ${picking ? `<button id="chosenOnly" aria-pressed="${onlyChosen}">Выбранные · ${chosen.size}</button>` :
       `<button id="editTags">${icon('tag')}Мои теги</button>`}
    </div>
    <div id="songs" class="scroll" aria-label="Песни"></div>
    ${picking ? `<div class="apply">
      ${draft.sets.length > 1 ? `<label>Добавлять в<select aria-label="Сет для новых песен">${draft.sets.map((s,i) =>
        `<option value="${i}" ${i===targetSet?'selected':''}>сет ${i+1}</option>`).join('')}</select></label>` : ''}
      <button class="key brass" id="apply"></button></div>` : ''}`
  if (picking) {
    $('#goBack').onclick = () => show('editor')
    $('#chosenOnly').onclick = e => {
      const b = e.currentTarget
      onlyChosen = !onlyChosen
      b.setAttribute('aria-pressed', onlyChosen)
      renderSongs()
    }
    if ($('.apply select')) $('.apply select').onchange = e => { targetSet = Number(e.target.value) }
    $('#apply').onclick = applySelection
  } else {
    $('#editTags').onclick = () => manageTags()
    $('#addTrack').onclick = () => trackForm()
    $('#editTags').hidden = $('#addTrack').hidden = !canEdit()
  }
  $('#search').oninput = e => { query = e.target.value; renderSongs() }
  $('#filter').onclick = filterSheet
  renderSongs()
}
function renderSongs() {
  const {songs} = db
  const picking = page === 'picker'
  const chosenOnly = picking && onlyChosen
  const term = query.trim().toLocaleLowerCase(), selected = [...filters]
  const visible = songs.map((s,i)=>i).filter(i =>
    (!term || songs[i].title.toLocaleLowerCase().includes(term)) &&
    (!chosenOnly || chosen.has(songs[i].id)) && selected.every(id => songs[i].tags.some(t => t.id === id)))
  const share = songs.length ? Math.round(100 * visible.length / songs.length) : 0
  $('#count').innerHTML = `<span>${visible.length} из ${songsCount(songs.length)}</span>${picking ? '' : `<b>${share}%</b>`}`
  $('#songs').innerHTML = visible.map(id => {
    const song = songs[id]
    return `<button class="song" data-song="${id}" ${picking ? `aria-pressed="${chosen.has(song.id)}"` : ''}>
      ${picking ? `<span class="check">${icon('check')}</span>` :
       `<i class="mini" style="--label:${hex(song.tags[0]?.color ?? 0xad6d3c)}"></i>`}
      <span class="name">${esc(song.title)}</span>${dots(song)}</button>`
  }).join('') || (songs.length ? `<div class="empty"><h2>${chosenOnly && !chosen.size ? 'Нет выбранных песен' : 'Ничего не найдено'}</h2>
      <button class="key" id="reset">Все песни</button></div>` : `<div class="empty">${canEdit() ? 'Добавьте первую песню в репертуар' : 'Репертуар на этом устройстве пока пуст'}</div>`)
  $('#songs').scrollTop = 0
  if ($('#reset')) $('#reset').onclick = () => { filters.clear(); query = ''; onlyChosen = false; catalog() }
  function updateCount() {
    $('#chosenOnly').textContent = `Выбранные · ${chosen.size}`
    $('#apply').textContent = chosen.size ? `К сет-листу · ${chosen.size}` : 'Оставить пустым'
  }
  if (picking) updateCount()
  $('#songs').onclick = event => {
    const b = event.target.closest('.song')
    if (!b) return
    const i = Number(b.dataset.song)
    if (!picking) return canEdit() ? trackForm(i) : sheet(songs[i].title,`<p>${songs[i].tags.map(t => esc(`${t.emoji} ${t.name}`)).join(' · ') || 'Без тегов'}</p>`)
    const {id} = songs[i]
    if (chosen.has(id)) chosen.delete(id)
    else chosen.add(id)
    b.setAttribute('aria-pressed', chosen.has(id))
    updateCount()
    if (chosenOnly) {
      const scroll = $('#songs').scrollTop
      renderSongs()
      $('#songs').scrollTop = scroll
    }
  }
}
function filterSheet() {
  const selection = new Set(filters)
  sheet('Фильтр по тегам', `<p class="hint">Показать песни со всеми отмеченными тегами.</p>
    <div class="tags">${tagButtons(selection)}</div><button type="button" id="clear">Сбросить фильтр</button>`,
    () => { filters = selection; dialog.close(); show(page) }, 'Показать песни')
  connectTags(selection)
  $('#clear').onclick = () => { selection.clear(); $$('.tag').forEach(b => b.setAttribute('aria-pressed','false')) }
}
function trackForm(index, titleDraft, selectedDraft) {
  const original = db.songs[index]
  const selected = selectedDraft || new Set(original?.tags.map(t => t.id))
  sheet(original ? 'Изменить трек' : 'Новый трек', `
    ${nameField('Название песни', titleDraft ?? original?.title)}
    <p>Теги</p><div class="tags">${tagButtons(selected)}</div>
    <button type="button" id="newTag">${icon('plus')}Новый тег</button>`, form => {
    const title = form.get('title').trim()
    if (!title) return invalid('Введите название.')
    if (db.songs.some((s,i) => i !== index && s.title.toLowerCase() === title.toLowerCase())) {
      return invalid('Такая песня уже есть в репертуаре.')
    }
    const tags = [...selected].map(id => db.tags.find(t => t.id === id))
    const updated = { id:original?.id || newId(), title, tags }
    commit(updateSongs(db,replace(db.songs,updated)), () => {
      if (!original) { filters.clear(); query = '' }
      dialog.close()
      show('library', $('#songs').scrollTop)
      $(`[data-song="${db.songs.indexOf(updated)}"]`)?.scrollIntoView({block:'nearest'})
      notice('Трек сохранён')
    })
  })
  if (original) {
    const n = db.concerts.filter(c => c.date >= day() && c.sets.flat().some(s => s.id === original.id)).length
    deletion('Удалить песню', original.title,
      `Песня исчезнет из репертуара и предстоящих концертов с ней (${n}). Сыгранные программы останутся в архиве.`, () => {
        commit(updateSongs(db,db.songs.filter(s => s !== original)), () => {
          closeSheets()
          depart($(`[data-song="${index}"]`), false)
          show('library', $('#songs').scrollTop)
        })
      })
  }
  connectTags(selected)
  $('#newTag').onclick = () => {
    const title = $('[name=title]').value
    tagForm(undefined, newId => {
      if (newId != null) selected.add(newId)
      trackForm(index, title, selected)
    })
  }
}
function invalid(text) {
  const field = $('[name=title]')
  field.setCustomValidity(text)
  field.reportValidity()
  field.oninput = () => field.setCustomValidity('')
}
function manageTags() {
  sheet('Мои теги', `<p class="hint">Нажмите на тег, чтобы изменить или удалить его.</p>
    <div class="tags">${tagButtons(new Set())}</div>
    <button type="button" class="key brass" id="newTag">${icon('plus')}Новый тег</button>`)
  const done = () => {
    const scroll = $('#songs').scrollTop
    catalog()
    $('#songs').scrollTop = scroll
    manageTags()
  }
  $$('.tag').forEach(b => b.onclick = () => tagForm(Number(b.dataset.tag), done))
  $('#newTag').onclick = () => tagForm(undefined, done)
}
function tagForm(id, back) {
  const original = db.tags[id]
  const tag = original || { name:'', color:0xffb35733 | 0, emoji:'🎵' }
  sheet(original ? 'Изменить тег' : 'Новый тег', `
    ${nameField('Название тега', tag.name)}
    <div class="split"><label>Эмодзи<input name="emoji" required pattern=".*\\S.*" maxlength="24" value="${esc(tag.emoji)}"></label>
      <div class="sample"><span class="dot"></span></div></div>
    <div class="dial" tabindex="0" role="slider" aria-label="Цвет тега" aria-valuemax="360"><i></i></div>
    <p class="hint center">К краю — насыщеннее, к центру — мягче</p>
    <div class="split"><input type="range" min="0" max="100" aria-label="Яркость">
      <button type="button" class="key" id="mix">Смешать</button></div>`, form => {
    const name = form.get('title').trim()
    if (!name) return invalid('Введите название.')
    if (db.tags.some((t,i) => i !== id && t.name.toLowerCase() === name.toLowerCase())) return invalid('Такой тег уже есть.')
    const value = form.get('emoji').trim()
    const first = Intl.Segmenter
      ? new Intl.Segmenter('ru').segment(value)[Symbol.iterator]().next().value.segment
      : Array.from(value)[0]
    const result = { name, color:readColor(), emoji:first, id:original?.id || newId() }
    commit(updateTags(db,replace(db.tags,result)), () => back(result.id))
  }, 'Сохранить', back)
  const readColor = colorWheel(tag.color, dialog)
  if (original) {
    const n = db.songs.filter(s => s.tags.some(t => t.id === tag.id)).length
    deletion('Удалить тег', tag.name, `Песен с этим тегом: ${n}. Тег исчезнет из репертуара и будущих программ, песни и архив сохранятся.`, () => {
      commit(updateTags(db,db.tags.filter(t => t !== tag)), () => {
        $('#confirm').close()
        filters.delete(tag.id)
        back()
      })
    })
  }
}
// Нумерация вычисляется заново после переноса. Порядок живёт только в sets.
function editor() {
  const c = current()
  if (!c) {
    if (!canEdit()) {
      stage.innerHTML = '<div class="empty"><h2>Пока нет сет-листов</h2></div>'
      return
    }
    stage.innerHTML = `<div class="empty"><h2>Выберите концерт или создайте новый</h2>
      <button class="key brass" id="new">${icon('plus')}Новый концерт</button></div>`
    $('#new').onclick = () => concertForm()
    return
  }
  const past = c.date < day() || !canEdit()
  stage.innerHTML = `
    <div class="bar concert">
      <button class="touch" id="goBack" aria-label="К концертам">${icon('back')}</button>
      <div><small>${dateLabel(c.date)}</small><h2>${esc(c.name)}</h2></div>
      <button class="touch" id="rename" aria-label="Изменить концерт">${icon('edit')}</button>
    </div>
    <div class="controls">
      ${past ? '' : `<button class="key" id="pick">${icon('plus')}Песни</button>`}
      <button class="key brass" id="copy">${icon('copy')}Копировать</button>
    </div>
    <div id="program" class="scroll">
      ${past ? '' : `<button class="key" type="button" id="publish">${icon('export')}Опубликовать группе</button>
        <p id="publishState" role="status" hidden></p>`}
      <p class="grip-hint">${!canEdit() ? 'Только чтение' : past ? 'Сыгранный концерт · архив' : icon('grip')+'Удерживайте песню или тяните за точки'}</p>
      <div id="sets"></div>
      ${past ? '' : `<button class="key" id="addSet">${icon('plus')}Добавить сет</button>`}
    </div>`
  $('#goBack').onclick = goHome
  $('#rename').onclick = () => concertForm(current())
  $('#rename').hidden = !canEdit()
  if (!past) $('#pick').onclick = () => pick(current())
  $('#copy').onclick = () => copyProgram()
  if (!past) $('#publish').onclick = publishPreview
  if (!past) $('#addSet').onclick = () => editSets([...current().sets, []], () => {
    $('#program').scrollTo({top:$('#program').scrollHeight,behavior:reducedMotion.matches?'auto':'smooth'})
  })
  // WebView decides whether scrolling can be cancelled at touchstart.
  // Register before the first touch; ordinary swipes keep their native scroll.
  if (!past) preventDragScroll()
  renderSets()
}
function preventDragScroll() {
  $('#sets').addEventListener('touchmove', e => {
    if (dragging && e.cancelable) e.preventDefault()
  }, {passive:false})
}
function editSets(sets, done) {
  const c = current()
  if (c.date < day()) return show('editor')
  commit(saveShow(db, {...c, sets}), () => {
    renderSets()
    done?.()
  })
}
function renderSets(shared) {
  const {sets} = shared || current()
  const past = shared ? page !== 'joint' || jointView.blocked : current().date < day() || !canEdit()
  if (!shared) $('#copy').disabled = !sets.some(s => s.length)
  if ($('#publish')) {
    $('#publish').disabled = !sets.some(s => s.length)
    renderGroup()
  }
  $('#sets').innerHTML = sets.map((set, i) => {
    const disputed = page==='joint' && !!group.state.latest.reviews?.['set'+i]
    const locked = past || disputed
    return `
    <section class="set" data-set="${i}" aria-label="Сет ${i+1}">
      <div class="band">
        <h3>Сет ${i+1}</h3><span>${disputed?'На согласовании':songsCount(set.length)}</span>
        ${!past && !shared && !set.length && sets.length > 1 ? `<button class="touch removeSet" aria-label="Удалить пустой сет ${i+1}">${icon('close')}</button>` : ''}
        ${past || shared ? '' : `<button class="touch pickSet" aria-label="Добавить песни в сет ${i+1}">${icon('plus')}</button>`}
      </div>
      ${set.map((song,j) => `<div class="track">
        <${locked ? 'div' : 'button'} class="trackName" ${locked ? '' : `aria-label="${j+1}. ${esc(song.title)}. Переместить"`}>
          <span class="num">${String(j+1).padStart(2,'0')}</span>
          <span class="name">${esc(song.title)}</span>${shared ? '' : dots(song)}
        </${locked ? 'div' : 'button'}>
        ${locked ? '' : `<button class="grip" aria-label="Перетащить: ${esc(song.title)}">${icon('grip')}</button>`}
      </div>`).join('') || (past || shared ? '<p class="dropEmpty">В этом сете нет песен</p>' :
        `<button class="dropEmpty pickSet">Перетащите сюда или выберите песни</button>`)}
    </section>`
  }).join('')
  if (past) return
  $$('#sets .set').forEach((el,i) => {
    $$('.pickSet',el).forEach(b => b.onclick = () => pick(current(), i))
    const remove = $('.removeSet',el)
    if (remove) remove.onclick = () => editSets(sets.filter((_, n) => n !== i))
    $$('.track',el).forEach((row,j) => {
      $$('button',row).forEach(b => {
        b.onclick = () => moveMenu(i,j)
        b.onpointerdown = e => startDrag(e, row, i, j)
        b.oncontextmenu = e => e.preventDefault()
      })
    })
  })
}
function move(from, index, to, at) {
  const joint = page === 'joint'
  if (joint && (to !== from || jointView.blocked)) return
  const next = moveSong(joint ? jointView.show : current(), from, index, to, at)
  function done() {
    if (to == null) return
    const row = $$(`[data-set="${to}"] .track`)[at]
    $('.grip',row).focus({preventScroll:true})
    row.scrollIntoView({block:'nearest'})
    row.classList.add('placed')
  }
  if (joint) saveJoint(jointView,next,done)
  else editSets(next.sets,done)
}
function moveMenu(i,j) {
  const joint = page === 'joint'
  const {sets} = joint ? jointView.show : current()
  sheet(sets[i][j].title, `<p class="hint">Сет ${i+1} · песня ${j+1}</p>
    <div class="actions">
      <button type="button" class="key" id="upOne" ${j===0?'disabled':''}>${icon('up')}Выше</button>
      <button type="button" class="key" id="downOne" ${j+1===sets[i].length?'disabled':''}>${icon('down')}Ниже</button>
    </div>
    ${!joint && sets.length>1 ? `<label>Переместить в другой сет<select id="destination">
      ${sets.map((set,n) => n===i ? '' : `<option value="${n}">Сет ${n+1} · ${songsCount(set.length)}</option>`).join('')}
    </select></label>
    <button type="button" id="transfer" class="key brass">Переместить ${icon('arrow')}</button>` : ''}
    ${joint ? '' : `<button type="button" id="remove">${icon('minus')}Убрать из концерта</button>`}`)
  function send(to, at) {
    dialog.close()
    move(i, j, to, at)
  }
  $('#upOne').onclick = () => send(i, j-1)
  $('#downOne').onclick = () => send(i, j+1)
  if ($('#transfer')) $('#transfer').onclick = () => {
    const to = Number($('#destination').value)
    send(to, sets[to].length)
  }
  if (!joint) $('#remove').onclick = () => send(null)
}
function copyProgram(shared) {
  sheet('Копирование', `${shared ? '' : '<label class="toggle"><input type="checkbox" id="withEmoji">С эмодзи</label>'}
    <textarea aria-label="Текст сет-листа" rows="11" readonly></textarea>`, async () => {
    try {
      await platform.copyText($('textarea',dialog).value)
      dialog.close()
      notice('Сет-лист скопирован')
    } catch {
      feedback(dialog, 'Автокопирование недоступно. Скопируйте выделенный текст.')
      $('textarea',dialog).select()
    }
  }, 'Копировать')
  const toggle = $('#withEmoji')
  const fill = () => { $('textarea',dialog).value = programText(shared || current(),!!toggle?.checked) }
  if (toggle) toggle.onchange = fill
  fill()
}

// Pointer capture сохраняет жест за ручкой даже после выхода пальца за строку.
// До отпускания меняются только тень и линия вставки, а не порядок песен.
let dragging = false, cancelDrag
function startDrag(event, row, from, index) {
  if (!event.isPrimary || event.button !== 0 || dragging || saving) return
  const handle = event.currentTarget
  const {pointerId, clientX:x, clientY:y} = event
  const scroll = $('#program')
  const bounds = row.getBoundingClientRect()
  const line = document.createElement('div')
  line.className = 'insert'
  let ghost, frame, timer, pointer = y, target, previousTime
  handle.setPointerCapture(pointerId)
  function locate(elapsed = 0) {
    const box = scroll.getBoundingClientRect()
    const edge = Math.min(54, box.height / 4)
    const speed = Math.max(0, pointer - box.bottom + edge) - Math.max(0, box.top + edge - pointer)
    // Keep auto-scroll speed independent of the phone's refresh rate.
    if (speed) scroll.scrollTop += Math.sign(speed) * Math.min(840, 60 + Math.abs(speed) * 11.4) * elapsed / 1000
    ghost.style.top = `${Math.max(box.top, Math.min(box.bottom - bounds.height, bounds.top + pointer - y))}px`
    const inside = Math.max(box.top+2, Math.min(box.bottom-2, pointer))
    const groups = $$('.set', scroll)
    const section = page === 'joint' ? groups[from] :
      groups.find(group => group.getBoundingClientRect().bottom + 8 >= inside) || groups.at(-1)
    const to = Number(section.dataset.set)
    const rows = $$('.track',section).filter(track => track !== row)
    const next = rows.find(track => {
      const rect = track.getBoundingClientRect()
      return inside < rect.top + rect.height / 2
    })
    const at = next ? rows.indexOf(next) : rows.length
    if (target && (target.to !== to || target.at !== at)) {
      platform.pulse(target.to !== to ? 'set' : 'slot')
    }
    target = { to, at }
    const top = next ? next.getBoundingClientRect().top :
      (rows.at(-1) || $('.band',section)).getBoundingClientRect().bottom
    line.style.top = `${Math.round(top-2)}px`
    line.hidden = top < box.top || top > box.bottom
    if (section !== $('.receiving')) {
      $('.receiving')?.classList.remove('receiving')
      section.classList.add('receiving')
    }
  }
  function draw(time) {
    locate(previousTime ? Math.max(0, Math.min(time - previousTime, 80)) : 0)
    previousTime = time
    frame = requestAnimationFrame(draw)
  }
  function lift() {
    if (ghost || !row.isConnected) return
    dragging = true
    cancelDrag = cancel
    platform.pulse('pickup')
    ghost = row.cloneNode(true)
    ghost.classList.add('floating')
    ghost.setAttribute('aria-hidden','true')
    for (const el of [line,ghost]) {
      el.style.width = `${bounds.width}px`
      el.style.left = `${bounds.left}px`
    }
    document.body.append(ghost,line)
    row.classList.add('origin')
    draw(performance.now())
  }
  handle.onpointermove = e => {
    if (e.pointerId !== pointerId) return
    pointer = e.clientY
    if (ghost || Math.hypot(e.clientX-x, pointer-y) < 6) return
    if (handle.classList.contains('grip')) lift()
    else clearTimeout(timer)
  }
  function end(commit) {
    clearTimeout(timer)
    if (ghost && commit) locate()
    cancelAnimationFrame(frame)
    handle.onpointermove = handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = null
    window.removeEventListener('blur', cancel)
    window.removeEventListener('keydown', escape)
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId)
    if (!ghost) return
    dragging = false
    cancelDrag = null
    platform.pulse('drop')
    ghost.remove()
    line.remove()
    row.classList.remove('origin')
    $('.receiving')?.classList.remove('receiving')
    // Подавляем click, следующий за pointerup, но оставляем короткое нажатие.
    handle.onclick = null
    if (commit && (target.to !== from || target.at !== index)) move(from,index,target.to,target.at)
    else if (page === 'joint') renderJoint()
    setTimeout(() => { handle.onclick = () => moveMenu(from,index) }, 100)
  }
  const cancel = () => end(false)
  const escape = e => { if (e.key === 'Escape') cancel() }
  handle.onpointerup = e => { pointer = e.clientY; end(true) }
  handle.onpointercancel = handle.onlostpointercapture = cancel
  timer = setTimeout(lift, 420)
  window.addEventListener('blur', cancel)
  window.addEventListener('keydown', escape)
}
function tape(data) {
  return `<div class="cassette"><section>
    <h3>Мастер-копия</h3>
    <p>Концерты <b>${data.concerts.length}</b></p>
    <p>Песни <b>${data.songs.length}</b></p>
    <p>Теги <b>${data.tags.length}</b></p>
    </section><div class="reels"><i></i><span>DO YOU JAZZ? &nbsp;●&nbsp; ${version}</span><i></i></div></div>`
}
let offline = 'Подготовка к работе без сети…'
let offlineReady = platform.native
let lab, updateTimer, available, offered
function updateSafe() {
  return !document.hidden && !saving && !dragging && !lab?.busy() && !$('dialog[open]') &&
    (db ? page === 'home' && $('#cards')?.scrollTop === 0 : idleEntry())
}
function offerUpdate(back) {
  offered = available.revision
  const message = available.version === version ? 'Готово исправление для этой версии.' :
    `Сейчас у вас ${esc(version)}. Новая версия уже загружена.`
  sheet(`Доступна ${available.version}`,`<p>${message}</p>
    <p class="hint">Обновится только это окно. Библиотека останется на месте.${db && !personal() ? ' После обновления потребуется снова войти.' : ''}</p>
    <div class="actions"><button type="button" class="key" id="laterUpdate">Позже</button>
    <button type="button" class="key brass" id="installUpdate">Обновить</button></div>`,null,null,back)
  $('#laterUpdate').onclick = () => $('.dismiss',dialog).click()
  $('#installUpdate').onclick = () => location.reload()
}
function tryUpdate() {
  if (!available || offered === available.revision) return
  clearTimeout(updateTimer)
  updateTimer = setTimeout(() => {
    if (available && offered !== available.revision && updateSafe()) offerUpdate()
  }, 1800)
}
function updateReady(release) {
  available = release
  const button = $('#checkApp') || $('.check-version')
  if (button && !button.disabled) button.textContent = release ? 'Обновить приложение' : 'Проверить обновления'
  tryUpdate()
}
async function checkVersion(button) {
  if (!('serviceWorker' in navigator)) return notice('В этом браузере обновления недоступны')
  const inMenu = button.id === 'checkApp'
  const report = text => inMenu ? feedback(dialog,text) : notice(text)
  if (lab?.busy()) return report('Сначала остановите воспроизведение и таймер.')
  if (!db && !idleEntry()) return report('Сначала завершите или сбросьте ввод пароля.')
  button.disabled = true
  button.textContent = 'Проверяем…'
  try {
    if (!available) await platform.checkUpdate(true)
    if (!button.isConnected || (inMenu && !dialog.open)) return
    if (!available) return report(`Установлена последняя версия · ${version}`)
    if (inMenu || updateSafe()) offerUpdate(inMenu ? backstage : null)
    else report('Обновление загружено. Завершите начатое действие.')
  } catch {
    if (button.isConnected) report('Не удалось проверить обновления. Проверьте интернет и повторите.')
  } finally {
    button.disabled = false
    button.textContent = available ? 'Обновить приложение' : 'Проверить обновления'
  }
}
function resume() {
  if (document.hidden || platform.native) return
  if (navigator.onLine && 'serviceWorker' in navigator) platform.checkUpdate().catch(() => {})
  tryUpdate()
}
document.addEventListener('visibilitychange',resume)
window.addEventListener('pageshow', e => { if (e.persisted) resume() })
window.addEventListener('online',resume)
function updateStatus(text) {
  offline = text
  if ($('#offline')) $('#offline').textContent = text
}
async function cacheApp() {
  if (platform.native) return
  const firstVisit = !navigator.serviceWorker?.controller
  const progress = event => {
    const data = event.data
    if (data?.type === 'jazz-progress') updateStatus(`Подготовка к работе без сети: ${data.done} из ${data.total}`)
  }
  try {
    navigator.serviceWorker?.addEventListener('message', progress)
    if (!await platform.prepareOffline(updateReady)) throw new Error()
    offlineReady = true
    renderGroup()
    updateStatus('Готово к работе без сети')
    if (firstVisit && !dialog.open && !$('#notice').textContent) notice(offline)
  } catch {
    updateStatus('Не удалось проверить офлайн-версию. Откройте приложение при подключении к интернету.')
  } finally {
    navigator.serviceWorker?.removeEventListener('message', progress)
    resume()
  }
}
function releaseNotes(back) {
  sheet('Что нового', `<section class="bulletin">
    <p class="edition">DO YOU JAZZ? &nbsp; · &nbsp; ${version}</p>
    <h3>${back ? 'Новое в этой версии' : 'Приложение обновилось'}</h3>
    <p><b>Что изменилось.</b> В истории видны авторы, название и дата до и после правки. У перемещённых песен указаны обе позиции.</p>
    <p><b>Нужно согласовать.</b> Если правки разошлись, вся группа может открыть оба сет-листа. Решение принято, только когда оба автора выбрали один вариант.</p>
    <p><b>На сцене.</b> В любом варианте нажмите «Весь лист» → «Открыть на сцене». Переключать лист будете только вы.</p>
    </section>
    <button class="key brass" type="button" id="gotIt">${back ? 'За кулисы' : 'К концертам'}</button>`,
    null,null,back)
  $('#gotIt').onclick = () => $('.dismiss',dialog).click()
}
function backstage() {
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches
  sheet('За кулисами', `${tape(db)}
    <button type="button" class="key" id="clubProfiles">${icon('ticket')}Участники и выход</button>
    <p>Репертуар, теги, концерты с обложками и архив. Один файл JSON.</p>
    <div class="actions">
      <button class="key brass" type="button" id="export">${icon('export')}Экспорт</button>
      <button class="key" type="button" id="import">${icon('import')}Импорт</button>
    </div>
    ${!platform.native && navigator.canShare ? '<button type="button" id="share">Поделиться копией</button>' : ''}
    ${platform.native ? '' : `<section class="offline-note">
      <p id="offline" role="status">${esc(offline)}</p>
      <p class="hint">Мастер-копия содержит местную библиотеку. Опубликованная программа хранится отдельно.</p>
      ${!standalone ? '<p class="hint">На iPhone: в Safari нажмите «Поделиться» → «На экран Домой». Для работы запустите приложение с иконки, пока есть интернет.</p>' : ''}
      <button class="key" type="button" id="checkApp">${available ? 'Обновить приложение' : 'Проверить обновления'}</button>
    </section>`}
    <div class="actions">
      <button type="button" class="key" id="notes">Что нового</button>
      <button type="button" class="key" id="lab">Временные тесты</button>
    </div>`)
  $('#notes').onclick = () => releaseNotes(backstage)
  if ($('#checkApp')) $('#checkApp').onclick = e => checkVersion(e.currentTarget)
  $('#clubProfiles').onclick = () => clubPanel(backstage,group.hasEdits)
  $('#import').hidden = !canEdit()
  $('#lab').onclick = async e => {
    const button = e.currentTarget
    try {
      lab = await import('./lab.js')
      if (dialog.open && button.isConnected) lab.openLab(sheet,backstage)
    } catch {
      if (button.isConnected) feedback(dialog,'Тесты пока недоступны. Проверьте загрузку приложения.')
    }
  }
  const write = async share => {
    try {
      const result = await platform.exportTape(db, share)
      if (result) feedback(dialog, 'Мастер-копия сохранена.')
    } catch (e) {
      if (e.name !== 'AbortError') feedback(dialog, 'Не удалось сохранить копию. Попробуйте другую папку.')
    }
  }
  $('#export').onclick = () => write(false)
  if ($('#share')) $('#share').onclick = () => write(true)
  $('#import').onclick = async e => {
    const button = e.currentTarget
    try {
      const imported = await platform.importTape()
      if (!imported || !button.isConnected || !dialog.open) return
      sheet('Данные из файла', `${tape(imported)}
        <p>Импорт заменит все песни, теги, концерты и архив на этом устройстве. Вернуть прежние данные можно только из другой копии.</p>`,
        () => commit(imported, () => {
          closeSheets()
          filters.clear()
          query = ''
          archive = false
          show('home')
          notice('Мастер-копия восстановлена')
        }), 'Заменить всё', backstage)
    } catch {
      feedback(dialog, 'Не удалось прочитать мастер-копию Do You Jazz? Проверьте файл. Библиотека сохранилась.')
    }
  }
}
dialog.addEventListener('close',() => {
  if (page === 'joint') renderJoint()
})
window.jazzBack = () => {
  if (saving) return true
  if (cancelDrag) { cancelDrag(); return true }
  const open = $('#art[open], #confirm[open]') || $('#modal[open]')
  if (open) { $('.dismiss',open).click(); return true }
  if (!db) return clubBack()
  if (page === 'picker') show('editor')
  else if (page !== 'home') goHome()
  else return false
  return true
}
document.addEventListener('click', e => {
  if (saving || dragging || $('dialog.closing')) { e.preventDefault(); e.stopPropagation() }
}, true)

async function openStudio(unsaved) {
  watchSession(() => {
    // A grant change affects the next screen. Revocation still locks immediately.
    if (page === 'shared') group.refresh()
    else location.reload()
  },activity => {
    if (activity > (group.state.latest?.activity || 0)) group.refresh()
  })
  try {
    db = await platform.load(version,!personal())
  } catch {
    stage.innerHTML = `<div class="empty"><h2>Не удалось открыть библиотеку</h2>
      <p>Проверьте доступ к хранилищу устройства. Данные не заменены.</p>
      <button class="key brass">Повторить</button></div>`
    $('button',stage).onclick = () => location.reload()
    return
  }
  $$('nav [data-page]').forEach(b => b.onclick = () => {
    if (b.dataset.page === 'home' && ['editor','shared','joint'].includes(page)) goHome()
    else if (b.dataset.page === 'editor' && ['joint','shared'].includes(page)) return
    else if (b.dataset.page === 'editor' && !current() && group.state.latest) {
      onStage = group.state.latest
      show('shared')
    }
    else show(b.dataset.page)
  })
  $('#backstage').onclick = backstage
  $('#backstage').disabled = false
  show('home')
  group.start()
  if (!personal()) notice(unsaved ? 'Не удалось запомнить вход. Сеанс временный.' : 'Временный вход · библиотека доступна для чтения')
  if (platform.upgraded) releaseNotes()
}
cacheApp()
enterClub({sheet,openStudio,esc,checkVersion,tryUpdate}).catch(() => {
  stage.innerHTML = `<div class="empty"><h2>Не удалось открыть клуб</h2>
    <p>Проверьте доступ к памяти устройства. Библиотека не заменена.</p>
    <button class="key brass">Повторить</button></div>`
  $('button',stage).onclick = () => location.reload()
})
