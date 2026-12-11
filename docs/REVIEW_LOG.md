# Review log

Self-review passes on the production build (`next start -p 3100`), newest first. Only measured results are recorded.

## Pass 7 — 2026-12-12: V4.3 transitions, GNSS, skills helix, résumé preview (branch `portfolio-v4.3-cinematic`, not pushed)

Baseline `9a042ad` (main, the live site). Full report with evidence images, measurements and weaknesses:
[docs/v4-3/README.md](v4-3/README.md).

**Built**: five distinct chapter transitions, an illustrative intro flyby (Catmull-Rom by arc length, banked turns,
slerped attitude, labelled not recorded), a step-by-step GNSS chapter from doc 45 trial 1 with labelled reference,
error, 3σ, map fixes and outcome (camera option B of two prototypes), a skills helix in the closing section (option
B of two prototypes), a modal résumé preview on every résumé link.

**Defects found and fixed in the two refinement passes**
1. Depth Wizard tile under the text column on wide screens (pre-existing): exhibits are now centred between the copy
   and the rail.
2. Chapter-rail jumps landed mid-transition (GNSS showed no record): negative scroll margins.
3. CadastraAI's top-down map rolled up to 0.56 rad with pointer parallax (pre-existing): up-vector blend near
   vertical.
4. Helix front name changed font size, a layout shift (CLS 0.0055 over a full scroll): now a scale (0.0002–0.0005).
5. Copper link text 4.49:1 at 13 px: `--v4-copper` #a4552f → #a0532e (4.66:1).
6. Helix neighbours of the front name at 3.6:1: gentler fade; they pass.

**Measured**: tsc, eslint clean; data tests 8/8; build 21 routes; reverse scroll identical; rail jumps settle in
Full and Reduced motion; axe 0 violations in reduced motion and on a case study (far-side helix names are a
documented exception); matched-resolution frame intervals in the report.

**Not verified**: Safari, a real phone, a screen reader, a discrete GPU.

## Pass 6 — 2026-12-11: V4.1 cinematic art direction (branch `portfolio-v4-immersive`, not deployed)

Baseline: production `11138de` (Vercel `dpl_7eyzbDvnxw1EfzNjBpZx5gr1mHuh`, same as local HEAD; `/` immersive, `/v4`
a 307 to `/`). Compared in a visible Chrome window against igloo.inc. Screenshots in `.v4-shots/v41-before`,
`.v4-shots/v41-after` and `.v4-shots/v41-before-after.jpg`.

**Observed defects in the baseline**
1. Chapters 02–04 were separate plinths on an empty floor; the camera left the model to visit them, so the "one world"
   broke into three unrelated displays.
2. The CadastraAI exhibit showed Inria error maps lifting off a crop: Inria imagery is not Indian, and the layered maps
   read as a floating UI, not as the workbench the team built.
3. Down-scroll in dronecore dropped frames (33 frames over 33 ms there); adaptive DPR fell to 1.25.
4. No way to reach a project without scrolling the story; no About section on the homepage.
5. Lighthouse: caption contrast 4.08:1 (12 px, `--v4-ink-3`); CLS 0.132 from the header and hero text reflowing.

**Changes**
- Model: two-scale cavity AO, broad strata beds with laminae and seams, graphite plinth, baked grain texture.
- Chapters on the plateau (`Stage.tsx`): GNSS as a contour map with the recorded leg; CadastraAI top-down with the
  workbench layers on the Singh Nagar orthoimage (teammates' models labelled); Depth Wizard imagery wiped in, then
  raised to LiDAR truth and the prediction. Closing pull-back to the whole model under warm light.
- Hero project index, chapter rail, About in the header and close panel, "Light version" toggle wording.
- Reduced motion: stationary per chapter.
- `--v4-ink-3` #6b736e → #5b635e (5.2:1); pre-paint 3D flag; toggle placeholder sized; index as a grid.

**Measured after**: see V4_IMMERSIVE §5 (V4.1). Lighthouse desktop a11y/BP/SEO 100/100/100; no layout shifts on load;
every in-page anchor exists and every internal link returns 200; rail jump then Back returns to the top.

**Not verified**: a real phone, a discrete GPU, GPU time per frame, full-motion behaviour with the OS
reduced-motion setting off (tested by overriding `matchMedia`).

## Pass 5 — 2026-12-10: V2.1 creative and motion audit (branch `portfolio-v2.1`)

Baseline: production (`main`, `81e137c`, plan-view hero, Fraunces) and local `portfolio-v2` (`cf90946`, Plex,
flight-log hero), screenshotted at 1440 × 900 and 390 × 844 with Chrome through playwright-core.

**Observed defects (checked against the source)**
1. Hero flight log, "Pad blocked" row: said "pad A blocked". The record (`demo-5h…-ardupilot-1`) lands at B, finds B
   blocked at T+72 s and diverts to C. The row hard-coded the pad letter.
2. "Missed in 0 of 10 runs" (Currently building) reads as "never missed". In `results/g7/a72_cold.json` and
   `a72_water.json` 0 of 10 seeded trials have `pass: true`; low altitude has 9 of 10 and the condition needs 10.
3. Depth Wizard homepage tile: the "image" and "predicted height" labels sat on top of the caption, because they were
   positioned against the link, which also holds the caption.
4. `.draw-path` animations start on page load, not on view: the GNSS chart has finished drawing long before anyone
   scrolls to it.
5. Mission viewer at 390 px: the legend overlaps the plot.

**Composition and identity (judgement, not measurement)**
- The hero has no focal point: a 150 px name, a lede that ends on "It has not flown a real aircraft yet", and eight
  32 px altitude traces each carrying a monospace sentence. It reads as a report. On phones nothing visual is above
  the fold.
- Monospace is used for kickers, captions and notes that are not data; the page looks like a terminal dump in places.
- "Not flown" appears in the hero lede, the flagship ledger ("0 flights"), every case-study header ("Flights: 0"),
  most captions and the footer. One disclosure next to each piece of SITL evidence is enough.
- Selected work: three projects with the same label/heading/paragraph/mono-bullets/link stack.
- Case-study headers: one template for all four; the GNSS page has an empty right half.
- Motion: one draw-on per page, unrelated to reading order; no entrance choreography; the homepage CadastraAI image
  has no motion that relates to what the workbench does.

**Direction for V2.1**: keep paper and graphite plates (the plate = measured data rule works) and Plex; cut mono to
data only; give the hero one recorded flight as its focal visual, drawn in the record's own time order; state the
evidence tier once, next to the evidence; give each project its own motion taken from its subject.

**Changed**
1. Hero: one recorded mission ("pad blocked", ArduCopter run 1) as an altitude profile with the decision annotated where
   the record puts it; the name rises out of a mask; the path draws in recorded time (CSS only). Lede rewritten around
   what the work does; the SITL disclosure sits in the figure caption. Fixes defect 1.
2. dronecore section: six verified pipeline stages (from `ArchitectureDiagram`) before any statistic, a line on what
   Manan built, the ledger without "0 flights"; the signal runs through the stages when the section is reached.
3. Selected work: three different compositions; GNSS chart draws on view (defect 4) and morphs into the GNSS header;
   CadastraAI layers appear in the order the workbench builds them; Depth Wizard height map sweeps in once, opens on
   hover with a pointer; label overlap fixed (defect 3).
4. Reveals: hidden only after `RevealObserver` runs (`html.reveal-ready`); the 3 s failsafe that pre-revealed
   everything is gone; arming disables transitions for two frames; reduced motion marks everything in at once.
5. Mission viewer: first recording passed from the server, so no 465 px growth after load. Back navigation had landed
   465 px past the project (3,474 → 3,939); it now returns to 3,482 → 3,482. Previous recording stays on screen while
   the next loads. Legend moved under the plot on phones (defect 5). Mode badge text contrast fixed.
6. Wording: "Missed in 0 of 10 runs" → "Passed 0 of 10 simulated trials" (defect 2); the conditions figure defines
   "met" as all ten trials; CadastraAI and Depth Wizard figures say outputs are precomputed and no model runs in the
   browser. Duplicate "not flown" removed from case-study summaries, footer and homepage ledger; it stays in each
   header's Evidence cell, captions of SITL evidence, and the limits chapters.
7. Type: kickers, header captions and prose numbers moved from Plex Mono to Plex Sans (`.num`); mono kept for values,
   units, timestamps and source lines.
8. GNSS case study: header chart (was an empty half), a four-step plain explanation (measure, estimate, grade, act)
   built only from claims already on the page, and readable chart labels at header width.
9. Pre-existing accessibility failures fixed: chapter-number contrast (`opacity-70`) on all case studies; focusable
   decision-record `<pre>` on phones. Hydration warning from the head script's `html.js` class silenced with
   `suppressHydrationWarning` on `<html>`.

**Measured** (production build, `next start`, Chrome 14x via playwright-core)
- `tsc`, `eslint` clean; `npm run test:data` 8/8; build 21 routes.
- Interaction script, 19/19: hero path progress 0 → 0.51 at 1.8 s → 1; reveals below the fold still waiting after 5 s;
  0 animation frames at rest; all 8 reveals fire on scroll; mission viewer advances in view; view transition starts on
  a project click; case study opens at the top; Back restores position; click/Back/Forward lands correctly with one
  `h1`; direct entry renders; 0 console errors; reduced motion shows every reveal and the finished hero at load; on a
  375 px touch viewport the Depth Wizard sweep runs from 100 % to 50 % when scrolled into view.
- axe-core 4 (WCAG 2 A/AA, 2.1 AA, best practice) on 7 routes at 1440 and 375 px: 0 violations (V2 baseline: chapter
  numbers on 4 routes, `<pre>` on 1).
- Horizontal overflow: 0 on 6 routes at 320, 375, 390, 430, 768, 1024, 1440 and 1920 px.
- LCP/CLS, 412 × 823 at DPR 2.625, 4× CPU, 150 ms RTT, 1.6 Mbps down, cache off, median of 5, same machine, baseline
  built from `cf90946`: `/` 872 → 804 ms, CLS 0 → 0.009; `/work/gnss-denied-navigation` 964 → 828 ms, CLS 0 → 0.007;
  `/work/dronecore` 848 → 896 ms, CLS 0.014 both. Home transfer 363 → 367 kB (JS 198 → 199 kB). The new CLS is a 24 px
  rewrap when Plex Sans replaces its fallback at about 330–560 ms; left as is.
  These throttling settings are milder than the DevTools "Slow 4G" preset used in pass 4, so the numbers are not
  comparable with pass 4's 2.0 s.

**Not done**: Safari/WebKit and Firefox, real iOS or Android devices, a screen reader, INP (no field data; no long
tasks were measured either).

**Resume PDF** (`public/Manan_Garg_Resume.pdf`, v14): flexible duration and Depth Wizard 1.68 m vs 4.43 m are
correct. Two CadastraAI figures have no entry in `PROJECT_FACTS.md`: "parcel F-score 0.49 to 0.61" and "land-cover
mIoU 0.67". Not changed; for Manan to source or remove.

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
