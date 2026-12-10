# Animation spec

Motion exists to show sequence and causality: a path being flown, a divider being moved, data flowing between
modules. It never loops for decoration, and it never hides content that the page needs to make sense.

## Tokens

Defined in `app/globals.css` (`--dur-*`, `--ease-*`) and mirrored in `lib/motion.ts` for framer-motion.

| Token | Value | Use |
|---|---|---|
| `--dur-micro` | 160 ms | hover, pressed states, colour changes |
| `--dur-ui` | 240 ms | link underlines, menus, small transforms |
| `--dur-reveal` | 640 ms | scroll reveals (opacity, rise) |
| `--dur-cine` | 900 ms | wipes, rule draws |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | almost everything |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | path drawing |

Stagger with the `--d` custom property (inline style), usually 60–120 ms steps.

## Primitives

| Class / attribute | What it does | Where |
|---|---|---|
| `.mask-line > span` | display type rises out of a mask, 1000 ms | hero name |
| `.enter` | fade and 12 px rise, 760 ms, on first paint (CSS only, no JS) | hero labels, CTAs |
| `.enter-lcp` | 12 px rise **without** a fade | the largest text on each page (hero and case-study ledes) |
| `.draw-path` | draws an SVG path once; needs `pathLength={1}` | hero trajectory, GNSS spark |
| `.flow-edge` | dashes move along an edge | architecture diagram, on hover/focus only |
| `data-reveal="rise|fade|wipe|rule"` | revealed once by `RevealObserver` when 1 % is on screen (`rootMargin` −8 % bottom) | sections below the fold |
| `ViewTransition share="morph"` | project image morphs from the home page into the case-study header, 520 ms | `media-${slug}` |

### Rules that came from measurement

- **Never start the LCP element at opacity 0.** Chrome does not count an invisible element as painted. With the
  hero lede on `.enter` (fade from 0 after 420 ms), homepage LCP was 5.1 s at 4× CPU and Slow 4G; with `.enter-lcp`
  it is 2.0 s. dronecore went from 3.0 s to 2.0 s the same way.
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
