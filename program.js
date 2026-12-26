import {active,canEdit,personal,request,savedProgram} from './session.js'

// `latest` can advance while the stage still holds a previous immutable snapshot.
export function clubProgram(changed) {
  const state = {latest:null,checked:0,saved:false,busy:false,error:''}
  let loading, publishing = false
  function accept(copy,saved) {
    if (!active() || copy.revision < (state.latest?.revision || 0)) return
    state.latest = copy.revision ? copy : null
    state.checked = copy.checked
    state.saved = saved
    state.error = ''
  }
  async function receive(result) {
    if (!active()) return
    const previous = state.latest
    if (!Number.isSafeInteger(result.revision) || result.revision < 0 ||
        (result.revision && !result.show && previous?.revision !== result.revision)) throw new Error()
    const copy = {...(result.show || !result.revision ? result : previous),checked:Date.now()}
    accept(copy,false)
    if (!personal()) return
    try {
      const stored = await savedProgram(copy)
      if (stored) accept(stored,true)
    } catch { /* A storage failure must not turn an acknowledged publication into a retry. */ }
  }
  function refresh() {
    if (loading) return loading
    if (!active() || publishing || document.hidden) return
    if (!navigator.onLine) return changed()
    state.busy = true
    changed()
    loading = request('program',{known:state.latest?.revision || 0})
      .then(receive)
      .catch(() => { state.error = 'Не удалось обновить' })
      .finally(() => {
        loading = null
        state.busy = false
        if (active()) changed()
      })
    return loading
  }
  async function start() {
    if (personal()) {
      try {
        const copy = await savedProgram()
        if (copy && (!copy.revision || copy.show?.sets)) accept(copy,true)
      } catch { /* Try the server even if local storage is unavailable. */ }
    }
    changed()
    window.addEventListener('online',refresh)
    window.addEventListener('offline',changed)
    document.addEventListener('visibilitychange',refresh)
    await refresh()
  }
  async function publish(show,base) {
    if (!canEdit() || publishing) throw new Error('Публикация недоступна.')
    if (!navigator.onLine) throw new Error('Для публикации нужен интернет. Черновик сохранён на устройстве.')
    publishing = true
    try {
      await loading
      const result = await request('publish',{base,show})
      await receive(result)
      return result.revision
    } finally {
      publishing = false
      if (active()) changed()
    }
  }
  return {state,start,refresh,publish}
}
