import { launch, url, measure } from './browser.mjs'
import { writeFile } from 'node:fs/promises'
// Supplemental manual-route samples, using only the public UI.
const b = await launch(),
  reports = {}
try {
  for (const [name, width, height] of [
    ['menu', 1366, 768],
    ['case', 768, 1024],
  ]) {
    const ctx = await b.newContext({
      viewport: { width, height },
      recordVideo: { dir: 'reference/recordings' },
    })
    const p = await ctx.newPage(),
      video = p.video()
    async function shot(label, delay) {
      await p.waitForTimeout(delay)
      await p.screenshot({ path: 'reference/screenshots/' + name + '-' + label + '.png', timeout: 30000 })
      reports[name + '-' + label] = await measure(p)
      console.log(name, label, reports[name + '-' + label].body.slice(0, 130))
    }
    try {
      await p.goto(url, { waitUntil: 'commit', timeout: 40000 })
      await p
        .frameLocator('#ldr')
        .getByText(/drop me in/i)
        .last()
        .click({ timeout: 160000 })
      await p.locator('#ldr').waitFor({ state: 'hidden', timeout: 45000 })
      await p.waitForTimeout(5400)
      if (name === 'menu') {
        await p.mouse.move(73, 67)
        await shot('hover', 600)
        await p.mouse.click(73, 67)
        await shot('about', 5500)
        await p.mouse.wheel(0, 420)
        await shot('more', 1800)
        await p.keyboard.press('Escape')
        await p.waitForTimeout(2500)
        await p.mouse.click(69, 92)
        await shot('shake', 410)
        await p.mouse.move(724, 535)
        await p.keyboard.press('Space')
        await shot('space', 5400)
      } else {
        await p.mouse.click(Math.round(width * 0.57), Math.round(height * 0.74))
        await shot('opened', 8700)
        for (let j = 1; j <= 6; j++) {
          await p.mouse.wheel(0, 835)
          await shot('scroll-' + j, 1300)
          if (!reports[name + '-scroll-' + j].body.toLowerCase().includes('caught')) break
        }
        await p.keyboard.press('Escape')
        await shot('closed', 2300)
      }
    } catch (e) {
      reports[name + '-error'] = String(e)
    } finally {
      await ctx.close()
      if (video) {
        await video.saveAs('reference/recordings/' + name + '.webm')
        await video.delete()
      }
      await writeFile('reference/sections.json', JSON.stringify(reports, null, 2))
    }
  }
} finally {
  await b.close()
}
