export const minimum = 6
export const maximum = 64
export const cleanCode = text => text.toUpperCase().replace(/[^A-Z0-9]/g,'')
export const displayCode = text => (text.match(/.{1,4}/g) || []).join('-')
export function ticketInput(text) {
  const raw = 'JAZZ' + text.replace(/\D/g,'').slice(0,8)
  return displayCode(raw) + (raw.length === 4 || raw.length === 8 ? '-' : '')
}
