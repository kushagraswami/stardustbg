// Step 1 screenshots: desktop 1440x900 and phone 390x844 at several scroll places
const { chromium } = require('playwright')
const path = require('path')
const OUT = process.argv[2]
const FILE = 'file://' + path.resolve(process.argv[3])
;(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const errors = []
  for (const [name, vp, mobile] of [['desktop', { width: 1440, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]]) {
    for (const quiet of [null, 0]) {
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile })
      const page = await ctx.newPage()
      page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`) })
      page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
      await page.goto(FILE + '?' + (name === 'desktop' ? 'q=0&' : 'q=2&') + (quiet === null ? '' : 'qc=0'))
      await page.waitForTimeout(800)
      const vh = vp.height
      const suffix = quiet === null ? '' : '-quiet-off'
      const spots = quiet === null ? [['1-hero-edge', 0.55], ['2-section2', 1.6], ['3-section3', 4.6], ['4-section4', 7.6]] : [['2-section2', 1.6], ['3-section3', 4.6], ['4-section4', 7.6]]
      for (const [label, screens] of spots) {
        await page.evaluate((y) => window.scrollTo(0, y), Math.round(screens * vh))
        await page.waitForTimeout(1200)
        await page.screenshot({ path: `${OUT}/${name}-${label}${suffix}.png` })
      }
      if (quiet === null) {
        // mid-scroll: a fast flick, photographed while the camera is still moving (light trails)
        await page.evaluate((y) => window.scrollTo(0, y), Math.round(2.0 * vh))
        await page.waitForTimeout(1000)
        await page.evaluate((y) => window.scrollTo(0, y), Math.round(3.4 * vh))
        await page.waitForTimeout(90)
        await page.screenshot({ path: `${OUT}/${name}-5-moving.png` })
        // Tune open
        await page.waitForTimeout(800)
        await page.keyboard.press('t')
        await page.waitForTimeout(1200)
        await page.screenshot({ path: `${OUT}/${name}-6-tune-open.png` })
        console.log(name, JSON.stringify(await page.evaluate(() => window.__dust.stats())))
      }
      await ctx.close()
    }
  }
  console.log('errors:', errors.length ? errors : 'none')
  await browser.close()
})()
