import { test, expect, type Page } from '@playwright/test'
import { projects } from '../src/data/projects'
import { readFile } from 'node:fs/promises'
async function load(page: Page, mode = 'scene') {
  await page.goto('/')
  if (mode === 'scene') await page.getByTestId('enter').click({ timeout: 24000 })
  await expect(page.locator('main')).toHaveAttribute('data-ready', 'true', { timeout: 24000 })
  await expect(page.locator('main')).toHaveAttribute('data-mode', mode)
  await expect(page.getByTestId('loader')).toHaveCount(0)
}
const idle = async (page: Page) => expect(page.locator('main')).toHaveAttribute('data-phase', /IDLE|AIMING/)
test('real cube grab, previous and next, return and reset', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await load(page)
  await page.mouse.move(435, 695)
  await expect(page.getByRole('status')).toHaveText('Allocator')
  await page.mouse.click(435, 695)
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Allocator' })).toBeVisible()
  await page.getByRole('button', { name: /next/i }).click()
  await expect(page.getByRole('heading', { name: 'Smart Placement' })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('heading', { name: 'Allocator' })).toBeVisible()
  await page.keyboard.press('Escape')
  await idle(page)
  await expect(page.getByLabel('2 of 8 collected')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(errors).toEqual([])
})
test('arrow aim and space, interrupt motion, recover from a missed grab', async ({ page }) => {
  await load(page)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await idle(page)
  await page.mouse.click(800, 890)
  await expect(page.getByRole('status')).toContainText(/missed/i)
  await idle(page)
  await page.getByRole('button', { name: /random pick/i }).click()
  await expect(page.locator('main')).toHaveAttribute('data-phase', /DESCENDING|OPENING|GRABBING/)
  await page.keyboard.press('Escape')
  await idle(page)
  await page.getByRole('button', { name: /shake it/i }).click()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Space')
  await expect(page.getByRole('dialog')).toBeVisible()
})
test('index opens each entry and every image, audio preference survives reload, contact and résumé work', async ({
  page,
}) => {
  test.setTimeout(80000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await load(page)
  await page.getByRole('button', { name: 'Sound on' }).click()
  await load(page)
  await expect(page.getByRole('button', { name: 'Sound on' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Sound off' }).click()
  await page.getByRole('button', { name: /^projects/i }).click()
  for (const p of projects) {
    await page.getByRole('button', { name: new RegExp(p.title, 'i') }).click()
    await expect(page.getByRole('heading', { name: p.title })).toBeVisible()
    await expect
      .poll(() => page.locator('dialog img').evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0)
    for (const section of p.sections ?? []) {
      for (const [key, value] of section.rows) {
        await expect(page.getByText(key, { exact: true })).toBeVisible()
        await expect(page.getByText(value, { exact: true })).toBeVisible()
      }
    }
    if (p.video) {
      await page.getByRole('button', { name: /play concept/i }).click()
      await expect
        .poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime))
        .toBeGreaterThan(0.12)
    }
    await page.getByRole('button', { name: /all projects/i }).click()
  }
  await page.keyboard.press('Escape')
  await idle(page)
  await page.mouse.wheel(0, 240)
  const contact = page.getByRole('dialog')
  await expect(contact).toBeVisible()
  await expect(page.getByRole('link', { name: /email/i })).toHaveAttribute('href', /^mailto:/)
  const dl = page.waitForEvent('download')
  await page.getByRole('link', { name: /résumé/i }).click()
  const download = await dl
  expect(download.suggestedFilename()).toBe('KirtiShahapurkar.pdf')
  expect((await readFile(await download.path())).equals(await readFile('KirtiShahapurkar.pdf'))).toBe(true)
  await expect(contact.getByRole('link', { name: /linkedin/i })).toHaveAttribute(
    'href',
    'https://www.linkedin.com/in/kirti-shahapurkar-837346304',
  )
  await expect(contact.getByRole('link', { name: /github/i })).toHaveAttribute(
    'href',
    'https://github.com/Keerti1109',
  )
  await expect(contact.getByRole('link', { name: /email/i })).toHaveAttribute(
    'href',
    'mailto:shahapurkarkeerti@gmail.com',
  )
  await expect(contact.locator('a[href^="tel:"]')).toHaveAttribute('href', 'tel:+919483067405')
  await page.keyboard.press('Escape')
  await idle(page)
})
test('the illustration is the only GLB texture and the portrait switch uses it', async ({ page }) => {
  const illustration = await readFile('animate.png')
  const model = await readFile('public/models/kirti.glb')
  const json = JSON.parse(model.subarray(20, 20 + model.readUInt32LE(12)).toString())
  expect(json.images.map((image: { name: string }) => image.name)).toEqual(['animate.png'])
  expect(model.includes(illustration)).toBeTruthy()
  expect(await readFile('public/images/animate.png')).toEqual(illustration)
  const requests: string[] = []
  page.on('request', (r) => requests.push(new URL(r.url()).pathname))
  await load(page)
  await page.getByRole('button', { name: /about kirti/i }).click()
  await page.getByRole('button', { name: /meet kirti/i }).click()
  await expect(page.locator('dialog canvas')).toBeVisible()
  const closeUp = page.getByRole('button', { name: 'Close-up' })
  await closeUp.click()
  await expect(closeUp).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('dialog canvas')).toBeVisible()
  await expect
    .poll(() => page.locator('dialog canvas').evaluate((c: HTMLCanvasElement) => c.width / c.clientWidth))
    .toBeGreaterThan(1.4)
  await page.getByRole('button', { name: 'Portrait' }).click()
  await expect(page.locator('dialog img')).toBeVisible()
  await expect(page.locator('dialog img')).toHaveAttribute('src', '/images/animate.png')
  await page.getByRole('button', { name: '3D model' }).click()
  await expect(page.locator('dialog canvas')).toBeVisible()
  expect(requests.filter((p) => p.endsWith('.png'))).toEqual(['/images/animate.png'])
})
test('WebGL disabled, failed model and context loss all leave the project list usable', async ({ page }) => {
  await page.route('**/kirti.glb', (r) => r.abort())
  await load(page, 'list')
  await page.getByRole('button', { name: /allocator/i }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.unroute('**/kirti.glb')
  await load(page)
  await page
    .locator('canvas')
    .evaluate((c) => c.dispatchEvent(new Event('webglcontextlost', { cancelable: true })))
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'list')
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null })
  })
  await load(page, 'list')
  await page.getByRole('button', { name: /meet kirti/i }).click()
  await expect(page.getByRole('heading', { name: 'Meet Kirti' })).toBeVisible()
})
test('a stalled 3D asset times out and leaves all eight projects accessible', async ({ page }) => {
  // Leave this request unresolved until the page closes.
  await page.route('**/kirti.glb', () => {})
  const request = page.waitForRequest('**/kirti.glb')
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await request
  await expect(page.getByTestId('loader')).toBeVisible()
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'list', { timeout: 22000 })
  await expect(page.getByTestId('loader')).toHaveCount(0)
  for (const project of projects) {
    await expect(page.getByRole('button', { name: new RegExp(project.title, 'i') })).toBeVisible()
  }
  await page.getByRole('button', { name: /education/i }).click()
  await expect(page.getByRole('dialog', { name: 'Education' })).toBeVisible()
})
test('completed loader waits for entry, keyboard starts the scene, and the profile bubble dismisses', async ({
  page,
}) => {
  await page.goto('/')
  const entry = page.getByRole('button', { name: /drop me in/i })
  await expect(entry).toBeVisible({ timeout: 24000 })
  await expect(page.locator('main')).toHaveAttribute('data-ready', 'false')
  const box = await entry.boundingBox()
  expect(box?.width).toBeCloseTo(282.4, 0)
  expect(box?.y).toBeCloseTo(464.6, 0)
  // An idle visitor should never trip the 16s asset failure timeout.
  await page.waitForTimeout(16500)
  await expect(entry).toBeVisible()
  await entry.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('main')).toHaveAttribute('data-mode', 'scene')
  const about = page.getByRole('button', { name: /about kirti/i })
  await about.click()
  await expect(about).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(about).toHaveAttribute('aria-expanded', 'false')
  await expect(about).toBeFocused()
})
test('contact settles at the measured tilt, wheel returns, and the case artwork scrolls under the exit control', async ({
  page,
}) => {
  await load(page)
  await page.mouse.wheel(0, 850)
  await expect(page.getByRole('dialog', { name: 'Say hi' })).toBeVisible()
  await page.waitForTimeout(2900)
  const matrix = await page.locator('.stage').evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform)
    return [(Math.atan2(m.b, m.a) * 180) / Math.PI, m.f]
  })
  expect(matrix[0]).toBeCloseTo(-13.7, 1)
  expect(matrix[1]).toBeCloseTo(-51)
  await page.mouse.wheel(0, -850)
  await idle(page)
  await page.getByRole('button', { name: /^projects/i }).click()
  await page.getByRole('button', { name: /allocator/i }).click()
  const exit = page.getByRole('button', { name: 'Close' })
  await page.waitForTimeout(650)
  const initial = await exit.boundingBox()
  expect(initial?.height).toBe(24)
  const article = page.locator('dialog article')
  await article.evaluate((el) => el.scrollTo(0, 500))
  await expect.poll(() => article.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  expect(await exit.boundingBox()).toEqual(initial)
})
