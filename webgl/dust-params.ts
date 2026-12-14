// The settings of the Dust layer (the abstract dot field behind the portfolio's ASCII sections), and their place in
// the address. Kept apart from params.ts on purpose: params.ts must stay an identical twin of threejs/params.ts, and
// the Dust layer is plain WebGL only (the portfolio needs nothing else to run it).
//
// Every knob has a default, a range and a step. The address carries only the values that differ from the defaults.

export interface DustParams {
  /** share of the current quality level's dots that is drawn, 0.25..1 */
  density: number
  /** dot size */
  size: number
  /** brightness of the dots */
  glow: number
  /** share of the dots drawn in the page's green accent: 0.05 = 1 dot in 20 */
  green: number
  /** how deep you can see into the field, in metres: the fog distance */
  depth: number
  /** radius of the quiet centre in metres: no dot lives closer than this to the line the camera travels on, so near,
   *  bright dots never sweep across the middle of the screen where the words are. 0 = off */
  quiet: number
  /** metres the camera travels per screen height of scroll */
  travel: number
  /** idle drift: metres per second the camera creeps forward once scrolling stops. Straight ahead, never sideways */
  creep: number
  /** length of the light trails while the camera moves. 0 = round dots always */
  streak: number
  /** quality level: -1 = automatic (starts by device, lowers itself if the frame rate drops), 0..3 = held at that level */
  tier: number
}

/** chosen while building Step 1 (14 Dec 2026). All OPEN: Kushagra can change any of them in Tune */
export const DUST_DEFAULTS: DustParams = {
  density: 1,
  size: 1,
  glow: 1,
  green: 0.05,
  depth: 26,
  quiet: 1.4,
  travel: 4,
  creep: 0.12,
  streak: 1,
  tier: -1,
}

export interface Range {
  min: number
  max: number
  step: number
}

export const DUST_RANGES: Record<keyof DustParams, Range> = {
  density: { min: 0.25, max: 1, step: 0.05 },
  size: { min: 0.4, max: 2.5, step: 0.05 },
  glow: { min: 0.2, max: 2.5, step: 0.05 },
  green: { min: 0, max: 0.3, step: 0.01 },
  depth: { min: 6, max: 50, step: 1 },
  quiet: { min: 0, max: 4, step: 0.1 },
  travel: { min: 0, max: 15, step: 0.25 },
  creep: { min: 0, max: 0.6, step: 0.01 },
  streak: { min: 0, max: 3, step: 0.05 },
  tier: { min: -1, max: 3, step: 1 },
}

/** short names in the address */
export const DUST_KEYS: Record<keyof DustParams, string> = {
  density: 'n',
  size: 'sz',
  glow: 'gl',
  green: 'gr',
  depth: 'dp',
  quiet: 'qc',
  travel: 'tr',
  creep: 'cr',
  streak: 'st',
  tier: 'q',
}

/** the quality levels: dots drawn, light trails on or off, and the sharpness limit (device pixels per CSS pixel) */
export const TIERS = [
  { name: 'High', points: 120000, streaks: true, dpr: 2 },
  { name: 'Medium', points: 60000, streaks: true, dpr: 1.75 },
  { name: 'Phone', points: 30000, streaks: true, dpr: 1.5 },
  { name: 'Low', points: 15000, streaks: false, dpr: 1 },
] as const

function snap(raw: string | null, r: Range, fallback: number): number {
  if (raw === null || raw.trim() === '') return fallback
  const v = Number(raw)
  if (!Number.isFinite(v)) return fallback
  const c = Math.min(r.max, Math.max(r.min, v))
  const s = Math.round((c - r.min) / r.step) * r.step + r.min
  return Number(s.toFixed(4))
}

export function parseDust(q: URLSearchParams): DustParams {
  const out = { ...DUST_DEFAULTS }
  for (const k of Object.keys(DUST_KEYS) as (keyof DustParams)[]) out[k] = snap(q.get(DUST_KEYS[k]), DUST_RANGES[k], DUST_DEFAULTS[k])
  return out
}

export function dustQuery(p: DustParams): URLSearchParams {
  const out = new URLSearchParams()
  for (const k of Object.keys(DUST_KEYS) as (keyof DustParams)[]) if (p[k] !== DUST_DEFAULTS[k]) out.set(DUST_KEYS[k], String(p[k]))
  return out
}
