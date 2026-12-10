# Animation spec

Motion exists to show sequence and causality: a path being flown, a divider being moved, data flowing between
modules. It never loops for decoration, and it never hides content that the page needs to make sense.

**Text does not animate.** Headings, paragraphs and lists are on the page from the first frame and do not fade or rise
on scroll. The first pass had them do so (`.mask-line`, `.enter`, `data-reveal="rise|fade"`); every section arriving
the same way read as a template, and it delayed reading for no information. Pass 3 removed all of it.

## Tokens

Defined in `app/globals.css` (`--dur-*`, `--ease-*`) and mirrored in `lib/motion.ts` for framer-motion.

| Token | Value | Use |
|---|---|---|
| `--dur-micro` | 160 ms | hover, pressed states, colour changes |
| `--dur-ui` | 240 ms | link underlines, menus, small transforms |
| `--dur-reveal` | 640 ms | image wipes |
| `--dur-cine` | 900 ms | wipes, rule draws |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | almost everything |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | path drawing |

Stagger with the `--d` custom property (inline style), usually 60–120 ms steps.

## Primitives

| Class / attribute | What it does | Where |
|---|---|---|
| `.draw-path` | draws an SVG path once; needs `pathLength={1}` | GNSS spark |
| `.draw-path.draw-fast` | the same in 1100 ms, staggered 90 ms per row | hero flight log: the eight altitude traces plot in order, like a chart recorder |
| `.flow-edge` | dashes move along an edge | architecture diagram, on hover/focus only |
| `data-reveal="wipe|rule"` | revealed once by `RevealObserver` when 1 % is on screen (`rootMargin` −8 % bottom) | section rules draw; project images wipe in |
| `ViewTransition share="morph"` | project image morphs from the home page into the case-study header, 520 ms | `media-${slug}` |

### Rules that came from measurement

- **Never start the LCP element at opacity 0.** Chrome does not count an invisible element as painted. With the
  hero lede fading in from 0, homepage LCP was 5.1 s at 4× CPU and Slow 4G; without the fade it was 2.0 s. Text no
  longer animates at all, so this cannot come back by accident.
- **Content is visible without JavaScript.** Reveals only hide content once the inline head script has set
  `html.js`, and a 3 s failsafe animation shows anything the observer missed.

## Interactive motion

- **MissionViewer** runs one `requestAnimationFrame` loop that writes readouts straight to the DOM (no React state per
  frame). An `IntersectionObserver` pauses it off screen; checked in the browser: the clock held at T+1.2 s while
  scrolled away and resumed on return. Speeds 1/4/8×. The scrub bar is a native range input.
- **CompareSlider** follows the pointer directly (no easing) and moves in 2 % steps with the arrow keys, 10 % with
  Page Up/Down, to the ends with Home/End.
- **HeightSurface3D** renders on demand only (on orbit, zoom or toggle), not every frame.

## Reduced motion

`prefers-reduced-motion: reduce` sets every animation and transition to 0.01 ms, shows all reveals immediately,
stops `.flow-edge`, disables view-transition animations, and starts the mission viewer at the end of the recording
with the scrub bar available (`useSyncExternalStore` on the media query).
