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
  camU: 0, // 0..1 along the master camera curve; key k sits at k / (KEYS - 1)
  follow: 0, // 0..1 blend from the master curve to the follow camera
  orbit: 0.35, // radians round the aircraft, 0 = behind (south of) it
  dist: 9, // m, follow distance
  lift: 3, // m, follow height above the aircraft
  missionT: T_START, // s, recorded mission time shown
  ghost: 0, // 0..1 opacity of the whole recorded route as a faint line
  grid: 0, // 0..1 survey grid on the plateau
  fogNear: 900,
  fogFar: 2600,
  film: 1, // lens shift: 1 puts the subject right of the text, -1 left of it, 0 centred
  gnssT: 0, // 0..1 how much of the recorded GNSS-denied leg is drawn
  cadLift: 0, // 0..1 the CadastraAI error sheets lift off the photo
  cadSwap: 0, // 0..1 emphasis moves from the hackathon model's errors to the study model's
  depthRise: 0, // 0..1 the Depth Wizard relief rises from flat
  depthMix: 0, // 0..1 LiDAR truth → model prediction
  focus: 0, // which exhibit's labels show: 0 none, 1 GNSS, 2 CadastraAI, 3 Depth Wizard (fractional between)
};

export type State = typeof STATE;

/** Camera keys: hero, descent, hand-over to the follow camera, route overview, GNSS, CadastraAI, Depth Wizard, close. */
export const KEYS = 8;
export const key = (k: number) => k / (KEYS - 1);

/** Section boundaries as fractions of total scroll, read from elements carrying data-chapter. */
export type Marks = { flight: number; flightEnd: number; gnss: number; cad: number; depth: number; close: number };

export function readMarks(): Marks {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const top = (id: string) => {
    const el = document.querySelector<HTMLElement>(`[data-chapter="${id}"]`);
    if (!el) return 1;
    return Math.min(1, (el.getBoundingClientRect().top + window.scrollY) / max);
  };
  const flight = top('dronecore');
  const gnss = top('gnss');
  // the flight runs until its section's last viewport, then the camera rises for the overview
  const el = document.querySelector<HTMLElement>('[data-chapter="dronecore"]');
  const flightEnd = el
    ? Math.min(
        gnss,
        (el.getBoundingClientRect().top + window.scrollY + el.offsetHeight - window.innerHeight * 1.4) / max,
      )
    : gnss;
  return { flight, flightEnd, gnss, cad: top('cadastraai'), depth: top('depth'), close: top('close') };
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
  const G = m.gnss;
  const K = m.cad;
  const D = m.depth;
  const C = m.close;
  const flightLen = B - A;
  const at = (f: number) => A + flightLen * f;
  const S = STATE;
  const io = 'sine.inOut';

  // Hero → descent onto the plateau
  tl.fromTo(S, { camU: 0 }, { camU: key(2), duration: A, ease: io }, 0);
  tl.fromTo(S, { film: 1 }, { film: 0, duration: A * 0.85, ease: io }, 0);
  tl.fromTo(
    S,
    { fogNear: 900, fogFar: 2600 },
    { fogNear: 35, fogFar: 340, duration: A * 0.8, ease: 'sine.in' },
    A * 0.2,
  );
  tl.fromTo(S, { grid: 0 }, { grid: 1, duration: A * 0.5, ease: 'none' }, A * 0.5);
  tl.fromTo(S, { ghost: 0 }, { ghost: 1, duration: A * 0.4, ease: 'none' }, A * 0.45);
  tl.fromTo(S, { follow: 0 }, { follow: 1, duration: A * 0.5 + flightLen * 0.06, ease: io }, A * 0.5);

  // The recorded flight, mission time proportional to scroll (no easing: scroll position is time)
  // the last tenth of the section holds on the landed aircraft before the camera rises
  tl.fromTo(S, { missionT: T_START }, { missionT: T_END_REC, duration: flightLen * 0.88, ease: 'none' }, A);

  // Follow camera choreography over the flight
  tl.fromTo(
    S,
    { orbit: 0.35, dist: 12, lift: 3.5 },
    { orbit: 0.75, dist: 16, lift: 4.5, duration: flightLen * 0.28, ease: io },
    A,
  );
  tl.to(S, { orbit: 1.55, dist: 22, lift: 3.5, duration: flightLen * 0.2, ease: io }, at(0.28)); // side-on for the descent to the pad
  tl.to(S, { orbit: 2.35, dist: 30, lift: 12, duration: flightLen * 0.18, ease: io }, at(0.48)); // the decision
  tl.to(S, { orbit: 3.4, dist: 15, lift: 5, duration: flightLen * 0.26, ease: io }, at(0.66)); // transit and landing

  // Rise to an overview of the whole recorded route
  const ov = B + (G - B) * 0.7;
  tl.to(S, { follow: 0, duration: ov - B, ease: io }, B);
  tl.to(S, { camU: key(3), duration: ov - B, ease: io }, B);
  tl.to(S, { fogNear: 400, fogFar: 1900, duration: ov - B, ease: io }, B);

  // The three exhibits: the camera arrives early in each section, holds while the exhibit plays, leaves late
  const chapters = [
    { s: G, e: K, k: 4, focus: 1 },
    { s: K, e: D, k: 5, focus: 2 },
    { s: D, e: C, k: 6, focus: 3 },
  ];
  let from = ov;
  for (const ch of chapters) {
    const len = ch.e - ch.s;
    const arrive = ch.s + len * 0.15;
    tl.to(S, { camU: key(ch.k), duration: arrive - from, ease: io }, from);
    tl.to(S, { focus: ch.focus, duration: arrive - from, ease: io }, from);
    from = ch.e - len * 0.2;
  }
  tl.to(S, { film: 0.8, fogNear: 650, fogFar: 3200, grid: 0.6, duration: G + (K - G) * 0.15 - ov, ease: io }, ov);

  const lenG = K - G;
  tl.fromTo(S, { gnssT: 0 }, { gnssT: 1, duration: lenG * 0.6, ease: 'none' }, G + lenG * 0.12);
  const lenK = D - K;
  tl.fromTo(S, { cadLift: 0 }, { cadLift: 1, duration: lenK * 0.35, ease: io }, K + lenK * 0.1);
  tl.fromTo(S, { cadSwap: 0 }, { cadSwap: 1, duration: lenK * 0.25, ease: io }, K + lenK * 0.5);
  const lenD = C - D;
  tl.fromTo(S, { depthRise: 0 }, { depthRise: 1, duration: lenD * 0.3, ease: io }, D - lenD * 0.05);
  tl.fromTo(S, { depthMix: 0 }, { depthMix: 1, duration: lenD * 0.3, ease: io }, D + lenD * 0.4);

  // Close: the whole studio from above, the model left of the closing panel
  tl.to(S, { camU: key(7), duration: 1 - from, ease: io }, from);
  tl.to(S, { focus: 0, duration: (1 - from) * 0.4, ease: io }, from);
  tl.to(S, { film: -1, fogNear: 900, fogFar: 3400, grid: 0.4, duration: 1 - from, ease: io }, from);
  tl.set(S, {}, 1);
}
