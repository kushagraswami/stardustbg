// The Dust layer: an abstract field of dots in depth, made to sit behind a scrolling page (Kushagra's portfolio,
// Sections 2 to 4 of ASCII World). No trees, no path, no lamp: only dust. Plain WebGL1, everything generated from a
// fixed seed (no assets, no network), nothing else needed to run it.
//
// How it moves:
//   - The camera sits on a dead-straight line through the centre of the screen and only ever moves along it, so the
//     vanishing point stays in the exact centre of any screen. No bob, no roll, no glance, no spiral.
//   - Scroll moves the camera (setScroll). A short smoothing keeps a jerky trackpad or a phone flick smooth; it always
//     settles exactly where the scroll says.
//   - Light trails show only while the camera moves; their length follows its speed. Still = round dots.
//   - About 0.6 s after scrolling stops, the camera eases into a very slow forward creep (the idle drift).
//   - Reduced motion: a still field. No travel, no drift, no trails.
//
// Quality: four levels (TIERS in dust-params.ts). The dots are stored in random order, so drawing fewer of them thins
// the field evenly: changing level is only a smaller draw count, never a rebuild. In automatic mode the layer starts at
// a level that suits the device and drops one level when the frame rate stays under about 45 fps for 2 s. It steps back
// up at most once, after 10 steady seconds. Nothing is drawn while the tab is hidden, the layer is switched off, or
// nothing moves.
import { DUST_DEFAULTS, TIERS, type DustParams } from './dust-params'

export type RGB = [number, number, number]

export interface DustStats {
  /** the level drawn now, 0 (High) .. 3 (Low) */
  tier: number
  tierName: string
  /** dots drawn now */
  points: number
  /** frames per second over the last second of drawing (0 while nothing moves, as nothing is drawn) */
  fps: number
  /** true = the level is chosen and lowered automatically */
  auto: boolean
  /** every automatic change so far, oldest first: [seconds since mount, from level, to level] */
  changes: [number, number, number][]
  /** device pixels per CSS pixel the canvas is drawn at */
  dpr: number
  reducedMotion: boolean
  /** frames drawn since mount (tests use it to prove nothing is drawn while hidden or still) */
  drawn: number
}

export interface DustLayer {
  /** the page's scroll position and the height of one screen, both in CSS pixels */
  setScroll(scrollY: number, viewportH: number): void
  /** change any knob; the rest keep their values */
  setParams(next: Partial<DustParams>): void
  /** the colours, as any CSS colour: base (the clear colour), dust (most dots), green (the accent share) */
  setColors(c: { bg?: string; dust?: string; green?: string }): void
  /** reads the colours from the page's CSS variables on `from` (default: the root element). See readPageColors */
  readColors(from?: Element): void
  /** false = stop drawing (the layer is off screen); true = draw again */
  setActive(on: boolean): void
  stats(): DustStats
  /** frees the GPU memory and the animation frame. Idempotent */
  dispose(): void
}

export interface DustOptions {
  params?: Partial<DustParams>
  /** true = a see-through canvas that only adds light to whatever is under it; false (default) = paints its own base */
  transparent?: boolean
  /** called when the automatic quality level changes */
  onTier?: (tier: number, stats: DustStats) => void
  /** TESTS ONLY: busy-waits this many ms per 10,000 dots drawn, to act out a slow graphics chip */
  simulateLoad?: number
}

const L = 70 // metres of field before it repeats; the camera can travel forever without a seam
const MAX = TIERS[0].points
const FLOATS = 7 // per vertex: x, y, z, green key, brightness, size, end (0 head, 1 tail)

/** builds every dot once, in random order (each dot is drawn from the same random recipe, so any first N is a fair sample) */
function buildField(): Float32Array {
  let seed = 11
  const rand = () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const data = new Float32Array(MAX * 2 * FLOATS)
  for (let i = 0; i < MAX; i++) {
    // most dots in a wide soft disc around the line of travel, a sprinkle further out so the edge never shows
    const outer = rand() < 0.22
    const r = outer ? 15 + 17 * rand() : 16 * Math.sqrt(rand())
    const a = rand() * Math.PI * 2
    const x = Math.cos(a) * r * 1.25 // a little wider than tall: screens are
    const y = Math.sin(a) * r
    const z = rand() * L
    const g = rand() // green key: the dot is green when g < the green share, so the share is a live knob
    // three kinds: fine dust (most), motes, and a few bright motes
    const k = rand()
    let bright: number, size: number
    if (k < 0.8) {
      bright = 0.35 + 0.35 * rand()
      size = 0.6 + 0.4 * rand()
    } else if (k < 0.97) {
      bright = 0.65 + 0.35 * rand()
      size = 1 + 0.6 * rand()
    } else {
      bright = 1.05 + 0.4 * rand()
      size = 1.8 + 0.8 * rand()
    }
    for (let e = 0; e < 2; e++) {
      const o = (i * 2 + e) * FLOATS
      data[o] = x
      data[o + 1] = y
      data[o + 2] = z
      data[o + 3] = g
      data[o + 4] = bright
      data[o + 5] = size
      data[o + 6] = e
    }
  }
  return data
}

let parser: HTMLElement | null = null
/** any CSS colour (hex, rgb(), color-mix(), a named colour) to linear-free 0..1 RGB, read through the browser itself */
export function parseColor(css: string, fallback: RGB): RGB {
  if (!css || typeof document === 'undefined') return fallback
  if (!parser) {
    parser = document.createElement('i')
    parser.style.display = 'none'
    document.documentElement.append(parser)
  }
  parser.style.color = ''
  parser.style.color = css.trim()
  if (!parser.style.color) return fallback
  const v = getComputedStyle(parser).color
  let m = v.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/)
  if (m) return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255]
  m = v.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/)
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])]
  return fallback
}

/** the portfolio's names first (--c-bg, --c-text, --accent), then plain ones (--bg, --ui) */
export function readPageColors(from: Element = document.documentElement): { bg: string; dust: string; green: string } {
  const cs = getComputedStyle(from)
  const pick = (...names: string[]) => {
    for (const n of names) {
      const v = cs.getPropertyValue(n).trim()
      if (v) return v
    }
    return ''
  }
  return { bg: pick('--c-bg', '--bg'), dust: pick('--ui', '--c-text'), green: pick('--accent', '--c-primary') }
}

/** the level a device starts at in automatic mode */
export function startTier(): number {
  if (typeof navigator === 'undefined') return 0
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const cores = navigator.hardwareConcurrency || 8
  const small = Math.min(window.screen?.width || 1024, window.screen?.height || 1024) < 500
  if (small) return 2
  if ((mem !== undefined && mem <= 4) || cores <= 4) return 1
  return 0
}

export function mountDust(canvas: HTMLCanvasElement, opts: DustOptions = {}): DustLayer | null {
  const transparent = !!opts.transparent
  const gl = canvas.getContext('webgl', { antialias: false, alpha: transparent, premultipliedAlpha: true, powerPreference: 'low-power' })
  if (!gl) return null

  const vs = `
    attribute vec3 aPos; attribute float aG, aB, aS, aEnd;
    uniform float uCamZ, uL, uF, uAspect, uFog, uQuiet, uGreen, uTrail, uSize, uDpr;
    uniform vec3 uDust, uGreenCol;
    varying vec3 vCol; varying float vA; varying float vPx;
    void main() {
      float zr = mod(aPos.z - uCamZ, uL);
      float zt = max(zr + aEnd * uTrail, 0.05);
      // the quiet centre: a soft oval tube around the line of travel. Far inside it, dots stay (they are tiny and keep
      // the centre deep); as they come nearer than about 16 m they fade out, so no near, bright dot ever crosses the words
      float h = fract(aG * 97.13);
      float q = uQuiet * (0.8 + 0.4 * h);
      vec2 e = vec2(aPos.x / 1.5, aPos.y);
      float inTube = dot(e, e) < q * q ? 1.0 : 0.0;
      float keep = 1.0 - inTube * (1.0 - smoothstep(9.0, 16.0, zr));
      bool hide = keep < 0.001;
      float fog = exp(-zr / uFog) * smoothstep(0.15, 1.4, zr) * smoothstep(uL, uL - 12.0, zr);
      vCol = aG < uGreen ? uGreenCol : uDust;
      float px = uSize * aS * uDpr * clamp(11.0 / zr, 0.7, 5.0);
      vPx = px;
      // a dot smaller than one screen pixel (CSS pixel) is drawn as one, but only as bright as the share of it that is
      // there. Measured in CSS pixels, so a retina screen shows the same field as an ordinary one
      vA = fog * aB * min(1.0, px / uDpr) * keep * (1.0 - aEnd * 0.92);
      if (hide) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; }
      else gl_Position = vec4(aPos.x * uF / uAspect, aPos.y * uF, 0.0, zt);
      gl_PointSize = max(uDpr, px);
    }`
  const fs = `
    precision mediump float;
    varying vec3 vCol; varying float vA; varying float vPx;
    uniform float uPts, uGain, uSeeThrough;
    void main() {
      float m = 1.0;
      if (uPts > 0.5 && vPx > 2.0) { vec2 d = gl_PointCoord - 0.5; m = smoothstep(0.5, 0.12, length(d)); }
      vec3 c = vCol * vA * m * uGain;
      gl_FragColor = vec4(c, uSeeThrough > 0.5 ? max(c.r, max(c.g, c.b)) : 1.0);
    }`
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type) as WebGLShader
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
    return s
  }
  const prog = gl.createProgram() as WebGLProgram
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs))
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(prog))
    return null
  }
  gl.useProgram(prog)

  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, buildField(), gl.STATIC_DRAW)
  const loc: Record<string, number> = {}
  for (const k of ['aPos', 'aG', 'aB', 'aS', 'aEnd']) loc[k] = gl.getAttribLocation(prog, k)
  const uni: Record<string, WebGLUniformLocation | null> = {}
  for (const k of ['uCamZ', 'uL', 'uF', 'uAspect', 'uFog', 'uQuiet', 'uGreen', 'uTrail', 'uSize', 'uDpr', 'uDust', 'uGreenCol', 'uPts', 'uGain', 'uSeeThrough'])
    uni[k] = gl.getUniformLocation(prog, k)
  const bind = (stride: number) => {
    const F = 4
    gl.enableVertexAttribArray(loc.aPos)
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, stride, 0)
    gl.enableVertexAttribArray(loc.aG)
    gl.vertexAttribPointer(loc.aG, 1, gl.FLOAT, false, stride, 3 * F)
    gl.enableVertexAttribArray(loc.aB)
    gl.vertexAttribPointer(loc.aB, 1, gl.FLOAT, false, stride, 4 * F)
    gl.enableVertexAttribArray(loc.aS)
    gl.vertexAttribPointer(loc.aS, 1, gl.FLOAT, false, stride, 5 * F)
    gl.enableVertexAttribArray(loc.aEnd)
    gl.vertexAttribPointer(loc.aEnd, 1, gl.FLOAT, false, stride, 6 * F)
  }
  gl.disable(gl.DEPTH_TEST)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)
  gl.uniform1f(uni.uL, L)
  gl.uniform1f(uni.uF, 1 / Math.tan((70 * Math.PI) / 180 / 2))
  gl.uniform1f(uni.uSeeThrough, transparent ? 1 : 0)

  // ---- state ----
  let p: DustParams = { ...DUST_DEFAULTS, ...opts.params }
  let colors = { bg: [0.078, 0.078, 0.078] as RGB, dust: [0.64, 0.64, 0.69] as RGB, green: [0.49, 0.67, 0.51] as RGB }
  const rm = matchMedia('(prefers-reduced-motion: reduce)')
  let reduced = rm.matches
  const auto = () => p.tier < 0
  const firstTier = startTier()
  let tier = auto() ? firstTier : p.tier
  let upsLeft = 1
  const changes: [number, number, number][] = []
  const born = performance.now()

  let target = 0 // metres the scroll asks for
  let camScroll = 0 // the camera's scroll share, smoothed toward target
  let idleZ = 0 // metres added by the idle drift
  let creepV = 0 // the idle drift's speed now (eases in and out)
  let vel = 0 // smoothed camera speed, m/s, signed
  let lastInput = -1e9
  let active = true
  let alive = true
  let raf = 0
  let running = false
  let last = 0
  let frameNo = 0
  let drawn = 0
  let dpr = 1
  // frame-rate watch: intervals between frames while drawing every frame
  let win: number[] = []
  let winStart = 0
  let steadySince = 0
  let fps = 0
  let fpsCount = 0
  let fpsT0 = 0

  const now = () => performance.now()
  const setTier = (t: number, why: 'auto' | 'set') => {
    t = Math.max(0, Math.min(TIERS.length - 1, t))
    if (t === tier) return
    if (why === 'auto') changes.push([Number(((now() - born) / 1000).toFixed(1)), tier, t])
    tier = t
    win = []
    winStart = now()
    steadySince = now()
    if (why === 'auto') opts.onTier?.(tier, layer.stats())
    wake()
  }

  /** true while anything on screen changes from frame to frame */
  const moving = () => {
    if (reduced) return false
    return Math.abs(target - camScroll) > 1e-4 || Math.abs(vel) > 0.01 || p.creep > 0 || creepV > 1e-4
  }

  const draw = () => {
    const t = TIERS[tier]
    dpr = Math.min(t.dpr, window.devicePixelRatio || 1)
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    gl.viewport(0, 0, w, h)
    const count = Math.max(1, Math.round(t.points * p.density))
    const camZ = reduced ? 0 : camScroll + idleZ
    // trail length in metres: about the distance covered in the last 60 ms
    const trail = reduced || !t.streaks ? 0 : Math.max(-3, Math.min(3, vel * 0.06 * p.streak))
    gl.uniform1f(uni.uCamZ, camZ)
    gl.uniform1f(uni.uAspect, w / h)
    gl.uniform1f(uni.uFog, p.depth)
    gl.uniform1f(uni.uQuiet, p.quiet)
    gl.uniform1f(uni.uGreen, p.green)
    gl.uniform1f(uni.uSize, p.size)
    gl.uniform1f(uni.uDpr, dpr)
    gl.uniform3f(uni.uDust, ...colors.dust)
    gl.uniform3f(uni.uGreenCol, ...colors.green)
    if (transparent) gl.clearColor(0, 0, 0, 0)
    else gl.clearColor(colors.bg[0], colors.bg[1], colors.bg[2], 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    // trails: a line from each dot back to where it just was; faded in by length so a stop never pops
    const lineA = Math.min(1, Math.max(0, (Math.abs(trail) - 0.02) / 0.3))
    if (lineA > 0) {
      bind(FLOATS * 4)
      gl.uniform1f(uni.uTrail, trail)
      gl.uniform1f(uni.uPts, 0)
      // lines are one device pixel wide: on a retina screen that is half a screen pixel, so they get the difference back
      gl.uniform1f(uni.uGain, 0.55 * p.glow * lineA * dpr)
      gl.drawArrays(gl.LINES, 0, count * 2)
    }
    // dots: the head of each pair only (double stride skips the tails)
    bind(FLOATS * 8)
    gl.uniform1f(uni.uTrail, 0)
    gl.uniform1f(uni.uPts, 1)
    gl.uniform1f(uni.uGain, 1.6 * p.glow)
    gl.drawArrays(gl.POINTS, 0, count)
    if (opts.simulateLoad) {
      const until = now() + (opts.simulateLoad * count) / 10000
      while (now() < until) {
        /* acting out a slow graphics chip */
      }
    }
  }

  const watch = (t: number, dtMs: number, judge: boolean) => {
    // frames per second, for the readout
    fpsCount++
    if (t - fpsT0 >= 1000) {
      fps = Math.round((fpsCount * 1000) / (t - fpsT0))
      fpsCount = 0
      fpsT0 = t
    }
    // the quality judge only looks at frames drawn back to back (not the idle drift's every-other-frame)
    if (!judge || !auto() || dtMs > 250) return
    win.push(dtMs)
    if (t - winStart < 2000) return
    const mean = win.reduce((a, b) => a + b, 0) / win.length
    win = []
    winStart = t
    if (mean > 22 && tier < TIERS.length - 1) {
      setTier(tier + 1, 'auto')
      return
    }
    if (mean < 18) {
      // only ever back up toward the level it started at, and only once
      if (upsLeft > 0 && tier > firstTier && t - steadySince >= 10000) {
        upsLeft--
        setTier(tier - 1, 'auto')
      }
    } else steadySince = t
  }

  const frame = (t: number) => {
    raf = 0
    if (!alive || !running) return
    const dtMs = t - last
    const dt = Math.min(0.05, dtMs / 1000)
    last = t
    frameNo++
    const before = camScroll + idleZ
    // the scroll: settles in about 0.3 s, exactly on the target
    camScroll += (target - camScroll) * (1 - Math.exp(-dt / 0.1))
    if (Math.abs(target - camScroll) < 1e-4) camScroll = target
    // the idle drift: eases in once scrolling has stopped for 0.6 s, eases out at once when it starts again
    const idle = t - lastInput > 600
    const want = idle && !reduced ? p.creep : 0
    creepV += (want - creepV) * (1 - Math.exp(-dt / (idle ? 1.2 : 0.15)))
    if (creepV < 1e-5 && want === 0) creepV = 0
    idleZ = (idleZ + creepV * dt) % (L * 1000)
    const v = dt > 0 ? (camScroll + idleZ - before) / dt : 0
    vel += (v - vel) * (1 - Math.exp(-dt / 0.08))
    if (Math.abs(vel) < 0.005 && Math.abs(v) < 0.005) vel = 0
    // phones only drifting (no scroll): every other frame is plenty at that speed, and saves battery
    const onlyDrift = idle && Math.abs(vel) < 0.5 && Math.abs(target - camScroll) < 1e-3
    // never skip the last frame before the loop stops, or the screen would keep a picture from just before it settled
    const more = moving()
    const skip = more && onlyDrift && tier >= 2 && frameNo % 2 === 1
    if (!skip) {
      draw()
      drawn++
    }
    if (!skip) watch(t, dtMs, !onlyDrift)
    if (more) raf = requestAnimationFrame(frame)
    else running = false
  }

  /** starts the frame loop if it is not running and drawing is allowed */
  function wake() {
    if (!alive || !active || document.hidden) return
    if (running) return
    running = true
    last = now()
    fpsT0 = last
    fpsCount = 0
    winStart = last
    win = []
    // one frame always, so a change shows even when nothing moves
    raf = requestAnimationFrame(frame)
  }
  const sleep = () => {
    running = false
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    fps = 0
  }

  const onVis = () => (document.hidden ? sleep() : wake())
  document.addEventListener('visibilitychange', onVis)
  const onRm = () => {
    reduced = rm.matches
    wake()
  }
  rm.addEventListener?.('change', onRm)
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => wake()) : null
  ro?.observe(canvas)

  const layer: DustLayer = {
    setScroll(scrollY, viewportH) {
      const next = (scrollY / Math.max(1, viewportH)) * p.travel
      if (next === target) return
      target = next
      lastInput = now()
      wake()
    },
    setParams(next) {
      const travelBefore = p.travel
      p = { ...p, ...next }
      if (p.travel !== travelBefore && travelBefore > 0) {
        // keep the view where it is: rescale where the scroll stands, not where the camera stands
        target = (target / travelBefore) * p.travel
        camScroll = (camScroll / travelBefore) * p.travel
      }
      if (next.tier !== undefined) {
        if (p.tier >= 0) setTier(p.tier, 'set')
        else setTier(firstTier, 'set')
      }
      wake()
    },
    setColors(c) {
      colors = {
        bg: c.bg ? parseColor(c.bg, colors.bg) : colors.bg,
        dust: c.dust ? parseColor(c.dust, colors.dust) : colors.dust,
        green: c.green ? parseColor(c.green, colors.green) : colors.green,
      }
      wake()
    },
    readColors(from) {
      layer.setColors(readPageColors(from))
    },
    setActive(on) {
      active = on
      if (on) wake()
      else sleep()
    },
    stats() {
      const t = TIERS[tier]
      return { tier, tierName: t.name, points: Math.round(t.points * p.density), fps, auto: auto(), changes: changes.slice(), dpr, reducedMotion: reduced, drawn }
    },
    dispose() {
      if (!alive) return
      alive = false
      sleep()
      document.removeEventListener('visibilitychange', onVis)
      rm.removeEventListener?.('change', onRm)
      ro?.disconnect()
      gl.deleteBuffer(buf)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
  wake()
  return layer
}
