// The page of the single-file versions (dist/{webgl,threejs}/{index,alley,ember}.html), built by build.mjs together
// with the engines and params.ts. Plain DOM, no framework.
//
// Layout: the scene fills the whole window, so its vanishing point sits in the centre of any screen. Everything else
// (title, scene switch, knobs, actions, credits) lives in one "Tune" sheet that is closed by default and fully hidden
// when closed (hidden + inert, nothing left on screen but the Tune button). Desktop: a glass sheet on the right.
// Phone: a bottom sheet. Open and close with the button, T, or Esc. `tune=1` in the address opens it on load.
//
// The settings are read from and written to the address exactly as on /play/pointcloud, so a copied link opens the
// same version here too.

import {
  ALLEY_RANGES,
  ALLEY_SWITCHES,
  EMBER_COLORS,
  EMBER_RANGES,
  EMBER_STATES,
  KEYS,
  parseParams,
  randomize,
  toQuery,
  DEFAULTS,
  type LabParams,
  type Range,
  type Scene,
} from './params'

const LABELS: Record<string, string> = {
  twist: 'Twist',
  streak: 'Streaks',
  speed: 'Walking speed',
  glow: 'Light',
  turbulence: 'Turbulence',
  bpm: 'Beat',
  morph: 'Change speed',
  state: 'Shape',
  ember: 'Ember colour',
  spiral: 'Spiral',
  drift: 'Camera drift',
}
const STATE_LABELS: Record<string, string> = { cycle: 'All in turn', sphere: 'Sphere', twin: 'Twin', plume: 'Plume', torn: 'Torn', burst: 'Burst' }
const SCENE_LABELS: Record<Scene, string> = { alley: 'Alley', ember: 'Ash sphere' }
const ARIA: Record<Scene, string> = { alley: 'A night walk through a park as a point cloud', ember: 'A sphere of ash lit from inside' }

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...kids)
  return e
}

/**
 * Writes the settings into the address. Some hosts (sandboxed previews, about:srcdoc iframes, file viewers) refuse
 * history changes; there the page keeps working and only the shareable address stops updating.
 */
function setAddress(search: string): void {
  try {
    history.replaceState(null, '', location.pathname + search)
  } catch {
    /* no writable address here: settings still apply, the link just won't carry them */
  }
}

type Engine = { setPaused(p: boolean): void; dispose(): void }
type MountFn = (canvas: HTMLCanvasElement, getProps: () => never) => Engine | null

/**
 * `mounts` holds the engines this file carries: one scene for alley.html / ember.html, both for index.html.
 * The scene switch is shown only when there is more than one.
 */
export function start(initial: Scene, mounts: Partial<Record<Scene, MountFn>>): void {
  const stage = document.getElementById('stage') as HTMLDivElement
  const sheet = document.getElementById('tune') as HTMLElement
  const toggle = document.getElementById('tuneToggle') as HTMLButtonElement
  const panel = document.getElementById('panel') as HTMLDivElement
  const available = (Object.keys(mounts) as Scene[]).filter((s) => mounts[s])

  const query = new URLSearchParams(location.search)
  const asked = query.get(KEYS.scene) as Scene | null
  let p: LabParams = { ...parseParams(query), scene: asked && mounts[asked] ? asked : initial }
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
  let engine: Engine | null = null

  // ---- the Tune sheet: closed = hidden and inert, so it takes no space, no focus and no clicks ----
  const setOpen = (open: boolean, focus = true) => {
    document.body.classList.toggle('tuning', open)
    toggle.setAttribute('aria-expanded', String(open))
    toggle.querySelector('.label')!.textContent = open ? 'Close' : 'Tune'
    if (open) {
      sheet.hidden = false
      sheet.inert = false
      // next frame so the transition runs from the closed state
      requestAnimationFrame(() => sheet.classList.add('open'))
      if (focus) (sheet.querySelector('input,select,button') as HTMLElement | null)?.focus({ preventScroll: true })
    } else {
      sheet.classList.remove('open')
      sheet.inert = true
      const done = () => {
        if (!sheet.classList.contains('open')) sheet.hidden = true
      }
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) done()
      else sheet.addEventListener('transitionend', done, { once: true })
      if (focus) toggle.focus({ preventScroll: true })
    }
    const q = new URLSearchParams(location.search)
    if (open) q.set('tune', '1')
    else q.delete('tune')
    setAddress(q.toString() ? `?${q}` : '')
  }
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'))
  addEventListener('keydown', (e) => {
    const typing = e.target instanceof HTMLInputElement && e.target.type !== 'range' && e.target.type !== 'radio'
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') setOpen(false)
    else if ((e.key === 't' || e.key === 'T') && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) setOpen(toggle.getAttribute('aria-expanded') !== 'true')
  })

  // ---- address ----
  const save = () => {
    const q = new URLSearchParams(toQuery(p))
    if (available.length < 2) q.delete(KEYS.scene)
    if (toggle.getAttribute('aria-expanded') === 'true') q.set('tune', '1')
    setAddress(q.toString() ? `?${q}` : '')
  }

  // ---- the scene: a fresh canvas per mount (dispose loses the WebGL context) ----
  const mountScene = () => {
    engine?.dispose()
    stage.replaceChildren()
    const canvas = el('canvas')
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', ARIA[p.scene])
    stage.append(canvas)
    engine = mounts[p.scene]!(canvas, (() => (p.scene === 'alley' ? p.alley : p.ember)) as () => never)
    if (!engine) {
      stage.append(el('p', { className: 'nogl', textContent: 'This browser has no WebGL, so the scene cannot be drawn here.' }))
      return
    }
    engine.setPaused(paused)
    document.title = `Pointcloud walk: ${SCENE_LABELS[p.scene].toLowerCase()}`
  }

  // ---- the knobs: rebuilt when the scene changes ----
  const controls: (() => void)[] = []
  const sync = () => controls.forEach((f) => f())
  const change = () => {
    save()
    sync()
  }
  const knobs = el('div', { className: 'knobs' })

  const slider = (key: string, r: Range, get: () => number, set: (v: number) => void) => {
    const id = `k-${key}`
    const out = el('output')
    out.setAttribute('for', id)
    const input = el('input', { id, type: 'range', min: String(r.min), max: String(r.max), step: String(r.step) })
    const paint = () => input.style.setProperty('--fill', `${((Number(input.value) - r.min) / (r.max - r.min)) * 100}%`)
    input.addEventListener('input', () => {
      set(Number(input.value))
      paint()
      change()
    })
    controls.push(() => {
      input.value = String(get())
      out.textContent = String(get())
      paint()
    })
    knobs.append(el('div', { className: 'knob' }, el('label', { htmlFor: id, textContent: LABELS[key] }), out, input))
  }

  /** an on/off switch for a 0/1 knob; `after` runs when it flips (e.g. remount, show/hide a slider) */
  const toggleRow = (key: string, get: () => number, set: (v: number) => void, after?: () => void) => {
    const id = `k-${key}`
    const input = el('input', { id, type: 'checkbox', className: 'switch' })
    input.setAttribute('role', 'switch')
    input.addEventListener('change', () => {
      set(input.checked ? 1 : 0)
      change()
      after?.()
    })
    controls.push(() => (input.checked = get() > 0.5))
    knobs.append(el('div', { className: 'knob toggle' }, el('label', { htmlFor: id, textContent: LABELS[key] }), input))
  }

  const buildKnobs = () => {
    controls.length = 0
    knobs.replaceChildren()
    if (p.scene === 'alley') {
      const sliders = (Object.keys(ALLEY_RANGES) as (keyof typeof ALLEY_RANGES)[]).filter((k) => !(ALLEY_SWITCHES as readonly string[]).includes(k))
      for (const k of sliders.filter((k) => k !== 'twist')) slider(k, ALLEY_RANGES[k], () => p.alley[k], (v) => (p = { ...p, alley: { ...p.alley, [k]: v } }))
      // spiral: off by default; its strength (Twist) shows only while it is on
      toggleRow('spiral', () => p.alley.spiral, (v) => (p = { ...p, alley: { ...p.alley, spiral: v } }))
      slider('twist', ALLEY_RANGES.twist, () => p.alley.twist, (v) => (p = { ...p, alley: { ...p.alley, twist: v } }))
      const twistRow = knobs.lastElementChild as HTMLElement
      twistRow.classList.add('sub')
      controls.push(() => (twistRow.hidden = p.alley.spiral < 0.5))
      // drift: off by default = straight path, view locked dead centre; the path is built at mount, so flipping remounts
      toggleRow('drift', () => p.alley.drift, (v) => (p = { ...p, alley: { ...p.alley, drift: v } }), () => mountScene())
    } else {
      for (const k of Object.keys(EMBER_RANGES) as (keyof typeof EMBER_RANGES)[]) slider(k, EMBER_RANGES[k], () => p.ember[k], (v) => (p = { ...p, ember: { ...p.ember, [k]: v } }))
      const sel = el('select', { id: 'k-state' })
      for (const s of EMBER_STATES) sel.append(el('option', { value: s, textContent: STATE_LABELS[s] }))
      sel.addEventListener('change', () => {
        p = { ...p, ember: { ...p.ember, state: sel.value as (typeof EMBER_STATES)[number] } }
        change()
      })
      controls.push(() => (sel.value = p.ember.state))
      knobs.append(el('div', { className: 'knob' }, el('label', { htmlFor: 'k-state', textContent: LABELS.state }), sel))
      const sw = el('div', { className: 'swatches', role: 'radiogroup' })
      sw.setAttribute('aria-label', LABELS.ember)
      for (const c of EMBER_COLORS) {
        const r = el('input', { type: 'radio', name: 'color', value: c })
        r.setAttribute('aria-label', c)
        r.addEventListener('change', () => {
          p = { ...p, ember: { ...p.ember, ember: c } }
          change()
        })
        controls.push(() => (r.checked = p.ember.ember === c))
        const l = el('label', { className: 'swatch' }, r)
        l.style.background = c
        sw.append(l)
      }
      knobs.append(el('div', { className: 'knob' }, el('span', { className: 'lbl', textContent: LABELS.ember }), sw))
    }
    sync()
  }

  // ---- sheet contents: scene switch, knobs, actions ----
  if (available.length > 1) {
    const group = el('div', { className: 'scenes', role: 'radiogroup' })
    group.setAttribute('aria-label', 'Scene')
    for (const s of available) {
      const r = el('input', { type: 'radio', name: 'scene', value: s, checked: s === p.scene })
      r.addEventListener('change', () => {
        if (!r.checked || p.scene === s) return
        p = { ...p, scene: s }
        mountScene()
        buildKnobs()
        save()
      })
      group.append(el('label', { className: 'pill' }, r, el('span', { textContent: SCENE_LABELS[s] })))
    }
    panel.append(el('section', {}, el('h2', { textContent: 'Scene' }), group))
  }
  panel.append(el('section', {}, el('h2', { textContent: 'Settings' }), knobs))

  const pause = el('button', { type: 'button' })
  const paintPause = () => {
    pause.textContent = paused ? 'Play' : 'Pause'
    pause.setAttribute('aria-pressed', String(paused))
  }
  pause.addEventListener('click', () => {
    paused = !paused
    engine?.setPaused(paused)
    paintPause()
  })
  const random = el('button', { type: 'button', textContent: 'Randomise' })
  random.addEventListener('click', () => {
    p = randomize(p)
    change()
  })
  const reset = el('button', { type: 'button', textContent: 'Defaults' })
  reset.addEventListener('click', () => {
    const driftBefore = p.alley.drift
    p = p.scene === 'alley' ? { ...p, alley: DEFAULTS.alley } : { ...p, ember: DEFAULTS.ember }
    change()
    if (p.scene === 'alley' && p.alley.drift !== driftBefore) mountScene()
  })
  const copy = el('button', { type: 'button', textContent: 'Copy link' })
  copy.addEventListener('click', async () => {
    const q = new URLSearchParams(toQuery(p))
    if (available.length < 2) q.delete(KEYS.scene)
    const url = (location.protocol.startsWith('http') ? location.origin + location.pathname : 'https://hretheum.com/play/pointcloud') + (q.toString() ? `?${q}` : '')
    try {
      await navigator.clipboard.writeText(url)
      copy.textContent = 'Copied'
    } catch {
      copy.textContent = 'Copy failed'
    }
    setTimeout(() => (copy.textContent = 'Copy link'), 1400)
  })
  panel.append(el('div', { className: 'actions' }, pause, random, reset, copy))

  mountScene()
  buildKnobs()
  paintPause()
  save()
  if (query.get('tune') === '1') setOpen(true, false)
}
