import { createCanvas } from '@napi-rs/canvas'
import { mkdir, writeFile, copyFile, readFile } from 'node:fs/promises'
for (const dir of ['textures', 'fonts', 'images']) await mkdir('public/' + dir, { recursive: true })
await copyFile('animate.png', 'public/images/animate.png')
for (const [folder, file, name] of [
  ['@fontsource-variable/archivo', 'archivo-latin-standard-normal', 'Archivo'],
  ['@fontsource/space-mono', 'space-mono-latin-400-normal', 'SpaceMono'],
]) {
  await copyFile('node_modules/' + folder + '/files/' + file + '.woff2', 'public/fonts/' + name + '.woff2')
  await copyFile('node_modules/' + folder + '/LICENSE', 'public/fonts/' + name + '-LICENSE.txt')
}
const projects = JSON.parse(await readFile('src/data/prizes.json', 'utf8'))
let ctx
function rect(x, y, w, h, c, r = 0) {
  ctx.fillStyle = c
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}
function oval(x, y, w, h, c) {
  ctx.beginPath()
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  ctx.fillStyle = c
  ctx.fill()
}
function text(s, x, y, size, c, weight = 'bold', align = 'center', font = 'Arial') {
  ctx.font = weight + ' ' + size + 'px ' + font
  ctx.textAlign = align
  ctx.fillStyle = c
  ctx.fillText(s, x, y, ctx.canvas.width === 1536 ? 411 : 524)
}
function local(x, y, deg, draw) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(deg)
  draw()
  ctx.restore()
}
function mark(i, x, y, r, fg, bg) {
  local(x, y, 0, () => {
    ctx.scale(r / 100, r / 100)
    const radial = (n, fn) => {
      for (let j = 0; j < n; j++) local(0, 0, (Math.PI * 2 * j) / n, fn)
    }
    switch (i) {
      case 0:
        for (let j = 0; j < 7; j++) oval(0, 0, 110 - j * 13, 75 - j * 9, j % 2 ? bg : fg)
        oval(0, 0, 20, 20, bg)
        break
      case 1:
        radial(9, () => oval(0, -57, 29, 46, fg))
        oval(0, 0, 32, 32, bg)
        for (let s of [-1, 1]) oval(s * 11, 0, 5, 12, fg)
        break
      case 2:
        radial(4, () => {
          rect(-7, -93, 14, 93, fg)
          oval(0, -84, 22, 22, fg)
          oval(0, -84, 8, 8, bg)
        })
        rect(-54, -54, 108, 108, fg, 22)
        rect(-22, -22, 44, 44, bg, 5)
        break
      case 3:
        for (let j = 0; j < 7; j++)
          local(0, 0, 0.28 * j, () => {
            rect(-96, -39, 192, 78, fg, 42)
            rect(-85, -29, 170, 58, bg, 36)
          })
        break
      case 4:
        for (let j = 0; j < 3; j++) {
          const y = 40 - j * 49
          oval(0, y + 16, 90, 32, fg)
          rect(-90, y - 8, 180, 24, fg)
          oval(0, y - 10, 90, 32, bg)
          oval(0, y - 12, 76, 23, fg)
        }
        break
      case 5:
        for (let s of [-1, 1])
          for (let j = 0; j < 4; j++)
            local(s * (17 + j * 23), 0, -s * (0.03 + 0.08 * j), () => rect(-8, -86, 16, 175, fg))
        break
      case 6:
        text('</>', 0, 40, 121, fg, 'bold', 'center', 'Consolas')
        break
      case 7:
        text('K', 0, 75, 218, fg, 'bold')
        break
    }
  })
}
for (let i = 0; i < projects.length; i++) {
  const [slug, title, cat, bg, fg] = projects[i]
  const num = '0' + (i + 1)
  const atlas = createCanvas(1536, 512)
  ctx = atlas.getContext('2d')
  rect(0, 0, 1536, 512, bg)
  // Distinct front, side and top prints share a single texture and draw.
  if (i !== 7) {
    mark(i, 256, 172, 100, fg, bg)
    const words = title.split(' ')
    if (words.length === 2) {
      words.forEach((word, k) => text(word, 256, 315 + k * 60, 59, fg))
    } else text(title, 256, 345, 65, fg)
  }
  local(512, 0, 0, () => {
    text(num, 256, 328, 239, fg)
    text(cat.toUpperCase(), 256, 404, 39, fg)
  })
  local(1024, 0, 0, () => {
    rect(86, 140, 340, 229, fg, 15)
    text('KIRTI   /   ' + num, 256, 215, 43, bg)
    for (let j = 0; j < 37; j++) rect(119 + j * 7.5, 238, ((i * 4 + j * 3) % 6) + 1, 89, bg)
  })
  const light = ctx.createLinearGradient(0, 0, 0, 512)
  light.addColorStop(0, '#ffffff46')
  light.addColorStop(0.38, '#ffffff00')
  light.addColorStop(0.96, '#0d00211f')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, 1536, 512)
  await writeFile('public/textures/' + i + '.webp', atlas.toBuffer('image/webp', 95))
  if (i === 7) continue
  // Project cover art uses the same identity as the printed cube.
  const pattern = createCanvas(450, 450)
  ctx = pattern.getContext('2d')
  rect(0, 0, 450, 450, bg)
  for (let j = 0; j < 3; j++)
    for (let k = 0; k < 3; k++)
      local(75 + j * 150, 75 + k * 150, 0.21 * j - 0.19 * k, () => {
        ctx.globalAlpha = 0.2
        mark(i, 0, 0, 56, fg, bg)
      })
  await writeFile('public/images/' + slug + '-tile.webp', pattern.toBuffer('image/webp', 91))
  const art = createCanvas(1200, 1000)
  ctx = art.getContext('2d')
  local(600, 500, (i % 2 ? 1 : -1) * 0.12, () => {
    ctx.shadowColor = '#10092546'
    ctx.shadowBlur = 58
    ctx.shadowOffsetY = 32
    rect(-310, -392, 620, 784, fg, 4)
    ctx.shadowBlur = 0
    ctx.shadowColor = 'transparent'
    text(cat.toUpperCase(), -266, -321, 25, bg, 'bold', 'left')
    text('K  /  ' + num, 263, -321, 25, bg, 'bold', 'right')
    rect(-266, -287, 532, 3, bg)
    mark(i, 0, -56, 207, bg, fg)
    text(title, 0, 274, title.length > 10 ? 65 : 81, bg)
    text('K I R T I     —     P O R T F O L I O', 0, 337, 18, bg)
  })
  await writeFile('public/images/' + slug + '.webp', art.toBuffer('image/webp', 91))
}
// Softbox studio for reflections on the machined steel.
const studio = createCanvas(1024, 512)
ctx = studio.getContext('2d')
rect(0, 0, 1024, 512, '#23232b')
for (const [x, y, w, h, color] of [
  [0, 0, 1024, 132, '#f5faff'],
  [0, 320, 1024, 200, '#aeabb0'],
  [0, 400, 1024, 112, '#414148'],
  [0, 460, 1024, 62, '#cebeb8'],
  [60, 53, 108, 262, '#ffffff'],
  [196, 42, 30, 310, '#dae8fc'],
  [321, 117, 149, 170, '#fff'],
  [521, 50, 62, 350, '#eee'],
  [743, 60, 132, 222, '#fff'],
  [888, 91, 25, 222, '#fff'],
  [954, 136, 49, 226, '#bab9bd'],
]) {
  rect(x, y, w, h, color)
}
await writeFile('public/textures/studio.webp', studio.toBuffer('image/webp', 98))
