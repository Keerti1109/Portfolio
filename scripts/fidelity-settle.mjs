import { launch, url } from './browser.mjs'
import { writeFile, mkdir } from 'node:fs/promises'
// A wall-clock delay can catch the intro in flight on a slow software GPU.
// Also measure the actual stage transform rather than guessing the easing from a still.
const run = process.argv[2] || 'reference'
const remote = run === 'reference'
const browser = await launch()
const dest = 'comparison/audit/' + run
await mkdir(dest, { recursive: true })
try {
  for (const size of process.argv.slice(3)) {
    const [width, height] = size.split('x').map(Number)
    const mobile = width < 600 || height < 500
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: mobile,
      hasTouch: mobile,
    })
    try {
      await p.goto(remote ? url : process.env.BASE_URL || 'http://127.0.0.1:4189/', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      })
      const entry = remote
        ? p
            .frameLocator('#ldr')
            .getByText(/drop me in/i)
            .last()
        : p.getByTestId('enter')
      await entry.click({ timeout: 150000 })
      if (remote) await p.locator('#ldr').waitFor({ state: 'hidden', timeout: 45000 })
      else await p.locator('[data-ready=true]').waitFor()
      await p.evaluate(async (remote) => {
        let start = performance.now(),
          frames = 0
        do {
          await new Promise((resolve) => requestAnimationFrame(resolve))
          frames++
        } while (
          performance.now() - start < (remote ? 28000 : 8500) &&
          (frames < (remote ? 160 : 100) || performance.now() - start < (remote ? 8500 : 2300))
        )
      }, remote)
      await p.screenshot({ path: dest + '/' + size + '-settled.png' })
      console.log(size, 'settled')
      const selector = remote ? '#hero' : '.stage'
      await p.evaluate((selector) => {
        const node = document.querySelector(selector)
        const start = performance.now()
        const samples = (window.samples = [])
        function measure(t) {
          const m = new DOMMatrix(getComputedStyle(node).transform)
          samples.push([
            Math.round(t - start),
            Math.round((Math.atan2(m.b, m.a) * 1800) / Math.PI) / 10,
            Math.round(m.f * 10) / 10,
          ])
          if (t - start < 3400) requestAnimationFrame(measure)
        }
        requestAnimationFrame(measure)
      }, selector)
      await p.mouse.wheel(0, height * 2)
      await p.waitForTimeout(3750)
      await p.screenshot({ path: dest + '/' + size + '-tilt.png' })
      await writeFile(
        dest + '/' + size + '-motion.json',
        JSON.stringify(await p.evaluate(() => window.samples)),
      )
    } catch (e) {
      console.error(size, e)
      process.exitCode = 1
    } finally {
      await p.close()
    }
  }
} finally {
  await browser.close()
}
