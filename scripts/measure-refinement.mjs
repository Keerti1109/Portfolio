import { launch, viewports } from './browser.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
const browser = await launch(),
  dir = 'comparison/refinement/after'
const baseURL = process.env.BASE_URL || 'http://127.0.0.1:4193/'
// Count distinct browser frames in which the large instanced ball mesh
// was submitted. The depth and colour passes share the same timestamp.

function installFrameProbe() {
  const proto = WebGL2RenderingContext.prototype
  const draw = proto.drawElementsInstanced
  const frames = []
  proto.drawElementsInstanced = function (mode, count, type, offset, instances) {
    if (instances > 100) {
      const now = document.timeline.currentTime
      if (now !== null && now !== frames.at(-1)) frames.push(now)
    }
    return draw.call(this, mode, count, type, offset, instances)
  }
  window.sampleMachine = () => {
    const d = frames
      .slice(1)
      .map((t, i) => t - frames[i])
      .sort((a, b) => a - b)
    const duration = frames.at(-1) - frames[0]
    return {
      frames: frames.length,
      ms: Math.round(duration),
      sceneFps: +((1000 * d.length) / duration).toFixed(1),
      p95ms: +(d[Math.floor(0.95 * d.length)] || 0).toFixed(1),
      slow: d.filter((x) => x > 34).length,
    }
  }
  window.restartSample = () => (frames.length = 0)
}
async function benchmark() {
  const rows = []
  for (const [width, height, deviceScaleFactor] of [
    [1440, 900, 1],
    [390, 844, 2],
  ]) {
    for (const [label, url] of [
      ['before', process.env.COMPARE_URL],
      ['after', baseURL],
    ]) {
      const mobile = width === 390
      const page = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor,
        isMobile: mobile,
        hasTouch: mobile,
      })
      const errors = []
      page.on('pageerror', (err) => errors.push(err.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 220))
      })
      await page.addInitScript(installFrameProbe)
      await page.goto(url)
      await page.getByTestId('enter').click({ timeout: 24000 })
      await page.waitForSelector('main[data-ready=true][data-mode=scene]')
      await page.waitForTimeout(2500)
      const restart = () => page.evaluate(() => window.restartSample())
      const result = () => page.evaluate(() => window.sampleMachine())
      await restart()
      await page.waitForTimeout(3000)
      const idle = await result()
      await restart()
      await page.getByRole('button', { name: /shake it/i }).click()
      await page.waitForTimeout(1200)
      if (mobile) await page.touchscreen.tap(222, 734)
      else await page.mouse.click(435, 695)
      await page.waitForFunction(() => document.querySelector('main').dataset.phase === 'PROJECT_OPEN')
      const active = await result()
      const title = await page.locator('#panel-title').innerText()
      const pixels = await page.locator('.cabinet canvas').evaluate((el) => [el.width, el.height])
      const row = { label, width, height, deviceScaleFactor, pixels, idle, active, title, errors }
      rows.push(row)
      console.log(label, width, pixels, title, idle, active, errors)
      await page.close()
      await writeFile('comparison/refinement/timing.json', JSON.stringify(rows, null, 2))
    }
  }
}

await mkdir(dir, { recursive: true })
try {
  if (process.env.COMPARE_URL) await benchmark()
  else
    for (const [width, height] of [...viewports, [430, 932], [360, 800], [812, 375]].filter(
      ([w]) => !process.env.QUICK || [1440, 390].includes(w),
    )) {
      const mobile = width < 600 || height < 500,
        name = dir + '/' + width + 'x' + height
      const record = [1440, 390].includes(width)
      const context = await browser.newContext({
        viewport: { width, height },
        isMobile: mobile,
        hasTouch: mobile,
        recordVideo: record
          ? { dir: 'tmp', size: mobile ? { width, height } : { width: 1024, height: 640 } }
          : undefined,
      })
      const p = await context.newPage(),
        video = p.video(),
        issues = []
      await p.addInitScript(installFrameProbe)
      p.on('pageerror', (err) => issues.push(err.message))
      p.on('console', (m) => {
        if (['error', 'warning'].includes(m.type())) issues.push(m.text().slice(0, 240))
      })
      const shot = (key) => p.screenshot({ path: name + '-' + key + '.jpg', quality: 94 })
      const delay = (t) => p.waitForTimeout(t)
      const wait = (phase) =>
        p.waitForFunction((s) => document.querySelector('main').dataset.phase === s, phase, {
          timeout: 22000,
        })
      const start = Date.now()
      await p.goto(baseURL, { waitUntil: 'domcontentloaded' })
      const enter = p.getByTestId('enter')
      await enter.waitFor({ timeout: 25000 })
      const ready = Date.now() - start
      await delay(650)
      await shot('ready')
      await enter.click()
      await p.waitForSelector('main[data-ready=true][data-mode=scene]')
      if (record) {
        await delay(575)
        await shot('wave')
        await delay(1800)
      } else await delay(2450)
      await shot('home')
      await p.evaluate(() => window.restartSample())
      const metrics = await p.evaluate(async () => {
        const gl = document.querySelector('canvas').getContext('webgl2')
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        const elapsed = [],
          start = performance.now()
        let last = start
        while (performance.now() - start < 2600) {
          await new Promise(requestAnimationFrame)
          const t = performance.now()
          elapsed.push(t - last)
          last = t
        }
        return {
          ...window.sampleMachine(),
          pixels: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          dpr: devicePixelRatio,
          gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
          fps: +((elapsed.length * 1000) / (last - start)).toFixed(1),
          heap: performance.memory.usedJSHeapSize,
          overflow: document.documentElement.scrollWidth - innerWidth,
        }
      })
      if (record) {
        await p.evaluate(() => window.restartSample())
        await p.getByRole('button', { name: /shake it/i }).click()
        await delay(330)
        await shot('shake')
        await delay(620)
        if (!mobile) {
          await p.mouse.move(172, 520, { steps: 12 })
          await delay(520)
          await p.mouse.move(435, 695, { steps: 16 })
          await delay(420)
          await shot('aim')
          await p.mouse.click(435, 695)
        } else {
          const cdp = await context.newCDPSession(p)
          for (const [type, x] of [
            ['touchStart', 306],
            ['touchMove', 273],
            ['touchMove', 222],
            ['touchEnd', 222],
          ]) {
            await cdp.send('Input.dispatchTouchEvent', {
              type,
              touchPoints: type === 'touchEnd' ? [] : [{ x, y: 734 }],
            })
            await delay(130)
          }
          await p.getByRole('button', { name: /^grab/i }).tap()
        }
        await wait('LIFTING')
        await delay(300)
        await shot('lift')
        await wait('PROJECT_OPEN')
        metrics.grab = await p.evaluate(() => window.sampleMachine())
        await delay(820)
        await shot('detail')
        await p.keyboard.press('Escape')
        await wait('IDLE')
        await delay(300)
        if (!mobile) {
          await p.mouse.click(167, 689)
          await wait('OPENING')
          await delay(210)
          await shot('seat')
          await wait('PROJECT_OPEN')
          await delay(960)
          await p.keyboard.press('Escape')
          await wait('IDLE')
        }
      }
      console.log(
        name,
        metrics.sceneFps,
        metrics.p95ms,
        metrics.grab,
        issues.filter((x) => !x.includes('deprecated parameters')),
      )
      if (issues.some((x) => !x.includes('deprecated parameters')) || metrics.overflow || !metrics.frames)
        process.exitCode = 1
      await context.close()
      if (video) {
        await video.saveAs(name + '.webm')
        await video.delete()
      }
      await writeFile(
        name + '.json',
        JSON.stringify({ chromium: browser.version(), ready, metrics, issues }, null, 2),
      )
    }
} finally {
  await browser.close()
}
