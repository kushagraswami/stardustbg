// The drop-in file for other sites (dist/layer/stardust-layer.js): one script, nothing else needed, that puts
// `StardustLayer` on the page.
//
//   const layer = StardustLayer.mount(canvas, { params: { green: 0.05 } })   // null when the browser has no WebGL
//   layer.readColors()                                // the page's own --c-bg / --ui / --accent
//   addEventListener('scroll', () => layer.setScroll(scrollY, steadyScreenHeight), { passive: true })
//   layer.setActive(false)                            // off screen: stop drawing
//
// Every knob, its default and range: DEFAULTS and RANGES below (from dust-params.ts).
import { mountDust, parseColor, readPageColors, startTier } from './dust'
import { DUST_DEFAULTS, DUST_RANGES, TIERS } from './dust-params'

;(globalThis as unknown as Record<string, unknown>).StardustLayer = {
  version: '1.0.0',
  mount: mountDust,
  DEFAULTS: DUST_DEFAULTS,
  RANGES: DUST_RANGES,
  TIERS,
  readPageColors,
  parseColor,
  startTier,
}
