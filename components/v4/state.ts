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
 * The camera is an orbit rig (rig.ts): target, azimuth, elevation and distance are tweened separately, so each
 * hand-over between chapters leads with a different part of the move:
 *   intro → dronecore   the base camera descends while an illustrative aircraft passes it; the camera picks the
 *                       aircraft up, chases it down onto the pad and becomes the recorded mission's follow camera
 *   dronecore → GNSS    a crane up from the landed aircraft to the whole route, then a swing round to the east while
 *                       rising, as the terrain turns into a contour map
 *   GNSS → CadastraAI   the view turns north-up while it climbs to vertical; the hills press flat into a printed map
 *                       and the orthoimage opens on it
 *   CadastraAI → Depth  the camera tips down out of the vertical and orbits as the map rises back into terrain and
 *                       the new tile rises into its heights
 *   Depth → close       a long pull-back with a swing round to the side opposite the hero; the light warms
 *
 * Data playback (mission time, the GNSS record's time) is linear in scroll and kept apart from camera moves: the
 * camera has arrived and holds still while a record plays.
 */
import { T_START, T_END_REC, posAt } from './mission';
import { RIG, deg, rigValues, type RigKey, type RigState } from './rig';
import { FLY, FLYBY } from './flyby';

export const INITIAL = {
  build: 0, // 0..1 intro: terraces stack up
  ...rigValues(RIG.hero), // the base camera: target rx ry rz, azimuth raz, elevation rel, log distance rld
  fly: 0, // 0..1 progress of the illustrative flyby (flyU maps it to arc length)
  flyLook: 0, // 0..1 the camera's target moves from the rig's onto the flyby aircraft
  flyPos: 0, // 0..1 the camera's position moves from the rig's to the chase position behind the aircraft
  follow: 0, // 0..1 blend to the recorded mission's follow camera
  orbit: 0.35, // radians round the aircraft, 0 = behind (south of) it
  dist: 16, // m, follow distance
  lift: 4.5, // m, follow height above the aircraft
  missionT: T_START, // s, recorded mission time shown
  ghost: 0, // 0..1 opacity of the whole recorded route as a faint line
  route: 1, // 0..1 the dronecore route, pads and aircraft (they clear the plateau for the next chapters)
  grid: 0, // 0..1 survey grid on the plateau
  map: 0, // 0..1 the terrain's material turns into a contour map
  flat: 0, // 0..1 the hills press flat into the plane of the plateau (the contours stay printed on it)
  fogNear: 900,
  fogFar: 2600,
  film: 1, // lens shift: 1 puts the subject right of the text, -1 left of it, 0 centred
  ov: 0, // 0..1 how much the view is the overview of the recorded route (its labels show)
  gnssOn: 0, // 0..1 the GNSS diagram's visibility
  gRoute: 0, // 0..1 the true route draws itself
  gT: 0, // 0..1 the record's time, for the error band and ring
  gS: 0, // 0..1 the record's time again, for the 3σ sweep
  cadReveal: 0, // 0..1 the orthoimage opens from the plateau's centre
  cadStep: 0, // 0..2 roofs → land cover → parcels, each revealed over the last
  depthReveal: 0, // 0..1 the Depth Wizard tile opens over the orthoimage
  depthRise: 0, // 0..1 the Depth Wizard relief rises from flat
  depthMix: 0, // 0..1 LiDAR truth → model prediction
  warm: 0, // 0..1 the key light lowers its colour temperature for the close
  focus: 0, // which chapter's labels show: 1 GNSS, 2 CadastraAI, 3 Depth Wizard (fractional between); 0 or 4 none
};

export const STATE = { ...INITIAL };

/** Section boundaries as fractions of total scroll, read from elements carrying data-chapter. */
export type Marks = {
  flight: number;
  flightEnd: number;
  gnss: number;
  cad: number;
  depth: number;
  close: number;
  closeIn: number; // the closing panel is well into the viewport: the pull-back has finished
};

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
  const inner = document.querySelector<HTMLElement>('.v4-close-inner');
  const closeIn = inner ? Math.min(1, (inner.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.45) / max) : 1;
  return { flight, flightEnd, gnss, cad: top('cadastraai'), depth: top('depth'), close: top('close'), closeIn };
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

/**
 * The follow camera's last pose, round the landed aircraft, as a rig key: the crane to the overview starts from it, so
 * the hand-back from the follow camera has nothing to blend. The follow camera uses the wide flight lens, so its
 * distance is divided by that lens's factor over the base lens (World.tsx: closeLens).
 */
const LANDED: RigKey = (() => {
  const p = posAt(T_END_REC);
  const lens = Math.tan(20 * deg) / Math.tan(11 * deg);
  return { t: [p[0], p[1] + 0.2, p[2]], az: 3.4, el: Math.atan2(8, 22), d: Math.hypot(22, 8) / lens };
})();

/** Uses fractions of the scroll range as timeline times, ending at the last camera key; returns the settled views. */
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
  /** Tween some parts of the rig towards a key, so each part of a move can have its own timing. */
  const rig = (k: RigKey, parts: (keyof RigState)[], pos: number, duration: number, ease = io) => {
    const v = rigValues(k);
    const to: Record<string, number | string> = { duration, ease };
    for (const p of parts) to[p] = v[p];
    tl.to(S, to, pos);
  };
  const TARGET: (keyof RigState)[] = ['rx', 'ry', 'rz'];

  // Intro → dronecore: the base camera descends from the whole model towards the take-off pad. The flyby's path was
  // built against exactly this move (flyby.ts), so the aircraft passes the camera where it was authored to.
  tl.fromTo(S, rigValues(RIG.hero), { ...rigValues(RIG.pad), duration: (FLY.rigTo - FLY.rigFrom) * A, ease: io }, FLY.rigFrom * A);
  tl.fromTo(S, { fly: 0 }, { fly: 1, duration: (FLY.to - FLY.from) * A, ease: 'none' }, FLY.from * A);
  // the camera locks on as the aircraft passes it, while the chase pose is still almost the camera's own (the
  // aircraft is a few metres ahead on its axis), then settles in behind it and chases it down
  tl.fromTo(S, { flyLook: 0 }, { flyLook: 1, duration: A * 0.03, ease: io }, A * (FLYBY.passS - 0.004));
  tl.fromTo(S, { flyPos: 0 }, { flyPos: 1, duration: A * 0.045, ease: io }, A * (FLYBY.passS + 0.002));
  // the hero's lens shift (the model beside the text) centres while the camera locks on to the aircraft
  tl.fromTo(S, { film: 1 }, { film: 0, duration: A * 0.4, ease: io }, A * 0.1);
  tl.fromTo(S, { fogNear: 900, fogFar: 2600 }, { fogNear: 140, fogFar: 1100, duration: A * 0.8, ease: 'sine.in' }, A * 0.2);
  tl.fromTo(S, { grid: 0 }, { grid: 1, duration: A * 0.5, ease: 'none' }, A * 0.5);
  tl.fromTo(S, { ghost: 0 }, { ghost: 1, duration: A * 0.4, ease: 'none' }, A * 0.45);
  // the chase camera ends on the follow camera's first pose, so this blend changes nothing it can see
  tl.fromTo(S, { follow: 0 }, { follow: 1, duration: A * (1 - FLY.to), ease: 'none' }, A * FLY.to);
  tl.to(S, { flyLook: 0, flyPos: 0, duration: flightLen * 0.01, ease: 'none' }, at(0.02));

  // The recorded flight, mission time proportional to scroll (no easing: scroll position is time)
  // the last tenth of the section holds on the landed aircraft before the camera rises
  tl.fromTo(S, { missionT: T_START }, { missionT: T_END_REC, duration: flightLen * 0.88, ease: 'none' }, A);

  // Follow camera choreography over the flight: wide enough that the terraces frame the aircraft
  tl.fromTo(S, { orbit: 0.35, dist: 16, lift: 4.5 }, { orbit: 0.75, dist: 22, lift: 7, duration: flightLen * 0.28, ease: io }, A);
  tl.to(S, { orbit: 1.55, dist: 28, lift: 6, duration: flightLen * 0.2, ease: io }, at(0.28)); // side-on for the descent to the pad
  tl.to(S, { orbit: 2.35, dist: 40, lift: 18, duration: flightLen * 0.18, ease: io }, at(0.48)); // the decision
  tl.to(S, { orbit: 3.4, dist: 22, lift: 8, duration: flightLen * 0.26, ease: io }, at(0.66)); // transit and landing

  // dronecore → overview: a crane off the landed aircraft. Height and distance lead, the swing round follows.
  const over = B + (G - B) * 0.7;
  const up = over - B;
  const l = rigValues(LANDED);
  const o = rigValues(RIG.overview);
  tl.to(S, { follow: 0, duration: up, ease: io }, B);
  tl.fromTo(S, { rx: l.rx, ry: l.ry, rz: l.rz }, { rx: o.rx, ry: o.ry, rz: o.rz, duration: up, ease: io }, B);
  tl.fromTo(S, { rel: l.rel, rld: l.rld }, { rel: o.rel, rld: o.rld, duration: up * 0.85, ease: io }, B);
  tl.fromTo(S, { raz: l.raz }, { raz: o.raz, duration: up, ease: 'power2.inOut' }, B);
  tl.to(S, { fogNear: 500, fogFar: 2200, duration: up, ease: io }, B);
  tl.fromTo(S, { ov: 0 }, { ov: 1, duration: up * 0.5, ease: io }, B + up * 0.5);

  // overview → GNSS
  const lenG = K - G;
  const gArrive = G + lenG * 0.08;
  const swing = gArrive - over;
  tl.to(S, { ov: 0, duration: swing * 0.35, ease: io }, over);
  // swing round to the east while rising: the leg turns to run across the screen as the map comes up, and the
  // camera has arrived before anything of the record is drawn (a low trailing view down the leg was tried and
  // dropped: its lanes overlap in perspective, and it needs a second move in the middle of the story)
  rig(RIG.gnss, ['raz'], over, swing * 0.75);
  rig(RIG.gnss, ['rel'], over + swing * 0.2, swing * 0.8);
  rig(RIG.gnss, ['rld'], over + swing * 0.1, swing * 0.9);
  rig(RIG.gnss, TARGET, over, swing);
  tl.to(S, { focus: 1, duration: swing, ease: io }, over);
  // the diagram sits between the text column and the chapter rail
  tl.to(S, { film: 0.66, fogNear: 700, fogFar: 3200, duration: swing, ease: io }, over);

  // GNSS-denied, in steps, with the camera still: the route clears, the terrain becomes a contour map, the true route
  // draws, then the error plays back in recorded time, then the 3σ sweeps over the same record, then the outcome.
  // The section is 3.8 viewports tall and its panel is pinned for the first 0.74 of it; every step happens there.
  tl.to(S, { route: 0, grid: 0, duration: lenG * 0.1, ease: io }, G - lenG * 0.04);
  tl.fromTo(S, { map: 0 }, { map: 1, duration: lenG * 0.14, ease: io }, G - lenG * 0.02);
  tl.fromTo(S, { gnssOn: 0 }, { gnssOn: 1, duration: lenG * 0.05, ease: 'none' }, G + lenG * 0.04);
  tl.fromTo(S, { gRoute: 0 }, { gRoute: 1, duration: lenG * 0.08, ease: 'none' }, G + lenG * 0.09);
  tl.fromTo(S, { gT: 0 }, { gT: 1, duration: lenG * 0.28, ease: 'none' }, G + lenG * 0.19);
  tl.fromTo(S, { gS: 0 }, { gS: 1, duration: lenG * 0.12, ease: 'none' }, G + lenG * 0.49);

  // GNSS → CadastraAI: the view turns north-up as it climbs to vertical; the hills press flat into a printed map
  const lenK = D - K;
  const g0 = K - lenG * 0.14;
  const toCad = K + lenK * 0.08 - g0;
  tl.to(S, { gnssOn: 0, duration: lenK * 0.08, ease: io }, g0);
  rig(RIG.cad, ['raz'], g0, toCad * 0.7);
  rig(RIG.cad, ['rel'], g0 + toCad * 0.2, toCad * 0.8);
  rig(RIG.cad, ['rld', ...TARGET], g0, toCad);
  tl.to(S, { focus: 2, duration: toCad, ease: io }, g0);
  tl.fromTo(S, { flat: 0 }, { flat: 1, duration: toCad * 0.8, ease: io }, g0 + toCad * 0.1);
  // the photograph opens on the map, then each result is revealed over the last (linear: a reveal, not a flourish);
  // the section's panel is pinned for its first two thirds
  tl.fromTo(S, { cadReveal: 0 }, { cadReveal: 1, duration: lenK * 0.14, ease: 'power1.inOut' }, K - lenK * 0.02);
  tl.fromTo(S, { cadStep: 0 }, { cadStep: 1, duration: lenK * 0.12, ease: 'none' }, K + lenK * 0.28);
  tl.to(S, { cadStep: 2, duration: lenK * 0.12, ease: 'none' }, K + lenK * 0.46);

  // CadastraAI → Depth Wizard: the camera tips down out of the vertical and orbits while the map rises back into
  // terrain; the new tile opens while the view is still flat, then rises into its heights
  const lenD = C - D;
  // the move starts as the CadastraAI panel unpins and lands before the heights rise, so the new tile is framed by the
  // time the Depth Wizard panel pins (on a phone it sits in the slot under the copy)
  const d0 = D - lenK * 0.26;
  const toDepth = D + lenD * 0.08 - d0;
  rig(RIG.depth, ['rel'], d0, toDepth * 0.85);
  rig(RIG.depth, ['raz'], d0 + toDepth * 0.1, toDepth * 0.9);
  rig(RIG.depth, ['rld', ...TARGET], d0, toDepth);
  tl.to(S, { focus: 3, duration: toDepth, ease: io }, d0);
  tl.fromTo(S, { depthReveal: 0 }, { depthReveal: 1, duration: lenK * 0.06 + lenD * 0.04, ease: 'power1.inOut' }, D - lenK * 0.06);
  tl.to(S, { flat: 0, map: 0, duration: lenD * 0.2, ease: io }, D + lenD * 0.02);
  tl.fromTo(S, { depthRise: 0 }, { depthRise: 1, duration: lenD * 0.2, ease: io }, D + lenD * 0.16);
  tl.fromTo(S, { depthMix: 0 }, { depthMix: 1, duration: lenD * 0.2, ease: io }, D + lenD * 0.42);

  // Depth Wizard → close: a long pull-back, swinging round to the side opposite the hero; the light warms. It ends
  // as the closing panel arrives, so About, the skills and Contact scroll past a still model. Labels fade forward
  // (focus 3 → 4), not back through the GNSS and CadastraAI framings.
  const from = C - lenD * 0.28;
  const out = Math.max(m.closeIn, from + 0.02) - from;
  rig(RIG.close, ['rld', ...TARGET], from, out);
  rig(RIG.close, ['raz'], from, out * 0.9);
  rig(RIG.close, ['rel'], from + out * 0.1, out * 0.9);
  tl.to(S, { focus: 4, duration: out * 0.4, ease: io }, from);
  tl.to(S, { film: -0.88, fogNear: 1300, fogFar: 4400, warm: 1, duration: out, ease: io }, from);
  // The closing text and helix scroll over a stationary model after the last camera key.

  return [
    [0, 0],
    [A, over], // the whole recorded route from above
    [G, G + lenG * 0.7], // the whole GNSS story, outcome included
    [K, K + lenK * 0.62],
    [D, D + lenD * 0.66],
    [C, 1],
  ];
}

/** Reduced motion: the settled view for a scroll position. A section counts once its top is `lead` from arriving. */
export function settled(stops: Stops, p: number, lead: number) {
  let v = 0;
  for (const [s, val] of stops) if (p + lead >= s) v = val;
  return v;
}
