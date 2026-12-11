/**
 * The single authoritative animation state for the immersive homepage.
 *
 * Plain numbers, mutated only by GSAP: one paused timeline whose progress follows native scroll through a damped
 * tween, plus a separate time-based intro tween on `build`. The 3D scene reads these values inside useFrame and
 * never writes them; React state is not involved per frame.
 *
 * Timeline positions are fractions of the page's scroll range, measured from the DOM sections at build time, so the
 * 3D stays aligned with the HTML at any viewport size. The timeline is rebuilt when the page resizes.
 *
 * Every chapter happens on the one site model. After the flight, its plateau becomes the stage: the terrain turns
 * into a contour map for the GNSS-denied leg, the camera rises to look straight down while the team's orthoimage
 * scans in over the plateau, the Depth Wizard tile scans in over that and rises into its height surface, and the
 * camera pulls back to the whole model.
 */
import { T_START, T_END_REC } from './mission';

export const INITIAL = {
  build: 0, // 0..1 intro: terraces stack up
  camU: 0, // 0..1 along the master camera curve; key k sits at k / (KEYS - 1)
  follow: 0, // 0..1 blend from the master curve to the follow camera
  orbit: 0.35, // radians round the aircraft, 0 = behind (south of) it
  dist: 9, // m, follow distance
  lift: 3, // m, follow height above the aircraft
  missionT: T_START, // s, recorded mission time shown
  ghost: 0, // 0..1 opacity of the whole recorded route as a faint line
  route: 1, // 0..1 the dronecore route, pads and aircraft (they clear the plateau for the next chapters)
  grid: 0, // 0..1 survey grid on the plateau
  map: 0, // 0..1 the terrain's material turns into a contour map
  fogNear: 900,
  fogFar: 2600,
  film: 1, // lens shift: 1 puts the subject right of the text, -1 left of it, 0 centred
  gnssT: 0, // 0..1 how much of the recorded GNSS-denied leg is drawn
  gnssOn: 0, // 0..1 the GNSS leg's visibility
  cadReveal: 0, // 0..1 the orthoimage scans in over the plateau
  cadStep: 0, // 0..2 roofs → land cover → parcels, each scanning over the last
  depthReveal: 0, // 0..1 the Depth Wizard tile scans in over the orthoimage
  depthRise: 0, // 0..1 the Depth Wizard relief rises from flat
  depthMix: 0, // 0..1 LiDAR truth → model prediction
  warm: 0, // 0..1 the key light lowers its colour temperature for the close
  focus: 0, // which chapter's labels show: 0 none, 1 GNSS, 2 CadastraAI, 3 Depth Wizard (fractional between)
};

export const STATE = { ...INITIAL };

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

/**
 * Reduced motion: scroll does not move the camera continuously. Each chapter shows one settled view, and the scene
 * changes in a single step when the next chapter's section arrives. `stops` lists [section start, settled progress].
 */
export type Stops = [number, number][];

/** Fills a paused GSAP timeline of total duration 1 with every scroll-driven change; returns the settled views. */
export function fill(tl: TL, m: Marks): Stops {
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
    { fogNear: 140, fogFar: 1100, duration: A * 0.8, ease: 'sine.in' },
    A * 0.2,
  );
  tl.fromTo(S, { grid: 0 }, { grid: 1, duration: A * 0.5, ease: 'none' }, A * 0.5);
  tl.fromTo(S, { ghost: 0 }, { ghost: 1, duration: A * 0.4, ease: 'none' }, A * 0.45);
  tl.fromTo(S, { follow: 0 }, { follow: 1, duration: A * 0.5 + flightLen * 0.06, ease: io }, A * 0.5);

  // The recorded flight, mission time proportional to scroll (no easing: scroll position is time)
  // the last tenth of the section holds on the landed aircraft before the camera rises
  tl.fromTo(S, { missionT: T_START }, { missionT: T_END_REC, duration: flightLen * 0.88, ease: 'none' }, A);

  // Follow camera choreography over the flight: wide enough that the terraces frame the aircraft
  tl.fromTo(
    S,
    { orbit: 0.35, dist: 16, lift: 4.5 },
    { orbit: 0.75, dist: 22, lift: 7, duration: flightLen * 0.28, ease: io },
    A,
  );
  tl.to(S, { orbit: 1.55, dist: 28, lift: 6, duration: flightLen * 0.2, ease: io }, at(0.28)); // side-on for the descent to the pad
  tl.to(S, { orbit: 2.35, dist: 40, lift: 18, duration: flightLen * 0.18, ease: io }, at(0.48)); // the decision
  tl.to(S, { orbit: 3.4, dist: 22, lift: 8, duration: flightLen * 0.26, ease: io }, at(0.66)); // transit and landing

  // Rise to an overview of the whole recorded route
  const ov = B + (G - B) * 0.7;
  tl.to(S, { follow: 0, duration: ov - B, ease: io }, B);
  tl.to(S, { camU: key(3), duration: ov - B, ease: io }, B);
  tl.to(S, { fogNear: 500, fogFar: 2200, duration: ov - B, ease: io }, B);

  // The three later chapters: the camera arrives early in each section, holds while it plays, leaves late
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
  tl.to(S, { film: 0.8, fogNear: 700, fogFar: 3200, duration: G + (K - G) * 0.15 - ov, ease: io }, ov);

  // GNSS-denied: the route clears, the terrain becomes a contour map, the recorded leg draws across the plateau
  const lenG = K - G;
  tl.to(S, { route: 0, grid: 0, duration: lenG * 0.12, ease: io }, G - lenG * 0.04);
  tl.fromTo(S, { map: 0 }, { map: 1, duration: lenG * 0.18, ease: io }, G);
  tl.fromTo(S, { gnssOn: 0 }, { gnssOn: 1, duration: lenG * 0.08, ease: 'none' }, G + lenG * 0.06);
  tl.fromTo(S, { gnssT: 0 }, { gnssT: 1, duration: lenG * 0.55, ease: 'none' }, G + lenG * 0.12);

  // CadastraAI: the camera turns to look straight down; the orthoimage scans in, then each result over the last
  const lenK = D - K;
  tl.to(S, { gnssOn: 0, duration: lenK * 0.1, ease: io }, K - lenG * 0.06);
  tl.fromTo(S, { cadReveal: 0 }, { cadReveal: 1, duration: lenK * 0.2, ease: 'power1.inOut' }, K + lenK * 0.04);
  tl.fromTo(S, { cadStep: 0 }, { cadStep: 1, duration: lenK * 0.16, ease: 'power1.inOut' }, K + lenK * 0.32);
  tl.to(S, { cadStep: 2, duration: lenK * 0.16, ease: 'power1.inOut' }, K + lenK * 0.56);

  // Depth Wizard: the satellite tile scans in over the orthoimage, the terrain returns to stone, the tile rises
  const lenD = C - D;
  tl.fromTo(S, { depthReveal: 0 }, { depthReveal: 1, duration: lenD * 0.2, ease: 'power1.inOut' }, D - lenK * 0.02);
  tl.to(S, { map: 0, duration: lenD * 0.25, ease: io }, D);
  tl.fromTo(S, { depthRise: 0 }, { depthRise: 1, duration: lenD * 0.25, ease: io }, D + lenD * 0.22);
  tl.fromTo(S, { depthMix: 0 }, { depthMix: 1, duration: lenD * 0.25, ease: io }, D + lenD * 0.5);

  // Close: the camera pulls back to the whole model, the relief left standing on its plateau; the light warms
  tl.to(S, { camU: key(7), duration: 1 - from, ease: io }, from);
  tl.to(S, { focus: 0, duration: (1 - from) * 0.4, ease: io }, from);
  tl.to(S, { film: -0.88, fogNear: 1300, fogFar: 4400, warm: 1, duration: 1 - from, ease: io }, from);
  tl.set(S, {}, 1);

  return [
    [0, 0],
    [A, ov], // the whole recorded route from above
    [G, G + lenG * 0.75],
    [K, K + lenK * 0.75],
    [D, D + lenD * 0.8],
    [C, 1],
  ];
}

/** Reduced motion: the settled view for a scroll position. A section counts once its top is `lead` from arriving. */
export function settled(stops: Stops, p: number, lead: number) {
  let v = 0;
  for (const [s, val] of stops) if (p + lead >= s) v = val;
  return v;
}
