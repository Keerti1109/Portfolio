import { chromium } from 'playwright'
export const url = 'https://www.madebymargarita.com/'
export const viewports = [
  [1440, 900],
  [390, 844],
  [1920, 1080],
  [1366, 768],
  [1024, 768],
  [768, 1024],
  [375, 812],
]
export const args = [
  '--enable-webgl',
  '--ignore-gpu-blocklist',
  '--enable-unsafe-swiftshader',
  '--disable-background-timer-throttling',
]
export const launch = () => chromium.launch({ args, channel: 'chromium' })
export async function measure(page) {
  return page.evaluate(() => {
    const round = (n) => Math.round(n * 10) / 10
    const nodes = Array.from(document.querySelectorAll('body,body *'))
      .filter((el) => {
        let { width, height } = el.getBoundingClientRect()
        return (
          width && height && !['path', 'g', 'rect', 'line', 'circle', 'polygon', 'use'].includes(el.localName)
        )
      })
      .slice(0, 400)
      .map((el) => {
        const c = getComputedStyle(el),
          { x, y, width, height } = el.getBoundingClientRect()
        const text = Array.from(el.childNodes)
          .filter((n) => n.nodeType === 3)
          .map((n) => n.textContent.trim())
          .join(' ')
          .trim()
          .slice(0, 70)
        return {
          tag: el.localName,
          id: el.id,
          cls: el.getAttribute('class')?.slice(0, 90),
          text,
          rect: [x, y, width, height].map(round),
          font: [c.fontFamily, c.fontSize, c.fontWeight, c.letterSpacing, c.lineHeight],
          colors: [c.color, c.backgroundColor, c.borderColor],
          style: [
            c.position,
            c.zIndex,
            c.display,
            c.opacity,
            c.visibility,
            c.transform,
            c.cursor,
            c.padding,
            c.margin,
            c.transition,
          ],
        }
      })
    return {
      nodes,
      body: document.body.innerText.slice(0, 1500),
      height: document.documentElement.scrollHeight,
      canvas: [...document.querySelectorAll('canvas')].map((c) => [
        c.width,
        c.height,
        c.outerHTML.slice(0, 180),
      ]),
      webgl2: !!document.createElement('canvas').getContext('webgl2'),
      animations: document
        .getAnimations()
        .slice(0, 40)
        .map((a) => [a.animationName, a.effect?.getTiming()]),
    }
  })
}
