import { launch } from './browser.mjs'
import { mkdir, writeFile } from 'node:fs/promises'

const browser = await launch()
const dest = 'comparison/refinement/after'
await mkdir(dest, { recursive: true })
const base = process.env.BASE_URL || 'http://127.0.0.1:4193'
const errors = []
async function record(name, action) {
  const viewport = { width: 1440, height: 900 }
  const ctx = await browser.newContext({
    viewport,
    recordVideo: { dir: 'tmp', size: { width: 1152, height: 720 } },
  })
  const start = performance.now()
  const p = await ctx.newPage()
  const video = p.video()
  const times = {}
  const mark = (k) => {
    times[k] = +((performance.now() - start) / 1000).toFixed(2)
  }
  const wait = (ms) => p.waitForTimeout(ms)
  const phase = (key) =>
    p.waitForFunction((value) => document.querySelector('main').dataset.phase === value, key)
  const button = (name) => p.getByRole('button', { name }).first()
  const shot = (key) => p.screenshot({ path: dest + '/' + key + '.jpg', quality: 93 })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  await p.goto(base)
  await p.getByTestId('enter').click()
  mark('enter')
  await p.waitForSelector('main[data-ready=true][data-mode=scene]')
  mark('ready')
  await action({ p, mark, phase, button, shot, wait })
  await ctx.close()
  await video.saveAs(dest + '/' + name + '.webm')
  await video.delete()
  console.log(name, times)
  await writeFile(dest + '/' + name + '.json', JSON.stringify(times, null, 2))
}
try {
  await record('idle-and-attention', async ({ p, mark, phase, button, shot, wait }) => {
    await wait(2100)
    mark('idle')
    await wait(13000)
    await shot('posture')
    await wait(18000)
    mark('tracking')
    await p.mouse.move(1140, 365, { steps: 22 })
    await wait(620)
    await p.mouse.move(300, 554, { steps: 55 })
    await wait(460)
    mark('hover')
    await p.mouse.move(97, 481, { steps: 19 })
    await wait(1100)
    await shot('hover')
    await p.mouse.move(166, 690, { steps: 15 })
    await wait(625)
    mark('about')
    await p.mouse.click(166, 690)
    await phase('OPENING')
    await shot('duck')
    await phase('LIFTING')
    await wait(740)
    await shot('aboard')
    await phase('PROJECT_OPEN')
    mark('profile')
    await wait(1700)
    await p.keyboard.press('Escape')
    await phase('IDLE')
    await wait(800)
    mark('shake')
    await button(/shake it/i).click()
    await wait(1870)
    await button(/shake it/i).click()
    await wait(2150)
    mark('contact')
    await button(/^contact/i).click()
    await wait(510)
    await shot('point')
    await wait(2480)
    await p.keyboard.press('Escape')
    await wait(1800)
  })
  await record('collection', async ({ p, mark, phase, button, shot, wait }) => {
    await wait(1700)
    await button(/^projects/i).click()
    await wait(500)
    await button(/allocator/i).click()
    await wait(630)
    for (let i = 1; i < 8; i++) {
      await p.keyboard.press('ArrowRight')
      await wait(i === 7 ? 1600 : 740)
    }
    mark('exit')
    await p.keyboard.press('Escape')
    await phase('IDLE')
    mark('reward')
    await p.waitForSelector('[data-speech=complete]')
    await wait(675)
    await shot('reward')
    await wait(2600)
    await button(/^projects/i).click()
    await wait(520)
    await shot('collected')
    await p.keyboard.press('Escape')
    await phase('IDLE')
    await wait(600)
  })
  if (errors.length) throw Error(errors.join('\\n'))
} finally {
  await browser.close()
}
