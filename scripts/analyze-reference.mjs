import { mkdir, writeFile } from 'node:fs/promises'
import { launch, viewports, measure, url } from './browser.mjs'
const root = 'reference'
for (const sub of ['screenshots', 'recordings']) await mkdir(root + '/' + sub, { recursive: true })
const browser = await launch(),
  reports = {}
const save = (file, data) => writeFile(root + '/' + file + '.json', JSON.stringify(data, null, 2))
const unique = (items) => [...new Set(items)]
async function run([width, height]) {
  const key = width + 'x' + height
  const viewport = { width, height },
    mobile = width < 600
  const ctx = await browser.newContext({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    recordVideo: { dir: root + '/recordings' },
  })
  const page = await ctx.newPage(),
    video = page.video()
  page.setDefaultTimeout(6000)
  const errors = [],
    resources = {},
    events = [],
    start = Date.now()
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 250)))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text().slice(0, 250))
  })
  page.on('response', (r) => {
    const type =
      r.request().resourceType() + ' ' + (r.headers()['content-type'] || '').split(';')[0] + ' ' + r.status()
    resources[type] = (resources[type] || 0) + 1
  })
  const report = (reports[key] = { errors, resources, events })
  const shot = async (label) => {
    await page.screenshot({ path: root + '/screenshots/' + key + '-' + label + '.png', timeout: 20000 })
    const state = await measure(page)
    events.push({
      label,
      ms: Date.now() - start,
      body: state.body.slice(0, 500),
      ...(await page.evaluate(() => ({
        focus: document.activeElement?.tagName + ' ' + document.activeElement?.getAttribute('class'),
        scrollY,
        cursor: getComputedStyle(document.body).cursor,
      }))),
    })
    console.log(key, label, events.at(-1).ms, state.body.slice(0, 220))
    return state
  }
  try {
    await page.goto(url, { waitUntil: 'commit', timeout: 45000 })
    await page.waitForSelector('body', { state: 'attached', timeout: 30000 })
    report.load = await shot('start')
    await page.waitForTimeout(1300)
    report.progress = await shot('loading')
    if (page.frames()[1]) report.loader = await measure(page.frames()[1]).catch(() => null)
    const enter = page
      .frameLocator('#ldr')
      .getByText(/drop me in/i)
      .last()
    await enter.waitFor({ state: 'visible', timeout: 175000 })
    await page.waitForTimeout(1050)
    await shot('ready')
    await enter.click({ timeout: 30000 })
    await page
      .locator('#ldr')
      .waitFor({ state: 'hidden', timeout: 40000 })
      .catch((e) => errors.push(e.message.slice(0, 100)))
    await page.waitForTimeout(5800)
    report.home = await shot('home')
    await save(key, report)
    const pause = (ms) => page.waitForTimeout(ms)
    const aim = [Math.round(width * 0.57), Math.round(height * 0.74)]
    if (!mobile) {
      await page.mouse.move(...aim, { steps: 5 })
      await pause(750)
      await shot('aim')
      await page.mouse.click(...aim)
    } else await page.touchscreen.tap(...aim)
    await pause(1000)
    await shot('grab')
    await pause(6500)
    report.reveal = await shot('reveal')
    await page.keyboard.press('Escape')
    await pause(2200)
    await shot('escape')
    await page.keyboard.press('Tab')
    await page.keyboard.press('ArrowRight')
    await shot('keys')
    await page.mouse.wheel(0, height * 2)
    await pause(1900)
    report.scroll = await shot('scroll')
  } catch (e) {
    errors.push(String(e))
    console.log(key, String(e))
  } finally {
    await ctx.close()
    if (video) {
      await video.saveAs(root + '/recordings/' + key + '.webm')
      await video.delete()
    }
    await save(key, report)
  }
}
try {
  for (const size of process.argv.includes('--probe') ? viewports.slice(0, 1) : viewports) await run(size)
} finally {
  await browser.close()
}
for (const [name, pick] of Object.entries({
  styles: (n) => n,
  typography: (n) => unique(n.filter((x) => x.text).map((x) => x.font.join(' | '))),
  colors: (n) => unique(n.flatMap((x) => x.colors)),
  layout: (n) => n.map(({ tag, id, cls, text, rect }) => ({ tag, id, cls, text, rect })),
})) {
  await save(
    name,
    Object.fromEntries(
      Object.entries(reports).map(([key, r]) => [
        key,
        Object.fromEntries(
          Object.entries(r)
            .filter(([, v]) => v?.nodes)
            .map(([phase, data]) => [phase, pick(data.nodes)]),
        ),
      ]),
    ),
  )
}
