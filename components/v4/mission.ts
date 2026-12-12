/**
 * The one recorded mission the dronecore chapter flies: "pad blocked", ArduCopter 4.7.2 SITL, run 1, signed at 37c5c0f.
 * Everything here is read from the extracted record; nothing is drawn by hand. Positions are simulator truth in the
 * record's local ENU frame (x east, y north, z up, metres from the take-off point).
 *
 * World frame used by the 3D scene: x = east, y = up, z = -north.
 */
import { DRONECORE } from '@/data/facts';
import rec from '@/public/data/dronecore/mission-demo-5h-landing-blocked-ardupilot.json';
import type { Mission, V3 } from '@/lib/mission';

export const MISSION = rec as unknown as Mission;

const S = MISSION.samples;
const T_END = MISSION.metrics.duration_s;

/** ENU (east, north, up) to scene (x, y, z). */
export const toWorld = (p: V3): [number, number, number] => [p[0], p[2], -p[1]];

/** Truth samples with a position, as [t, x, y, z] in the scene frame. */
const TRUTH: [number, number, number, number][] = S.filter((s) => s[2]).map((s) => {
  const w = toWorld(s[2] as V3);
  return [s[0], w[0], w[1], w[2]];
});

/** Position at time t, linear between recorded samples (the record's own sample note says playback does this). */
export function posAt(t: number, out: [number, number, number] = [0, 0, 0]) {
  if (t <= TRUTH[0][0]) {
    out[0] = TRUTH[0][1];
    out[1] = TRUTH[0][2];
    out[2] = TRUTH[0][3];
    return out;
  }
  let i = 0;
  while (i < TRUTH.length - 2 && TRUTH[i + 1][0] < t) i++;
  const a = TRUTH[i];
  const b = TRUTH[Math.min(i + 1, TRUTH.length - 1)];
  const k = b[0] > a[0] ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) : 0;
  out[0] = a[1] + (b[1] - a[1]) * k;
  out[1] = a[2] + (b[2] - a[2]) * k;
  out[2] = a[3] + (b[3] - a[3]) * k;
  return out;
}

/** Resampled truth path for drawing, every DT seconds from the first truth sample to the end. */
export const DT = 0.25;
export const T_START = TRUTH[0][0];
export const T_END_REC = T_END;
export const PATH: number[] = [];
for (let t = T_START; t <= T_END + 1e-6; t += DT) PATH.push(...posAt(t));
export const PATH_COUNT = PATH.length / 3;

/** Events and places, all parsed from the record. */
const ev = (re: RegExp) => MISSION.events.find(([, s]) => re.test(s));
const recovery = MISSION.decisions.find((d) => d.kind === 'RECOVERY')!;
const firstLand = ev(/MISSION -> LAND \(landing at (\w)\)/)!;
export const PAD_FIRST = firstLand[1].match(/landing at (\w)\)/)![1];
export const PAD_NEXT = recovery.summary.split('DIVERT:')[1];
export const T_RECOVERY = recovery.t;
export const T_TAKEOFF = ev(/ARMING -> TAKEOFF/)![0];
export const T_FIRST_LAND = firstLand[0];
export const CRUISE_ALT = Number(ev(/^item 0: goto/)?.[1].match(/at (\d+) m/)?.[1] ?? 0);

/** Pad positions: the commanded hover point over the first pad and the scenario's diversion target. */
function lastDesBefore(t: number): V3 {
  let d: V3 | null = null;
  for (const s of S) if (s[0] <= t && s[4]) d = s[4] as V3;
  return d as V3;
}
const desB = lastDesBefore(T_RECOVERY);
const { eastM, northM } = DRONECORE.diversionPad;
export const PAD_POS: Record<string, [number, number, number]> = {
  H: [0, 0, 0],
  [PAD_FIRST]: [desB[0], 0, -desB[1]],
  [PAD_NEXT]: [eastM, 0, -northM],
};
export const HOVER_ALT = desB[2];
export const LANDING = MISSION.landing!;
export const ALT_AT_RECOVERY = posAt(T_RECOVERY)[1];
