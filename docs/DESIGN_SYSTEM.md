# Design system: "flight-test notebook"

The site reads like a printed engineering notebook. Pages are a neutral off-white paper; real data sits on dark graphite
**plates**, the only dark surfaces on the site, so a change of tone always means "measured data ahead". Tokens live in
`app/globals.css` under `@theme`; Tailwind 4 turns each `--color-*` into utilities (`bg-plate`, `text-ink-2`, …).

## Colour

| Token | Value | Use | Contrast |
|---|---|---|---|
| `paper` | `#f2f1ed` | page background (less yellow than the first pass; see REVIEW_LOG pass 3) | — |
| `paper-deep` | `#e7e6e0` | summaries, quiet panels | — |
| `ink` | `#1c2220` | body text | 15:1 on paper |
| `ink-2` | `#555e58` | secondary text | 6.1:1 |
| `rule` / `rule-soft` | `#c2c3bc` / `#d9d9d2` | hairlines | decorative |
| `accent` | `#a84128` | burnt orange: links, emphasis, the recorded path | 5.6:1 |
| `accent-light` | `#e0885e` | accent on plates; false positives in error maps | on plate only |
| `sage` | `#637b69` | fills, lines, false negatives | **not for text on paper** (3.99:1) |
| `sage-ink` | `#55705d` | sage-coloured text on paper | 4.7:1 |
| `plate` / `plate-2` | `#161b1a` / `#1e2422` | instrument plates | — |
| `plate-rule` | `#313a37` | rules on plates | — |
| `plate-ink` / `plate-ink-2` | `#e9e6dc` / `#a3aaa3` | text on plates | 7.4:1 for `plate-ink-2` |

Not used anywhere: purple, gradients as decoration, glass/blur, glow, paper-grain textures. Corner radius is 2 px at most.

## Type

One family, two cuts:

- **IBM Plex Sans** (variable: weight 100–700 and width 85–100, file `app/fonts/plex-sans-var.woff2`): headings and
  body. Headings use the narrowed width through `font-variation-settings: "wdth" 85` (`.t-display`, `.t-h1`), 88
  (`.t-h2`, `.font-display`) at weight 540–560. `.t-display` sets family, weight and tracking; give the size at the call
  site, e.g. `text-[clamp(3.4rem,10.5vw,9.5rem)]`. Body: `.t-lede`, `.t-body`, `.t-small`.
- **IBM Plex Mono** 400/500: only measured values, units, timestamps and source lines. Kickers, captions and numbers
  inside running prose are sans (prose numbers use `.num`, tabular lining figures). `.t-data`. Not preloaded.

Why not a serif: the first pass set headings in Fraunces on warm cream with a terracotta accent, which is the most
common look of generated "editorial" portfolios. A grotesk with a mono companion fits an engineering record better,
and one family is 50 kB lighter than Fraunces plus Inter.

Both load through `next/font/local` with `display: swap` from files in `app/fonts/` (copied from the fontsource packages; licence in `app/fonts/OFL-IBM-Plex.txt`), which gives size-adjusted fallbacks and no layout shift.

Scale: `.t-h1`, `.t-h2`, `.t-h3` use `clamp()`; numbers use `.num` (tabular figures).

## Layout

- `.wrap`: the page container. `.grid-12`: a 12-column grid; compositions are deliberately asymmetric
  (7/5, 5/6 offset) rather than equal cards.
- Case studies: `CaseShell` gives breadcrumb, header facts, the "In 30 seconds" summary, a sticky chapter list on wide
  screens, and prev/next links. Chapters use `Chapter`, prose `P`, figures `Figure` (numbered, with a `Source:` line
  naming file, commit and tier) and `Note`.
- Wide tables and charts scroll sideways inside a focusable `role="region"` with an accessible name; the visible
  caption sits **outside** the scroll area so it wraps to the screen.

## Components

| Component | File | Notes |
|---|---|---|
| Nav, Footer | `components/site/` | Active section follows scroll on the home page and the path elsewhere |
| Hero mission profile | `components/home/Hero.tsx` | One recorded mission ("pad blocked", ArduCopter, run 1): altitude against time, commanded path dashed, annotations and pad letters read from the record at build time. Replaced the eight-row flight log in V2.1 (that log hard-coded the wrong pad) |
| IntegritySpark | `components/viz/IntegritySpark.tsx` | Error against reported 3σ on the 1 km SITL leg; on the home page and in the GNSS header, shared between them for the view transition |
| MissionViewer | `components/viz/MissionViewer.tsx` | Real SITL records; rAF loop writes to the DOM; pauses off screen; readout split into simulator truth and what dronecore believed |
| TwinGallery | `components/viz/TwinGallery.tsx` | dronecore twin screenshots one at a time at column width, so the decision panel is legible |
| ArchitectureDiagram | `components/viz/ArchitectureDiagram.tsx` | Modules verified to exist in dronecore |
| EvidenceMatrix | `components/viz/EvidenceMatrix.tsx` | From `EVIDENCE` and `TIERS` in `data/facts.ts`; HITL, bench and flight share one "Not run yet" column |
| GnssLegChart | `components/viz/GnssLegChart.tsx` | Error against 3σ with integrity bands |
| CompareSlider | `components/viz/CompareSlider.tsx` | `role="slider"`, keyboard, zoom 1/2/4×, pan |
| SegmentationLab | `components/viz/SegmentationLab.tsx` | Inria layers and UAVid class explorer |
| HeightExplorer, HeightSurface3D | `components/viz/` | three.js loaded only on demand |

Error-map colours: true positive `#f1efe7` (baked into the PNGs), false positive `#e0885e`, false negative `#637b69`, true negative black.

## Imagery

- CadastraAI leads with the team's own output (the workbench on the Singh Nagar, Vijayawada orthoimage, cropped to the
  map in `public/work/cadastraai/workbench/`), not benchmark tiles. Inria and UAVid crops appear only in the study
  chapters, labelled as test-set crops.
- Screenshots of UIs are shown at a size where their text can be read, or cropped to the part that matters.
- Hover-only reveals are avoided: on touch screens they never happen. The Depth Wizard thumbnail is a fixed split.

## Hierarchy (V2.1)

- The home page has one focal visual: the hero mission profile. Name and lede sit side by side above it on wide
  screens; on phones they stack and part of the profile shows above the fold.
- Each homepage project has its own composition: GNSS text left and chart right; CadastraAI image left (7 columns) and
  text right (4); Depth Wizard text left, square tile right.
- The evidence tier is stated once, next to the evidence it qualifies (figure captions, the case-study "Evidence"
  cell), not repeated in ledgers, headers and the footer.

## Writing

Plain, specific, first person. Every number links to a source in `docs/PROJECT_FACTS.md`. Misses and limits get their
own chapter on every case study. Never "flight-proven", "real-world tested" or anything above SITL.
