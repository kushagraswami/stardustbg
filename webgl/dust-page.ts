// The test page of the Dust layer (dist/webgl/dust.html): a tall page that scrolls like the portfolio's ASCII World,
// with the real words of Sections 2, 3 and 4 pinned in place over the field, an opaque hero above and an opaque console
// below, so the scroll, the idle drift and the readability can be judged before anything goes into the portfolio.
// The Tune panel works as on the other stardust pages: button, T, Esc, ?tune=1; every setting is kept in the address.
//
// Test hooks: window.__dust is the layer. ?load=N acts out a slow graphics chip (N ms per 10,000 dots per frame).
import { mountDust, type DustLayer } from './dust'
import { DUST_DEFAULTS, DUST_RANGES, TIERS, dustQuery, parseDust, type DustParams } from './dust-params'

const LABELS: Record<keyof DustParams, string> = {
  density: 'Amount of dust',
  size: 'Dot size',
  glow: 'Brightness',
  green: 'Green dots',
  depth: 'Depth (fog, metres)',
  quiet: 'Quiet centre (metres, 0 = off)',
  travel: 'Travel per screen of scroll (metres)',
  creep: 'Idle drift (metres a second)',
  streak: 'Light trails',
  tier: 'Quality',
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...kids)
  return e
}

function setAddress(search: string): void {
  try {
    history.replaceState(null, '', location.pathname + search)
  } catch {
    /* sandboxed host: settings still apply, the link just won't carry them */
  }
}

const show = (k: keyof DustParams, v: number): string => {
  if (k === 'green') return v <= 0 ? 'none' : `1 in ${Math.round(1 / v)}`
  if (k === 'tier') return v < 0 ? 'Auto' : TIERS[v].name
  return String(v)
}

export function startDustPage(): void {
  const canvas = document.getElementById('dust') as HTMLCanvasElement
  const sheet = document.getElementById('tune') as HTMLElement
  const toggle = document.getElementById('tuneToggle') as HTMLButtonElement
  const panel = document.getElementById('panel') as HTMLDivElement
  const query = new URLSearchParams(location.search)
  let p = parseDust(query)
  const load = Number(query.get('load')) || 0

  const layer: DustLayer | null = mountDust(canvas, { params: p, simulateLoad: load })
  ;(window as unknown as { __dust: DustLayer | null }).__dust = layer
  if (!layer) {
    canvas.replaceWith(el('p', { className: 'nogl', textContent: 'This browser has no WebGL, so the dust cannot be drawn here.' }))
  } else {
    layer.readColors()
    // one steady screen height, as the portfolio does: a phone's sliding address bar must not move the camera
    const vh = document.documentElement.clientHeight
    const onScroll = () => layer.setScroll(window.scrollY, vh)
    addEventListener('scroll', onScroll, { passive: true })
    onScroll()
  }

  // ---- the Tune sheet (closed = hidden and inert) ----
  const setOpen = (open: boolean, focus = true) => {
    document.body.classList.toggle('tuning', open)
    toggle.setAttribute('aria-expanded', String(open))
    toggle.querySelector('.label')!.textContent = open ? 'Close' : 'Tune'
    if (open) {
      sheet.hidden = false
      sheet.inert = false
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
    save()
  }
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'))
  addEventListener('keydown', (e) => {
    const typing = e.target instanceof HTMLInputElement && e.target.type !== 'range'
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') setOpen(false)
    else if ((e.key === 't' || e.key === 'T') && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) setOpen(toggle.getAttribute('aria-expanded') !== 'true')
  })

  const save = () => {
    const q = dustQuery(p)
    if (load) q.set('load', String(load))
    if (toggle.getAttribute('aria-expanded') === 'true') q.set('tune', '1')
    setAddress(q.toString() ? `?${q}` : '')
  }

  // ---- knobs ----
  const controls: (() => void)[] = []
  const sync = () => controls.forEach((f) => f())
  const set = (k: keyof DustParams, v: number) => {
    p = { ...p, [k]: v }
    layer?.setParams({ [k]: v })
    save()
    sync()
  }
  const knobs = el('div', { className: 'knobs' })
  for (const k of Object.keys(DUST_RANGES) as (keyof DustParams)[]) {
    const id = `k-${k}`
    if (k === 'tier') {
      const sel = el('select', { id })
      sel.append(el('option', { value: '-1', textContent: 'Auto (lowers itself when slow)' }))
      TIERS.forEach((t, i) => sel.append(el('option', { value: String(i), textContent: `${t.name}: ${t.points.toLocaleString('en-GB')} dots${t.streaks ? '' : ', no trails'}` })))
      sel.addEventListener('change', () => set('tier', Number(sel.value)))
      controls.push(() => (sel.value = String(p.tier)))
      knobs.append(el('div', { className: 'knob' }, el('label', { htmlFor: id, textContent: LABELS[k] }), sel))
      continue
    }
    const r = DUST_RANGES[k]
    const out = el('output')
    out.setAttribute('for', id)
    const input = el('input', { id, type: 'range', min: String(r.min), max: String(r.max), step: String(r.step) })
    const paint = () => input.style.setProperty('--fill', `${((Number(input.value) - r.min) / (r.max - r.min)) * 100}%`)
    input.addEventListener('input', () => {
      set(k, Number(input.value))
      paint()
    })
    controls.push(() => {
      input.value = String(p[k])
      out.textContent = show(k, p[k])
      paint()
    })
    knobs.append(el('div', { className: 'knob' }, el('label', { htmlFor: id, textContent: LABELS[k] }), out, input))
  }

  // the live readout: level, dots, frame rate (inside the panel, so the screen stays clean)
  const readout = el('p', { className: 'readout', id: 'readout' })
  readout.setAttribute('aria-live', 'off')
  const paintReadout = () => {
    if (!layer) return (readout.textContent = 'No WebGL here.')
    const s = layer.stats()
    const drops = s.changes.map(([t, a, b]) => `${TIERS[a].name} to ${TIERS[b].name} at ${t}s`).join(', ')
    readout.textContent = `${s.tierName}${s.auto ? ' (auto)' : ''} · ${s.points.toLocaleString('en-GB')} dots · ${s.fps || 'idle'}${s.fps ? ' fps' : ''}${s.reducedMotion ? ' · reduced motion: still field' : ''}${drops ? ` · changed: ${drops}` : ''}`
  }
  setInterval(paintReadout, 500)

  const reset = el('button', { type: 'button', textContent: 'Defaults' })
  reset.addEventListener('click', () => {
    p = { ...DUST_DEFAULTS }
    layer?.setParams(p)
    save()
    sync()
  })
  const copy = el('button', { type: 'button', textContent: 'Copy link' })
  copy.addEventListener('click', async () => {
    const q = dustQuery(p)
    const base = location.protocol.startsWith('http') ? location.origin + location.pathname : 'https://stardustbg.kushagraswami.com/dust.html'
    try {
      await navigator.clipboard.writeText(base + (q.toString() ? `?${q}` : ''))
      copy.textContent = 'Copied'
    } catch {
      copy.textContent = 'Copy failed'
    }
    setTimeout(() => (copy.textContent = 'Copy link'), 1400)
  })

  panel.append(
    el('section', {}, el('h2', { textContent: 'Now' }), readout),
    el('section', {}, el('h2', { textContent: 'Settings' }), knobs),
    el('div', { className: 'actions' }, reset, copy),
  )
  sync()
  paintReadout()
  save()
  if (query.get('tune') === '1') setOpen(true, false)
}
