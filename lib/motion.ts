/**
 * Motion tokens. One source for every duration and easing in JS; the CSS mirrors them in app/globals.css (:root).
 * See docs/ANIMATION_SPEC.md for which level each belongs to.
 *   Level 1, micro (feedback):     DUR.micro, DUR.ui
 *   Level 2, cinematic (narrative): DUR.reveal, DUR.cine
 *   Level 3, engineering (data):   driven by the recording's own clock, never by these
 */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;

/** seconds, for framer-motion */
export const DUR = {
  micro: 0.16,
  ui: 0.24,
  reveal: 0.64,
  cine: 0.9,
} as const;

/** One spring for anything dragged or snapped (dividers, indicators). */
export const SPRING = { type: 'spring', stiffness: 520, damping: 42 } as const;

/** Data playback speeds offered by every replay, relative to the recording. */
export const PLAYBACK_SPEEDS = [1, 4, 8] as const;
