/**
 * The illustrative flyby that leads the camera from the hero into the dronecore chapter. Choreography only: it is
 * not recorded data, and the page labels it so. The recorded SITL mission starts after it lands.
 *
 * The aircraft comes from behind the camera, passes just beside it and flies ahead and down onto the take-off pad;
 * the camera picks it up, chases it over the terraces and ends exactly where the recorded mission's follow camera
 * begins, so the hand-over has no cut.
 *
 * - Path: centripetal Catmull-Rom through authored points, sampled by arc length (getPointAt), so speed along it is
 *   set only by the profile below, not by how the points happen to be spaced.
 * - Pose: heading from the path's horizontal tangent, unwrapped and smoothed; bank from the rate of turn at a
 *   notional cruise speed, limited to 24°; a little nose-down pitch while it cruises, levelling and flaring at the pad.
 * - Everything is precomputed into tables indexed by arc length, so scrubbing backwards gives the same pose; the
 *   attitude between two samples is a quaternion slerp (flyAttitude).
 */
import * as THREE from 'three';
import { RIG, rigLerp, rigPose, sineInOut } from './rig';
import { CENTER, SIZE, rawHeight, terrace } from './terrain';

/** Scroll fractions of the hero section (0 = page top, 1 = dronecore section at the viewport top). */
export const FLY = {
  rigFrom: 0.04, // the base camera starts its descent
  rigTo: 0.92,
  from: 0.12, // the aircraft enters (behind the camera)
  to: 0.985, // and touches down on the take-off pad
  pass: 0.17, // first guess at the moment it passes the camera (build() settles the real one: FLYBY.passS)
};

/** Arc-length progress for flyby progress f in 0..1: fast past the camera, then a long ease into the landing. */
export const flyU = (f: number) => (f <= 0 ? 0 : f >= 1 ? 1 : 1 - Math.pow(1 - f, 2.15));

const N = 720;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Terrain height under a point, or -∞ outside the block. */
export function groundAt(x: number, z: number) {
  if (Math.abs(x - CENTER.x) > SIZE / 2 || Math.abs(z - CENTER.z) > SIZE / 2) return -Infinity;
  return terrace(rawHeight(x, z)).y;
}

function cameraAt(s: number) {
  const q = sineInOut(Math.min(1, Math.max(0, (s - FLY.rigFrom) / (FLY.rigTo - FLY.rigFrom))));
  const st = rigLerp(RIG.hero, RIG.pad, q);
  const p = V(0, 0, 0);
  const t = V(0, 0, 0);
  rigPose(st, p, t);
  return { p, t };
}

function points(cam: { p: THREE.Vector3; t: THREE.Vector3 }) {
  const f = cam.t.clone().sub(cam.p).normalize();
  const r = V(0, 1, 0).cross(f).normalize().negate(); // camera right
  const u = r.clone().cross(f).normalize(); // camera up
  const at = (fw: number, rt: number, up: number) =>
    cam.p.clone().addScaledVector(f, fw).addScaledVector(r, rt).addScaledVector(u, up);
  // The hero's lens shift moves the frame's subject about a fifth of the width right, so "centre of the picture" is
  // a little left of the camera's axis here.
  return [
    at(-46, 7, 3), // behind the camera, over its right shoulder, out of view
    at(-12, 4.5, 0.6),
    at(16, -1.6, -0.8), // just past the camera: it enters from the right and crosses into the picture
    at(120, -2, -18), // ahead and diving towards the model
    V(300, 118, 268),
    V(150, 62, 150), // over the south-east terraces, banking
    V(62, 38, 78),
    V(14, 15, 30), // turning onto a northbound final approach
    V(1.2, 4.2, 6.5),
    V(0, 1.1, 0.8), // flare over the pad
    V(0, 0.09, 0), // touchdown at the take-off point, where the recorded mission begins
  ];
}

export type FlyTables = {
  curve: THREE.CatmullRomCurve3;
  length: number;
  pos: Float32Array; // xyz per sample
  yaw: Float32Array;
  pitch: Float32Array;
  roll: Float32Array;
  chase: Float32Array; // orbit angle of the chase camera round the aircraft (follow-camera convention)
  passU: number; // arc-length progress at the pass
  passS: number; // hero-section fraction at the pass: the chase camera takes over here
};

function build(): FlyTables {
  // the pass point depends on where the camera is when the aircraft reaches it, and that depends on the pass
  // point's own arc length: a few fixed-point steps settle it
  let s = FLY.pass;
  let curve = new THREE.CatmullRomCurve3(points(cameraAt(s)), false, 'centripetal');
  let passU = 0;
  for (let i = 0; i < 4; i++) {
    const L = curve.getLength();
    const lengths = curve.getLengths(400);
    const pts = curve.points;
    // arc length of the third control point (just past the camera)
    let best = 0;
    let bestD = Infinity;
    for (let k = 0; k <= 400; k++) {
      const d = curve.getPoint(k / 400).distanceTo(pts[2]);
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    passU = lengths[best] / L;
    // invert flyU, then flyby progress back to the hero-section fraction
    const f = 1 - Math.pow(1 - passU, 1 / 2.15);
    s = FLY.from + f * (FLY.to - FLY.from);
    curve = new THREE.CatmullRomCurve3(points(cameraAt(s)), false, 'centripetal');
  }
  const length = curve.getLength();

  const pos = new Float32Array((N + 1) * 3);
  const head = new Float64Array(N + 1);
  const tan = V(0, 0, 0);
  let last = 0;
  for (let i = 0; i <= N; i++) {
    const p = curve.getPointAt(i / N);
    pos.set([p.x, p.y, p.z], i * 3);
    curve.getTangentAt(i / N, tan);
    const h = Math.hypot(tan.x, tan.z);
    if (h > 0.25) last = Math.atan2(-tan.x, -tan.z); // hold the heading once it is mostly vertical (the flare)
    head[i] = last;
  }
  // the final hover holds north, the recorded mission's first heading
  for (let i = 1; i <= N; i++) {
    while (head[i] - head[i - 1] > Math.PI) head[i] -= Math.PI * 2;
    while (head[i] - head[i - 1] < -Math.PI) head[i] += Math.PI * 2;
  }
  const smooth = (src: Float64Array, metres: number) => {
    const w = Math.max(1, Math.round((metres / length) * N));
    const out = new Float64Array(N + 1);
    for (let i = 0; i <= N; i++) {
      let sum = 0;
      let c = 0;
      for (let d = -w; d <= w; d++) {
        const j = Math.min(N, Math.max(0, i + d));
        const k = 1 - Math.abs(d) / (w + 1); // triangular window
        sum += src[j] * k;
        c += k;
      }
      out[i] = sum / c;
    }
    return out;
  };
  const yawS = smooth(head, 14);
  // settle the last metres on north (the nearest whole turn of it, so it never spins) so the follow camera's first
  // frame matches
  const north = (a: number) => Math.round(a / (Math.PI * 2)) * Math.PI * 2;
  const endFix = yawS[N] - north(yawS[N]);
  const ds = length / N;
  const yaw = new Float32Array(N + 1);
  const pitch = new Float32Array(N + 1);
  const roll = new Float32Array(N + 1);
  const chaseRaw = smooth(head, 60);
  const chase = new Float32Array(N + 1);
  const V_CRUISE = 13; // m/s, notional, for the bank angle only
  for (let i = 0; i <= N; i++) {
    const rem = (N - i) * ds; // metres to touchdown
    const end = Math.min(1, Math.max(0, 1 - rem / 22));
    const e = end * end * (3 - 2 * end);
    yaw[i] = yawS[i] - endFix * e; // north at touchdown
    const a = Math.max(0, i - 3);
    const b = Math.min(N, i + 3);
    const rate = (yawS[b] - yawS[a]) / ((b - a) * ds); // rad per metre
    const cruise = Math.min(1, rem / 45);
    roll[i] = Math.max(-0.42, Math.min(0.42, Math.atan((V_CRUISE * V_CRUISE * rate) / 9.81))) * cruise;
    // nose up over the last few metres, level again at touchdown to match the recorded mission's first pose
    const flare = Math.max(0, 1 - Math.abs(rem - 4) / 4);
    pitch[i] = -0.15 * cruise + 0.07 * flare;
    // chase camera: behind the aircraft and 0.35 rad round, the follow camera's own convention at touchdown
    chase[i] = chaseRaw[i] - (chaseRaw[N] - north(chaseRaw[N])) * e + 0.35;
  }
  return { curve, length, pos, yaw, pitch, roll, chase, passU, passS: s };
}

export const FLYBY = build();

/** Interpolated table value at arc-length progress u. */
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const ea = new THREE.Euler(0, 0, 0, 'YXZ');

/** The aircraft's attitude at arc-length progress u: a slerp between the two neighbouring table samples. */
export function flyAttitude(u: number, out: THREE.Quaternion) {
  const x = Math.min(N, Math.max(0, u * N));
  const i = Math.min(N - 1, Math.floor(x));
  qa.setFromEuler(ea.set(FLYBY.pitch[i], FLYBY.yaw[i], FLYBY.roll[i], 'YXZ'));
  qb.setFromEuler(ea.set(FLYBY.pitch[i + 1], FLYBY.yaw[i + 1], FLYBY.roll[i + 1], 'YXZ'));
  return out.slerpQuaternions(qa, qb, x - i);
}

export function sample(arr: Float32Array, u: number, stride = 1, k = 0) {
  const x = Math.min(N, Math.max(0, u * N));
  const i = Math.min(N - 1, Math.floor(x));
  const t = x - i;
  return arr[i * stride + k] * (1 - t) + arr[(i + 1) * stride + k] * t;
}

export function flyPosition(u: number, out: THREE.Vector3) {
  const T = FLYBY;
  return out.set(sample(T.pos, u, 3, 0), sample(T.pos, u, 3, 1), sample(T.pos, u, 3, 2));
}

/** Lowest clearance over the terrain along the flight before the last 6 m (development check). */
export function flybyClearance() {
  const T = FLYBY;
  let min = Infinity;
  let at = 0;
  for (let i = 0; i <= N; i++) {
    if ((N - i) * (T.length / N) < 6) break;
    const g = groundAt(T.pos[i * 3], T.pos[i * 3 + 2]);
    const c = T.pos[i * 3 + 1] - g;
    if (c < min) {
      min = c;
      at = i / N;
    }
  }
  return { min, at, length: T.length, passU: T.passU };
}
