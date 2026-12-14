# stardustbg: notes for Claude

A point-cloud background drawn live in the browser, for Kushagra's portfolio.
Live at https://stardustbg.kushagraswami.com. Repo: kushagraswami/stardustbg.
Forked in spirit from hretheum/pointcloud-walk (MIT, Eryk Orłowski).

## Who you are working with

Kushagra is a designer, not a developer. Explain in plain language, show results
(screenshots, the live link), and say what changed and why. Be direct: if an idea
will hurt quality or phone performance, say so before building it.
Never use em-dashes in anything you write for him.

## Locked decisions (do not change without asking him)

1. **Dead centre.** The scene fills the window and its vanishing point stays
   exactly in the centre of any screen. Camera drift is OFF by default
   (`drift: 0`): straight path, no bob, roll or glance.
2. **Spiral OFF by default** (`spiral: 0`). It stays available as a switch in Tune;
   the Twist slider shows only while it is on.
3. **No street lamp.** `SHOW_LAMP = false` in `alley.ts`; its live glow is parked
   far away. Keep the block (it keeps the random layout stable).
4. **Clean screen.** Nothing on screen but the scene and the Tune button.
   No corner wordmark, no credit line in the panel.
5. **Tune panel** holds every control. Hidden when closed (hidden + inert).
   Button, `T` to toggle, `Esc` to close, `?tune=1` opens it on load.
   Right-hand glass sheet on desktop, bottom sheet on phones (<= 640px).
6. **Autoplay for now.** Scroll-driven movement is planned but NOT started;
   only build it when Kushagra asks.
7. **Must run well on phones.** Test a phone viewport before every push.
8. **Keep the MIT notice**: the `LICENSE` file and the comment block at the top of
   each built HTML. That is the only attribution required.

## Portfolio background (started 14 Dec 2026)

The stardust becomes the background behind ASCII World's Sections 2 to 4 on Kushagra's portfolio
(repo `kushagraswami/portfolio`). Work happens on a branch; never merged to `main` without his OK.
Each step ends with screenshots, desktop 1440x900 and phone 390x844.

Locked decisions (Kushagra, 14 Dec 2026):

1. **Abstract dot field.** Depth and dust only: no trees, no path, no lamp. Recoloured to the
   portfolio: dark `#141414` base and its green accent. Dead centre, no drift, no spiral
   (decisions 1 to 3 above still apply).
2. **Where.** From right after the hero (name and torii) through Sections 2, 3 and 4, until the
   console. Always visible while scrolling.
3. **Replaces the side log.** The faint career-log text at the sides goes; stardust takes its place.
4. **Scroll drives the camera forward.** When scrolling stops, the field drifts forward very
   slowly. Story words never move once scrolling stops. This is the one exception to decision 6:
   scroll-driven movement is now asked for, for this layer.
5. **No dimming.** Same strength throughout.
6. **Section 3.** Each of the 18 words rides in on a single dot that flies out of the cloud toward
   the viewer and lands at the word's spot. All 18 keep a small dot. Then the 3 key words grow big
   and green and connect into the line, the statement appears. Everything plays backward exactly
   on scroll up.
7. **Phones.** Smooth on a mid-range phone: a phone point budget, and quality lowers itself when
   the frame rate drops. Reduced motion kept.

Step 1 status (14 Dec 2026): built on the branch. Plain WebGL only, no three.js twin (the portfolio needs
nothing else to run it). Quality levels: High 120k dots, Medium 60k, Phone 30k, Low 15k (no trails); automatic
mode starts by device, drops a level after 2 s under about 45 fps, steps back up at most once. Defaults chosen
while building (all OPEN, in Tune): green 1 in 20, depth 26 m, quiet centre 1.4 m, travel 4 m per screen,
idle drift 0.12 m/s, trails 1. Colours are read live from the page (`--c-bg`/`--bg`, `--ui`/`--c-text`,
`--accent`/`--c-primary`).

Order: Step 1 the dot field as a reusable layer (here), Step 2 fly one dot from the cloud to a
screen spot (here), Step 3 the layer behind Sections 2 to 4 (portfolio), Step 4 Section 3 (portfolio).

## Files that matter

| File | What it does |
|---|---|
| `webgl/alley.ts` | The alley scene: builds ~350k points, camera, shaders |
| `webgl/ember.ts` | The ash sphere scene |
| `webgl/params.ts` | Every knob: defaults, ranges, address keys, switches |
| `webgl/dust.ts` | The Dust layer (portfolio background): dot field, scroll camera, idle drift, quality levels |
| `webgl/dust-params.ts` | The Dust knobs, the four quality levels (TIERS). Apart from `params.ts` on purpose (the twin rule) |
| `webgl/dust-page.ts` | The Dust test page `dust.html`: real portfolio words over the field, Tune panel |
| `webgl/dust-layer.ts` | The drop-in file `dist/layer/stardust-layer.js` (`StardustLayer.mount`) the portfolio copies |
| `tests/dust/` | Dust tests and screenshots (see its README) |
| `webgl/standalone.ts` | The page: Tune panel, scene switch, address saving |
| `build.mjs` | Page template, all CSS, writes `dist/` |
| `threejs/*` | three.js twins of the above. `params.ts` and `standalone.ts` must stay identical copies of the webgl ones; mirror any `alley.ts` change too |
| `.github/workflows/pages.yml` | Build + deploy to GitHub Pages (two jobs) |
| `CNAME` | The custom domain |

The live site is `dist/webgl/index.html` (both scenes, with the switch), plus
`alley.html` and `ember.html`. Other `dist/` pages (swamp, forms, myth) come from the
original repo and are not deployed.

## How the alley works (one paragraph)

No scan, no model: about 350,000 coloured points generated from a fixed seed. A 60 m
stretch of path repeats seamlessly, so the walk never ends. The ground is drawn as
rings of points around "scanner positions" every 3 m, and points hidden behind trunks
are dropped; that is the scanned look. Each point stores position, colour, streak
amount and twist amount. Every point is drawn twice, as a dot and as a line to where
it just was, which gives the streaks. Swapping the scene means swapping that list of
points; the planned next phase is a converter from his own .glb models, phone scans
(.ply) or depth-estimated images into this format.

## Commands

```
npm install
npm run build        # writes dist/; open dist/webgl/index.html to check
```

Edit the sources, never `dist/` by hand.

## How to ship a change

1. Big or risky ideas go on a branch (`scroll-mode`, `custom-scene`); small fixes
   can go straight to `main`.
2. Build, then look at it: desktop (1440x900) and phone (390x844), Tune closed and
   open, no console errors.
3. Push to `main`. GitHub Actions builds and deploys; the live site updates in
   about a minute. Check the Actions tab if it does not.
4. Tell Kushagra what changed, with the live link.

## Gotchas

- `history.replaceState` throws inside sandboxed previews (about:srcdoc). It is
  wrapped in `setAddress()`; keep using that.
- Toggling `drift` rebuilds the point cloud, so the page remounts the scene.
- DNS: GoDaddy CNAME `stardustbg` -> `kushagraswami.github.io`. HTTPS is enforced.
