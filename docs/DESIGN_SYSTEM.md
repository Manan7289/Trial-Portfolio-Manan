# Design system: "flight-test notebook"

The site reads like a printed engineering notebook. Editorial pages are warm paper; real data sits on dark graphite
**plates**, the only dark surfaces on the site, so a change of tone always means "measured data ahead". Tokens live in
`app/globals.css` under `@theme`; Tailwind 4 turns each `--color-*` into utilities (`bg-plate`, `text-ink-2`, …).

## Colour

| Token | Value | Use | Contrast |
|---|---|---|---|
| `paper` | `#f1efe7` | page background | — |
| `paper-deep` | `#e8e5da` | summaries, quiet panels | — |
| `ink` | `#1c2220` | body text | 15:1 on paper |
| `ink-2` | `#555e58` | secondary text | 6.1:1 |
| `rule` / `rule-soft` | `#bfc1b7` / `#d6d6cc` | hairlines | decorative |
| `accent` | `#a84128` | burnt orange: links, emphasis, the recorded path | 5.6:1 |
| `accent-light` | `#e0885e` | accent on plates; false positives in error maps | on plate only |
| `sage` | `#637b69` | fills, lines, false negatives | **not for text on paper** (3.99:1) |
| `sage-ink` | `#55705d` | sage-coloured text on paper | 4.7:1 |
| `plate` / `plate-2` | `#161b1a` / `#1e2422` | instrument plates | — |
| `plate-rule` | `#313a37` | rules on plates | — |
| `plate-ink` / `plate-ink-2` | `#e9e6dc` / `#a3aaa3` | text on plates | 7.4:1 for `plate-ink-2` |

Not used anywhere: purple, gradients as decoration, glass/blur, glow. Corner radius is 2 px at most.

## Type

- **Fraunces** (variable, optical size): display and headings. `.t-display` sets family and tracking only; give the
  size at the call site, e.g. `text-[clamp(4.25rem,14.5vw,12.5rem)]`.
- **Inter** (variable): body and interface. `.t-lede`, `.t-body`, `.t-small`.
- **IBM Plex Mono** 400/500: only data, units, timestamps and source captions. `.t-data`, `.t-label`. Not preloaded.

All three load through `next/font/local` with `display: swap` (files in `app/fonts/`), which gives size-adjusted
fallbacks and no layout shift (measured CLS 0.00).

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
| MissionViewer | `components/viz/MissionViewer.tsx` | Real SITL records; rAF loop writes to the DOM; pauses off screen |
| ArchitectureDiagram | `components/viz/ArchitectureDiagram.tsx` | Modules verified to exist in dronecore |
| EvidenceMatrix | `components/viz/EvidenceMatrix.tsx` | From `EVIDENCE` and `TIERS` in `data/facts.ts` |
| GnssLegChart | `components/viz/GnssLegChart.tsx` | Error against 3σ with integrity bands |
| CompareSlider | `components/viz/CompareSlider.tsx` | `role="slider"`, keyboard, zoom 1/2/4×, pan |
| SegmentationLab | `components/viz/SegmentationLab.tsx` | Inria layers and UAVid class explorer |
| HeightExplorer, HeightSurface3D | `components/viz/` | three.js loaded only on demand |

Error-map colours: true positive `#f1efe7`, false positive `#e0885e`, false negative `#637b69`, true negative black.

## Writing

Plain, specific, first person. Every number links to a source in `docs/PROJECT_FACTS.md`. Misses and limits get their
own chapter on every case study. Never "flight-proven", "real-world tested" or anything above SITL.
