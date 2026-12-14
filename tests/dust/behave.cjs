// Step 1 behaviour tests. Each prints PASS or FAIL with its numbers.
const { chromium } = require('playwright')
const path = require('path')
const FILE = 'file://' + path.resolve(process.argv[2])
const OUT = process.argv[3]
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
const stats = (page) => page.evaluate(() => window.__dust.stats())
const wait = (page, ms) => page.waitForTimeout(ms)
const canvasPng = async (page) => {
  // the dust alone: the words and the Tune button hidden for the photo (visibility only, so nothing moves)
  await page.evaluate(() => { for (const e of document.querySelectorAll('main,#tuneToggle')) e.style.visibility = 'hidden' })
  const png = (await page.screenshot()).toString('base64')
  await page.evaluate(() => { for (const e of document.querySelectorAll('main,#tuneToggle')) e.style.visibility = '' })
  return png
}
let fails = 0
const report = (ok, name, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${info}`) }

;(async () => {
  const browser = await chromium.launch({ args: ARGS })
  const ctxOf = (extra = {}) => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ...extra })

  // 1. quality lowers itself: a slow chip acted out (5 ms per 10,000 dots per frame), automatic mode, desktop start forced High
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    await page.goto(FILE + '?load=5')
    await page.evaluate(() => window.__dust.setParams({ tier: 0 }))   // hold at High for a moment
    await wait(page, 300)
    await page.evaluate(() => window.__dust.setParams({ tier: -1 }))  // back to automatic
    // automatic restarts at the device's own start level; keep scrolling so it draws every frame
    const t0 = Date.now()
    while (Date.now() - t0 < 12000) { await page.mouse.wheel(0, 60); await wait(page, 50) }
    const s = await stats(page)
    report(s.changes.length >= 1 && s.tier >= 2, 'quality lowers itself when slow', `changes ${JSON.stringify(s.changes)} -> now ${s.tierName}, ${s.points} dots, ${s.fps} fps`)
    await ctx.close()
  }

  // 2. scroll is exact: with the idle drift off, scroll down then back up lands on the identical picture
  {
    const ctx = await ctxOf(); const page = await ctx.newPage()
    await page.goto(FILE + '?cr=0&q=2')
    await page.evaluate(() => window.scrollTo(0, 1500)); await wait(page, 1500)
    const a = await canvasPng(page)
    await page.evaluate(() => window.scrollTo(0, 3800)); await wait(page, 1500)
    const mid = await canvasPng(page)
    await page.evaluate(() => window.scrollTo(0, 1500)); await wait(page, 1500)
    const b = await canvasPng(page)
    report(a === b && a !== mid, 'scroll back up = the exact same picture', `same: ${a === b}, differs mid-way: ${a !== mid}`)
    await ctx.close()
  }

  // 3. idle drift: no scroll, the field creeps; the words do not move by one pixel
  {
    const ctx = await ctxOf(); const page = await ctx.newPage()
    await page.goto(FILE + '?q=2')
    await page.evaluate(() => window.scrollTo(0, 1500)); await wait(page, 2500)
    const box = () => page.evaluate(() => JSON.stringify(document.querySelector('.s2 .big').getBoundingClientRect()))
    const w1 = await box(); const a = await canvasPng(page)
    await wait(page, 3000)
    const w2 = await box(); const b = await canvasPng(page)
    const s = await stats(page)
    report(a !== b && w1 === w2, 'idle drift moves the dust, never the words', `dust changed: ${a !== b}, words moved: ${w1 !== w2}, fps while drifting on the Phone level: ${s.fps} (every other frame)`)
    await ctx.close()
  }

  // 4. reduced motion: a still field; scrolling changes nothing and drawing stops
  {
    const ctx = await ctxOf({ reducedMotion: 'reduce' }); const page = await ctx.newPage()
    await page.goto(FILE + '?q=2'); await wait(page, 800)
    const a = await canvasPng(page)
    await page.evaluate(() => window.scrollTo(0, 3000)); await wait(page, 800)
    const b = await canvasPng(page)
    const d1 = (await stats(page)).drawn; await wait(page, 1500); const d2 = (await stats(page)).drawn
    report(a === b && d1 === d2, 'reduced motion: still field, no frames while still', `same picture after scroll: ${a === b}, frames in 1.5 s: ${d2 - d1}`)
    await ctx.close()
  }

  // 5. hidden tab: nothing is drawn
  {
    const ctx = await ctxOf(); const page = await ctx.newPage()
    await page.goto(FILE + '?q=2'); await wait(page, 800)
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')) })
    const d1 = (await stats(page)).drawn; await wait(page, 1500); const d2 = (await stats(page)).drawn
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')) })
    await wait(page, 500); const d3 = (await stats(page)).drawn
    report(d1 === d2 && d3 > d2, 'hidden tab: no frames, resumes when shown', `frames while hidden: ${d2 - d1}, after showing again: ${d3 - d2}`)
    await ctx.close()
  }

  // 6. switched off (off screen): nothing is drawn
  {
    const ctx = await ctxOf(); const page = await ctx.newPage()
    await page.goto(FILE + '?q=2'); await wait(page, 800)
    await page.evaluate(() => window.__dust.setActive(false))
    const d1 = (await stats(page)).drawn; await page.evaluate(() => window.scrollTo(0, 2000)); await wait(page, 1200); const d2 = (await stats(page)).drawn
    report(d1 === d2, 'switched off: no frames even while scrolling', `frames: ${d2 - d1}`)
    await ctx.close()
  }

  if (!process.env.SKIP7) // 7. (SKIP7=1 skips it: it takes a minute) frame rate per level, phone screen, computer slowed 4x, while scrolling (a comparison, not a phone promise)
  {
    const rows = []
    for (const q of [0, 1, 2, 3]) {
      const ctx = await ctxOf(); const page = await ctx.newPage()
      const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      await page.goto(FILE + `?q=${q}`); await wait(page, 600)
      const t0 = Date.now(); let fps = []
      while (Date.now() - t0 < 4000) { await page.mouse.wheel(0, 40); await wait(page, 60); }
      for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 40); await wait(page, 300); fps.push((await stats(page)).fps) }
      const s = await stats(page)
      rows.push(`${s.tierName.padEnd(7)} ${String(s.points).padStart(6)} dots  ${Math.round(fps.reduce((a, b) => a + b) / fps.length)} fps`)
      await ctx.close()
    }
    console.log('INFO  frame rate while scrolling, phone screen, CPU slowed 4x, software graphics:\n      ' + rows.join('\n      '))
  }
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED')
  await browser.close()
})()
