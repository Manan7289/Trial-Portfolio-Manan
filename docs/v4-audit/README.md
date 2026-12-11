# Portfolio V4.1 rendering audit

Baseline `4f71ef7` · branch `audit/v4-1-motion-rendering` · 11 December 2026

The public homepage and a clean production build of the supplied commit rendered the same flight at T+029 s, 20.0 m, MISSION. Their 1280 × 720 screenshots differed by less than 0.022 intensity levels per channel on average, on a 0–255 scale. Both versions in the performance comparison ran on local production servers. [Public homepage](https://resume-one-woad-61.vercel.app/)

## Visual findings

At 375 × 667 the outgoing CadastraAI caption covered the parcels and the case-study link touched the image. The chapter now gives its copy, exhibit and caption separate vertical space. The camera fits the exhibit to the measured opening and follows it as the sticky panel releases. On a 1280 × 510 chapter jump, the GNSS heading landed 53 px below the nav controls, up from 12 px. No two visible chapter headings intersected in 60 forward and reverse boundary samples at each of 375 × 667 and 1280 × 587.

![CadastraAI during the transition to Depth Wizard at the same scroll position](mobile-cadastraai.webp)

The close dronecore camera magnified a narrow strip of hillside. Interpolated normals spread the shading across terrace edges. The flight lens now widens to 40° at full follow and the camera moves closer to maintain aircraft size. The stone shader distinguishes treads from cut faces by terrace height and filters fine tool marks at distance. The original terrain grid, silhouette, grain, palette and studio fog carry through to the new finish.

![The flight at T+029 s on the baseline and audit branch](dronecore.webp)

## Matched performance

Browser animation-frame intervals, pooled over two runs per build and direction. The 25 ms column also counts intervals near 33 ms that fall on either side of the stricter 33 ms threshold.

| Drawing buffer | Scroll | Build | Intervals | Median / p95 / p99 (ms) | Over 25 ms | Over 33 ms |
|---|---|---|---:|---|---:|---:|
| 1280 × 720 | down | baseline | 1079 | 16.7 / 16.9 / 17.0 | 2 | 1 |
| 1280 × 720 | down | candidate | 1081 | 16.7 / 16.9 / 17.0 | 0 | 0 |
| 1280 × 720 | up | baseline | 1081 | 16.7 / 16.9 / 17.0 | 0 | 0 |
| 1280 × 720 | up | candidate | 1081 | 16.7 / 16.9 / 17.0 | 0 | 0 |
| 1920 × 1080 | down | baseline | 867 | 16.8 / 33.4 / 49.8 | 194 | 163 |
| 1920 × 1080 | down | candidate | 982 | 16.7 / 33.3 / 33.5 | 96 | 82 |
| 1920 × 1080 | up | baseline | 822 | 16.8 / 33.5 / 33.8 | 252 | 227 |
| 1920 × 1080 | up | candidate | 979 | 16.7 / 33.2 / 33.5 | 99 | 72 |

Chrome 158 on Windows used Intel UHD Graphics through ANGLE/D3D11, with antialiasing enabled. Each build ran with an identical CSS viewport and WebGL drawing buffer, DPR 1, no CPU or network throttling and no pointer input. Each fresh browser context waited for network idle and a 4.3 s settle, then scrolled for nine seconds in each direction. Order alternated across pairs. The harness checks the buffer dimensions every frame and verifies that the recorded mission clock advances during continuous scrolling.

At 720p, median dronecore draw calls per nonempty downward animation-frame interval fell from 46 to 17. Both builds typically met the 60 Hz display interval there. At 1080p, 71 of the candidate's 154 intervals over 33 ms occurred with Depth Wizard at viewport midpoint. GNSS accounted for another 34. Every measured run settled to zero draw calls during the 1.4 s idle check.

Separate 1080p WebGL timer queries sampled the 393,216-index terrain draw. Baseline median / p95 was 9.78 / 14.38 ms across 324 samples. The final material took 10.14 / 12.99 ms across 365 samples. An intermediate version sharpened the hills and cut submissions but its terrain median rose to 12.69 ms. The final terrain uses matte Lambert lighting and one hardware-filtered shadow comparison on the upper surface. It keeps the map resolution and uses the original softer shadow on the other materials. The narrower shadow edge is visible in the flight comparison.

In a separate nine-second downward DevTools trace, candidate main-thread script took 1748 ms and layout took 73 ms. The largest animation-frame gap in that trace was 50.3 ms near dronecore. Timing a draw isolates terrain cost. It does not assign every remaining stall to that draw. These short runs also include browser scheduling, and the GPU's clocks and temperature were uncontrolled.

The stage now warms its image and relief meshes once, then culls each while hidden. Previously the relief could submit 96,774 indices per draw only for the wipe shader to discard its pixels. The illustrative aircraft's fixed parts are batched by material. The flight path uploads only changed segment endpoints, including the previous endpoint when reversing. The renderer's background colour replaces the sky mesh. R3F still owns the canvas and its demand loop.

## Motion, navigation and lifetime

- **Auto** follows live OS changes. **Full Motion** and **Reduced Motion** override the OS in either direction. Reduced Motion selects settled chapter views and disables pointer parallax. **Light version** is an independent persistent choice that unmounts the canvas. Returning to 3D restores the motion preference. Browser checks covered reload, keyboard radio selection, Escape focus restoration, cross-tab updates and blocked storage.
- The R3F frame callback samples the paused GSAP choreography before the scene reads it. Each scroll event samples the previous scrub segment before starting the next one. This keeps successive events from starving the animation. Resize rebuilds the timeline from explicit initial values. The intro, listeners, observers and animation stop when their owner unmounts.
- The reduced view issued zero draws during a within-chapter scroll and pointer move. All five rail links selected the expected fragment and active chapter. Direct fragments, the legacy route, browser Forward and native Back worked. Back restored the four case-study entry positions exactly at 1,968, 4,614, 6,375 and 8,136 px.
- Four settled stops reproduced the same mission readouts from either direction. Across all four screenshot pairs, zero pixels differed by more than three levels in any colour channel.
- Each of four 3D → Light cycles released the previous context and left zero live scene contexts. The four Light snapshots had 458 nodes and 366 listeners each. After forced GC, Light heap went from 9.56 to 10.33 MB. This short instrumented run establishes context teardown, while long-session heap growth remains open. Forcing context loss selected Light without overwriting the saved 3D choice. A manual retry created one canvas.
- Layout checks covered 320 × 568, 375 × 667, 390 × 844, 768 × 1024, 844 × 390 and 1280 × 587, plus the benchmark desktops. Every checked chapter had zero horizontal overflow. On very short screens the upper copy scrolls away to expose the caption. With JavaScript disabled the four project headings, images and mobile caption remained available. With WebGL unavailable the hydrated page selected Light.

## Engineering evidence

The flight uses 118 recorded simulator-truth positions from the ArduCopter SITL run at `37c5c0f`. The hills and aircraft are illustrative. The GNSS exhibit uses 69 rows from doc 45 trial 1. Its LAND annotation follows the first plotted sample at or after the guard event. Both error bands retain their disclosed 3× display scale. CadastraAI uses the team's original Singh Nagar workbench layers and preserves the teammates' model credits. Depth Wizard reads both 128 × 128 centimetre grids from PHL_4529 at the original height-to-ground scale. The records, imagery, height buffers, facts and dependency lockfile match the baseline. [Project facts](../PROJECT_FACTS.md)

## Reproduction and creative handoff

The case-study controls also ran in Chrome. The mission scrubber reached both endpoints, switching GNSS trials changed the chart from the corrected trial to the control, the Inria divider reached 0 and 100 by keyboard, selecting E1 changed the UAVid mask source, and opening the Depth Wizard surface issued WebGL draws. These checks completed without page errors.

Build the baseline and this branch in separate checkouts with the locked dependencies, then start them on different ports. The optional harness uses Python Playwright and installed Chrome. Run from the audit checkout.

```sh
python scripts/tests/check-v4.py http://127.0.0.1:4172
python scripts/tests/profile-v4.py http://127.0.0.1:4171 http://127.0.0.1:4172 --pairs 2
python scripts/tests/profile-v4.py http://127.0.0.1:4171 http://127.0.0.1:4172 --width 1920 --height 1080 --pairs 2
```

The compressed evidence bundle includes frame samples, GPU timings, trace summaries, navigation checks and lifecycle observations. Each benchmark row records interval in ms, chapter at viewport midpoint, draw calls, submitted vertices or indices including instances, buffer width, buffer height and recorded mission time in seconds. Full local captures and DevTools traces are under the ignored `.v4-shots/` directory. [Download measurements](measurements.json.gz) · [Benchmark harness](../../scripts/tests/profile-v4.py)

For Claude's creative pass, review the 375 × 667 CadastraAI exit, the flight at T+029 s and the overview after landing. The short phone layout trades exhibit size for readable attribution. Camera framing and light colour are in `World.tsx`, the stone finish is in `SiteModel.tsx`, and chapter pacing is in `state.ts`. Recheck the flight clock, reverse stops and caption clearance after changing them.

TypeScript, ESLint, all eight data tests and the 21-route production build passed. Device coverage is desktop Chromium with phone and tablet emulation. Physical phones, iOS Safari, Firefox, screen readers, sustained thermal load and field frame rates remain unverified.
