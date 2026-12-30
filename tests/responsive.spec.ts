import { test, expect } from '@playwright/test'
test('all requested sizes, landscape and rotation keep controls visible', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('enter').click({ timeout: 24000 })
  await page.waitForSelector('main[data-ready=true][data-mode=scene]')
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [375, 812],
    [812, 375],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('canvas')).toBeVisible()
    await expect.poll(() => page.locator('canvas').boundingBox()).toEqual({ x: 0, y: 0, width, height })
    if (height > 340) {
      expect(await page.getByRole('button', { name: /^projects/i }).boundingBox()).toEqual({
        x: 25,
        y: 5,
        width: 107,
        height: 24,
      })
      expect(await page.getByLabel('0 of 8 collected').boundingBox()).toEqual({
        x: 25,
        y: 130,
        width: 107,
        height: 169,
      })
    }
    await expect(page.getByRole('button', { name: /^projects/i })).toBeInViewport()
    await expect(page.getByRole('button', { name: /contact/i })).toBeInViewport()
    await expect(page.getByRole('button', { name: /sound off/i })).toBeInViewport()
    await expect(page.locator('header h1')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.waitForTimeout(225)
  }
  await page.getByRole('button', { name: /about kirti/i }).click()
  await page.getByRole('button', { name: /meet kirti/i }).click()
  await expect(page.getByRole('link', { name: /github/i })).toBeVisible()
})
test.describe('touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('touch drag aims, grab button and a tap open projects', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('enter').click({ timeout: 24000 })
    await page.waitForSelector('main[data-ready=true][data-mode=scene]')
    await expect(page.getByRole('button', { name: /^grab/i })).toBeHidden()
    const client = await page.context().newCDPSession(page)
    for (const [type, x] of [
      ['touchStart', 304],
      ['touchMove', 203],
      ['touchMove', 222],
      ['touchEnd', 222],
    ] as const) {
      await client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y: 734 }],
      })
    }
    await expect(page.locator('main')).toHaveAttribute('data-phase', 'AIMING')
    await expect(page.getByRole('status')).toHaveText('Allocator')
    await page.getByRole('button', { name: /^grab/i }).tap()
    await expect(page.getByRole('dialog', { name: 'Allocator' })).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).tap()
    await expect(page.locator('main')).toHaveAttribute('data-phase', 'IDLE')
    await page.touchscreen.tap(246, 672)
    await expect(page.getByRole('dialog')).toBeVisible()
  })
})
for (const [width, height] of [
  [390, 844],
  [768, 1024],
]) {
  test(
    'reference target above the prize row lifts a project at ' + width + 'px',
    async ({ browser, baseURL }) => {
      const p = await browser.newPage({
        baseURL,
        viewport: { width, height },
        hasTouch: true,
        isMobile: true,
        reducedMotion: 'reduce',
      })
      try {
        await p.goto('/')
        await p.getByTestId('enter').tap({ timeout: 24000 })
        await p.waitForSelector('main[data-ready=true][data-mode=scene]')
        await p.touchscreen.tap(Math.round(width * 0.57), Math.round(height * 0.74))
        await expect(p.getByRole('dialog')).toBeVisible()
        await expect(p.getByRole('button', { name: 'Close' })).toBeInViewport()
        await expect(p.getByRole('button', { name: 'All projects' })).toBeInViewport()
      } finally {
        await p.close()
      }
    },
  )
}
