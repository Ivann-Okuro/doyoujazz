import {android,native} from './platform.js'
import {displayCode} from './membership.js'

// Only render the sequence just entered by this user. No saved sheet in the app.
export function noteSheet(notes) {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 130 + Math.ceil(notes.length / 12) * 275
  const c = canvas.getContext('2d')
  const paper = c.createLinearGradient(0,0,canvas.width,canvas.height)
  paper.addColorStop(0,'#ead2a7')
  paper.addColorStop(.47,'#fff4d9')
  paper.addColorStop(1,'#e9d4ad')
  c.fillStyle = paper
  c.fillRect(0,0,canvas.width,canvas.height)
  c.strokeStyle = '#96794d'
  c.strokeRect(24,24,canvas.width-48,canvas.height-48)
  c.strokeRect(30,30,canvas.width-60,canvas.height-60)
  c.fillStyle = c.strokeStyle = '#30251c'
  c.textAlign = 'center'
  c.font = 'italic 26px Georgia,serif'
  c.fillText('·   senza misura   ·',640,75)
  for (let start=0;start<notes.length;start+=12)
    staff(c,notes.slice(start,start+12),145+start/12*275,Math.min(12,notes.length))
  return canvas
}

function staff(c,notes,top,slots,live = false) {
  const line = (x,y,x2,y2,width) => {
    c.lineWidth = width
    c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2); c.stroke()
  }
  const left = live ? 30 : 62
  const right = c.canvas.width-left
  c.fillStyle = c.strokeStyle = '#30251c'
  for (let n=0;n<5;n++) line(left,top+n*28,right,top+n*28,live ? 2.6 : 2)
  c.save()
  c.translate(left+45,top+84)
  c.lineWidth = 7
  c.stroke(new Path2D('M-6 14 C-38 -18 26 -47 30 -4 C35 45 -44 46 -34 -11 C-29 -39 47 -80 9 -126 Q-11 -107 -3 -66 L14 51 C18 82 -20 76 -17 60'))
  c.beginPath(); c.arc(-14,58,8,0,Math.PI*2); c.fill()
  c.restore()
  const degrees = [0,0,1,1,2,3,3,4,4,5,5,6]
  const sharp = [1,3,6,8,10]
  const altered = new Set()
  notes.forEach((key,i) => {
    const x = left+150 + i*(right-left-196)/Math.max(1,slots-1)
    const y = top + (10-degrees[key])*14
    if (live && i === notes.length-1) c.fillStyle = c.strokeStyle = '#992f1c'
    if (!degrees[key]) line(x-26,y,x+26,y,2.5)
    if (sharp.includes(key)) {
      altered.add(degrees[key])
      for (const dx of [-46,-34]) line(x+dx,y-22,x+dx-2,y+21,3)
      for (const dy of [-6,7]) line(x-54,y+dy+4,x-28,y+dy-4,6)
    } else if (altered.delete(degrees[key])) {
      line(x-48,y-22,x-48,y+11,3); line(x-35,y-12,x-35,y+21,3)
      for (const dy of [-5,10]) line(x-48,y+dy,x-35,y+dy-5,5)
    }
    c.beginPath(); c.ellipse(x,y,18,12,-.33,0,Math.PI*2); c.fill()
  })
}

// Only the current line changes on each press. Scroll inside the paper, never the piano.
export function liveSheet(paper) {
  const slots = 8
  let last = 0
  return (notes,erase = false) => {
    paper.parentElement.querySelector('.wipe')?.remove()
    const row = Math.max(0,Math.ceil(notes.length/slots)-1)
    const previous = paper.lastElementChild
    if (previous && row > last) {
      const c = previous.getContext('2d')
      c.clearRect(0,0,previous.width,previous.height)
      staff(c,notes.slice(last*slots,row*slots),60,slots)
    }
    while (paper.children.length > row+1) paper.lastElementChild.remove()
    if (paper.children.length === row) {
      const line = document.createElement('canvas')
      line.width = 900
      line.height = 246
      paper.append(line)
    }
    const line = paper.lastElementChild
    const c = line.getContext('2d')
    if (erase && previous && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const wipe = previous.cloneNode()
      wipe.getContext('2d').drawImage(previous,0,0)
      wipe.className = 'wipe'
      paper.parentElement.append(wipe)
      wipe.animate([{clipPath:'inset(0 0 0 0)'},{clipPath:'inset(0 90% 0 0)'}],
        {duration:520,easing:'ease-in-out'}).onfinish = () => wipe.remove()
    }
    c.clearRect(0,0,line.width,line.height)
    staff(c,notes.slice(row*slots),60,slots,true)
    paper.scrollTop = paper.scrollHeight
    last = row
  }
}

export async function invitation(member) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 610
  const c = canvas.getContext('2d')
  const paper = new Image(), print = new Image()
  paper.src = 'assets/paper.webp'
  print.src = 'assets/print_piano.webp'
  await Promise.all([paper.decode(),print.decode(),document.fonts.ready])
  c.drawImage(paper,0,0,1080,610)
  c.drawImage(print,722,80,298,298)
  c.strokeStyle = '#72321f'
  c.lineWidth = 4
  c.strokeRect(22,22,1036,566)
  c.lineWidth = 2
  c.strokeRect(31,31,1018,548)
  c.fillStyle = '#8f3220'
  c.font = '600 36px Oswald'
  c.fillText('DO YOU JAZZ?    /    ПРИГЛАШЕНИЕ В КЛУБ',75,115)
  c.fillStyle = '#241d16'
  c.font = '700 88px Playfair'
  c.fillText(member.name,72,260,620)
  c.font = '600 32px Manrope'
  c.fillText('Одна активация  ·  Срок — 7 дней',75,350)
  c.setLineDash([14,10])
  c.beginPath(); c.moveTo(45,410); c.lineTo(1035,410); c.stroke()
  c.font = 'bold 68px monospace'
  c.textAlign = 'center'
  c.fillText(displayCode(member.ticket),540,527,925)
  return canvas
}

export async function exportImage(canvas) {
  if (native) return android('image',canvas.toDataURL('image/png').split(',')[1])
  const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'))
  const file = new File([blob],`Sheet-${Date.now()}.png`,{type:'image/png'})
  if (navigator.canShare?.({files:[file]})) {
    await navigator.share({files:[file]})
  } else {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href),60000)
  }
  return true
}
