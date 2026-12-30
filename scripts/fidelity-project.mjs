// Match the presentation state after the simulated catch, independent of the wall-clock sample.
import { launch, url, measure } from './browser.mjs'
import { writeFile } from 'node:fs/promises'
const browser = await launch()
const remote = process.argv[2] === 'reference'
const folder = 'comparison/audit/' + (remote ? 'reference' : 'after') + '/'
try {
  for (const [width, height, x, y] of [
    [768, 1024, 0.57, 0.74],
    [390, 844, 0.78, 0.86],
    [1440, 900, 0.41, 0.78],
  ]) {
    const key = width + 'x' + height
    const mobile = width < 600
    const p = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile })
    try {
      await p.goto(remote ? url : process.env.BASE_URL || 'http://127.0.0.1:4189/', {
        waitUntil: 'domcontentloaded',
        timeout: 65000,
      })
      if (remote) {
        await p
          .frameLocator('#ldr')
          .getByText(/drop me in/i)
          .last()
          .click({ timeout: 150000 })
        await p.locator('#ldr').waitFor({ state: 'hidden', timeout: 50000 })
        await p.waitForTimeout(16200)
      } else {
        await p.getByTestId('enter').click()
        await p.waitForSelector('[data-ready=true]')
        await p.waitForTimeout(1800)
      }
      const start = Date.now()
      if (mobile) await p.touchscreen.tap(width * x, height * y)
      else await p.mouse.click(width * x, height * y)
      const marker = remote
        ? p.getByText(/you caught/i).last()
        : p.locator('dialog.showcase,dialog article').first()
      await marker.waitFor({ timeout: 35000 })
      const time = Date.now() - start
      await p.waitForTimeout(remote ? 6500 : 1200)
      const shot = async (name) => p.screenshot({ path: folder + key + '-' + name + '.png' })
      await shot('case')
      const { body, nodes } = await measure(p)
      const data = { time, body, text: nodes.filter((n) => n.text) }
      await p.mouse.move(width * 0.5, height * 0.68)
      await p.mouse.wheel(0, height * 0.85)
      await p.waitForTimeout(2200)
      await shot('scroll')
      await writeFile(folder + key + '-case.json', JSON.stringify(data, null, 2))
      console.log(key, time, body.slice(-120))
    } catch (e) {
      console.error(key, e.message)
      process.exitCode = 1
    } finally {
      await p.close()
    }
  }
} finally {
  await browser.close()
}
