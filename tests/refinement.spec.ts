import { expect, test, type Page } from '@playwright/test'
import { projects } from '../src/data/projects'

const phase = (p: Page, value: string) => expect(p.locator('main')).toHaveAttribute('data-phase', value)
async function enter(page: Page) {
  await page.goto('/')
  await page.getByTestId('enter').click({ timeout: 24000 })
  await expect(page.locator('main[data-mode="scene"]')).toHaveAttribute('data-ready', 'true')
}
test('each physical prize is reachable by keyboard, duplicate captures do not count twice', async ({
  page,
}) => {
  test.setTimeout(85000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await enter(page)
  const order = [5, 2, 1, 6, 3, 7, 4, 0]
  for (const [n, i] of [...order, 5].entries()) {
    for (let j = 0; j < 1 + (n % 8); j++) await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('status')).toHaveText(projects[i].shortTitle)
    await page.keyboard.press('Space')
    await expect(page.locator('#panel-title')).toHaveText(projects[i].title)
    await page.keyboard.press('Escape')
    await phase(page, 'IDLE')
    await expect(page.getByLabel(Math.min(n + 1, 8) + ' of 8 collected')).toBeVisible()
  }
  await expect(page.getByTestId('machine')).toHaveAttribute('data-character', 'IDLE')
  await page.getByRole('button', { name: /^projects/i }).click()
  await expect(page.locator('[data-seen=true]')).toHaveCount(8)
  await expect(page.getByRole('button', { name: /retail analysis/i })).toContainText('Retail Analysis')
})
test('entry speech, one celebration, restored focus and muted repeat', async ({ page }) => {
  const errors: string[] = [],
    sounds: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.url().includes('/sounds/') && r.ok()) sounds.push(r.url().split('/').pop()!)
  })
  await enter(page)
  await expect(page.locator('[data-speech=hello]')).toBeVisible()
  expect(sounds).toEqual([])
  await page.getByRole('button', { name: /sound on/i }).click()
  const index = page.getByRole('button', { name: /^projects/i })
  await index.click()
  await page.getByRole('button', { name: /allocator/i }).click()
  for (let i = 1; i < projects.length; i++) await page.keyboard.press('ArrowRight')
  await expect(page.locator('#panel-title')).toHaveText(projects.at(-1)!.title)
  await page.keyboard.press('Escape')
  await phase(page, 'IDLE')
  await expect(index).toBeFocused()
  await expect(page.locator('[data-speech=complete]')).toBeVisible()
  await expect(page.getByTestId('machine')).toHaveAttribute('data-character', 'COMPLETE')
  await expect.poll(() => sounds).toContain('prize.wav')
  await page.getByRole('button', { name: /sound off/i }).click()
  await index.click()
  await page.getByRole('button', { name: /allocator/i }).click()
  await page.keyboard.press('Escape')
  await phase(page, 'IDLE')
  await expect(page.locator('[data-speech=complete]')).toHaveCount(0)
  await expect(page.getByTestId('machine')).not.toHaveAttribute('data-character', 'COMPLETE')
  expect(errors).toEqual([])
})
test('a cancelled touch releases the claw, and an edge drag can aim across the pit', async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    baseURL,
  })
  try {
    await enter(p)
    const session = await p.context().newCDPSession(p)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', x?: number) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 728 }] : [] })
    await touch('touchStart', 233)
    await touch('touchMove', 80)
    await touch('touchCancel')
    await phase(p, 'IDLE')
    await expect(p.getByRole('button', { name: /^grab/i })).toBeHidden()
    await touch('touchStart', 222)
    await touch('touchMove', 384)
    await expect(p.getByRole('status')).toHaveText('Card Analytics')
    await touch('touchEnd')
    await phase(p, 'AIMING')
    await p.getByRole('button', { name: 'Grab Card Analytics' }).tap()
    await expect(p.locator('#panel-title')).toHaveText(projects[3].title)
    await p.keyboard.press('Escape')
    await phase(p, 'IDLE')
  } finally {
    await p.close()
  }
})
test('repeated shaking, lost capture and resizing during the lift leave the machine playable', async ({
  page,
}) => {
  await enter(page)
  const shake = page.getByRole('button', { name: /shake it/i })
  for (let i = 0; i < 4; i++) await shake.click()
  await page.mouse.move(435, 695)
  await page.mouse.down()
  await page.locator('.cabinet canvas').evaluate((el) => {
    if (el.hasPointerCapture(1)) el.releasePointerCapture(1)
  })
  await page.mouse.up()
  await phase(page, 'IDLE')
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.cabinet canvas')).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  await phase(page, 'LIFTING')
  await page.setViewportSize({ width: 1024, height: 768 })
  await phase(page, 'IDLE')
  await page.getByRole('button', { name: /random pick/i }).click()
  await phase(page, 'PROJECT_OPEN')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await phase(page, 'IDLE')
  await expect(page.getByLabel('1 of 8 collected')).toBeVisible()
})

test('About stays navigable if its optional 3D viewer fails to download', async ({ page }) => {
  let blocked = false
  await page.route(/\/Portrait(?:-[^/]+\.js|\.tsx)(?:\?.*)?$/, (route) => {
    blocked = true
    return route.abort()
  })
  await enter(page)
  await page.getByRole('button', { name: /about kirti/i }).click()
  await page.getByRole('button', { name: /view profile/i }).click()
  await expect.poll(() => blocked).toBe(true)
  await expect(page.getByRole('img', { name: /illustration of kirti/i })).toBeVisible()
  await page.getByRole('button', { name: /next/i }).click()
  await expect(page.locator('#panel-title')).toHaveText(projects[0].title)
  await page.keyboard.press('Escape')
  await phase(page, 'IDLE')
})
