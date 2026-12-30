/**
 * Silent, original motion studies. Requires an ffmpeg executable with
 * MJPEG decoding and VP9 encoding. Playwright includes one on Windows.
 */
import { createCanvas } from '@napi-rs/canvas'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

await mkdir('public/videos', { recursive: true })
async function executable() {
  if (process.env.FFMPEG) return process.env.FFMPEG
  if (process.platform !== 'win32') return 'ffmpeg'
  const dir = join(process.env.LOCALAPPDATA, 'ms-playwright')
  const folders = (await readdir(dir)).filter((n) => n.startsWith('ffmpeg-')).sort()
  if (!folders.length) return 'ffmpeg'
  return join(dir, folders.at(-1), 'ffmpeg-win64.exe')
}
const ffmpeg = await executable()
const canvas = createCanvas(1120, 700),
  c = canvas.getContext('2d')

const dark = '#14151a',
  light = '#fafaf7'
function box(x, y, w, h, col, r = 0) {
  c.fillStyle = col
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
function dot(x, y, r, col) {
  c.fillStyle = col
  c.beginPath()
  c.arc(x, y, r, 0, 2 * Math.PI)
  c.fill()
}
function text(str, x, y, size = 22, col = dark, weight = 500, align = 'left', font = 'Arial') {
  c.fillStyle = col
  c.font = weight + ' ' + size + 'px ' + font
  c.textAlign = align
  c.fillText(str, x, y)
}
function rule(x, y, w, col = dark) {
  box(x, y, w, 1.5, col)
}
function mono(str, x, y, col = dark) {
  text(str, x, y, 18, col, 500, 'left', 'Consolas')
}
function ease(t) {
  t = Math.min(1, Math.max(0, t))
  return t * t * (3 - 2 * t)
}
function header(title, sub, background, ink) {
  box(0, 0, 1120, 700, background)
  text(title, 46, 66, 31, ink, 700)
  text(sub, 1074, 64, 19, ink, 500, 'right', 'Consolas')
  rule(46, 98, 1028, ink)
}

function allocator(t) {
  const blue = '#2748e5'
  header('Allocator', '01   /   ILLUSTRATIVE DATA', light, dark)
  text('Order allocation', 46, 185, 58, dark, 700)
  const items = ['USB hub', 'Monitor', 'Keyboard', 'Headset']
  const stock = [32, 14, 27, 9],
    qty = [10, 9, 14, 6]
  ;['ITEM', 'IN STOCK', 'REQUEST', 'ALLOCATED', 'STATUS'].forEach((s, i) =>
    mono(s, [46, 342, 510, 682, 867][i], 256),
  )
  items.forEach((item, i) => {
    const y = 320 + i * 84,
      f = ease((t - 0.5 - i * 0.82) * 1.4)
    const n = Math.round(f * qty[i])
    rule(46, y - 40, 1028, '#bac0d3')
    text(item, 46, y + 10, 29, dark, 600)
    text(stock[i] - n, 342, y + 10, 27)
    text(qty[i], 510, y + 10, 27)
    box(682, y - 13, 128, 21, '#d7daf2')
    box(682, y - 13, 128 * f, 21, blue)
    box(867, y - 25, 207, 46, f === 1 ? blue : '#e6e7eb', 6)
    text(f === 1 ? 'Allocated' : 'Pending', 970, y + 6, 21, f === 1 ? light : dark, 600, 'center')
  })
  rule(46, 618, 1028)
  mono('INVENTORY    /    ORDER 031', 46, 662)
}
function placement(t) {
  const ink = '#36162e',
    pink = '#ff95ca'
  header('Smart Placement', '02   /   ILLUSTRATIVE DATA', ink, light)
  text('Student records', 46, 184, 54, light, 700)
  const current = Math.min(2, Math.floor(t / 1.8))
  const statuses = ['Registered', 'Shortlisted', 'Interview']
  statuses.forEach((s, i) => {
    const y = 244 + i * 108
    box(46, y, 308, 92, i === current ? pink : '#552443', 6)
    text(s, 69, y + 56, 27, i === current ? ink : light, 600)
    text('0' + (i + 1), 323, y + 56, 24, i === current ? ink : light, 500, 'right')
  })
  box(393, 244, 681, 308, light, 6)
  mono('STUDENT ID', 429, 295, ink)
  mono('COURSE', 702, 295, ink)
  const ids = [
    ['018', '022', '043'],
    ['007', '015', '037'],
    ['001', '012', '020'],
  ]
  ids[current].forEach((id, i) => {
    const y = 358 + 68 * i
    rule(429, y - 38, 606, '#cdaac1')
    text('STU / ' + id, 429, y + 6, 24, ink, 600)
    text((current + i) % 2 ? 'MCA' : 'BCA', 702, y + 6, 24, ink, 500)
    dot(1012, y, 8, pink)
  })
  box(46, 631, 1028, 6, '#673353')
  box(46, 631, 1028 * ease(t / 5.45), 6, pink)
}
function analytics(t, retailMode) {
  const bg = retailMode ? '#fff1e7' : '#111827',
    ink = retailMode ? '#36180c' : light,
    accent = retailMode ? '#ef5223' : '#91ccfc',
    muted = retailMode ? '#ebd0bc' : '#344056'
  header(
    retailMode ? 'Customer Behavior Analysis' : 'Credit Card Analytics',
    (retailMode ? '03' : '04') + '   /   ILLUSTRATIVE DATA',
    bg,
    ink,
  )
  text(retailMode ? 'Purchase frequency' : 'Monthly transactions', 46, 178, 48, ink, 700)
  const values = retailMode ? [14, 23, 29, 34] : [64, 52, 74, 57, 67, 85, 75, 94, 87, 107, 104, 120]
  const labels = retailMode ? ['4+ orders', '3 orders', '2 orders', '1 order'] : 'JFMAMJJASOND'.split('')
  const n = values.length,
    width = 634 / n,
    selected = Math.min(n - 1, Math.floor((t * n) / 5.6))
  for (let j = 0; j < 5; j++) rule(46, 254 + 82 * j, 634, muted)
  values.forEach((v, i) => {
    const h = 306 * (v / Math.max(...values)) * ease((t - 0.035 * i) * 1.35)
    const x = 46 + i * width
    box(x + width * 0.12, 582 - h, width * 0.76, h, i === selected ? accent : muted, 3)
    text(labels[i], x + width / 2, 625, 20, ink, 500, 'center')
  })
  box(732, 254, 342, 328, accent, 8)
  const fg = retailMode ? light : dark
  mono(retailMode ? 'CUSTOMER SHARE' : 'TRANSACTION COUNT', 760, 301, fg)
  text(values[selected] + (retailMode ? '%' : 'K'), 754, 437, 104, fg, 700)
  text(
    retailMode
      ? labels[selected]
      : [
          'January',
          'February',
          'March',
          'April',
          'May',
          'June',
          'July',
          'August',
          'September',
          'October',
          'November',
          'December',
        ][selected],
    760,
    536,
    30,
    fg,
    500,
  )
}
const retail = (t) => analytics(t, true)
const cards = (t) => analytics(t, false)
for (const [name, fn] of Object.entries({ allocator, placement, retail, cards })) {
  const video = spawn(
    ffmpeg,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      '20',
      '-vcodec',
      'mjpeg',
      '-i',
      'pipe:0',
      '-an',
      '-vcodec',
      'libvpx-vp9',
      '-pix_fmt',
      'yuv420p',
      '-deadline',
      'realtime',
      '-cpu-used',
      '5',
      '-threads',
      '3',
      '-b:v',
      '850k',
      '-f',
      'webm',
      'public/videos/' + name + '.webm',
    ],
    { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const exited = once(video, 'exit')
  for (let i = 0; i < 120; i++) {
    fn(i / 20)
    if (i === 79) await writeFile('public/videos/' + name + '.webp', canvas.toBuffer('image/webp', 94))
    if (!video.stdin.write(canvas.toBuffer('image/jpeg', 96))) await once(video.stdin, 'drain')
  }
  video.stdin.end()
  if ((await exited)[0]) throw new Error('Could not encode ' + name)
  console.log('Wrote ' + name + '.webm')
}
