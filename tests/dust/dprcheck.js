// the same spot at 1x and 2x: mean brightness of the dust alone (words hidden), 2x measured after shrinking to 1x
const { chromium } = require('playwright'); const path = require('path')
const FILE = 'file://' + path.resolve(process.argv[2])
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  for (const dsf of [1, 2]) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dsf })
    const page = await ctx.newPage(); await page.goto(FILE + '?q=0&cr=0')
    await page.evaluate(() => window.scrollTo(0, 1500)); await page.waitForTimeout(2500)
    await page.evaluate(() => { for (const e of document.querySelectorAll('main,#tuneToggle')) e.style.visibility = 'hidden' })
    await page.screenshot({ path: `dpr${dsf}.png` }); await ctx.close()
  }
  await b.close()
})()
