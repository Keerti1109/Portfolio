import { readFile, writeFile, mkdir } from 'node:fs/promises'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import { launch, viewports, url } from './browser.mjs'
const base = process.env.BASE_URL || 'http://127.0.0.1:5186'
const dir = 'comparison'
const reports = {}
await mkdir(dir, { recursive: true })
const browser = await launch()
const png = (file) => readFile(file).then((data) => PNG.sync.read(data))
const save = (name, img) => writeFile(dir + '/' + name + '.png', PNG.sync.write(img))
const archived = process.argv.includes('--archived')
async function compare(key, phase, src) {
  const a = await png(src),
    b = await png(dir + '/' + key + '-' + phase + '.png')
  const { width: w, height: h } = a
  const both = new PNG({ width: w * 2, height: h })
  PNG.bitblt(a, both, 0, 0, w, h, 0, 0)
  PNG.bitblt(b, both, 0, 0, w, h, w, 0)
  await save(key + '-' + phase + '-pair', both)
  const diff = new PNG({ width: w, height: h })
  const pixels = pixelmatch(a.data, b.data, diff.data, w, h, { threshold: 0.12 })
  await save(key + '-' + phase + '-diff', diff)
  const values = { pixels, ratio: pixels / (w * h) }
  if (phase === 'home') {
    // Keep the two stable HUD regions separate from the simulation.
    const areas = [
      [0, 0, 235, 326],
      [w - 122, 98, 122, 119],
    ]
    let count = 0,
      total = 0
    const crops = new PNG({ width: 470, height: 445 })
    let y = 0
    for (const [left, top, width, height] of areas) {
      const crop = [a, b].map((img, i) => {
        const c = new PNG({ width, height })
        PNG.bitblt(img, c, left, top, width, height, 0, 0)
        PNG.bitblt(c, crops, 0, 0, width, height, i * 235, y)
        return c
      })
      count += pixelmatch(crop[0].data, crop[1].data, null, width, height, { threshold: 0.12 })
      total += width * height
      y += height
    }
    await save(key + '-hud', crops)
    values.controlRegionDifference = count / total
  }
  return values
}
async function reference(viewport, small, key) {
  const p = await browser.newPage({ viewport, isMobile: small, hasTouch: small })
  try {
    await p.goto(url, { waitUntil: 'commit', timeout: 45000 })
    await p
      .frameLocator('#ldr')
      .getByText(/drop me in/i)
      .last()
      .click({ timeout: 165000 })
    await p.locator('#ldr').waitFor({ state: 'hidden', timeout: 50000 })
    await p.waitForTimeout(5800)
    await p.screenshot({ path: dir + '/' + key + '-reference.png', timeout: 45000 })
    return true
  } catch (error) {
    console.warn('Using recorded reference after live page timeout.', String(error).slice(0, 150))
    return false
  } finally {
    await p.close()
  }
}
try {
  for (const mobile of [false, true]) {
    const sizes = viewports.filter(([w]) => w < 600 === mobile)
    for (const [width, height] of sizes) {
      const key = width + 'x' + height,
        viewport = { width, height }
      const remote = !archived && (await reference(viewport, mobile, key))
      const p = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 260))
      })
      const t0 = Date.now()
      await p.goto(base, { waitUntil: 'domcontentloaded' })
      await p.locator('output').waitFor()
      await p.waitForFunction(() => parseFloat(document.querySelector('output')?.textContent || '0') >= 44)
      await p.screenshot({ path: dir + '/' + key + '-loading.png' })
      await p.getByTestId('enter').click()
      await p.waitForSelector('[data-ready=true][data-mode=scene]', { timeout: 25000 })
      const readyMs = Date.now() - t0
      await p.waitForTimeout(700)
      await p.screenshot({ path: dir + '/' + key + '-home.png' })
      const menu = await p
        .locator('header nav button')
        .first()
        .evaluate((n) => {
          let c = getComputedStyle(n),
            { x, y, width, height } = n.getBoundingClientRect()
          return { font: c.fontFamily, size: c.fontSize, color: c.backgroundColor, x, y, width, height }
        })
      const home = await compare(
        key,
        'home',
        remote ? dir + '/' + key + '-reference.png' : 'reference/screenshots/' + key + '-home.png',
      )
      const loading = await compare(key, 'loading', 'reference/screenshots/' + key + '-loading.png')
      const { home: measured, events } = JSON.parse(await readFile('reference/' + key + '.json', 'utf8'))
      const first = measured.nodes.find((n) => n.text === 'Random aim')
      const phases = []
      if (key === '1440x900' || key === '390x844') {
        const point = mobile ? [width * 0.57, height * 0.86] : [width * 0.31, height * 0.77]
        if (!mobile) await p.mouse.move(...point)
        await p.evaluate(() => {
          const start = performance.now(),
            node = document.querySelector('main')
          window.phases = []
          new MutationObserver(() =>
            window.phases.push([node.dataset.phase, Math.round(performance.now() - start)]),
          ).observe(node, { attributes: true, attributeFilter: ['data-phase'] })
        })
        if (mobile) await p.touchscreen.tap(...point)
        else await p.mouse.click(...point)
        await p.waitForSelector('main[data-phase=LIFTING]', { timeout: 10000 })
        await p.screenshot({ path: dir + '/' + key + '-lift.png' })
        await p.locator('dialog').waitFor({ timeout: 15000 })
        await p.waitForTimeout(725)
        await p.screenshot({ path: dir + '/' + key + '-project.png' })
        await p.keyboard.press('Escape')
        await p.waitForSelector('main[data-phase=IDLE]')
        phases.push(...(await p.evaluate(() => window.phases)))
        await p.mouse.wheel(0, height)
        await p.waitForTimeout(1100)
        await p.screenshot({ path: dir + '/' + key + '-contact.png' })
      }
      reports[key] = {
        home,
        loading,
        readyMs,
        menu,
        errors,
        phases,
        reference: remote ? 'live' : 'archived',
        measured: {
          menu: first.rect,
          font: first.font,
          msToEntry: events.find((e) => e.label === 'ready')?.ms,
        },
      }
      console.log(key, readyMs, errors)
      await writeFile(dir + '/metrics.json', JSON.stringify(reports, null, 2))
      await p.close()
    }
  }
} finally {
  await browser.close()
}
