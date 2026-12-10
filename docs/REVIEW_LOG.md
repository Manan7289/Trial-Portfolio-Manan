# Review log

Self-review passes on the production build (`next start -p 3100`), newest first. Only measured results are recorded.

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
- Reduced motion with the OS setting on, on a real device. The CSS and hook paths are in place; I did not emulate
  the media query in this session.
- Safari, for the view transitions and the canvas recolouring.
