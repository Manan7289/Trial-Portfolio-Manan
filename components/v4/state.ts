/**
 * The single authoritative animation state for the immersive homepage.
 *
 * Plain numbers, mutated only by GSAP: one paused timeline whose progress follows native scroll through a damped
 * tween (0.9 s), plus a separate time-based intro tween on `build`. The 3D scene reads these values inside
 * useFrame and never writes them; React state is not involved per frame.
 *
 * Timeline positions are fractions of the page's scroll range, measured from the DOM sections at build time, so the
 * 3D stays aligned with the HTML at any viewport size. The timeline is rebuilt when the page resizes.
 */
import { T_START, T_END_REC } from './mission';

export const STATE = {
  build: 0, // 0..1 intro: terraces stack up
  camU: 0, // 0..1 along the master camera curve
  follow: 0, // 0..1 blend from the master curve to the follow camera
  orbit: 0.35, // radians round the aircraft, 0 = behind (south of) it
  dist: 9, // m, follow distance
  lift: 3, // m, follow height above the aircraft
  missionT: T_START, // s, recorded mission time shown
  ghost: 0, // 0..1 opacity of the whole recorded route as a faint dashed line
  grid: 0, // 0..1 survey grid on the plateau
  fogNear: 900,
  fogFar: 2600,
  film: 1, // lens shift: 1 puts the model right of the hero text, -1 left of the closing panel, 0 centred
};

export type State = typeof STATE;

/** Section boundaries as fractions of total scroll, read from elements carrying data-chapter. */
export type Marks = { flight: number; flightEnd: number; close: number };

export function readMarks(): Marks {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const top = (id: string) => {
    const el = document.querySelector<HTMLElement>(`[data-chapter="${id}"]`);
    if (!el) return 1;
    return Math.min(1, (el.getBoundingClientRect().top + window.scrollY) / max);
  };
  const flight = top('dronecore');
  const close = top('close');
  // the flight runs until its section's last viewport, then the camera rises for the overview
  const el = document.querySelector<HTMLElement>('[data-chapter="dronecore"]');
  const flightEnd = el ? Math.min(close, (el.getBoundingClientRect().top + window.scrollY + el.offsetHeight - window.innerHeight * 1.4) / max) : close;
  return { flight, flightEnd, close };
}

type TL = {
  to: (t: object, v: object, pos: number) => TL;
  fromTo: (t: object, a: object, b: object, pos: number) => TL;
  set: (t: object, v: object, pos: number) => TL;
};

/** Fills a paused GSAP timeline of total duration 1 with every scroll-driven change. */
export function fill(tl: TL, m: Marks) {
  const A = m.flight; // dronecore section reaches the top of the viewport
  const B = m.flightEnd; // aircraft has landed
  const C = m.close; // closing section
  const flightLen = B - A;
  const at = (f: number) => A + flightLen * f;
  const S = STATE;

  // Hero → descent onto the plateau
  tl.fromTo(S, { camU: 0 }, { camU: 0.5, duration: A, ease: 'sine.inOut' }, 0);
  tl.fromTo(S, { film: 1 }, { film: 0, duration: A * 0.85, ease: 'sine.inOut' }, 0);
  tl.fromTo(S, { fogNear: 900, fogFar: 2600 }, { fogNear: 35, fogFar: 340, duration: A * 0.8, ease: 'sine.in' }, A * 0.2);
  tl.fromTo(S, { grid: 0 }, { grid: 1, duration: A * 0.5, ease: 'none' }, A * 0.5);
  tl.fromTo(S, { ghost: 0 }, { ghost: 1, duration: A * 0.4, ease: 'none' }, A * 0.45);
  tl.fromTo(S, { follow: 0 }, { follow: 1, duration: A * 0.5 + flightLen * 0.06, ease: 'sine.inOut' }, A * 0.5);

  // The recorded flight, mission time proportional to scroll (no easing: scroll position is time)
  // the last tenth of the section holds on the landed aircraft before the camera rises
  tl.fromTo(S, { missionT: T_START }, { missionT: T_END_REC, duration: flightLen * 0.88, ease: 'none' }, A);

  // Follow camera choreography over the flight
  tl.fromTo(S, { orbit: 0.35, dist: 12, lift: 3.5 }, { orbit: 0.75, dist: 16, lift: 4.5, duration: flightLen * 0.28, ease: 'sine.inOut' }, A);
  tl.to(S, { orbit: 1.55, dist: 22, lift: 3.5, duration: flightLen * 0.2, ease: 'sine.inOut' }, at(0.28)); // side-on for the descent to the pad
  tl.to(S, { orbit: 2.35, dist: 30, lift: 12, duration: flightLen * 0.18, ease: 'sine.inOut' }, at(0.48)); // the decision
  tl.to(S, { orbit: 3.4, dist: 15, lift: 5, duration: flightLen * 0.26, ease: 'sine.inOut' }, at(0.66)); // transit and landing

  // Rise to an overview of the whole recorded route, then pull back to the whole model
  tl.to(S, { follow: 0, duration: C - B, ease: 'sine.inOut' }, B);
  tl.to(S, { camU: 0.75, duration: C - B, ease: 'sine.inOut' }, B);
  tl.to(S, { fogNear: 400, fogFar: 1900, duration: C - B, ease: 'sine.inOut' }, B);
  tl.to(S, { camU: 1, duration: 1 - C, ease: 'sine.inOut' }, C);
  tl.to(S, { film: -1, duration: 1 - C, ease: 'sine.inOut' }, C);
  tl.to(S, { fogNear: 900, fogFar: 2600, grid: 0.4, duration: 1 - C, ease: 'sine.inOut' }, C);
  tl.set(S, {}, 1);
}
