# Review log

Self-review passes on the production build (`next start -p 3100`), newest first. Only measured results are recorded.

## Pass 4 — 2026-12-10: production-readiness audit

**Checks:** `tsc` clean, `eslint` clean, `npm run test:data` 8/8, `npm run build` 21 routes, `npm audit` 0
vulnerabilities.

**Fixed**
1. Unused dependencies removed: four fontsource packages (the font files were already copied to `app/fonts/`; the
   OFL licence is now kept there). Unused `SPRING` and `EASE_IN_OUT` motion constants removed.
2. Next starter SVGs removed from `public/` (`file`, `globe`, `next`, `vercel`, `window`), none referenced.
3. Conflicting instructions deleted: `system-instructions.md` (dark glassmorphism theme), `brand-guidelines.md`
   (cream and grain), `progress.md`, `PROJECT_REVIEW_REPORT.md`. README rewritten; it described removed components.
4. Meta description said "validated against PX4 and ArduPilot"; now "tested against unmodified PX4 and ArduPilot
   firmware in software-in-the-loop (not yet flown)".
5. Flagship ledger showed the raw 2,803; it now shows the documented display value, 2,800+.
6. Email stored in lowercase in `data/site.ts`; the render-time lowercasing is gone.
7. The resume PDF contradicted the site (1.41 m MAE, "4–6 month", Inria 0.795, UAVid 0.634 → 0.700, 2,500+ tests,
   1.4–1.6 % drift, "Built the Flask backend"). Rebuilt as v14 with the documented figures; one page, as before.
8. 3D view: `renderer.forceContextLoss()` on close, so repeated open/close does not exhaust WebGL contexts.
9. Comparison `<select>`s had no `name` (Chrome issue); named.

**Verified**
- Every number in the rendered text of all routes matches `docs/PROJECT_FACTS.md`; headline dronecore figures were
  re-read from the dronecore repo (48/48 records with `pass: true` at `37c5c0f`; 2,803 tests at `42c9d91`; 17/17;
  27/30; 160/221, 6/6, 81/107).
- No copy claims hardware, HITL, bench or flight results.
- Links: 51 internal URLs and assets 200, 82 anchors resolve, unknown route 404, GitHub and LinkedIn 200.
- Lighthouse (accessibility, best practices, SEO): 100 on every route tested.
- Homepage, 4× CPU and Slow 4G at 412 px: LCP 2.4 s, CLS 0.00.
- Reduced motion (browser setting on): CSS durations 0.01 ms, no hidden reveals, viewer opens at the end.
- Idle: 0 animation frames at rest; viewer 60 frames/s only while visible and playing, 0 when scrolled away;
  three.js loaded only on opening the 3D view, 0 frames/s while idle.
- Keyboard: compare slider arrows, Home, End; skip link to `#main`.

**Not verified:** screen reader, Safari/iOS, Firefox.

## Pass 3 — 2026-12-10: design review (creative direction, motion, imagery)

Screenshots of every route at 1440, 768 and 375 px, read as a creative director, a motion designer and a robotics
recruiter would.

**What read as generic, and what changed**
1. Cream paper, a soft serif (Fraunces), terracotta and a grain overlay: the default look of generated "editorial"
   portfolios. Now one family, IBM Plex Sans (narrowed width for headings) with Plex Mono for data, on a neutral
   off-white. Grain removed. Inter and Fraunces files deleted (one 65 kB variable file replaces both).
2. Hero: a two-line giant name over an empty right column, and a small trajectory that repeated the mission viewer
   below it. Now the name on one line and, beside the lede, a flight log of all eight ArduCopter SITL runs (run 1 of 3)
   on one shared time axis: altitude, the injected fault or decision as an orange tick, and the outcome in a line,
   all read from the records at build time. It shows range (refusals, faults, diversions, birds, unmapped obstacles)
   instead of one happy path.
3. Big-number stat tiles under the flagship: a template pattern. Now a compact ledger row that includes
   "0 flights on a real aircraft".
4. Every section faded and rose into view on scroll, and every heading had a filler standfirst. Text no longer
   animates; only section rules draw, project images wipe, and the flight log plots once. Standfirsts that said
   nothing were removed; "How I work" (a manifesto list) was removed from About.
5. "Not flown" appeared about five times on the homepage. It now appears once in the lede and once in the ledger.
6. Mission viewer readout mixed truth and estimate in one list. Split into "Simulator truth" and "What dronecore
   believed", which is the point of the project.

**Imagery**
7. CadastraAI was represented on the homepage and its case-study header by an Inria benchmark tile; the team's own
   Vijayawada output was a thumbnail. Both now lead with crops of the team's workbench (parcels, roofs, land cover),
   credited to OpenAerialMap. The workbench chapter moved to second place with the step-4 screenshot full width.
8. dronecore twin screenshots sat in a 2×2 grid where their decision panels were unreadable. Now one at a time at
   column width (`TwinGallery`), captioned as the twin, not SITL. The case-study header is a crop of the mountain run
   at the moment it decides to return on wind.
9. Depth Wizard's thumbnail revealed the prediction on hover, which never happens on touch. Now a fixed split with
   labels; the tile and run are named in a caption below so the labels do not collide on phones.

**Smaller fixes**
10. Evidence matrix: three columns of dashes for HITL, bench and flight became one hatched "Not run yet" column.
11. GNSS spark: the "0 m" label overlapped the trace; removed. Inria compare defaults to the overlays, not error maps.
12. UAVid class table cramped; widened. Prev/next rule misaligned with the content; fixed. Email shown lowercase.
13. Chapter list kept the last chapter highlighted after scrolling back to the top; it now follows scroll position
    and clears above the first chapter.
14. On phones the CadastraAI block put the image before its title, unlike the other projects; order fixed.

**Measured after the changes**
- `tsc`, `eslint`, `npm run test:data` (8/8) and `npm run build` (21 routes) pass.
- No horizontal overflow on any route at 320, 375 and 768 px (`scrollWidth` equals the viewport).
- Lighthouse, homepage, mobile: accessibility, best practices and SEO 100.

**Not resolved**
- The mission viewer's event text is verbatim from the records and reads awkwardly in places
  ("command to the autopilot's LAND: the last metre: …"). Left as recorded.
- The dronecore header and gallery images are from the twin, not SITL. Captioned as such; a SITL rendering would be
  better.
- Inria crops are low resolution (see Pass 2).

## Pass 2 — 2026-12-10 (Next 16.5.1, commit 757f609)

**Overflow.** Script loading each route in a frame at 320, 375, 768, 1024, 1440 and 1920 px and comparing
`scrollWidth` with the width, ignoring content inside intended scroll areas: no page-level overflow on any of the eight
routes checked (home, four case studies, notes index, two notes).

**Lighthouse, mobile** (accessibility / best practices / SEO):

| Route | Before fixes | After |
|---|---|---|
| `/` | 93 / 100 / 100 | 100 / 100 / 100 |
| `/work/dronecore` | 100 / 100 / 100 | — |
| `/work/gnss-denied-navigation` | 100 / 100 / 100 | — |
| `/work/cadastraai` | 100 / 96 / 100 | 96 is a known exception, below |
| `/work/depth-wizard` | 100 / 100 / 100 | — |
| `/notes/a-stall-is-not-a-dark-camera` | 100 / 100 / 100 | — |

**Performance trace**, 412 × 823 at DPR 2.625, 4× CPU, Slow 4G:

| Route | LCP before | LCP after | CLS |
|---|---|---|---|
| `/` | 5,077 ms | 1,997 ms | 0.00 |
| `/work/dronecore` | 3,041 ms | 1,972 ms | 0.00 |

TTFB is about 570 ms in both (local server under the network throttle). The rest of LCP is render delay.

**Interactions checked in the browser pane**
- CompareSlider (Depth Wizard): End → 100, Home then five ArrowRight → 10; focus stays on the slider.
- 3D height view opens and renders; no console errors.
- UAVid explorer: Building, Road and Truth recolour the canvas (36,583 / 30,030 / 23,998 highlighted pixels).
- MissionViewer: Replay advances the clock (T+0.0 → T+0.8 s), it holds while off screen (T+1.2 s twice), and resumes.

**Fixed in this pass**
1. Table captions scrolled with their tables at 320–375 px and were cut off. The caption now sits above the scroll
   area, linked with `aria-labelledby`; scroll areas are focusable regions.
2. Chart labels on phones were about 5–6 px. The GNSS leg and drift charts now scroll sideways below 640 px at a
   34 rem minimum width, and `.chart-t` labels get larger SVG font sizes on phones. The homepage spark chart gained
   top headroom so its "30 m" label is not clipped.
3. Sage text (`in progress` status) was 3.99:1. It now uses the `sage-ink` token (4.7:1).
4. The flagship stats `<dl>` had `<p>` children and `dd` before `dt`. It now uses `dt` then two `dd`, with the visual
   order kept by flex `order`.
5. Three links had an `aria-label` that did not contain their visible text (logo, two project images). The labels
   are gone; the logo name is `sr-only` on phones, and the image links start with an `sr-only` title.
6. The LCP paragraphs faded in from opacity 0, which delayed LCP. They now use `.enter-lcp` (movement only).
7. The footer email overflowed at 320 and 375 px; it now breaks.

**Known and accepted**
- CadastraAI best practices 96: `image-size-responsive`, because the Inria crop is 366 px. The crops come from the
  report figure, and upscaling would invent detail. A larger source would need the original test tile (see
  ASSET_REQUIREMENTS).
- Lighthouse "legacy JavaScript" estimates 14.4 kB of polyfills from Next's default browser targets. Not changed.

## Pass 1 — 2026-12-09 (Next 16.3.8)

Homepage at about 800 px: mission viewer readouts update; the Contact heading renders at 92 px. Fixed earlier in the
build: duplicate LAND label in the GNSS chart, hero mode labels overlapping, the "1.68 m" figure wrapping.

## Still to check by hand

- A real screen reader pass (VoiceOver or NVDA). Only the accessibility tree and Lighthouse were checked.
- Reduced motion was checked in Chrome with the setting on (pass 4); not on a phone.
- Safari, for the view transitions and the canvas recolouring.
