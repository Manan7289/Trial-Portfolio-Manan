# Portfolio V4.3: transitions, the GNSS chapter, a skills helix and a résumé preview

Branch `portfolio-v4.3-cinematic`, cut from `9a042ad` (what `main` and the live site served on 11 December 2026).
Not pushed, merged or deployed. 12 December 2026.

The homepage now moves between its chapters in five different ways, each chosen for what the next chapter has to show.
An illustrative aircraft flies the camera into dronecore. The GNSS chapter is rebuilt as a labelled diagram of one
recorded SITL trial, told in five steps. CadastraAI arrives as a top-down map, and Depth Wizard rises out of it at true
scale, marked as a new and unrelated sample. The closing section has the one helix on the site: the skills from the
résumé that a project here demonstrates. Every "Résumé" link opens the PDF in a modal preview instead of leaving the
page. Nothing on the page claims more than SITL evidence, and no number was changed.

![Sixteen frames of the homepage at 1280 × 720, from the flyby to the closing pull-back](transitions.webp)

*Production build at 1280 × 720, Full motion. Fractions are each section's own scroll progress.*

## The five transitions

| From → to | Camera | What the reader sees change |
|---|---|---|
| Intro → dronecore | The base camera descends from the whole model to the take-off pad. It locks on to the aircraft as it passes, settles in behind and chases it down, ending on the recorded mission's first follow pose. | An illustrative quadcopter flies in from behind the camera and lands on the take-off pad. Its label reads "illustrative aircraft · this flyby is not from the record". The recorded ArduCopter mission starts when it touches down, with no cut. |
| dronecore → GNSS | A crane off the landed aircraft (height and distance lead, the swing follows) to an overview of the whole route, then a swing round to the east while rising. | The terraces turn into a contour map and the record's leg comes to lie across the screen. The camera has stopped before anything from the record is drawn. |
| GNSS → CadastraAI | The view turns north-up as it climbs to vertical. | The hills press flat into a printed map. The Singh Nagar (Vijayawada) orthophoto opens from the plateau's centre, then roofs, land cover and parcels are each revealed over the last behind a hairline edge. No scan line, no simulated detection: the three layers are the case study's own crops. |
| CadastraAI → Depth Wizard | The camera tips out of the vertical and orbits while the map rises back into terrain. | GAMUS tile PHL_4529 opens while the view is still flat, then rises at true scale to its LiDAR heights and blends to the model's prediction. The copy says "A new sample, unrelated to the Vijayawada imagery", and a label on the tile repeats it. |
| Depth Wizard → close | A long pull-back that swings to the side opposite the hero; the light warms. | The model comes back whole. It ends as the closing panel arrives, so About, the skills helix and Contact scroll past a still model. |

Reduced motion keeps the scene but not the scrubbing: each chapter shows one settled view, and the camera changes only
between chapters, without tweening. The Light version has no WebGL and shows still renders.

## The flyby

`components/v4/flyby.ts` builds the path once:

- **Path.** A centripetal `CatmullRomCurve3` through authored points, sampled by arc length (`getPointAt`) into 720
  table entries. Speed along it therefore comes only from the speed profile, not from how the points are spaced.
- **Heading.** The path's horizontal tangent, unwrapped and smoothed.
- **Bank.** `atan(V² · turn rate / g)` at a notional cruise speed, limited to 24°.
- **Pitch.** A little nose-down in cruise, levelling and flaring over the pad.
- **Attitude.** Between two table samples the attitude is a quaternion slerp (`flyAttitude`). Against the previous
  Euler interpolation the largest difference over 20,001 samples is 0.012°, and the yaw table has no wrap.

Everything is indexed by arc length, so scrolling back gives the same pose. After touchdown the aircraft is placed
at the record's positions.

## The GNSS chapter

**What the record holds.** Trial 1 of doc 45 (`public/data/dronecore/gnss.json`, ArduCopter 4.7.2 SITL) samples every
5 s after GNSS goes off:

- The simulator's true east position (the leg flies due west and back).
- The distance between the onboard estimate and the truth.
- The filter's own horizontal 3σ.
- The cumulative count of accepted map fixes.

It also records the guard's events. It keeps the error's size, not its direction, and only the along-track position. So
the diagram is one-dimensional in space and draws only what is known:

- **The true route:** two lanes, out above and back below, because both were flown on the same line.
- **The error:** a copper band of the error's width, with a ring of that radius at the current sample.
- **The 3σ:** a pale band with dashed edges.

Every width is at the route's scale, and samples are joined by straight segments with no smoothing.

**Camera.** Two options were prototyped (`gnss-options.webp`):

- **A:** trail low down the leg, then rise.
- **B:** swing round and rise before the record appears.

B was chosen. In A's trailing view the out and back lanes overlap in perspective, and A needs a second camera move in
the middle of the story. B finishes moving before step 1, so camera motion and data playback never overlap.

![Option A frames below option B frames, dronecore 0.97 to GNSS 0.57](gnss-options.webp)

**Steps.** A step bar and one sentence per step, with the scene still:

1. The test.
2. The route, with arrows for direction and ticks every 100 m.
3. The error, played back in recorded time (scroll position is time).
4. The 3σ, swept over the same record.
5. The outcome.

A readout gives T+, distance from home, error and 3σ.

**Labels on the diagram:**

- Home · GNSS off.
- Turn, 499 m out.
- 100, 200, 300 and 400 m.
- Largest error 8.9 m, after about 50 s with no map fix.
- Map fixes return: error before → after.
- T+307 s: 3σ passes 20 m; the guard asks to land.

Phones get the short form of each.

**Legend.** Each layer has its own line style, so colour is never the only cue:

- True route: solid line with arrows.
- Estimate's error: solid copper band.
- Filter's 3σ: pale band with dashed edges.
- Map fix accepted: ticks.
- 20 m margin for the 3σ: a dotted ring.

The numbers the chapter quotes (108 map fixes, 20 m margin, T+307 s, 6.5 m touchdown, 28.5 m peak 3σ) are in
`data/facts.ts` as `GNSS.homepageTrial` and in PROJECT_FACTS. `npm run test:data` re-derives them from `gnss.json`.

The Light version's still (`public/v4/gnss-map.webp`) was re-rendered from this diagram.

## The one helix: skills, not projects

Two small prototypes were built (`spiral-prototypes.webp`):

- **A:** the four projects on a helix.
- **B:** the résumé's skills, each linked to the project that shows it.

B was chosen. With four items, A left the helix mostly empty and repeated the hero index and the chapter rail. B's 23
entries fill it, and B answers a question nothing else on the page does. Skills on the résumé that no project here
demonstrates are listed in one line under the helix, not given evidence they lack. The entries and their sources are in
`data/skills.ts` and PROJECT_FACTS ("Homepage skills").

![Prototype A, four project cards, beside prototype B, the skills helix](spiral-prototypes.webp)

`components/v4/SkillHelix.tsx` is CSS 3D in the HTML, not WebGL, so it also works in the Light version:

- **Turning.** The helix turns only with scroll, a sideways drag, or the arrow, Home and End keys. Keys move focus to
  the next name and bring it to the front. It never turns while idle.
- **Front name.** It shows its project and evidence line and takes the pointer. The front name and its two neighbours
  stay at text contrast.
- **Shape.** The wire is a static SVG drawn along the helix, so only the names move.
- **Reduced motion.** The helix becomes a flat two-column list.
- **No layout shift.** Bringing a name to the front scales it and unclips its evidence line, so no layout changes.

![The helix at 1280 × 720 and 375 × 812](helix.webp)

## Résumé preview

Every résumé link goes through `components/site/ResumeLink.tsx` (homepage, header, footer, case studies). The link
keeps its `href` to the PDF, so a middle-click, a modified click, or no JavaScript still opens the file. A plain click
opens `ResumeDialog`, which is loaded on demand (`next/dynamic`, `ssr: false`) and preloaded on hover or focus.

- **Element.** A native `<dialog>` with `showModal()`, titled "Résumé", with Download, Open in new tab and Close. Focus
  goes to Close. Escape, Close, or a click that starts and ends on the backdrop closes it.
- **Scroll.** The page scroll is locked by `overflow: hidden` on the root, with `scrollbar-gutter: stable`, so the
  layout does not jump. The scroll position, chapter and camera are untouched.
- **Content.** A browser with a built-in PDF viewer, a fine pointer and a window at least 768 px wide gets the PDF in
  an iframe (`#navpanes=0&view=FitH`). Every other browser gets page 1 as an image
  (`public/resume/Manan_Garg_Resume-1.webp`, 238 kB, loaded only then), so there is never a blank frame.
- **WebGL.** It is paused while the dialog is open: `lib/scene-pause.ts` sets the canvas frameloop to `never`.
- **Motion.** The entry animation runs only without reduced motion.

![The dialog on desktop and on a phone](resume-dialog.webp)

Measured on the production build:

- Opening at GNSS keeps `scrollY` (6048 on desktop, 6821 on a phone). Focus lands on Close.
- The canvas issues 0 draw calls while the dialog is open, with the pointer and wheel moving.
- Escape closes the dialog and returns focus to the "Résumé" link. A case-study page behaves the same way.

## Found and fixed in the two refinement passes

**Pass 1: art and composition.**

- On wide screens each exhibit is now centred and fitted between the copy and the chapter rail. The lens and film
  shift are worked out from the measured panel edge. Before this, the Depth Wizard tile sat under the text column
  (pre-existing).
- GNSS labels got room beside the diagram, and labels over imagery got a paper chip.
- The closing model is fitted beside the closing copy.
- The helix's names no longer overlap: the helix opens round the front name, names stay on one line, the wire was
  added and the heading is pinned.
- On phones the Depth Wizard move starts earlier, so the tile is framed when its panel pins.

**Pass 2: performance, accessibility and regressions.**

- **Chapter-rail landing.** Jumps to GNSS, CadastraAI and Depth Wizard landed mid-transition (GNSS showed nothing of
  the record). Negative `scroll-margin-top` now lands each one where its scene has formed. Checked in Full and Reduced
  motion.
- **CadastraAI map roll.** Pointer parallax rolled the top-down map by up to 0.56 rad (pre-existing). Near vertical,
  the camera's up vector now blends towards the rig's heading. The roll measured about 0 at five pointer positions
  (`cadastraai-roll.webp`).
- **Helix layout shift.** Bringing a name to the front changed its font size. That was a layout shift (CLS 0.0055
  over a full scroll), so it is now a scale.
- **Copper contrast.** `--v4-copper` went from #a4552f (4.49:1) to #a0532e (4.66:1) for the 13 px links and the
  new-sample line.
- **Helix contrast.** The neighbours of the front name were 3.6:1. Their fade is now gentler, and they pass.

![CadastraAI with pointer parallax: baseline centred, baseline at the right edge, this branch at the right edge](cadastraai-roll.webp)

## Checks

| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npx eslint .` | clean |
| `npm run test:data` | 8 / 8, including the GNSS homepage numbers re-derived from `gnss.json` |
| `npm run build` | 21 routes |
| Reverse scroll | the scene state at each sampled position matched on the way down and up (max difference 0) |
| Chapter rail, Full and Reduced motion | each jump settles its chapter: GNSS `gnssOn` 1, CadastraAI `cadReveal` 1, Depth `depthReveal` 1 |
| Light version | no canvas, still images, helix with 23 entries |
| axe-core 4 (WCAG 2.2 A/AA + best practice), 7 states | 0 violations in reduced motion and on a case study; in the other five states only `color-contrast` on helix names two or more steps from the front (see weaknesses) |
| Horizontal overflow | none at 375 and 1280 px with the helix in view |

## Performance

Same machine and method as the V4.1 audit: `scripts/tests/profile-v4.py`, headless Chrome 158 on Intel UHD Graphics,
MSAA, device pixel ratio 1. The baseline is a production build of `9a042ad`. Three interleaved pairs per size, each a
scripted scroll down and then up, with intervals pooled.

| Drawing buffer | Scroll | Build | Intervals | Median / p95 / p99 (ms) | Over 25 ms | Over 33 ms | Max (ms) |
|---|---|---|---:|---|---:|---:|---:|
| 1280 × 720 | down | baseline | 1616 | 16.7 / 16.9 / 17.0 | 3 | 2 | 50 |
| 1280 × 720 | down | V4.3 | 1612 | 16.7 / 16.9 / 17.0 | 4 | 4 | 67 |
| 1280 × 720 | up | baseline | 1620 | 16.7 / 16.9 / 17.0 | 0 | 0 | 17 |
| 1280 × 720 | up | V4.3 | 1620 | 16.7 / 16.9 / 17.0 | 0 | 0 | 18 |
| 1920 × 1080 | down | baseline | 1501 | 16.7 / 33.1 / 33.5 | 112 | 87 | 83 |
| 1920 × 1080 | down | V4.3 | 1486 | 16.7 / 33.2 / 33.7 | 118 | 91 | 100 |
| 1920 × 1080 | up | baseline | 1513 | 16.7 / 33.0 / 33.4 | 103 | 71 | 50 |
| 1920 × 1080 | up | V4.3 | 1479 | 16.7 / 33.2 / 33.5 | 131 | 110 | 50 |

At 1280 × 720 the two builds are the same. At 1920 × 1080 both are limited by this integrated GPU, and V4.3 has more
slow frames scrolling up: 110 against 71 over 33 ms, and more in each of the three pairs. By chapter (over 33 ms /
intervals, scrolling up):

| Build | dronecore | GNSS | CadastraAI | Depth | close |
|---|---|---|---|---|---|
| baseline | 6 / 559 | 14 / 286 | 23 / 273 | 28 / 254 | 0 / 93 |
| V4.3 | 9 / 452 | 37 / 273 | 34 / 206 | 30 / 209 | 0 / 231 |

The increase is in GNSS and CadastraAI. Both exhibits now fill more of the frame (the wide-screen fit and the new GNSS
view), so more terrain pixels are shaded per frame. This is a likely cause, not a measured one: no GPU trace was taken.

| Other measures (1280 × 720) | Baseline | V4.3 |
|---|---|---|
| Draw calls at rest, 2 s after load and 1.4 s after the sweeps | 0 | 0 |
| Draw calls while the résumé dialog is open | n/a | 0 |
| CLS on load | 0.0003 | 0.0002–0.0003 |
| CLS over a full scroll | 0.0011–0.0012 | 0.0002–0.0005 |
| LCP element | `p.v4-lede` | `p.v4-lede` |
| Initial JS (gzip) | 229,614 B | 233,435 B |
| CSS (gzip) | 13,572 B | 15,104 B |
| HTML (gzip) | 9,088 B | 13,377 B (GNSS steps, skills list) |
| JS transferred after a full scroll | 521,434 B | 531,524 B |
| Images, fonts, data transferred after a full scroll | 248,920 + 120,816 + 70,837 B | same |
| All JS chunks | 2,230,512 B in 42 files | 2,260,020 B in 43 files (the dialog chunk) |

LCP times ranged from 228 to 1092 ms across the two builds and followed the local server's warm-up, so they are not
compared. The interval runs were taken before the last fixes: the slerp, the helix's scale and fade, and the copper
token. None of these changes what the GPU draws. CLS, axe, sizes and the dialog were measured on the final build. Raw
data: `measurements.json.gz` (interval runs, load runs, axe results, sizes).

## Known weaknesses

- **1920 × 1080 on an integrated GPU.** This drops frames in both builds, and V4.3 drops more scrolling up through GNSS
  and CadastraAI (above). A discrete GPU, a 4K screen and a phone were not measured.
- **Helix contrast.** Names on the far side of the helix fade to 1.0–2.8:1 on purpose, as the depth cue. axe reports
  them. Each one reaches the front at full contrast, and the reduced-motion list shows all 23 at full contrast. If
  that is not acceptable, raise the floor in `SkillHelix.tsx` (`0.12 + 0.88 * near`) at the cost of the depth.
- **Helix in the Light version.** The helix still turns there, because it is CSS and not WebGL. Only reduced motion
  flattens it.
- **PDF viewer and the keyboard.** On desktop, Tab can move into the browser's PDF viewer inside the dialog, and the
  viewer keeps Escape and Tab while it has focus. Clicking outside or Shift+Tab gets out. This is the browser's
  viewer, not the page.
- **Intro whip frame.** On desktop, around 16 % into the intro, the model sits at the top of the frame for a moment
  while the base camera starts its descent.
- **Phone close.** On a phone the closing model sits behind the helix's panel, which has a 90 % paper background.
- **Not tested.** Safari, a real phone, a screen reader.
- **Local build crash.** A local webpack build with a warm cache crashed (`WasmHash … reading 'length'`) while a scratch
  git worktree lived inside the project at `.claude/worktrees/`. Tailwind scans the project folder, and webpack then
  hashes those folders as context dependencies. The worktree's `node_modules` junction and its changing `.next`
  broke the hash. With the worktree removed, warm builds pass. Keep comparison checkouts outside the project folder.

## For an independent review

```bash
git switch portfolio-v4.3-cinematic
npm ci
npx tsc --noEmit && npx eslint . && npm run test:data && npm run build
npx next start -p 3300
```

Baseline for comparison, outside the project folder (see the last weakness):

```bash
git worktree add ../resume-baseline 9a042ad
cd ../resume-baseline && npm ci && npm run build && npx next start -p 4171
python scripts/tests/profile-v4.py http://localhost:4171/ http://localhost:3300/ --width 1920 --height 1080 --pairs 3 --out perf
```

What to check, in a visible window:

1. **Evidence tier.** Nothing claims more than SITL. The flyby is labelled illustrative, and after touchdown the
   aircraft is shown only at recorded positions.
2. **GNSS data.** Every GNSS label and sentence comes from `gnss.json` through `gnss.ts`. Compare with
   `GNSS.homepageTrial` and the PROJECT_FACTS row "Homepage GNSS chapter".
3. **Depth Wizard.** It is marked as a new, unrelated sample in the copy and on the tile.
4. **Credit.** CadastraAI's roof and parcel models are credited to teammates on screen.
5. **Skills.** Each helix entry has a source in PROJECT_FACTS ("Homepage skills"), and nothing on the résumé is given
   evidence it does not have.
6. **Scrolling.** Scroll down and back up through every chapter, then use the chapter rail, in Full, Reduced motion and
   the Light version.
7. **Résumé.** Open it from the header, the hero, the closing section and a case study. Check focus, Escape, scroll
   position, and the phone fallback at 375 px.
8. **Weaknesses.** Re-measure the list above, especially the 1920 × 1080 reverse-scroll frames on other hardware.
