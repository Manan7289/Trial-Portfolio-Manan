# V4: "Autonomous Worlds", immersive homepage prototype

For the independent review of deployed commit `4f71ef7`, see the [V4.1 rendering audit](v4-audit/README.md) for browser evidence and matched-resolution measurements.
For V4.3 (transitions, GNSS chapter, skills helix, résumé preview; branch `portfolio-v4.3-cinematic`), see the
[V4.3 report](v4-3/README.md).

Built on branch `portfolio-v4-immersive`, reviewed at `/v4`, and since 11 Dec 2026 the homepage at `/` (`app/page.tsx`,
styles in `app/home.css`; `/v4` redirects to `/`). The v2.1 homepage sections in `components/home/` are no longer
rendered but are kept. Case studies are unchanged.

## 1. What Igloo Inc actually does (studied 2026-12-10)

Inspected live in Chrome (1440 × 900) and through the Awwwards case study by Abeto with Bureaux.

| Finding | Evidence |
|---|---|
| One central sculpted subject (the igloo) on an atmospheric terrain, cool monochrome, heavy distance fog, soft key light | Live screenshots |
| Scroll assembles the subject: blocks settle into place as you scroll, numbered survey marks float on it | Live, two scroll states compared |
| Wheel-driven virtual scroll: the document is exactly one viewport tall (`scrollHeight = innerHeight = 587`) | `evaluate_script` |
| All UI text drawn in WebGL as MSDF text from `IBMPlexMono-Medium.json`; small corner UI, no large headings | Network: `msdfworker`, font JSON + KTX2 atlas |
| Geometry is Draco-compressed (`mountain.drc`, `igloo.drc`, `smoke_trail.drc`, …); textures are KTX2/Basis (`igloo_scene.ktx2`, `mountain_color.ktx2`) which suggests baked lighting | Network list, 106 requests |
| Volumes (VDB) exported to small 3D textures (`x_64.ktx2`, `medium_32.ktx2`) for particle shapes; blue-noise texture for dithering | Network, case study |
| Stack: Three.js, three-mesh-bvh, Svelte, GSAP, Vite; Houdini + Blender; in-browser live editor; continuous perf measurement | Case study |
| Transitions: chromatic aberration, "tech displacement", frost; intro rendered live in shaders, not video | Case study |

What we take: a single recognizable object as the world, a restrained palette with atmospheric depth, the subject
itself changing with scroll, small typography, assets built for the web (compressed geometry, baked light, shared
materials), measurement during development.

What we do not take: virtual scroll (we keep native scrolling), text inside WebGL (ours stays in semantic HTML), the
frozen landscape, ice, glow, chromatic aberration, its fonts or its assets.

The two personal references (shikkoustic, vranchsinha): one personal emblem, generous white space, small calm body
type, a counter per project ("01/05") and one line per project. That is the density target for the homepage copy.

## 2. Concept: the survey model

The whole homepage is one object: **a carved site model**, the kind an architect or surveyor makes. It is a square block
of terraced terrain cut from ivory and stone, its sides showing strata, resting in a pale studio fog with a low warm
sun. Every chapter happens on this one object; the camera travels over and into it.

- Hero: the block seen whole from a 3/4 elevated angle, long focal length (architectural, little distortion).
- dronecore: the camera descends onto the flat survey plateau in the middle of the block. A recorded SITL trajectory
  draws itself in copper above the plateau and an illustrative quadcopter follows it as you scroll.
- Later chapters (after approval): GNSS-denied, where the terrain turns to contour wireframe and point samples along a
  path; CadastraAI, top-down camera, the plateau becomes the team's real orthoimage with masks revealed by a clip
  shader; Depth Wizard, a plane of real RGB displaced by the real predicted height grid (`*-heights.bin`); ending, the
  camera pulls back to the whole block.

Why the site model: it is a physical metaphor for perception and mapping (a measured, layered model of the world),
it carries terrain, contours and imagery naturally, it is original, and it is calm rather than science fiction.

### Material language and palette

| Role | Value | Notes |
|---|---|---|
| Fog / studio | `#ecebe6` | the page background and far fog are the same colour, so the block floats |
| Ivory terraces | `#efeee8` → `#dcdad1` | alternating layers, stepped every few metres |
| Stone strata (cut faces) | `#c9c5b9`, `#b3ad9e`, `#8f8b80` | horizontal bands on the block's sides |
| Graphite | `#1c2220` | contour hairlines, aircraft body, text |
| Muted sage | `#7d9282` | low terraces, secondary marks |
| Copper | `#b0623a` | the recorded path and nothing else that is decorative |

Light: one warm directional key (low, from the west-southwest) casting the only shadow map, a cool hemisphere fill,
fog for depth. No bloom, no glow, no chromatic aberration, no particles for decoration.

Type: Manrope (variable, self-hosted, OFL), display 48–64 px on desktop and 36–44 px on phones, weight 500,
normal tracking, line height 1.08. Plex Mono only for record citations.

## 3. Honesty rules for the 3D

- The path is drawn from `public/data/dronecore/mission-demo-5h-landing-blocked-ardupilot.json` (sitl tier, commit
  `37c5c0f`), simulator truth positions, unmodified. Pads B and C are read from the record (the hover setpoint over B
  before the recovery, and the touchdown point at C).
- SITL ground is flat, so the path runs over the flat plateau. The surrounding hills are decoration and the caption
  says so.
- The quadcopter is an illustrative model, labelled as such on screen. It is not hardware Manan built or flew.
- No invented numbers on screen; each result shown is in `docs/PROJECT_FACTS.md`.

## 4. Architecture

```
app/page.tsx                 server component: all text and links in semantic HTML, prerendered
components/v4/Experience.tsx client gate: decides 3D or still fallback (WebGL, reduced motion, save-data, weak device)
components/v4/World.tsx      the one <Canvas>, frameloop="demand"; lazy chunk (three + R3F + GSAP core); camera rig,
                             timeline driver (native scroll listener, damped progress tween), lights, labels
components/v4/state.ts       the single authoritative state: plain numbers driven by one paused GSAP timeline
components/v4/mission.ts     the recorded SITL mission, resampled; pads and events parsed from the record
components/v4/terrain.ts     procedural terraced terrain + strata skirts, two-scale baked cavity AO (aOcc attribute)
components/v4/SiteModel.tsx  terrain meshes and shader patches (layer intro, riser stone, survey grid, strata beds,
                             contour-map mode for GNSS/CadastraAI); grain from one baked 256² tileable texture, not
                             per-fragment noise; graphite plinth
components/v4/FlightPath.tsx recorded path as a screen-space copper line drawn up to the aircraft; pads from the record;
                             poses the aircraft from the flyby tables, then at the record's positions
components/v4/flyby.ts       V4.3: the illustrative intro flyby, precomputed: Catmull-Rom path by arc length, smoothed
                             heading, bank from turn rate (≤ 24°), pitch and flare; attitude slerped between samples
components/v4/rig.ts         V4.3: the orbital camera rig (target, azimuth, elevation, distance) and its named poses
components/v4/Quad.tsx       procedural illustrative quadcopter
components/v4/gnss.ts        V4.3: lays out doc 45 trial 1 (gnss.json) for the GNSS chapter and derives every number and
                             label the chapter quotes
components/v4/Stage.tsx      chapters 02–04 drawn on the model's own plateau (no separate floor exhibits):
                             GNSS: the true route as two lanes (out, back) with arrows and 100 m ticks, the estimate's
                             error as a copper band and a ring, the filter's 3σ as a dashed-edged band, map-fix ticks,
                             the 20 m margin at home; every width at the route's scale, nothing smoothed. CadastraAI:
                             top-down, the team's workbench layers on the Singh Nagar orthoimage (roofs → land cover →
                             parcels), each revealed over the last behind a hairline edge. Depth Wizard: GAMUS tile
                             PHL_4529 opened as imagery, then raised by morph targets to LiDAR truth and then the
                             model's prediction, at true scale
components/v4/SkillHelix.tsx V4.3: the closing section's skills helix, CSS 3D (no WebGL): scroll, drag and keys turn it;
                             flat list under reduced motion
components/v4/Rail.tsx       fixed chapter rail (≥ 1100 px): anchors, current chapter marked aria-current
components/site/ResumeLink.tsx, ResumeDialog.tsx
                             V4.3: every résumé link opens a modal preview (native <dialog>, loaded on demand); the
                             link still points at the PDF
lib/scene-pause.ts           V4.3: lets the dialog pause the canvas (frameloop "never") while it is open
```

Rules: no React state per frame; scene objects are mutated in `useFrame` from the timeline values; the canvas renders
only when something changed (scroll, pointer, a settling camera), so an idle page requests no frames; the 3D chunk
loads after the HTML is painted; the WebGL context is disposed on unmount.

## 5. Budgets (set before building)

| Budget | Desktop | Phone |
|---|---|---|
| Lazy 3D JS (gzip) | ≤ 230 kB | same chunk, loaded only if 3D is enabled |
| Extra network for 3D (data, textures) | ≤ 60 kB (one mission JSON is ~15 kB) | same |
| Terrain grid | 256 × 256 (≈ 130 k triangles) | 128 × 128 |
| Draw calls | ≤ 40 | ≤ 30 |
| Shadow maps | one, 2048² | one, 1024² |
| DPR | 1 – 1.75, adaptive | 1 – 1.5 |
| Frame time while scrolling | ≤ 16.7 ms median on a recent laptop (measured, not assumed) | usable; fallback below |
| Idle | 0 requested frames after the camera settles | same |
| LCP element | the HTML name, never animated from opacity 0 | same |

### V4.3 (12 Dec 2026, local production builds, `9a042ad` against `portfolio-v4.3-cinematic`)

Full tables, method and raw data in the [V4.3 report](v4-3/README.md#performance). In short: at 1280 × 720 the two
builds measure the same (median 16.7 ms, p95 16.9 ms, 0 intervals over 33 ms scrolling up). At 1920 × 1080 on this
integrated GPU, V4.3 has more slow intervals scrolling up (110 against 71 over 33 ms, mostly in GNSS and CadastraAI).
Idle and dialog-open draw calls are 0; CLS over a full scroll fell from about 0.0011 to 0.0002–0.0005. Initial JS
grew 3.8 kB gzip, CSS 1.5 kB, HTML 4.3 kB.

### V4.1 (11 Dec 2026, local production build, same machine and method)

Scroll test as below, frames binned by display frame (rAF timestamps), production `11138de` vs V4.1:

| | Production | V4.1 |
|---|---|---|
| Down-scroll: median / p95 / p99 frame | 16.7 / 33.1 / 49.8 ms | 16.7 / 17.0 / 33.3 ms |
| Down-scroll frames over 33 ms | 45 (33 in dronecore) | 12 (8 in dronecore) |
| Up-scroll frames over 33 ms | 29 | 1 |
| Adaptive DPR at the end | 1.25 | 1.0 (so the comparison is not like for like) |
| Idle renders, before and after scrolling | 0 | 0 |
| JS heap after scroll | ≈ 20 MB | ≈ 21 MB |
| Lazy 3D JS (gzip) | 287 kB | ≈ 293 kB |
| Lighthouse desktop (a11y / best practices / SEO) | — | 100 / 100 / 100 |
| CLS on load | 0.132 | 0 (layout-shift observer: no entries) |

What changed for performance: per-fragment value noise replaced by a baked grain texture; grid and map shader code
behind uniform branches; label widths cached (no forced layout per frame); stage programs precompiled before their
chapter; shadow map redrawn every 2.5 % of the intro build rather than every frame. CLS: an inline script sets the
3D flag before first paint, the header toggle reserves its size, the hero index is a fixed two-column grid.

The bundle cannot shrink by configuration: three is split into two chunks with no duplication, and R3F's
`import * as THREE` blocks tree-shaking. A real cut means driving three directly without R3F.

Reduced motion (V4.1): the scene stays, but scroll no longer scrubs it. Each chapter shows one settled view and the
camera moves only between chapters, without tweening; pointer parallax is off. Measured: 0 renders while scrolling
inside a chapter.

### Measured on the prototype (production build, `next start`, 10 Dec 2026)

Chrome on a Windows laptop with Intel UHD integrated graphics, viewport 1283 × 587 CSS px at device pixel ratio 1.5.
Scroll test: the whole page scrolled top to bottom in 14 s by script.

| Budget | Result | Verdict |
|---|---|---|
| Lazy 3D JS (gzip) | 287 kB in six chunks (three.js core ≈ 185 kB, R3F + reconciler ≈ 50 kB, GSAP ≈ 19 kB, lines + scene ≈ 33 kB) | **over by ~57 kB**; three alone is most of it |
| Idle | 0 requested frames per second, before and after scrolling | met |
| Frame time while scrolling | render interval median 16.7 ms, p95 21.4 ms, p99 28.6 ms; 857 renders for 873 display frames; 5 gaps over 33 ms (largest 175 ms, once) | met on this machine, with DPR adapted down to 1.25 |
| LCP | 124–228 ms, element `p.v4-lede` (HTML) | met |
| JS heap after the scroll | 17.8 MB | — |

Fixes that got there: ScrollTrigger was removed (its always-on rAF loop kept an idle page at 64 frames a second;
progress now follows a passive scroll listener through a damped GSAP tween); the R3F demand loop is kept alive while a
tween runs (it had been rendering every other frame); the shadow map is drawn only while the terraces build.
Not measured yet: a phone, a discrete GPU, a 4K screen, or a performance trace of GPU time.

3D runs wherever WebGL 2 exists (Manan's call, 11 Dec 2026), also with `prefers-reduced-motion`. Until V4.1 that
only skipped the intro build; V4.1 makes it stationary per chapter (see above). This needs Manan's confirmation. The header toggle turns it off and the choice is kept in localStorage `v4-3d`. Fallback (no WebGL, or
turned off): the same HTML with still renders of the scene (`public/v4/site-model.webp`, `recorded-route.webp`,
`gnss-map.webp`, captured from this scene) and each project's own images, with no scroll-linked motion.

Testing note: a browser window that is hidden or covered throttles requestAnimationFrame to 1–3 Hz, and GSAP's lag
smoothing then stretches each scroll tween to about 15 s. Check frames in a visible window.
