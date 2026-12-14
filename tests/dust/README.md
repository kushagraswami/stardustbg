# Dust layer tests

Playwright tests for the Dust layer (`webgl/dust*.ts`). They use the Playwright and Chromium already on the
machine (`require('playwright')`); nothing is added to `package.json`. Graphics run in software (SwiftShader),
so frame rates are a comparison between quality levels, not what a phone will do.

Build first (`npm run build`), then from this folder:

| Command | What it proves |
|---|---|
| `node behave.cjs ../../dist/webgl/dust.html` | quality lowers itself when slow; scroll back up gives the exact same picture; the idle drift moves the dust and never the words; reduced motion is a still field; nothing is drawn in a hidden tab or when switched off; frame rate per level (`SKIP7=1` skips that part) |
| `mkdir -p shots && node shoot.cjs shots ../../dist/webgl/dust.html` | the screenshots: desktop 1440x900 and phone 390x844 at 2x, Sections 2 to 4, a fast flick, Tune open, quiet centre on and off |
| `python3 sheets.py out` | lays `shots/` out as contact sheets in `out/` |
| `node dprcheck.cjs ../../dist/webgl/dust.html` | the same view at 1x and 2x (`dpr1.png`, `dpr2.png`), to compare brightness on retina screens |
