// HSV dial: angle selects hue, radius saturation; the slider controls value.
export function colorWheel(color, root) {
  const wheel = root.querySelector('.dial')
  const marker = wheel.querySelector('i')
  const sample = root.querySelector('.sample .dot')
  const emoji = root.querySelector('[name=emoji]')
  const slider = root.querySelector('[type=range]')
  const [r,g,b] = [16,8,0].map(shift => (color >> shift) & 255)
  const max = Math.max(r,g,b), delta = max - Math.min(r,g,b)
  let hue = delta ? 60 * ((6 + (r === max ? (g-b)/delta : g === max ? 2+(b-r)/delta : 4+(r-g)/delta)) % 6) : 0
  let saturation = max ? delta / max : 0
  let value = max / 255
  const clamp = n => Math.max(0, Math.min(1,n))
  function rgb(v) {
    const component = n => {
      const k = (n + hue / 60) % 6
      return Math.round(255 * v * (1 - saturation * clamp(Math.min(k, 4-k))))
    }
    return (0xff << 24) | (component(5) << 16) | (component(3) << 8) | component(1)
  }
  function paint() {
    const angle = hue * Math.PI / 180
    marker.style.left = `${50 + 50 * saturation * Math.cos(angle)}%`
    marker.style.top = `${50 + 50 * saturation * Math.sin(angle)}%`
    wheel.style.setProperty('--shade', 1 - value)
    const degrees = Math.round(hue)
    wheel.setAttribute('aria-valuenow', degrees)
    wheel.setAttribute('aria-valuetext', `Тон ${degrees}°, насыщенность ${Math.round(saturation*100)}%`)
    sample.style.setProperty('--color', '#' + (rgb(value) >>> 0).toString(16).slice(2))
    sample.textContent = emoji.value
    slider.style.setProperty('--bright', '#' + (rgb(1) >>> 0).toString(16).slice(2))
    slider.value = Math.round(value * 100)
  }
  function pick(e) {
    const rect = wheel.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width * 2 - 1
    const y = (e.clientY - rect.top) / rect.height * 2 - 1
    hue = (Math.atan2(y,x) * 180 / Math.PI + 360) % 360
    saturation = clamp(Math.hypot(x,y))
    paint()
  }
  wheel.onpointerdown = e => {
    if (!e.isPrimary) return
    wheel.setPointerCapture(e.pointerId)
    pick(e)
  }
  wheel.onpointermove = e => { if (wheel.hasPointerCapture(e.pointerId)) pick(e) }
  wheel.onkeydown = e => {
    if (e.key === 'ArrowRight') hue = (hue + 5) % 360
    else if (e.key === 'ArrowLeft') hue = (hue + 355) % 360
    else if (e.key === 'ArrowUp') saturation = clamp(saturation + .05)
    else if (e.key === 'ArrowDown') saturation = clamp(saturation - .05)
    else return
    e.preventDefault()
    paint()
  }
  emoji.oninput = paint
  slider.oninput = () => { value = slider.value / 100; paint() }
  root.querySelector('#mix').onclick = () => {
    hue = Math.random() * 360
    saturation = .5 + Math.random() * .46
    value = .6 + Math.random() * .38
    paint()
  }
  paint()
  return () => rgb(value)
}

// Animate disposable fragments only after the write completes.
export function depart(row, ticket) {
  if (!row || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const rect = row.getBoundingClientRect()
  const boundary = row.closest('.scroll').getBoundingClientRect()
  const layer = document.createElement('div')
  layer.className = 'fragments'
  layer.inert = true
  layer.setAttribute('aria-hidden', 'true')
  layer.style.top = `${boundary.top}px`
  layer.style.height = `${boundary.height}px`
  document.body.append(layer)
  const cut = Array.from({length:31}, (_, i) => `${(i%2 ? 51 : 48) + Math.random()*2}% ${i/30*100}%`)
  for (let side = 0; side <= 1; ++side) {
    const part = row.cloneNode(true)
    const edge = side ? '100%' : '0%'
    Object.assign(part.style, {
      position:'absolute', top:`${rect.top-boundary.top}px`, left:`${rect.left}px`,
      width:`${rect.width}px`, height:`${rect.height}px`, animation:'none',
      clipPath:`polygon(${edge} 0%,${cut.join(',')},${edge} 100%)`
    })
    layer.append(part)
    const move = side ? 1 : -1
    part.animate(ticket ? [
      {}, {transform:`translateX(${move*7}px) rotate(${move*4}deg)`, offset:.38},
      {transform:`translate(110%, ${move*90}px) rotate(${move*32}deg)`, opacity:0}
    ] : [{}, {transform:`translate(${move*16}px, 20px) rotate(${move*6}deg)`, opacity:0}],
    {duration:ticket ? 730 : 360, easing:'ease-in', fill:'forwards'})
  }
  if (!ticket) {
    for (let n=0; n<55; n++) {
      const crumb = document.createElement('i')
      crumb.style.left = `${rect.left + Math.random()*rect.width}px`
      crumb.style.top = `${rect.top-boundary.top + Math.random()*rect.height}px`
      layer.append(crumb)
      crumb.animate([{}, {transform:`translate(${(Math.random()-.5)*100}px,${Math.random()*70}px) scale(.2)`,opacity:0}],
        {duration:300+Math.random()*280, fill:'forwards'})
    }
  }
  const next = row.nextElementSibling
  const offset = rect.height + (ticket ? 18 : 0)
  if (next) requestAnimationFrame(() => {
    const rows = document.querySelectorAll(ticket ? '#cards .ticket' : '#songs .song')
    for (const item of rows) {
      const box = item.getBoundingClientRect()
      if (box.top >= rect.top-1 && box.top < boundary.bottom) {
        item.animate([{transform:`translateY(${offset}px)`},{transform:'translateY(0)'}],
          {delay:ticket ? 320 : 180, duration:300, easing:'ease-out', fill:'backwards'})
      }
    }
  })
  setTimeout(() => layer.remove(), 800)
}
