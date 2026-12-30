// The projection contains only the fields that the shared editor can change.
// Set membership and track titles always come from the published concert.
export function differences(before,after) {
  const delta = {}
  for (const key of ['name','date']) if (before[key] !== after[key]) delta[key] = after[key]
  after.sets.forEach((set,i) => {
    if (set.some((song,j)=>song.id !== before.sets[i][j].id)) delta['set'+i] = set.map(s=>s.id)
  })
  return delta
}

export function draft(base,original,show,sent = null) {
  const changes = differences(original,show)
  if (!sent && !Object.keys(changes).length) return null
  return {id:crypto.randomUUID(),base,original,show,changes,sent}
}

// Freeze the request BEFORE transmission. While its outcome is unknown, more
// local changes may be made, even a move back to the original position.
export function sending(work) {
  if (!work || work.sent || work.conflicts) return work
  const {id,base,show,changes,confirmedOwn} = work
  const sent = {operation:id,base,showId:show.id,changes,show}
  if (confirmedOwn!==undefined) sent.confirmedOwn = confirmedOwn
  return {...work,sent}
}

export function acknowledged(work,operation,reply) {
  if (!work || work.sent?.operation !== operation) return work
  if (reply.waiting) return {...work,waiting:true}
  if (reply.conflicts) {
    // A rejected request wrote nothing. If edited in flight, try the combined
    // intent first, against the same baseline, before showing a conflict.
    if (work.id !== operation) return draft(work.base,work.original,work.show)
    return {...work,sent:null,conflicts:reply.conflicts,own:!!reply.activity,unknownAuthor:reply.unknownAuthor,
      against:{revision:reply.revision,show:reply.show,author:reply.author}}
  }
  if (!Number.isSafeInteger(reply.applied) || reply.applied < work.base || reply.applied > reply.revision)
    throw new Error('Нет подтверждения от клуба.')
  if (work.id === operation) return null
  // Only replay what the user changed *after* the acknowledged edit. Using
  // the full latest server head as a base would overwrite concurrent edits.
  const tail = draft(reply.applied,work.sent.show,work.show)
  const next = tail && compare(tail,reply)
  // A concurrent tail needs to reach the shared review, not just this device.
  if (reply.activity && next?.conflicts && !next.conflicts.includes('program'))
    return draft(work.base,work.sent.show,work.show)
  return next
}

// A receipt only covers the frozen request. Other fields might have changed
// before it was applied, or later, before a retry received the current head.
// A pending choice also needs fresh options when another editor writes again.
export function compare(work,{revision,baseline,show,author}) {
  const against = {revision,show,author}
  if (baseline > work.base || work.original.id !== show.id || work.conflicts?.includes('program'))
    return {...work,id:crypto.randomUUID(),conflicts:['program'],against}
  const remote = differences(work.against?.show || work.original,show)
  const different = differences(show,work.show)
  const conflicts = Object.keys(work.changes).filter(k=>
    k in different && (k in remote || work.conflicts?.includes(k)))
  const review = {...work,id:crypto.randomUUID(),conflicts,against}
  return conflicts.length ? review : resolved(review,[])
}

export function resolved(work,mine) {
  if (work.conflicts.includes('program')) return null
  const {revision,show} = work.against
  if (work.own) {
    const local = {...work.show,sets:work.show.sets.slice()}
    for (const key of work.conflicts) {
      if (mine.includes(key)) continue
      if (key.startsWith('set')) {
        const i = Number(key.slice(3))
        local.sets[i] = work.original.sets[i]
      } else local[key] = work.original[key]
    }
    const next = draft(work.base,work.original,local)
    return next && {...next,confirmedOwn:revision}
  }
  const merged = {...show,sets:show.sets.slice()}
  for (const key of Object.keys(work.changes)) {
    if (work.conflicts.includes(key) && !mine.includes(key)) continue
    if (key.startsWith('set')) {
      const index = Number(key.slice(3))
      merged.sets[index] = work.show.sets[index]
    } else merged[key] = work.show[key]
  }
  return draft(revision,show,merged)
}
