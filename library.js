export const kinds = {
  Concert:'концерт', Restaurant:'ресторан', Corporate:'корпоратив', Other:'другое'
}
export const covers = {
  Sax:'Саксофонист', Mic:'Микрофон', Piano:'Рояль', Bass:'Бас-гитара', Violin:'Скрипка',
  Drums:'Барабаны', Trumpet:'Труба', Vinyl:'Пластинка', Phones:'Наушники', Tape:'Кассета',
  Candles:'При свечах', Toast:'Бокалы', City:'Ночной город', Winter:'Зимний вечер',
  Disco:'Диско', Guitar:'Гитара'
}
export function day(offset = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')
}
export const newId = () => crypto.randomUUID()
export const currentShow = db => db.concerts.find(c => c.id === db.currentId) || db.concerts[0]
export const replace = (rows, item) => rows.some(row => row.id === item.id)
  ? rows.map(row => row.id === item.id ? item : row) : [...rows, item]

export function saveShow(db, show) {
  return {...db, concerts:replace(db.concerts, show), currentId:show.id}
}
export function removeShow(db, show) {
  const concerts = db.concerts.filter(c => c.id !== show.id)
  const currentId = db.currentId === show.id ? concerts[0]?.id ?? null : db.currentId
  return {...db, concerts, currentId}
}

// Reconcile future shows only. Never edit tag/song objects in place:
// an archived set may reference the same objects as the live catalogue.
export function updateSongs(db, songs, today = day()) {
  const tracks = new Map(songs.map(song => [song.id, song]))
  const concerts = db.concerts.map(c => c.date < today ? c : {
    ...c, sets:c.sets.map(set => set.map(s => tracks.get(s.id)).filter(Boolean))
  })
  return {...db, songs, concerts}
}
export function updateTags(db, tags, today = day()) {
  const labels = new Map(tags.map(tag => [tag.id, tag]))
  const songs = db.songs.map(s => ({...s, tags:s.tags.map(t => labels.get(t.id)).filter(Boolean)}))
  return updateSongs({...db, tags}, songs, today)
}
export function selectSongs(show, songs, chosen, target) {
  const byId = new Map(songs.map(s => [s.id, s]))
  const pending = new Set(chosen)
  const sets = show.sets.map(set => set.filter(s => pending.delete(s.id)))
  for (const id of pending) if (byId.has(id)) sets[target].push(byId.get(id))
  return {...show, sets}
}
export function moveSong(show, from, index, to, at) {
  const sets = show.sets.map(set => set.slice())
  const [song] = sets[from].splice(index, 1)
  if (to != null) sets[to].splice(at, 0, song)
  return {...show, sets}
}
// A publication is a snapshot, never the editable concert or the whole tape.
export function programSnapshot({id,name,date,sets}) {
  return {id,name,date,sets:sets.map(set => set.map(({id,title}) => ({id,title})))}
}
export function programText(show, withEmoji) {
  return show.sets.map((set, i) => [`СЕТ ${i + 1}`, ...set.map((s, j) => {
    const suffix = withEmoji && s.tags.length ? '  ' + s.tags.map(t => t.emoji).join(' ') : ''
    return `${j + 1}. ${s.title}${suffix}`
  })].join('\n')).join('\n\n')
}

export function encodeTape(library) {
  return JSON.stringify({format:'Do-You-Jazz', schema:1, library})
}

// Same portable format as Backup.kt. Rebuild known fields only; reject broken
// references, repeated IDs and malformed dates before showing the preview.
function check(ok) {
  if (!ok) throw new Error('Неверный формат мастер-копии')
}
function text(s, max = 120) {
  check(typeof s === 'string' && s.trim() && s.length <= max)
  return s
}
function unique(rows, parse) {
  check(Array.isArray(rows))
  const result = rows.map(parse)
  check(new Set(result.map(row => row.id)).size === rows.length)
  return result
}
function parseTag({name, emoji, color, id}) {
  check(Number.isInteger(color) && color === (color | 0))
  return {name:text(name), emoji:text(emoji, 24), color, id:text(id, 128)}
}
function parseSong({title, tags, id}) {
  return {title:text(title), tags:unique(tags, parseTag), id:text(id, 128)}
}
function parseShow({name, date, sets, id, mic = false, example = false,
                    kind = 'Concert', art = mic ? 'Mic' : 'Sax', photo = null}) {
  check(typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) &&
        new Date(date).toISOString().slice(0,10) === date)
  check(typeof mic === 'boolean' && typeof example === 'boolean')
  check(Object.keys(kinds).includes(kind) && Object.keys(covers).includes(art))
  if (photo !== null) {
    check(typeof photo === 'string' && photo.length <= 81920 && photo.startsWith('/9j/') &&
      photo.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(photo))
  }
  check(Array.isArray(sets) && sets.length && sets.every(Array.isArray))
  const programs = sets.map(set => set.map(parseSong))
  const ids = programs.flat().map(s => s.id)
  check(new Set(ids).size === ids.length)
  return {name:text(name), date, sets:programs, id:text(id, 128), mic, example, kind, art, photo}
}
export function decodeTape(raw) {
  const {format, schema, library} = JSON.parse(raw)
  check(format === 'Do-You-Jazz' && schema === 1 && (library.version === undefined || library.version === 1))
  const tags = unique(library.tags, parseTag)
  const byId = new Map(tags.map(t => [t.id, t]))
  const songs = unique(library.songs, parseSong)
  for (const s of songs) {
    for (const t of s.tags) {
      const label = byId.get(t.id)
      check(label && label.name === t.name && label.color === t.color && label.emoji === t.emoji)
    }
  }
  const concerts = unique(library.concerts, parseShow)
  const {currentId = concerts[0]?.id ?? null} = library
  check(currentId === null || concerts.some(c => c.id === currentId))
  return {tags, songs, concerts, currentId, version:1}
}
