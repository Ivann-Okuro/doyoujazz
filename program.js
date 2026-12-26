import {active,canEdit,personal,request,savedProgram} from './session.js'
import {draft,sending,acknowledged,compare,resolved} from './edits.js'
import {programSnapshot} from './library.js'

// The stage holds an immutable edition. Only the editor sees pending changes.
export function clubProgram(changed) {
  const state = {latest:null,work:null,checked:0,saved:false,busy:false,error:''}
  let loading, publishing = false, timer
  function accept(record,saved) {
    if (!active() || !record || record.revision < (state.latest?.revision || 0)) return
    const {work,...copy} = record
    state.latest = copy.revision ? copy : null
    state.work = work || null
    state.checked = copy.checked
    state.saved = saved
    state.error = ''
  }
  async function store(change) {
    const record = await savedProgram(change)
    accept(record,true)
    return record
  }
  async function receive(result,operation) {
    if (!active()) return
    const {show,revision,baseline,author,published} = result
    if (!Number.isSafeInteger(revision) || revision < 0 ||
        (revision && !show && state.latest?.revision !== revision)) throw new Error()
    const copy = {...(show || !revision ? {revision,baseline,show,author,published} : state.latest),checked:Date.now()}
    if (personal()) {
      try {
        await store(old => {
          if (!active() || (operation && !old)) return old
          const head = old?.revision > revision ? old : copy
          let work = operation ? acknowledged(old.work,operation,result) : old?.work
          if (work?.conflicts && work.against.revision < head.revision) work = compare(work,head)
          return {...head,work}
        })
        return
      } catch (error) {
        // Keep the exact unacknowledged operation for the next delivery.
        if (operation) throw error
      }
    }
    accept({...copy,work:state.work},false)
  }
  function schedule(delay=600) {
    clearTimeout(timer)
    if (navigator.onLine && canEdit() && state.work && !state.work.conflicts)
      timer = setTimeout(refresh,delay)
  }
  async function sync() {
    if (personal()) {
      try {
        await store(old => {
          if (!canEdit() || !old?.work || old.work.conflicts || old.work.sent) return old
          return {...old,work:sending(old.work)}
        })
      } catch {
        if (state.work) throw new Error()
      }
    }
    const sent = state.work?.sent
    if (!sent || !canEdit()) {
      await receive(await request('program',{known:state.latest?.revision || 0}))
      return
    }
    const {operation,base,showId,changes} = sent
    const reply = await request('amend',{operation,base,showId,changes})
    await receive(reply,operation)
  }
  function refresh() {
    if (loading) return loading
    if (!active() || publishing || document.hidden) return
    clearTimeout(timer)
    if (!navigator.onLine) return changed()
    state.busy = true
    changed()
    loading = sync().then(() => schedule())
      .catch(e => {
        state.error = e.code === 'forbidden' ? 'Нет права на запись' :
          state.work ? 'Нет подтверждения · нажмите «Обновить»' : 'Не удалось обновить'
        if (e.code === 'offline') schedule(30000)
      })
      .finally(() => {
        loading = null
        state.busy = false
        if (active()) changed()
      })
    return loading
  }
  async function start() {
    if (personal()) {
      try { await store() } catch { /* A connected device can still read. */ }
    }
    changed()
    window.addEventListener('online',refresh)
    window.addEventListener('offline',changed)
    document.addEventListener('visibilitychange',refresh)
    await refresh()
  }
  async function edit(view,show) {
    if (!canEdit() || publishing) throw new Error('Редактирование недоступно.')
    if (!show.name.trim() || /[\p{Cc}\p{Cs}]/u.test(show.name))
      throw new Error('Проверьте название концерта.')
    let stale = false
    await store(old => {
      // The previous save can be confirmed while the next dialog is open.
      // Continue only if the displayed content still matches in full.
      const confirmed = view.id && !old?.work && old?.show && !(old.baseline > view.revision) &&
        JSON.stringify(programSnapshot(view.show)) === JSON.stringify(programSnapshot(old.show))
      if (!canEdit() || !old?.show || old.work?.conflicts ||
          (!confirmed && (old.work?.id !== view.id || (!old.work && old.revision !== view.revision)))) {
        stale = true
        return old
      }
      const work = draft(old.work?.base ?? old.revision,old.work?.original || old.show,show,old.work?.sent)
      return {...old,work}
    })
    changed()
    if (stale) throw new Error('Программа обновилась. Закройте окно и проверьте правку заново.')
    schedule()
  }
  async function resolve(id,mine) {
    let stale = false
    await store(old => {
      if (!canEdit() || old?.work?.id !== id || !old.work.conflicts) {
        stale = true
        return old
      }
      return {...old,work:resolved(old.work,mine)}
    })
    changed()
    if (stale) throw new Error('Программа обновилась. Закройте окно и сравните варианты заново.')
    schedule(0)
  }
  async function publish(show,base) {
    if (!canEdit() || publishing) throw new Error('Публикация недоступна.')
    if (!navigator.onLine) throw new Error('Для публикации нужен интернет. Черновик сохранён на устройстве.')
    publishing = true
    try {
      await loading
      if (state.work || (await savedProgram())?.work)
        throw new Error('Сначала завершите правки в «Программе группы».')
      const result = await request('publish',{base,show})
      await receive(result)
      return result.revision
    } finally {
      publishing = false
      if (active()) changed()
    }
  }
  async function hasEdits() {
    if (state.work) return true
    // A second tab may have edited after this one last read the outbox.
    try { return !!(await savedProgram())?.work } catch { return true }
  }
  return {state,start,refresh,publish,edit,resolve,hasEdits}
}
