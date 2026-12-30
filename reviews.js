import {canEdit,memberId} from './session.js'
import {differences} from './edits.js'
import {programText} from './library.js'

const setIndex = key => Number(key.slice(3))
const label = key => key==='name' ? 'Название' : key==='date' ? 'Дата' : `Сет ${setIndex(key)+1}`
const valueOf = (show,key) => key.startsWith('set') ? show.sets[setIndex(key)].map(s=>s.id) : show[key]
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b)
function replaceField(show,key,value) {
  if (!key.startsWith('set')) return {...show,[key]:value}
  const sets = show.sets.slice(), i = setIndex(key)
  const songs = new Map(sets[i].map(s=>[s.id,s]))
  sets[i] = value.map(id=>songs.get(id))
  return {...show,sets}
}

export function reviewSheets({group,sheet,esc,when,dateLabel,feedback,notice,dialog,copyText,stageVariant}) {
  const $ = selector => dialog.querySelector(selector)
  const each = (selector,fn) => dialog.querySelectorAll(selector).forEach(fn)
  const button = (attr,text,brass=false) =>
    `<button type="button" class="key ${brass?'brass':''}" ${attr}>${esc(text)}</button>`
  const fieldText = (key,value) => esc(key==='date' ? dateLabel(value) : value)
  function delta(show,key,before,after,heading=label(key)) {
    if (!key.startsWith('set')) return `<div class="diff-meta"><b>${esc(heading)}</b>
      <div>${before===null?'':`<span>${fieldText(key,before)}</span> → `}<strong>${fieldText(key,after)}</strong></div></div>`
    const songs = new Map(show.sets[setIndex(key)].map(s=>[s.id,s.title]))
    return `<section class="set changes ${before?'compared':''}"><div class="band"><h3>${esc(heading)}</h3></div>
      ${before && same(before,after)?'<p class="unchanged">Порядок не изменился</p>':''}
      ${after.map((id,i)=>{
        const old = before?.indexOf(id) ?? -1
        const changed = old!==i && old>=0
        return `<div class="change-row ${changed?'moved':''}"><span>${String(i+1).padStart(2,'0')}</span>
          <span>${esc(songs.get(id))}</span>${changed?`<b>${old+1} → ${i+1}</b>`:''}</div>`
      }).join('')}</section>`
  }
  function filter() {
    const toggle = $('#onlyDiff')
    if (!toggle) return
    toggle.onclick = () => {
      const reduced = $('form').classList.toggle('only-diff')
      toggle.setAttribute('aria-pressed',reduced)
      toggle.textContent = reduced ? 'Показать весь сет' : 'Показать только отличия'
    }
  }
  function full(show,heading,back,open) {
    const text = `${show.name} · ${dateLabel(show.date)}\n\n${programText(show,false)}`
    sheet(heading,`${open?button('id="stageVariant"','Открыть на сцене',true):''}
      <div class="bulletin full-list">${esc(text)}</div>
      ${button('id="copyVariant"','Копировать сет-лист')}${button('id="backToDiff"','Назад',true)}`,null,null,back)
    $('#backToDiff').onclick = back
    if (open) $('#stageVariant').onclick = open
    $('#copyVariant').onclick = async () => {
      try { await copyText(text); feedback(dialog,'Скопировано') }
      catch { feedback(dialog,'Выделите и скопируйте текст листа.') }
    }
  }
  function discuss(id,message='') {
    const head = group.state.latest
    const panels = Object.values(head?.reviews || {})
    const panel = panels.find(p=>p.id===id) || panels[0]
    if (!panel) return journal()
    const {options,votes,key,original} = panel
    const mine = options.findIndex(o=>o.id===memberId())
    const eligible = canEdit() && mine>=0
    const voted = votes.map((v,i)=>v===null ? `${esc(options[i].name)}: выбор не сделан` :
      `${esc(options[i].name)}: вариант ${v+1}`).join('<br>')
    const selection = panels.length<2 ? '' : `<label>Спорная правка<select id="dispute">
      ${panels.map(p=>`<option value="${p.id}" ${p===panel?'selected':''}>${label(p.key)}</option>`).join('')}</select></label>`
    const note = !eligible ? 'Решение принимают оба автора правки.' : !navigator.onLine ?
      'Вы видите сохранённые варианты. Для выбора нужна сеть.' :
      'Итог изменится, когда оба автора выберут один вариант.'
    const summary = votes.every(v=>v!==null) ? 'Мнения разделились' : 'Нужно согласовать'
    const filterButton = key.startsWith('set') && original ? button('id="onlyDiff" aria-pressed="false"','Показать только отличия') : ''
    const source = original===null ? '<p class="hint">Правки начаты до появления истории.</p>' :
      `<details class="review-origin"><summary>Было · №${panel.base}</summary>
        ${delta(head.show,key,null,original)}</details>`
    sheet(summary,`${selection}<div><h3>${label(key)}</h3><p class="joint-hint">${note}</p>
      <p class="voters">${voted}</p></div>
      ${message?`<p class="review-message" role="status">${esc(message)}</p>`:''}
      ${source}${filterButton}
      <div class="review-options">${options.map((option,i)=>{
        const selected = mine>=0 && votes[mine]===i
        const accept = votes[1-mine]===i
        const text = selected ? `Ваш выбор · ${i+1}` : accept ? `Согласиться · ${i+1}` : `Выбрать вариант ${i+1}`
        return `<div class="review-option">${delta(head.show,key,original,option.value,`${i+1} · ${option.name}`)}
          <div class="actions">${button(`data-full="${i}"`,'Весь лист')}
          ${eligible?button(`data-vote="${i}" ${selected || !navigator.onLine?'disabled':''}`,text,!selected):''}</div></div>`
      }).join('')}</div>
      <p class="hint">Для группы пока действует №${head.revision}. Открытый на сцене лист останется прежним.</p>
      ${button(`id="checkReview" data-activity="${head.activity}"`,'Обновить решение')}`)
    if ($('#dispute')) $('#dispute').onchange = e=>discuss(e.target.value)
    filter()
    each('[data-full]',(el,i)=>el.onclick=()=>{
      // A complete candidate includes this author's other disputed fields.
      let show = head.show
      for (const item of panels) {
        const option = item.options.find(o=>o.id===options[i].id)
        if (option) show = replaceField(show,item.key,option.value)
      }
      full(show,`Вариант · ${options[i].name}`,()=>discuss(panel.id),
        ()=>stageVariant(head,show,options[i].name))
    })
    const form = $('form')
    const update = async choice => {
      each('[data-vote],#checkReview',el=>el.disabled=true)
      try {
        let decided = false
        if (choice===undefined) await group.refresh()
        else decided = await group.vote(panel,choice)
        if (!form.isConnected || !dialog.open) return
        const pending = Object.values(group.state.latest.reviews || {})
        if (!pending.length) {
          dialog.close()
          notice(`Согласовано · №${group.state.latest.revision}`)
        } else discuss(panel.id,decided?'Вариант согласован. Остались другие правки.':
          choice===undefined ? group.state.error : 'Ваш выбор сохранён.')
      } catch (e) {
        if (form.isConnected && dialog.open) discuss(panel.id,e.message)
      }
    }
    $('#checkReview').onclick = ()=>update()
    each('[data-vote]',(el,i)=>el.onclick=()=>update(i))
  }

  function journal(entries=group.state.latest?.history,older=false) {
    if (!entries?.length) return
    const {latest,seen,work} = group.state
    const actions = []
    const more = entries.length===7
    const visible = more ? entries.slice(0,-1) : entries
    function restore(item,key,value,title) {
      if (!canEdit() || work || item.baseline!==latest.baseline || latest.reviews?.[key] ||
          same(valueOf(latest.show,key),value)) return ''
      if (item.decision && (latest.versions?.[key]!==item.revision ||
          !item.decision.options.some(o=>o.id===memberId()))) return ''
      const index = actions.push({key,value,title,reopen:item.decision && item.revision})-1
      return button(`data-restore="${index}"`,title)
    }
    const rows = visible.map((item,i)=>{
      const prev = entries[i+1]
      const {show,revision,decision} = item
      const publication = !prev || prev.baseline!==item.baseline
      const keys = publication ? [] : Object.keys(differences(prev.show,show))
      const heading = decision ? `Согласовано · ${label(decision.key)}` : publication ?
        (item.kind==='initial'?'Начало истории':'Публикация') : keys.map(label).join(' · ')
      const content = decision ? `<p class="hint">${decision.options.map(o=>esc(o.name)).join(' и ')} выбрали вариант ${decision.choice+1}.</p>
        ${decision.options.map((o,n)=>delta(show,decision.key,decision.original,o.value,
          `${n===decision.choice?'✓ ':''}${n+1} · ${o.name}`)+restore(item,decision.key,o.value,`Предложить вариант ${n+1}`)).join('')}` :
        publication ? `<p>${esc(show.name)} · ${dateLabel(show.date)}</p>` :
        keys.map(key=>delta(show,key,valueOf(prev.show,key),valueOf(show,key))+
          restore(item,key,valueOf(prev.show,key),`Вернуть «${label(key)}» до №${revision}`)).join('')
      return `<details class="journal-item" ${i===0 || (seen && revision>seen)?'open':''}>
        <summary>№${revision} · ${esc(heading)}<small>${esc(item.author)} · ${when(item.published)}</small></summary>
        <div class="journal-body">${content}${button(`data-edition="${i}"`,`Весь лист №${revision}`)}</div></details>`
    }).join('')
    const newer = !older && seen && entries[0].revision>seen
    const intro = newer ? `После просмотра №${seen} · новых редакций: ${entries[0].revision-seen}` :
      'Нажмите на редакцию, чтобы посмотреть изменения.'
    sheet('Что изменилось',`<p class="hint">${intro}</p>
      ${rows.includes('change-row')?button('id="onlyDiff" aria-pressed="false"','Показать только отличия'):''}
      <div class="journal">${rows}</div>${more ? button('id="earlier"','Раньше') : ''}
      ${older ? button('id="recent"','К последним правкам') : ''}`)
    if (!older) group.seen(entries[0].revision).catch(()=>{})
    const back = () => journal(entries,older)
    filter()
    each('[data-edition]',(el,i)=>el.onclick=()=>full(visible[i].show,`Редакция №${visible[i].revision}`,back))
    if ($('#recent')) $('#recent').onclick = ()=>journal()
    if ($('#earlier')) $('#earlier').onclick = async e => {
      const el = e.currentTarget
      el.disabled = true
      try {
        const page = await group.earlier(visible.at(-1).revision)
        if (el.isConnected && dialog.open) journal(page,true)
      } catch (e) { if (el.isConnected) feedback(dialog,e.message) }
      finally { el.disabled=false }
    }
    each('[data-restore]',(el,i)=>el.onclick=()=>{
      const {key,value,title,reopen} = actions[i]
      const next = replaceField(latest.show,key,value)
      const note = reopen ? 'Второй автор увидит ваше предложение. Для замены нужно его согласие.' :
        'Изменится только это поле. После отправки появится новая редакция.'
      sheet(reopen?'Согласовать заново?':'Вернуть правку?',`<p>${esc(title)}. ${note}</p>
        ${delta(next,key,valueOf(latest.show,key),value)}`,async()=>{
        const form = $('form')
        $('button[type=submit]').disabled=true
        try {
          if (reopen) await group.reopen(reopen)
          else await group.edit({revision:latest.revision,show:latest.show},next)
          if (form.isConnected) dialog.close()
          notice(reopen?'Вариант предложен повторно':'Правка сохранена на устройстве')
        } catch (e) {
          if (form.isConnected) { feedback(dialog,e.message); $('button[type=submit]').disabled=false }
        }
      },reopen?'Предложить':'Вернуть',back)
    })
  }
  return {discuss,journal}
}
