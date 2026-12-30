import { launch } from './browser.mjs'
import { mkdir } from 'node:fs/promises'
const browser = await launch(),
  base = process.env.BASE_URL || 'http://127.0.0.1:5186'
await mkdir('comparison/details', { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 500))
  })
  page.on('pageerror', (e) => console.error(e))
  await page.goto(base)
  await page.getByTestId('enter').click()
  await page.waitForSelector('[data-ready=true][data-mode=scene]')
  async function shot(label) {
    await page.waitForTimeout(label.includes('contact') ? 2900 : 850)
    await page.screenshot({ path: 'comparison/details/' + label + '.png' })
  }
  await page.getByRole('button', { name: /about kirti/i }).click()
  await page.getByRole('button', { name: /meet kirti/i }).click()
  await page.waitForSelector('dialog canvas')
  await shot('model')
  await page.mouse.move(337, 372)
  await page.mouse.down()
  await page.mouse.move(605, 381, { steps: 15 })
  await page.mouse.up()
  await shot('back')
  await page.getByRole('button', { name: 'Portrait' }).click()
  await shot('portrait')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^projects/i }).click()
  await shot('index')
  for (const name of ['Education', 'Skills & Certifications', 'Web Development Intern']) {
    await page.getByRole('button', { name: new RegExp(name, 'i') }).click()
    await shot(name.split(' ')[0].toLowerCase())
    await page.getByRole('button', { name: 'All projects' }).click()
  }
  await page.getByRole('button', { name: /allocator/i }).click()
  await shot('case')
  await page.getByRole('button', { name: /play concept/i }).click()
  await page.waitForFunction(() => document.querySelector('video')?.currentTime > 1.5)
  await shot('demo')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^contact/i }).click()
  await shot('contact')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 375, height: 812 })
  await shot('phone')
  await page.getByRole('button', { name: /about kirti/i }).click()
  await page.getByRole('button', { name: /meet kirti/i }).click()
  await shot('mobile-model')
  await page.getByRole('button', { name: /^next/i }).click()
  await shot('mobile-project')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^contact/i }).click()
  await shot('mobile-contact')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 812, height: 375 })
  await shot('landscape')
} finally {
  await browser.close()
}
