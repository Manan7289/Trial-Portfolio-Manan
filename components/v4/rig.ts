/**
 * The camera rig: an orbit round a target. Every authored view is a key of target, azimuth, elevation and distance,
 * and the timeline tweens those four parts, each with its own timing, instead of moving the camera along one spline.
 * Interpolating an orbit gives arcs that read as camera moves (a crane, a swing round, a descent), and each
 * transition can lead with a different part: the GNSS map swings round as it rises, the CadastraAI view turns
 * north-up as it climbs, the Depth Wizard view descends as it orbits.
 *
 * Azimuth is measured from +z (south) towards +x (east): 0 puts the camera south of its target. Distance is tweened
 * as its logarithm, so a dolly from 1,300 m to 60 m covers each doubling in the same scroll.
 *
 * No imports: the flyby path is built from these keys at module load.
 */
export const deg = Math.PI / 180;

export type RigKey = { t: [number, number, number]; az: number; el: number; d: number };

/** Centre of the site model's plateau, the middle of the recorded flight area (terrain.ts re-exports it as CENTER). */
export const PLATEAU = { x: 18, z: -85 };
const CX = PLATEAU.x;
const CZ = PLATEAU.z;

export const RIG = {
  // the whole model from the south-east, as the page opens
  hero: { t: [CX - 10, -4, CZ], az: 42.6 * deg, el: 25 * deg, d: 1288 },
  // near the take-off pad; the recorded flight's follow camera takes over from here
  pad: { t: [0, 14, -24], az: 7.1 * deg, el: 10.5 * deg, d: 65.6 },
  // the whole recorded route after landing
  overview: { t: [CX + 2, 4, CZ - 12], az: 42.4 * deg, el: 37.9 * deg, d: 277 },
  // GNSS: the map read from the east, so the leg runs left (home) to right (turn) on a landscape screen
  gnss: { t: [CX - 1, 0, CZ], az: 90 * deg, el: 63 * deg, d: 600 },
  // CadastraAI: straight down, north up (a little off vertical keeps lookAt stable)
  cad: { t: [CX, 0, CZ], az: 0, el: 88.6 * deg, d: 318 },
  // Depth Wizard: a low three-quarter view of the relief
  depth: { t: [CX - 4, 3, CZ - 4], az: 52 * deg, el: 24.5 * deg, d: 215 },
  // the close: the whole model again, from the side opposite the hero
  close: { t: [CX + 20, -12, CZ - 10], az: -49.9 * deg, el: 27.6 * deg, d: 1765 },
} satisfies Record<string, RigKey>;

/** Rig values as the state holds them. */
export type RigState = { rx: number; ry: number; rz: number; raz: number; rel: number; rld: number };

export const rigValues = (k: RigKey): RigState => ({
  rx: k.t[0],
  ry: k.t[1],
  rz: k.t[2],
  raz: k.az,
  rel: k.el,
  rld: Math.log(k.d),
});

type Settable = { set(x: number, y: number, z: number): unknown };

/** Camera position and target for rig values. */
export function rigPose(s: RigState, pos: Settable, tgt: Settable) {
  const d = Math.exp(s.rld);
  const ce = Math.cos(s.rel);
  tgt.set(s.rx, s.ry, s.rz);
  pos.set(s.rx + d * ce * Math.sin(s.raz), s.ry + d * Math.sin(s.rel), s.rz + d * ce * Math.cos(s.raz));
}

/** Rig values part of the way from a to b, every part with the same fraction. */
export function rigLerp(a: RigKey, b: RigKey, f: number): RigState {
  const A = rigValues(a);
  const B = rigValues(b);
  const out = { ...A };
  for (const k of Object.keys(A) as (keyof RigState)[]) out[k] = A[k] + (B[k] - A[k]) * f;
  return out;
}

/** GSAP's sine.inOut, so a path can be built from the same curve the timeline uses. */
export const sineInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
