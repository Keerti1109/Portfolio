import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createCanvas, loadImage, ImageData } from '@napi-rs/canvas'
import { viewports } from './browser.mjs'
import pixelmatch from 'pixelmatch'
const root = 'comparison/audit/'
const file = (run, key, state) => run + '/' + key + '-' + state + '.png'
const exists = (name) => existsSync(root + name)
const json = async (name) => JSON.parse(await readFile(root + name + '.json', 'utf8'))
const threshold = 0.12
const data = {}
const pct = (val, n) => Number(((val * 100) / n).toFixed(2))
const rgba = (canvas, x = 0, y = 0, w = canvas.width, h = canvas.height) =>
  canvas.getContext('2d').getImageData(x, y, w, h).data
async function png(path, w, h) {
  const image = await loadImage(root + path)
  if (image.width !== w || image.height !== h) throw Error(path + ' unexpected size')
  const canvas = createCanvas(w, h)
  canvas.getContext('2d').drawImage(image, 0, 0)
  return canvas
}
async function save(name, canvas) {
  await writeFile(root + name, await canvas.encode('png'))
}
async function compare(reference, local, key, state, run) {
  const { width: w, height: h } = reference
  const a = rgba(reference),
    b = rgba(local)
  const diff = createCanvas(w, h)
  const pixels = new Uint8ClampedArray(w * h * 4)
  const count = pixelmatch(a, b, pixels, w, h, { threshold })
  diff.getContext('2d').putImageData(new ImageData(pixels, w, h), 0, 0)
  const stem = run + '/' + key + '-' + state
  const result = { pct: pct(count, w * h), pixels: count, diff: stem + '-diff.png' }
  await save(result.diff, diff)
  if (run === 'after') {
    const pair = createCanvas(w * 2, h),
      ctx = pair.getContext('2d')
    ctx.drawImage(reference, 0, 0)
    ctx.drawImage(local, w, 0)
    result.pair = stem + '-pair.png'
    await save(result.pair, pair)
  }
  if (state === 'home') {
    const rects = [
      [0, 0, 235, 326],
      [w - 122, 98, 122, 119],
    ]
    let hud = 0,
      total = 0
    const panel = createCanvas(470, 445)
    let offset = 0
    for (const [x, y, width, height] of rects) {
      const r = rgba(reference, x, y, width, height),
        s = rgba(local, x, y, width, height)
      hud += pixelmatch(r, s, null, width, height, { threshold })
      total += width * height
      for (const [i, source] of [reference, local].entries())
        panel.getContext('2d').drawImage(source, x, y, width, height, 235 * i, offset, width, height)
      offset += height
    }
    result.hud = pct(hud, total)
    result.controls = stem + '-controls.png'
    await save(result.controls, panel)
    // Absolute error within the middle strip away from the menu, logo, claw and pit.
    const box = [0.25, 0.46, 0.65, 0.07].map((x, i) => Math.floor(x * (i % 2 ? h : w)))
    const ref = rgba(reference, ...box),
      test = rgba(local, ...box)
    let error = 0
    for (let i = 0; i < ref.length; i++) if (i % 4 !== 3) error += Math.abs(ref[i] - test[i])
    result.glassMAE = Number(((error * 4) / ref.length / 3).toFixed(2))
  }
  return result
}
await mkdir(root, { recursive: true })
for (const [w, h] of [...viewports, [812, 375]]) {
  const key = w + 'x' + h
  const states = (data[key] = {})
  for (const state of [
    'home',
    'loading',
    'ready',
    'hover',
    'aim',
    'grab',
    'lift',
    'return',
    'reveal',
    'project',
    'case',
    'scroll',
    'reset',
    'shake',
    'about',
    'contact',
  ]) {
    const path = (run) => {
      const alternate = state === 'contact' ? 'tilt' : state === 'home' ? 'settled' : null
      return file(run, key, alternate && exists(file(run, key, alternate)) ? alternate : state)
    }
    if (!exists(path('reference')) || !exists(path('after'))) continue
    const reference = await png(path('reference'), w, h)
    const info = (states[state] = { reference: path('reference') })
    for (const run of ['before', 'after']) {
      if (!exists(path(run))) continue
      const source = path(run)
      info[run] = { source, ...(await compare(reference, await png(source, w, h), key, state, run)) }
    }
  }
  if (!states.home || !states.ready || !states.loading)
    throw Error('Missing startup or home screenshot for ' + key)
  console.log(
    key,
    states.home.before.pct,
    states.home.after.pct,
    states.home.before.hud,
    states.home.after.hud,
  )
  for (const run of ['before', 'reference', 'after']) {
    const { errors } = await json(run + '/' + key)
    if (errors.length) console.warn(key, run, errors)
  }
}
await writeFile(root + 'metrics.json', JSON.stringify(data, null, 2))
const template = await readFile('scripts/fidelity-viewer.html', 'utf8')
await writeFile(root + 'index.html', template.replace('/*CAPTURES*/{}', JSON.stringify(data)))
