// Capture the same Chromium viewports before and after a change. Keep reference media out of dist.
import { mkdir, writeFile } from 'node:fs/promises'
import { launch, viewports, url, measure } from './browser.mjs'
const [run = 'after', ...filter] = process.argv.slice(2)
const remote = run === 'reference',
  root = 'comparison/audit',
  dest = root + '/' + run
const base = process.env.BASE_URL || 'http://127.0.0.1:4189/'
const save = (name, obj) => writeFile(dest + '/' + name + '.json', JSON.stringify(obj, null, 2))
const sizes = [...viewports, [812, 375]].filter((size) => !filter.length || filter.includes(size.join('x')))
await mkdir(dest, { recursive: true })
const browser = await launch()
try {
  for (const [width, height] of sizes) {
    const key = width + 'x' + height,
      mobile = width < 600 || height < 500,
      probe = [1440, 390, 768].includes(width)
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
      deviceScaleFactor: 1,
    })
    const errors = [],
      frames = [],
      metrics = { errors, frames }
    const wait = (ms) => page.waitForTimeout(ms)
    const now = () => page.evaluate(() => Math.round(performance.now()))
    const shot = async (name) => {
      const start = await now()
      await page.screenshot({ path: dest + '/' + key + '-' + name + '.png', timeout: 30000 })
      frames.push({ name, start, end: await now() })
    }
    const sample = async (frame = page) => {
      const { nodes, canvas, body, animations } = await measure(frame)
      return {
        body,
        canvas: canvas.map(([w, h]) => [w, h]),
        nodes: nodes.filter(
          (n) =>
            n.text ||
            n.tag === 'canvas' ||
            n.tag === 'button' ||
            n.style[5] !== 'none' ||
            n.colors[1] !== 'rgba(0, 0, 0, 0)',
        ),
        animations,
      }
    }
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 240))
    })
    try {
      console.log(key, run, 'opening')
      await page.goto(remote ? url : base, { waitUntil: 'domcontentloaded', timeout: 60000 })
      const enter = remote
        ? page
            .frameLocator('#ldr')
            .getByText(/drop me in/i)
            .last()
        : page.getByTestId('enter')
      if (remote) {
        await page.locator('#ldr').waitFor({ timeout: 30000 })
        await wait(1250)
      } else {
        await page.waitForFunction(
          () => parseFloat(document.querySelector('output')?.textContent || '0') >= 40,
        )
      }
      await shot('loading')
      const frame = remote
        ? await page
            .locator('#ldr')
            .contentFrame()
            .locator('body')
            .elementHandle()
            .then((n) => n.ownerFrame())
        : page
      metrics.loading = await sample(frame)
      if (remote || run !== 'before') {
        await enter.waitFor({ timeout: 130000 })
        metrics.ready = await now()
        await wait(850)
        await shot('ready')
        metrics.entry = await sample(frame)
        metrics.enter = await now()
        await enter.click({ timeout: 25000 })
      }
      if (remote) await page.locator('#ldr').waitFor({ state: 'hidden', timeout: 45000 })
      else await page.locator('[data-ready=true][data-mode=scene]').waitFor({ timeout: 25000 })
      metrics.scene = await now()
      await wait(remote ? 14000 : 1800)
      await shot('home')
      metrics.home = await sample()
      await save(key, metrics)
      console.log(key, 'home', metrics.scene, errors)
      if (!probe) continue
      if (!mobile) {
        await page.mouse.move(73, 67)
        await wait(500)
        await shot('hover')
      }
      const point = [Math.round(width * 0.57), Math.round(height * 0.74)]
      if (!mobile) {
        metrics.move = await now()
        await page.mouse.move(...point)
        await wait(650)
        await shot('aim')
      }
      if (!remote)
        await page.evaluate(() => {
          const node = document.querySelector('main')
          window.phases = []
          new MutationObserver(() =>
            window.phases.push([node.dataset.phase, Math.round(performance.now())]),
          ).observe(node, { attributes: true, attributeFilter: ['data-phase'] })
        })
      metrics.click = await now()
      if (mobile) await page.touchscreen.tap(...point)
      else await page.mouse.click(...point)
      for (const [name, time] of [
        ['grab', 900],
        ['lift', run === 'after' ? 2260 : 1700],
        ['return', run === 'after' ? 3080 : 2450],
        ['reveal', run === 'after' ? 3920 : 3400],
        ['project', 6400],
      ]) {
        await wait(Math.max(0, metrics.click + time - (await now())))
        await shot(name)
      }
      metrics.project = await sample()
      metrics.escape = await now()
      await page.keyboard.press('Escape')
      await wait(2200)
      await shot('reset')
      if (!remote) metrics.phases = await page.evaluate(() => window.phases)
      metrics.wheel = await now()
      await page.mouse.wheel(0, height * 2)
      await wait(3000)
      await shot('contact')
      metrics.contact = await sample()
      await page.mouse.wheel(0, -height * 2)
      await page.keyboard.press('Escape')
      await wait(2200)
      const nav = page.locator('header nav button')
      if (remote) await page.mouse.click(67, 92)
      else await nav.nth(3).click()
      await wait(380)
      await shot('shake')
      await wait(1500)
      if (remote) await page.mouse.click(67, 67)
      else await nav.nth(2).click()
      await wait(remote ? 4100 : 1000)
      await shot('about')
    } catch (e) {
      errors.push(String(e).slice(0, 450))
      console.warn(key, errors)
      await shot('failure').catch(() => {})
      process.exitCode = 1
    } finally {
      await save(key, metrics)
      await page.close()
    }
  }
} finally {
  await browser.close()
}
