// Builds the four single-file versions into dist/: webgl/{alley,ember}.html and threejs/{alley,ember}.html,
// plus the swamp prototype (three.js only): threejs/swamp.html.
// Each file has no dependencies and no network use; three.js is bundled into the threejs files.
//   npm install && npm run build
import { buildSync } from 'esbuild'
import { FORMS_CSS } from './forms-page.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const outDir = join(root, 'dist')

const SCENES = {
  alley: { title: 'stardust: alley', blurb: 'A night walk through a park that looks scanned, drawn live from points.' },
  ember: { title: 'stardust: ash sphere', blurb: 'A sphere of ash lit from inside, drawn live from points; its shape keeps changing.' },
}

const CSS = `
:root{color-scheme:dark;--ink:#f2f2f2;--dim:#a9a9b0;--bg:#000;--accent:#a9bcff;--glass:rgba(10,10,12,.62);--edge:rgba(255,255,255,.09);--track:rgba(255,255,255,.16)}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,sans-serif;overflow:hidden;-webkit-font-smoothing:antialiased}
/* the scene: the whole window, so its centre is the centre of any screen */
#stage{position:fixed;inset:0;background:#000}
canvas{display:block;width:100%;height:100%;touch-action:none}
.nogl{position:absolute;inset:50% 24px auto;transform:translateY(-50%);margin:0;text-align:center;color:var(--dim)}
/* a quiet wordmark, the only text left on screen */
.mark{position:fixed;z-index:2;top:calc(20px + env(safe-area-inset-top));left:calc(22px + env(safe-area-inset-left));margin:0;font:500 .72rem/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.18em;text-transform:uppercase;color:rgba(242,242,242,.55);pointer-events:none}
/* the Tune toggle */
#tuneToggle{position:fixed;z-index:4;top:calc(12px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px 0 14px;font:500 .8rem/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--ink);background:var(--glass);border:1px solid var(--edge);border-radius:999px;-webkit-backdrop-filter:blur(14px) saturate(1.2);backdrop-filter:blur(14px) saturate(1.2);cursor:pointer;transition:background .2s,border-color .2s}
#tuneToggle:hover{border-color:rgba(255,255,255,.28)}
#tuneToggle svg{width:16px;height:16px;flex:none}
#tuneToggle .x{display:none}
body.tuning #tuneToggle .x{display:block}
body.tuning #tuneToggle .sl{display:none}
/* the sheet: hidden + inert when closed; a right-hand panel on wide screens */
#tune{position:fixed;z-index:3;top:calc(68px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));bottom:calc(12px + env(safe-area-inset-bottom));width:min(360px,calc(100vw - 24px));display:flex;flex-direction:column;background:var(--glass);border:1px solid var(--edge);border-radius:18px;-webkit-backdrop-filter:blur(18px) saturate(1.2);backdrop-filter:blur(18px) saturate(1.2);box-shadow:0 20px 60px rgba(0,0,0,.5);opacity:0;transform:translateX(16px);transition:opacity .28s ease,transform .32s cubic-bezier(.2,.8,.2,1)}
#tune.open{opacity:1;transform:none}
#tune[hidden]{display:none}
#tune .scroll{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:22px 22px 18px;display:grid;gap:22px;align-content:start;scrollbar-width:thin}
#tune h1{margin:0;font:600 1.15rem/1.25 system-ui,sans-serif;letter-spacing:-.01em}
.lead{margin:6px 0 0;color:var(--dim);font-size:.88rem}
#panel{display:grid;gap:22px}
#panel section{display:grid;gap:12px}
h2{margin:0;font:500 .68rem/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--dim)}
.scenes{display:flex;gap:6px;padding:4px;background:rgba(255,255,255,.05);border-radius:999px}
.pill{flex:1;position:relative}
.pill input{position:absolute;inset:0;margin:0;opacity:0;cursor:pointer}
.pill span{display:flex;align-items:center;justify-content:center;min-height:38px;border-radius:999px;font-size:.88rem;color:var(--dim);transition:background .2s,color .2s}
.pill input:checked+span{background:var(--ink);color:#000}
.pill input:focus-visible+span{outline:2px solid var(--accent);outline-offset:2px}
.knobs{display:grid;gap:14px}
.knob{display:grid;grid-template-columns:1fr auto;gap:2px 12px;align-items:center}
.knob label,.knob .lbl{font-size:.9rem}
.knob input[type=range],.knob select,.swatches{grid-column:1 / -1}
output{font:500 .78rem/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--dim)}
input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:32px;margin:0;background:transparent;cursor:pointer;--fill:0%}
input[type=range]::-webkit-slider-runnable-track{height:3px;border-radius:3px;background:linear-gradient(90deg,var(--accent) var(--fill),var(--track) var(--fill))}
input[type=range]::-moz-range-track{height:3px;border-radius:3px;background:var(--track)}
input[type=range]::-moz-range-progress{height:3px;border-radius:3px;background:var(--accent)}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;margin-top:-6.5px;border-radius:50%;background:var(--ink);border:0;box-shadow:0 0 0 4px rgba(169,188,255,.18)}
input[type=range]::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:var(--ink);border:0;box-shadow:0 0 0 4px rgba(169,188,255,.18)}
input[type=range]:focus-visible{outline:none}
input[type=range]:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 4px var(--accent)}
input[type=range]:focus-visible::-moz-range-thumb{box-shadow:0 0 0 4px var(--accent)}
select{min-height:40px;padding:0 10px;font:inherit;color:var(--ink);background:rgba(255,255,255,.06);border:1px solid var(--edge);border-radius:10px}
select option{color:#000}
.swatches{display:flex;gap:10px;margin-top:4px}
.knob.toggle{min-height:36px}
.knob.sub{padding-left:14px;border-left:1px solid var(--edge)}
.knob[hidden]{display:none}
input.switch{-webkit-appearance:none;appearance:none;position:relative;width:40px;height:24px;margin:0;border-radius:999px;background:var(--track);cursor:pointer;transition:background .2s}
input.switch::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:var(--ink);transition:transform .2s cubic-bezier(.2,.8,.2,1)}
input.switch:checked{background:var(--accent)}
input.switch:checked::after{transform:translateX(16px);background:#0b0b0c}
input.switch:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.swatch{display:inline-block;width:32px;height:32px;border-radius:50%;position:relative;cursor:pointer}
.swatch input{position:absolute;inset:-6px;margin:0;opacity:0;cursor:pointer}
.swatch:has(input:checked){outline:2px solid var(--ink);outline-offset:3px}
.swatch:has(input:focus-visible){outline:3px solid var(--accent);outline-offset:3px}
.actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
button{min-height:42px;padding:0 14px;font:inherit;font-size:.88rem;color:var(--ink);background:rgba(255,255,255,.04);border:1px solid var(--edge);border-radius:10px;cursor:pointer;transition:background .2s,border-color .2s}
.actions button:hover{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.22)}
button[aria-pressed=true]{background:var(--ink);color:#000}
button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
footer{font:.72rem/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;color:#8d8d94;border-top:1px solid var(--edge);padding-top:14px}
footer kbd{font:inherit;padding:1px 5px;border:1px solid var(--edge);border-radius:4px}
a{color:inherit}
/* phones: a bottom sheet that leaves the top half of the scene in view */
@media (max-width:640px){
#tune{top:auto;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));width:auto;max-height:58vh;border-radius:20px;transform:translateY(24px)}
#tune .scroll{padding:18px 18px 16px}
.lead{display:none}
}
@media (prefers-reduced-motion:reduce){#tune,#tuneToggle,.pill span{transition:none}}
`

export const VARIANTS = {
  webgl: { dir: 'webgl', out: 'webgl', label: '', tech: 'Pure WebGL1' },
  three: { dir: 'threejs', out: 'threejs', label: ' (three.js)', tech: 'Built on three.js r160 (bundled; three.js is MIT, Copyright 2010-2023 three.js authors)' },
}

/** `scenes`: the engines this file carries; the first is the one it opens with */
function bundle(scenes, variant) {
  const d = VARIANTS[variant].dir
  const imports = scenes.map((s) => `import { ${s === 'alley' ? 'mountAlley' : 'mountEmber'} as ${s} } from './${d}/${s}'`).join('\n')
  const out = buildSync({
    stdin: { contents: `import { start } from './${d}/standalone'\n${imports}\nstart(${JSON.stringify(scenes[0])}, { ${scenes.join(', ')} })`, resolveDir: root, loader: 'ts', sourcefile: 'entry.ts' },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2020',
    minify: false,
    legalComments: 'none',
    charset: 'utf8',
  })
  return out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
}

const ICONS = `<svg class="sl" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M2 4h7M13 4h1M2 12h2M8 12h6"/><circle cx="11" cy="4" r="1.8"/><circle cx="6" cy="12" r="1.8"/></svg><svg class="x" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>`

/** `scene`: 'alley', 'ember', or 'both' for index.html with the scene switch */
export function render(scene, variant = 'webgl') {
  const scenes = scene === 'both' ? ['alley', 'ember'] : [scene]
  const title = (scene === 'both' ? 'stardust' : SCENES[scene].title) + VARIANTS[variant].label
  const blurb = scene === 'both' ? 'Two scenes drawn live from points in your browser: a night walk through a park that looks scanned, and a sphere of ash lit from inside.' : SCENES[scene].blurb
  return `<!doctype html>
<!--
  ${title}
  Copyright (c) 2026 Eryk Orłowski
  MIT License. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
  associated documentation files, to deal in the software without restriction, including without limitation the rights
  to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies, subject to this notice being
  included in all copies. The software is provided "as is", without warranty of any kind.
  ${VARIANTS[variant].tech}, procedural, no assets and no network. Generated by build.mjs from the sources next to it; edit those, not this file.
  After reels by @adrianaonen and @incrprl.dsgn, made in TouchDesigner.
-->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#000000">
<title>${title}</title>
<style>${CSS}</style>
</head>
<body>
<div id="stage"></div>
<button id="tuneToggle" type="button" aria-expanded="false" aria-controls="tune">${ICONS}<span class="label">Tune</span></button>
<aside id="tune" aria-label="Tune the scene" hidden inert>
<div class="scroll">
<header><h1>${title}</h1><p class="lead">${blurb} Every setting is in the address, so a copied link opens your version.</p></header>
<div id="panel"></div>
<footer><kbd>T</kbd> tune · <kbd>Esc</kbd> close</footer>
</div>
</aside>
<script>
${bundle(scenes, variant)}
</script>
</body>
</html>
`
}

for (const variant of Object.keys(VARIANTS)) {
  mkdirSync(join(outDir, VARIANTS[variant].out), { recursive: true })
  for (const scene of [...Object.keys(SCENES), 'both']) {
    const file = join(outDir, VARIANTS[variant].out, `${scene === 'both' ? 'index' : scene}.html`)
    const html = render(scene, variant)
    writeFileSync(file, html)
    console.log(`dist/${VARIANTS[variant].out}/${scene === 'both' ? 'index' : scene}.html  ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`)
  }
}

// ---- The Dust layer (portfolio background, Step 1, 14 Dec 2026) ----
// dist/webgl/dust.html: the test page (a tall page that scrolls like the portfolio's ASCII World, with its real words).
// dist/layer/stardust-layer.js: the one drop-in file the portfolio copies. Both from webgl/dust*.ts.
const MIT = (what) => `${what}
  Copyright (c) 2026 Eryk Orłowski
  MIT License. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
  associated documentation files, to deal in the software without restriction, including without limitation the rights
  to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies, subject to this notice being
  included in all copies. The software is provided "as is", without warranty of any kind.
  Pure WebGL1, procedural, no assets and no network. Generated by build.mjs from webgl/dust*.ts; edit those, not this file.`

function bundleTs(contents) {
  const out = buildSync({
    stdin: { contents, resolveDir: root, loader: 'ts', sourcefile: 'entry.ts' },
    bundle: true, write: false, format: 'iife', target: 'es2020', minify: false, legalComments: 'none', charset: 'utf8',
  })
  return out.outputFiles[0].text
}

// Section 3's eighteen words, scattered once (fixed seed) so the page looks the same on every load
const S3_KEYS = ['design system', 'frontend code', 'language model']
const S3_OTHERS = ['tokens', 'components', 'backend', 'assembling', 'handoff', 'QA', 'prototype', 'pipeline', 'API', 'motion', 'research', 'analytics', 'pull request', 'release', 'Figma file']
function s3Words() {
  let seed = 5
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const words = [...S3_OTHERS.slice(0, 5), S3_KEYS[0], ...S3_OTHERS.slice(5, 10), S3_KEYS[1], ...S3_OTHERS.slice(10), S3_KEYS[2]]
  return words.map((w, i) => {
    const col = i % 3, row = Math.floor(i / 3)
    const x = 14 + col * 32 + (rand() - 0.5) * 16
    const y = 14 + row * 13.5 + (rand() - 0.5) * 6
    return `<span class="w" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%">${w}</span>`
  }).join('')
}

const DUST_CSS = `
:root{--c-bg:#141414;--ui:#a3a3af;--accent:#7eac81;--c-text:#a3a3af;--c-muted:color-mix(in srgb,#a3a3af 70%,#141414)}
html,body{height:auto;overflow:visible;background:var(--c-bg)}
body{overflow-x:clip}
#dust{position:fixed;inset:0;width:100%;height:100vh;height:100lvh;display:block;z-index:0;pointer-events:none}
main{position:relative;z-index:1}
.tag{position:absolute;top:calc(14px + env(safe-area-inset-top));left:calc(18px + env(safe-area-inset-left));margin:0;font:500 .68rem/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.16em;text-transform:uppercase;color:rgba(163,163,175,.45)}
.solid{position:relative;height:100vh;background:var(--c-bg);display:grid;place-items:center;color:var(--c-muted);font:400 1rem/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;text-align:center;padding:24px}
.solid b{display:block;font:500 clamp(2.4rem,9vw,5.5rem)/1.1 system-ui,sans-serif;color:#88b189;margin-bottom:12px}
.s{position:relative}
.s2{height:240vh}.s3{height:300vh}.s4{height:220vh}
.pin{position:sticky;top:0;height:100vh;display:grid;place-items:center;padding:0 20px;overflow:hidden}
.big{margin:0;max-width:16ch;text-align:center;font:500 clamp(2rem,6.4vw,5.25rem)/1.12 system-ui,sans-serif;color:var(--c-text)}
.say{margin:0;max-width:22ch;text-align:center;font:500 clamp(1.625rem,4vw,3rem)/1.18 system-ui,sans-serif;color:var(--c-text)}
.map{position:relative;width:min(1100px,100%);height:min(78vh,760px)}
.map .w{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;font:400 15px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--c-muted)}
.readout{margin:0;font:500 .8rem/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--ink)}
@media (max-width:640px){.map .w{font-size:13px}}
`

function renderDust() {
  const js = bundleTs(`import { startDustPage } from './webgl/dust-page'\nstartDustPage()`).replace(/<\/script/gi, '<\\/script')
  return `<!doctype html>
<!--
  ${MIT('stardust: dust (the portfolio background, test page)')}
  The words are Kushagra's, from the portfolio's Sections 2 to 4. The type is the system font standing in for the site's.
-->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#141414">
<title>stardust: dust</title>
<meta name="claude:search" content="A dark scrolling test page where a field of grey and green dust drifts in depth behind large statements. Scrolling flies the camera forward through the dots with short light trails; when scrolling stops the field creeps slowly on. A Tune panel adjusts amount, size, brightness, green share, depth, quiet centre, travel and drift. A starfield or warp background for a portfolio.">
<style>${CSS}${DUST_CSS}</style>
</head>
<body>
<canvas id="dust" aria-hidden="true"></canvas>
<main>
<section class="solid" aria-label="Hero stand-in"><p class="tag">Hero</p><div><b>Kushagra Swami</b>name and torii stay here, the dust starts below</div></section>
<section class="s s2" aria-label="Section 2"><div class="pin"><p class="tag">Section 2</p><p class="big">I see the whole product before it exists.</p></div></section>
<section class="s s3" aria-label="Section 3"><div class="pin"><p class="tag">Section 3</p><div class="map">${s3Words()}</div></div></section>
<section class="s s4" aria-label="Section 4"><div class="pin"><p class="tag">Section 4</p><p class="say">I was bad at reading. I became good at seeing.</p></div></section>
<section class="solid" aria-label="Console stand-in"><p class="tag">Console</p><div>the console (projects) takes over here</div></section>
</main>
<button id="tuneToggle" type="button" aria-expanded="false" aria-controls="tune">${ICONS}<span class="label">Tune</span></button>
<aside id="tune" aria-label="Tune the dust" hidden inert>
<div class="scroll">
<header><h1>stardust: dust</h1><p class="lead">The portfolio background. Scroll to travel; stop and it drifts slowly forward. Every setting is in the address, so a copied link opens your version.</p></header>
<div id="panel"></div>
<footer><kbd>T</kbd> tune · <kbd>Esc</kbd> close</footer>
</div>
</aside>
<script>
${js}
</script>
</body>
</html>
`
}
{
  const html = renderDust()
  writeFileSync(join(outDir, 'webgl', 'dust.html'), html)
  console.log(`dist/webgl/dust.html  ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`)
  mkdirSync(join(outDir, 'layer'), { recursive: true })
  const lib = `/*\n  ${MIT('stardust-layer.js: the Dust layer (an abstract dot field that scrolls), for Kushagra Swami\'s portfolio')}\n  How to use it: the comment at the top of webgl/dust-layer.ts in kushagraswami/stardustbg.\n*/\n` + bundleTs(`import './webgl/dust-layer'`)
  writeFileSync(join(outDir, 'layer', 'stardust-layer.js'), lib)
  console.log(`dist/layer/stardust-layer.js  ${(Buffer.byteLength(lib) / 1024).toFixed(0)} KB`)
}

// The swamp prototype (concept C, "Only in the reflection"): three.js only, a Polish page for review.
const SWAMP_CSS = `
:root{color-scheme:dark;--ink:#f2f2f2;--bg:#000;--apla:rgba(5,5,6,.5)}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,sans-serif}
#stage{position:fixed;inset:0;z-index:0;background:#000;overflow:hidden;container-type:size}
canvas{display:block;width:100%;height:100%}
#frame{position:absolute;top:50%;left:50%;height:min(100cqh,calc(100cqw * 16 / 9));aspect-ratio:9/16;transform:translate(-50%,-50%);outline:1px solid rgba(242,242,242,.3);pointer-events:none;container-type:inline-size}
body.noframe #frame,body.bare #frame{outline:none}
.plaincap{position:absolute;left:6%;right:6%;top:14%;text-align:center;font:700 clamp(12px,4.6cqw,30px)/1.25 system-ui,sans-serif;color:#dfe2dc;opacity:0;pointer-events:none;text-shadow:0 0 8px #000}
body.safe-reels .plaincap{left:10%;right:16%;top:19%}
.nogl{position:absolute;inset:auto 16px 16px;margin:0}
main{position:relative;z-index:1;width:min(100%,30rem);padding:16px;display:grid;gap:12px;align-content:start}
main>section{background:var(--apla);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);padding:14px 16px;border-radius:6px;display:grid;gap:12px}
h1{margin:0;font-size:1.35rem;line-height:1.25}
p,ul,ol{margin:0}
li{margin:.2em 0}
.lines li span{display:block;color:#c3c6c0;font-size:.9em}
#knobs{position:fixed;z-index:2;top:calc(16px + env(safe-area-inset-top));right:calc(16px + env(safe-area-inset-right));bottom:calc(16px + env(safe-area-inset-bottom));width:min(20rem,calc(100vw - 32px));overflow-y:auto;overscroll-behavior:contain;background:var(--apla);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);border-radius:6px;padding:8px 16px 16px}
#knobs{padding-top:56px}
#knobsToggle{position:fixed;z-index:3;top:calc(24px + env(safe-area-inset-top));right:calc(24px + env(safe-area-inset-right));min-width:44px;background:rgba(5,5,6,.6);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
body.noknobs #knobs{display:none}
body.noknobs main{padding-bottom:16px}
#panel{display:grid;gap:4px}
#panel details{border-bottom:1px solid rgba(242,242,242,.18);padding:4px 0 10px}
#panel summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font:600 .78rem/1.3 ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase}
#panel details>div{display:grid;gap:12px}
@media (max-width:899px){#knobs{top:auto;left:8px;right:8px;bottom:8px;width:auto;max-height:45vh}#knobsToggle{top:auto;bottom:calc(45vh + 16px);right:16px}body.noknobs #knobsToggle{bottom:16px}main{padding-bottom:calc(45vh + 24px)}}
.knob{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center}
.knob input[type=range],.knob select{grid-column:1 / -1}
.knob input[type=range]{width:100%;min-height:40px}
select{min-height:40px;font:inherit;color:#000}
output{font:500 .85rem/1 ui-monospace,monospace}
.actions{display:flex;flex-wrap:wrap;gap:8px}
button{min-height:44px;padding:0 16px;font:inherit;color:var(--ink);background:transparent;border:1px solid var(--ink);border-radius:4px;cursor:pointer}
button[aria-pressed=true]{background:var(--ink);color:#000}
code{font:.85em ui-monospace,monospace;background:rgba(26,26,26,.8);padding:1px 4px;border-radius:3px}
small{color:#b4b7b1}
body.bare main,body.bare #knobs,body.bare #knobsToggle{display:none}
`

function bundleSwamp() {
  const out = buildSync({
    stdin: { contents: `import { startSwamp } from './threejs/swamp-standalone'\nstartSwamp()`, resolveDir: root, loader: 'ts', sourcefile: 'entry.ts' },
    bundle: true, write: false, format: 'iife', target: 'es2020', minify: true, legalComments: 'none', charset: 'utf8',
  })
  return out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
}

function bundleSwampWorker() {
  const out = buildSync({
    entryPoints: [join(root, 'threejs', 'swamp-worker.ts')],
    bundle: true, write: false, format: 'iife', target: 'es2020', minify: true, legalComments: 'none', charset: 'utf8',
  })
  return out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
}

export function renderSwamp() {
  const title = 'Bagno — prototyp z punktów (C)'
  return `<!doctype html>
<!--
  ${title}. Pointcloud walk: swamp, concept C "Only in the reflection".
  Copyright (c) 2026 Eryk Orłowski. MIT License (see LICENSE in the repository).
  ${VARIANTS.three.tech}, procedural, no assets and no network. Generated by build.mjs from threejs/swamp*.ts.
-->
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>${SWAMP_CSS}</style>
</head>
<body data-knobs="hidden" class="noframe">
<div id="stage"><div id="frame"></div></div>
<main>
<section>
<h1>${title}</h1>
<p>Koncepcja C, „Tylko w odbiciu”. Wszystko jest kodem: bagno, kładka, rośliny i leszy to punkty liczone na żywo w przeglądarce, bez plików i bez sieci. Pętla trwa 24 s i nie ma szwu. Scena wypełnia całe okno; cienka ramka pośrodku to kadr 9:16, który pójdzie do MP4 na Instagram (napisy filmu siedzą w nim).</p>
</section>
<section>
<p><b>Na co patrzeć:</b></p>
<ul>
<li>w pierwszej sekundzie dwoje żarzących się oczu w wodzie, nad wodą nic;</li>
<li>prawdziwa kładka jest pusta, leszy stoi na niej tylko w odbiciu; stopy wiszą na linii wody pod burtą, nie rzuca cienia skanu;</li>
<li>rośliny na wodzie płyną z falą i zasłaniają pod sobą odbicie; kropla i bańki gazu rozbijają lustro;</li>
<li>kamera: crane w dół do lustra wody i wolny dolly, potem szybki przelot ze smugami, gdy leszy się rozsypuje.</li>
</ul>
</section>
<section>
<p><b>Napisy</b> (angielskie, z kropek, jeden wiersz naraz):</p>
<ol class="lines">
<li>LESHY — Slavic spirit of forests and swamps.<span>LESZY — słowiański duch lasów i bagien.</span></li>
<li>He casts no shadow.<span>Nie rzuca cienia.</span></li>
<li>Only still water shows him.<span>Pokazuje go tylko stojąca woda.</span></li>
</ol>
</section>
<section>
<p><b>Pokrętła są w adresie</b> (panel po prawej): każde ustawienie zapisuje się w URL, więc skopiowany link otwiera tę samą wersję. <code>?bare=1</code> pokazuje sam kadr, <code>?frame=1</code> pokazuje ramkę 9:16, <code>?knobs=1</code> otwiera stronę z widocznym panelem, <code>?place=N</code> to miejsce na kładce (domyślnie 826; „Inne miejsce” losuje nowe), <code>?travel=0</code> wyłącza podróż (nowe miejsce w każdym przelocie), <code>?safe=reels</code> przenosi napisy do bezpiecznej strefy pionowego wideo (Reels, Shorts, TikTok).</p>
<p><small>Prototyp z serii „Every dot is code”, na bazie Parku (pointcloud-walk, MIT).</small></p>
</section>
</main>
<aside id="knobs" aria-label="Pokrętła sceny"><div id="panel"></div></aside>
<script id="swamp-worker" type="text/plain">${bundleSwampWorker()}</script>
<script>
${bundleSwamp()}
</script>
</body>
</html>
`
}

{
  const file = join(outDir, 'threejs', 'swamp.html')
  const html = renderSwamp()
  writeFileSync(file, html)
  console.log(`dist/threejs/swamp.html  ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`)
}

// Generative-form prototypes (three.js only, Polish lab pages): the same Park alley as contours, flowing threads,
// voxels and growing mycelium. One file each: dist/threejs/forms-<id>.html.
export const FORMS = {
  contour: { mount: 'mountContour', title: 'Formy: poziomice', blurb: 'Aleja w parku narysowana wyłącznie poziomicami, jak mapa topograficzna. Drzewa to stosy pierścieni, ścieżka to ciemna wstęga. Dwa razy na pętlę przez scenę przechodzi płaszczyzna skanu.' },
  flow: { mount: 'mountFlow', title: 'Formy: pole przepływu', blurb: 'Aleja utkana z tysięcy płynących nici, jak linie wiatru albo wody. Nici opływają pnie, wspinają się po nich i owijają korony.' },
  voxel: { mount: 'mountVoxel', title: 'Formy: woksele', blurb: 'Aleja zbudowana z małych sześcianów. Latarnie świecą ciepło, reszta stoi w zimnym świetle księżyca.' },
  growth: { mount: 'mountGrowth', title: 'Formy: wzrost', blurb: 'Świecąca grzybnia wychodzi spod latarni, biegnie ścieżką i pod ziemią do korzeni, wspina się po pniach w korony. Wokół rośnie runo: trawy, paprocie, bluszcz, baldachy, dmuchawce, jeżyny. Wszystko oświetla latarnia (spadek z odległością, cienie od pni i koron, mgiełka ze snopami), a z góry chłodny księżyc. Potem sieć wraca do źródła' },
}


export function renderForm(id) {
  const f = FORMS[id]
  const out = buildSync({
    stdin: { contents: `import { startForm } from './threejs/forms-standalone'\nimport { ${f.mount} as mount } from './threejs/forms-${id}'\nstartForm(${JSON.stringify(id)}, mount)`, resolveDir: root, loader: 'ts', sourcefile: 'entry.ts' },
    bundle: true, write: false, format: 'iife', target: 'es2020', minify: true, legalComments: 'none', charset: 'utf8',
  })
  const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
  return `<!doctype html>
<!--
  ${f.title}. Pointcloud walk, generative-form prototype "${id}".
  Copyright (c) 2026 Eryk Orłowski. MIT License (see LICENSE in the repository).
  ${VARIANTS.three.tech}, procedural, no assets and no network. Generated by build.mjs from threejs/forms-*.ts.
-->
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${f.title}</title>
<style>${FORMS_CSS}</style>
</head>
<body class="noknobs">
<div id="stage"><div id="frame"></div></div>
<main>
<section>
<h1>${f.title}</h1>
<p>${f.blurb} Wszystko jest kodem, bez plików i bez sieci. Pętla bez szwu.</p>
<p><small>Pokrętła w prawym górnym rogu; każde ustawienie zapisuje się w adresie. <code>?knobs=1</code> otwiera panel, <code>?frame=1</code> pokazuje ramkę 9:16, <code>?bare=1</code> sam obraz. <a href="./">Wszystkie formy</a>.</small></p>
</section>
</main>
<aside id="knobs" aria-label="Pokrętła sceny"><div id="panel"></div></aside>
<script>
${js}
</script>
</body>
</html>
`
}

for (const id of Object.keys(FORMS)) {
  if (process.env.FORMS && !process.env.FORMS.split(',').includes(id)) continue
  const file = join(outDir, 'threejs', `forms-${id}.html`)
  const html = renderForm(id)
  writeFileSync(file, html)
  console.log(`dist/threejs/forms-${id}.html  ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`)
}
