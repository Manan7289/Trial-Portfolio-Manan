/** Types and helpers for the SITL mission records extracted by scripts/extract/extract_dronecore.py. */

export type V3 = [number, number, number];

/** [t, modeIndex, pos(sim truth), est, des, sigma, conf, gnss_ok, failed, recovery] */
export type Sample = [number, number, V3 | null, V3 | null, V3 | null, number | null, string | null, boolean | null, string[] | null, string | null];

export type Mission = {
  id: string;
  demo: string;
  title: string;
  autopilot: 'ArduCopter' | 'PX4';
  firmware: string;
  run: number;
  expected: string[];
  pass: boolean;
  why: string;
  provenance: { source: string; tier: string; commit: string; signed_utc: string };
  frame: string;
  sample_note: string;
  metrics: {
    duration_s: number;
    outcome: string;
    recovery: string | null;
    landed_at: string | null;
    landing_error_m: number | null;
    est_err_rms_m: number | null;
    min_obstacle_clearance_m: number | null;
    collisions: number;
    replans: number;
    decisions: number;
    fault_responses: { fault: string; injected_t: number; decided_t: number; response_s: number; trigger: string; action: string }[];
    sensor_failures: string[];
    nav_tick_ms_p99: number;
  };
  landing: { site: string; error_m: number; limit_m: number } | null;
  modes: string[];
  samples: Sample[];
  events: [number, string][];
  decisions: { t: number; kind: string; summary: string }[];
  health: { t: number; sensor: string; status: string; detail: string }[];
  preflight: { check: string; ok: boolean; detail: string }[];
  autopilot_modes: [number, string][];
};

export const MISSIONS: { demo: string; title: string; kind: 'nominal' | 'fault' }[] = [
  { demo: 'demo-1-complete-flight', title: 'Complete flight', kind: 'nominal' },
  { demo: 'demo-2-urban-3d', title: 'Unmapped obstacles', kind: 'nominal' },
  { demo: 'demo-4-wildlife', title: 'Moving objects', kind: 'nominal' },
  { demo: 'demo-5h-landing-blocked', title: 'Pad blocked', kind: 'fault' },
  { demo: 'demo-5c-compass', title: 'Compass fails', kind: 'fault' },
  { demo: 'demo-5e-lidar-failure', title: 'Rangefinder fails', kind: 'fault' },
  { demo: 'demo-5b-comms-loss', title: 'Link lost', kind: 'fault' },
];

export function missionUrl(demo: string, ap: 'ardupilot' | 'px4') {
  return `/data/dronecore/mission-${demo}-${ap}.json`;
}

/** Position used for drawing: simulator truth where recorded, otherwise the estimate (preflight has no truth). */
export function drawPos(s: Sample): V3 | null {
  return s[2] ?? s[3];
}

/** Index i such that samples[i].t <= t < samples[i+1].t (clamped). Binary search. */
export function indexAt(samples: Sample[], t: number) {
  let lo = 0;
  let hi = samples.length - 1;
  if (t <= samples[0][0]) return 0;
  if (t >= samples[hi][0]) return hi - 1 < 0 ? 0 : hi - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid][0] <= t) lo = mid;
    else hi = mid;
  }
  return lo;
}

export function lerp3(a: V3, b: V3, k: number): V3 {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export const fmtOutcome = (o: string) =>
  ({
    MISSION_COMPLETE: 'Mission complete',
    MISSION_COMPLETE_DIVERTED: 'Complete, diverted to another pad',
    ABORTED_SAFE_LANDING: 'Aborted, landed safely',
    REFUSED_PREFLIGHT: 'Refused at preflight',
  })[o] ?? o.replaceAll('_', ' ').toLowerCase();
