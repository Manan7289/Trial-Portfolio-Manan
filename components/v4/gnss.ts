/**
 * The GNSS-denied chapter's diagram, laid out from the record (doc 45, trial 1: `public/data/dronecore/gnss.json`,
 * from dronecore `results/g7/sitl_nav_down_a93_west.json`, ArduCopter 4.7.2 SITL, signed at ccbb035).
 *
 * What the record holds, every 5 s of the autopilot's clock after GNSS goes off (scripts/sitl/sitl_nav_down.py):
 *   t         s, autopilot time
 *   x         m, the simulator's true east position (the leg flies due west, so 0 → −499 → 0: distance from home)
 *   err_m     m, horizontal distance between the companion's position estimate and the truth
 *   sigma3_m  m, the filter's own horizontal 3σ
 *   map_fixes cumulative accepted map fixes
 * plus the guard's events (GNSS-off lock, the land request when the 3σ passed the 20 m margin, LOST at low height).
 *
 * The record keeps the estimate's distance from the truth, not its direction, and only the along-track position.
 * So the diagram is one-dimensional in space: the true route is a straight line, drawn as two lanes (out above,
 * back below) because out and back were flown on the same line; the estimate is drawn as what is known about it,
 * a band of the error's width round the truth, and a ring of that radius at the current sample. Every width is at
 * the same scale as the route. Nothing is smoothed: samples are joined by straight segments.
 */
import { PLATEAU as CENTER } from './rig';

export type Trial = {
  trace: number[][];
  guard: [number, string][];
  nav_err_max_m: number;
  sigma3_max_m: number;
  touchdown_from_start_m: number;
  map_fixes: number;
};

/** World units per metre. The whole hairpin (500 m, the turn and the home disc) spans about 200 units. */
export const G_K = 0.36;
/** Half the drawn gap between the two lanes, in metres (a display choice, stated on the page). */
export const G_LANE = 30;
const Y = 0.3;
/** Plateau centre. */
const PX = CENTER.x;
const PZ = CENTER.z;

export type Row = { t: number; a: number; err: number; s3: number; fixes: number };

export type GnssLayout = ReturnType<typeof layout>;

export function layout(trial: Trial) {
  const rows: Row[] = trial.trace.map((r) => ({ t: r[0], a: -r[1], err: r[2], s3: r[3], fixes: r[4] }));
  const n = rows.length;
  let iTurn = 0;
  for (let i = 1; i < n; i++) if (rows[i].a > rows[iTurn].a) iTurn = i;
  const far = rows[iTurn].a; // 499.3 m
  const k = G_K;
  // along-track runs north (−z) from home; the span's middle sits on the plateau's centre
  const spanLo = -trial.sigma3_max_m; // the home disc
  const spanHi = far + G_LANE; // the turn's arc
  const zHome = PZ + ((spanLo + spanHi) / 2) * k;
  const Z = (a: number) => zHome - a * k;
  const xOut = PX - G_LANE * k; // read from the east, −x is up the screen: the outbound lane is the upper one
  const xBack = PX + G_LANE * k;
  const laneX = (i: number) => (i <= iTurn ? xOut : xBack);

  const guardT = (re: RegExp) => trial.guard.find(([, s]) => re.test(s))?.[0] ?? null;
  const tOff = guardT(/^LOCKED/) ?? rows[0].t; // GNSS off: the guard locks on the pad's map
  const tRequest = guardT(/^LAND_REQUEST/);
  const requestText = trial.guard.find(([, s]) => s.startsWith('LAND_REQUEST'))?.[1] ?? '';
  const margin = Number(requestText.match(/past ([\d.]+) m/)?.[1] ?? NaN);

  // the worst error in the 5 s trace, and the stretch with no new map fix round it
  let iWorst = 0;
  for (let i = 1; i < n; i++) if (rows[i].err > rows[iWorst].err) iWorst = i;
  let g0 = iWorst;
  while (g0 > 0 && rows[g0 - 1].fixes === rows[iWorst].fixes) g0--;
  let g1 = iWorst;
  while (g1 < n - 1 && rows[g1 + 1].fixes === rows[iWorst].fixes) g1++;
  // the first sample after the gap with a new fix, and its error
  const iResume = Math.min(n - 1, g1 + 1);
  // when the aircraft is back over home (within 5 m) for the final hover
  let iHome = n - 1;
  for (let i = iTurn; i < n; i++)
    if (rows[i].a < 5) {
      iHome = i;
      break;
    }

  // map-fix ticks: each sample whose cumulative count went up
  const fixRows: number[] = [];
  for (let i = 1; i < n; i++) if (rows[i].fixes > rows[i - 1].fixes) fixRows.push(i);

  return {
    rows,
    n,
    iTurn,
    iWorst,
    iResume,
    iHome,
    gap: { outFrom: rows[g0].a, backTo: rows[Math.min(n - 1, g1)].a, iFrom: g0, iTo: g1 },
    far,
    k,
    y: Y,
    zHome,
    xOut,
    xBack,
    Z,
    laneX,
    fixRows,
    tOff,
    tRequest,
    margin,
    t0: rows[0].t,
    t1: rows[n - 1].t,
    worstRecord: trial.nav_err_max_m,
    sigmaMax: trial.sigma3_max_m,
    touchdown: trial.touchdown_from_start_m,
  };
}

/** Fractional sample index at a playback fraction (time-linear, so scroll position is recorded time). */
export function indexAtFraction(L: GnssLayout, f: number) {
  const t = L.t0 + (L.t1 - L.t0) * Math.min(1, Math.max(0, f));
  const r = L.rows;
  if (t <= r[0].t) return 0;
  for (let i = 0; i < L.n - 1; i++) {
    if (t <= r[i + 1].t) return i + (t - r[i].t) / (r[i + 1].t - r[i].t);
  }
  return L.n - 1;
}

/** Playback fraction at which recorded time t is reached. */
export const fractionAtTime = (L: GnssLayout, t: number) => (t - L.t0) / (L.t1 - L.t0);

/** The diagram's labels in World's label layer, and where each sits relative to its point (CSS: .v4-label[data-place]). */
export const GNSS_LABELS = {
  gH: 'left',
  gTurn: 'center',
  gd100: 'center',
  gd200: 'center',
  gd300: 'center',
  gd400: 'center',
  gWorst: 'below',
  gFix: 'center',
  gLand: 'below',
} as const;
export type GnssLabelId = keyof typeof GNSS_LABELS;
/** Each label's text, and a shorter form for narrow screens (where the chapter's steps carry the full sentence). */
export type GnssLabelText = Record<GnssLabelId, readonly [string, string]>;

/** Every number the chapter's text quotes, read from the layout (so from the record), and the label text. */
export function gnssText(L: GnssLayout) {
  const worst = L.rows[L.iWorst];
  const resume = L.rows[L.iResume];
  const after = L.rows[Math.min(L.n - 1, L.iResume + 1)];
  // the stretch between the samples where the fix count last rose before the worst error and first rose after it
  const gapS = Math.round((resume.t - L.rows[L.gap.iFrom].t) / 10) * 10;
  const request = L.tRequest === null ? null : Math.round(L.tRequest - L.tOff);
  const far = Math.round(L.far);
  const labels: GnssLabelText = {
    gH: ['Home · GNSS off', 'Home'],
    gTurn: [`Turn, ${far} m out`, `Turn, ${far} m`],
    gd100: ['100 m', '100'],
    gd200: ['200 m', '200'],
    gd300: ['300 m', '300'],
    gd400: ['400 m', '400 m'],
    gWorst: [`Largest error ${worst.err.toFixed(1)} m, after about ${gapS} s with no map fix`, `Largest error ${worst.err.toFixed(1)} m`],
    gFix: [`Map fixes return: error ${resume.err.toFixed(1)} → ${after.err.toFixed(1)} m`, ''],
    gLand: request === null ? ['', ''] : [`T+${request} s: 3σ passes ${L.margin} m; the guard asks to land`, `T+${request} s: land request`],
  };
  return {
    labels,
    far: Math.round(L.far),
    worst: worst.err.toFixed(1),
    gapS,
    request,
    margin: L.margin,
    sigmaMax: L.sigmaMax.toFixed(1),
    touchdown: L.touchdown.toFixed(1),
    worstRecord: L.worstRecord.toFixed(2),
  };
}
