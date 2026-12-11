# Animation spec

Motion exists to show sequence and causality: a path being flown, a signal passing through a pipeline, layers being
built in the order the software builds them. Every sequence runs once, in the order its subject happens, and never
loops for decoration. Nothing the page needs in order to make sense waits for an animation.

## Three kinds of motion

| Kind | What moves | Timing | Examples |
|---|---|---|---|
| **Micro** | Controls answering input | 160–240 ms, `--ease-out` | button press, link underline, arrow nudge, segmented controls, nav indicator |
| **Editorial** | One composition per section, revealed once | 520–1000 ms, `--ease-out`; stagger 140–280 ms | section rules draw; the dronecore pipeline; CadastraAI layers; Depth Wizard sweep |
| **Engineering** | Recorded data, on the record's own clock | linear in recorded time | hero mission profile; mission viewer; integrity chart |

Engineering motion is never eased: the hero path draws with linear timing so that how far it has drawn is how far
the recording has run, and its annotations land when the line reaches their timestamp (`delay = start + t / T × duration`).

## Tokens

Defined in `app/globals.css` (`--dur-*`, `--ease-*`) and mirrored in `lib/motion.ts` for framer-motion.

| Token | Value | Use |
|---|---|---|
| `--dur-micro` | 160 ms | hover, pressed states, colour changes |
| `--dur-ui` | 240 ms | link underlines, menus, small transforms |
| `--dur-reveal` | 640 ms | editorial reveals |
| `--dur-cine` | 900 ms | rule draws, image wipes |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | almost everything |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | path drawing outside the hero, the pipeline signal |

## Hero (CSS only, no client JavaScript)

About 3.1 s, one pass, in this order:

| t | Element | Motion |
|---|---|---|
| 0 ms | name | rises 105 % out of a mask, 860 ms (`.hero-mask` > `.hero-rise`) |
| 80 ms | role line | fades up 6 px, 560 ms |
| 300 ms | time axis | draws left to right, 760 ms |
| 420 ms | commanded path (dashed) | fades in, 700 ms |
| 520 ms | flown path | draws over 2,600 ms, **linear**: proportional to recorded time |
| 520 ms + t/T × 2,600 ms | each annotation | leader line grows, label rises 5 px |

The lede, buttons, email and nav are never hidden or delayed. The LCP element is the lede paragraph (measured), and
the name is never at opacity 0, so the entrance cannot delay LCP. Below 1024 px only the decision annotation shows;
the others would collide.

## Scroll reveals

`RevealObserver` (one `IntersectionObserver` for the page) marks an element `data-in` once, when it is 1 % on screen
with an 8 % bottom margin, and stops watching it.

**Nothing hides before the observer runs.** The observer adds `html.reveal-ready` when it starts; only under that class
can an element start hidden. With JavaScript off, or if hydration fails, everything is simply visible. On arming,
`html.reveal-arming` turns transitions off for two frames, so elements don't animate backwards into their hidden state.

The previous version hid elements under `html.js` and un-hid them with a 3 s "failsafe" animation. That showed every
reveal below the fold before anyone scrolled to it (measured: all eight homepage reveals had finished at 5 s with none
in view). It is gone.

| `data-reveal` | Where | Motion |
|---|---|---|
| `rule` | section openers, case-study chapters | hairline draws left to right, 900 ms |
| `flow` | dronecore pipeline (home), GNSS "how it works" | a signal runs through the stages: each tick draws, its dot appears and the stage name brightens, 140 ms apart |
| `layers` | CadastraAI on the home page | roofs, then land cover, then parcels wipe in, 280 ms apart, the order the workbench builds them; numbered labels follow |
| `sweep` | Depth Wizard on the home page | the predicted height map sweeps in from the right to the 50 % split, 1,000 ms; on hover (pointer devices only) it opens to 35 % |
| `draw` | integrity chart (home, GNSS header) | the error line's `.draw-path` waits, paused, until the chart is on screen |
| `wipe` | not used now; kept for images | top-down clip reveal |

## Shared-element transitions

React `<ViewTransition name="media-${slug}" share="morph">` wraps a project's homepage media and the same media in its
case-study header (`CaseShell`): CadastraAI workbench, Depth Wizard tile, and the GNSS integrity chart. Next starts a
view transition on `<Link>` navigation only, not on browser back and forward. 520 ms for the morph, 280 ms for the
root crossfade.

Checked in Chrome (playwright, production build): a view transition starts on a project click; the case study opens at
the top; Back returns to the same scroll position (3,482 px before and after); click, Back, Forward in quick succession
lands on the right page with one `h1`; direct entry to a case-study URL renders normally. Safari was not tested.

## Interactive motion

- **MissionViewer** runs one `requestAnimationFrame` loop that writes readouts straight to the DOM (no React state per
  frame). An `IntersectionObserver` pauses it off screen. The homepage and the dronecore page pass the first recording
  from the server (`seed`), so the viewer has its full height on first render: no layout shift and correct scroll
  restoration. While another recording loads, the previous one stays on screen.
- **CompareSlider** follows the pointer directly (no easing) and moves in 2 % steps with the arrow keys, 10 % with
  Page Up/Down, to the ends with Home/End.
- **HeightSurface3D** renders on demand only (on orbit, zoom or toggle), not every frame.

## Idle and offscreen cost

At rest on the homepage no animation frames are requested (measured: 0 over 2 s). CSS sequences run once; the browser
pauses them in hidden tabs. The mission viewer runs only while visible and playing.

## Reduced motion

`prefers-reduced-motion: reduce` sets every animation and transition to 0.01 ms with no delay, so the hero opens on its
final frame. `RevealObserver` marks every reveal `data-in` at once instead of observing. `.flow-edge` stops, view
transitions are off, and the mission viewer starts at the end of its recording with the scrub bar available.

## V4 homepage scene (V4.3)

The immersive homepage (`components/v4/`) runs on one paused GSAP timeline whose position is the page's scroll
fraction, damped. Motion there follows the same rule as above: it shows sequence, and recorded data plays on its own
clock (in the dronecore and GNSS chapters, scroll position is mission time, linear).

| Transition | Motion | Why this one |
|---|---|---|
| Intro → dronecore | The base camera descends while an illustrative aircraft (labelled so) flies past it onto the take-off pad; the camera locks on, chases it, and ends on the recorded mission's first follow pose | Introduces the subject and hands over to the record without a cut |
| dronecore → GNSS | Crane off the landed aircraft to an overview, then a swing round to the east while rising; the terrain turns into a contour map | The camera stops before any data is drawn, so camera motion and data playback never overlap |
| GNSS → CadastraAI | The view turns north-up as it climbs to vertical; the hills press flat into a map; the orthophoto opens from the centre and each layer is revealed over the last | A mapping product is read from above |
| CadastraAI → Depth Wizard | Tip out of the vertical and orbit while the map rises back into terrain; the new tile opens flat, then rises at true scale to LiDAR, then to the prediction | Flat to 3D is what the model does; the tile is marked as a new, unrelated sample |
| Depth Wizard → close | Long pull-back to the side opposite the hero; the light warms | Ends the story on the whole model, still, under the closing text |

Inside the GNSS chapter the camera is still and the record is told in steps (route, error in recorded time, 3σ,
outcome), each a fixed share of the section's scroll.

**Skills helix.** The one rotating element on the site. It turns only with scroll, a sideways drag or the arrow,
Home and End keys; it never moves while idle. The front name grows by `scale` (not font size, so no layout shift).

**Résumé dialog.** The panel fades and rises 10 px over 180 ms and the backdrop fades, only when motion is allowed; the
canvas stops drawing while it is open.

**Chapter rail.** Each anchor lands where its scene has formed (negative `scroll-margin-top` on GNSS, CadastraAI and
Depth Wizard), not mid-transition.

**Reduced motion** (OS setting or the header's View options). The scene stays but scroll no longer scrubs it: each
chapter shows one settled view, the camera changes only between chapters without tweening, pointer parallax is off,
the helix is a flat list and the dialog has no entry animation. The Light version has no WebGL at all.

## Rules that came from measurement

- **Never start the LCP element at opacity 0.** With the hero lede fading in from 0, homepage LCP was 5.1 s at 4× CPU
  and Slow 4G; without the fade it was 2.0 s.
- **Never un-hide on a timer.** See "Scroll reveals".
- **Reserve the height of anything that loads data** before it loads (mission viewer `seed`).
