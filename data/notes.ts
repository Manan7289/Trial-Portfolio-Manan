/**
 * Engineering notes. Each one retells a recorded dronecore document; nothing here is written from memory.
 * `source` is the document in the private dronecore repository it is taken from.
 */
export type Note = {
  slug: string;
  date?: string; // only when the source document states it
  title: string;
  dek: string;
  body: string[];
  numbers?: { label: string; value: string }[];
  source: string;
  status: 'result' | 'miss' | 'in progress';
  related?: { href: string; label: string };
};

export const NOTES: Note[] = [
  {
    slug: 'the-simulator-that-flew-too-well',
    date: '2026-12-07',
    title: 'The simulator that flew too well',
    dek: 'Long-range navigation passed in simulation and missed on autopilot firmware. The simulation was the reason.',
    body: [
      'The downward camera measures how far the ground moved between frames. Before that shift becomes a velocity, the rotation the gyro saw has to be taken out. The first version took it out for a point at the image centre only. Off-centre pixels move further under rotation, and a tilted camera adds perspective, so a residual shift stayed in and read as velocity.',
      'dronecore’s own twin flies at a constant attitude in the long-range harness, so it never produced that residual. Under ArduCopter’s real attitude changes it did: the filter’s flow-scale state absorbed the error, walked to 0.15–0.2, and the position error grew past the filter’s own reported 3σ. A recorded SITL leg replayed offline reproduced the error exactly, and removing roll and pitch made it disappear.',
      'The fix takes the rotation out over the whole image. Over 5.3 km without map fixes the drift went from 1.38–1.55 % of distance to 0.92–1.18 %, with the truth inside 3σ throughout. The 1 km autopilot legs still missed, for other reasons, and are reported as misses.',
    ],
    numbers: [
      { label: 'Residual at 15°/s roll, centre-only', value: '0.44–0.46 m/s' },
      { label: '5.3 km drift, before', value: '1.38–1.55 %' },
      { label: '5.3 km drift, after', value: '0.92–1.18 %' },
    ],
    source: 'dronecore docs/research/44-gnss-denied-g7-second-attempt.md; results/g7/a73_long_nofixes.json, a83_long_nofixes.json',
    status: 'result',
    related: { href: '/work/gnss-denied-navigation#long-range', label: 'Drift over 5 km' },
  },
  {
    slug: 'a-stall-is-not-a-dark-camera',
    date: '2026-12-07',
    title: 'A two-second stall is not a dark camera',
    dek: 'When the companion computer fell behind, the integrity guard concluded the camera had gone dark, and the aircraft landed 305 m from home.',
    body: [
      'The guard judged vision by time: one second without a fused flow measurement meant the camera was lost. A companion that falls behind for two seconds skips frames for the same length of time, and the rule could not tell the two apart.',
      'In the control flight the first injected stall sent the guard to LOST at 175.8 s. The companion kept fusing flow afterwards with at most 4.9 m of error, but it had already stopped sending odometry; the autopilot reported an EKF failsafe, drifted to 31.6 m of error and landed where it was, 304.8 m from take-off.',
      'The change counts processed frames instead of time: skipped frames never fail vision, five processed failures in a row do. With a 2 s stall injected every minute, the 1 km west leg met its three limits in both trials, and the guard went DEGRADED at each stall and back to NOMINAL, never LOST. Both trials still raised a LAND request over home when the 3σ passed 20 m during the descent; the evidence matrix counts them as 0 of 2 for that reason, and the page says so.',
    ],
    numbers: [
      { label: 'Control: autopilot error at landing', value: '31.6 m' },
      { label: 'With the change: worst autopilot error', value: '11.9 / 12.6 m' },
      { label: 'Limit', value: '15 m' },
    ],
    source: 'dronecore docs/research/45-gnss-denied-g7-frame-stall.md; results/g7/sitl_nav_down_a93_west.json, sitl_nav_down_a94_control.json',
    status: 'result',
    related: { href: '/work/gnss-denied-navigation#integrity', label: 'The two flights, side by side' },
  },
  {
    slug: 'loop-closure-stays-off',
    title: 'Loop closure stays off by default',
    dek: 'It helped, but not by as much as the target set before the run, so it does not ship on.',
    body: [
      'Loop closure was added to the stereo-inertial estimator and scored on the EuRoC machine-hall and Vicon-room sequences. It lowered the absolute trajectory error by 8.5–17 %. The target written down before the run was 20 %.',
      'The project’s rule is that acceptance criteria are fixed before the code and misses are reported as misses, not tuned away. Loop closure stays behind a flag, the miss is in the project report, and the default estimator is the one the EuRoC numbers on this site describe.',
    ],
    numbers: [
      { label: 'ATE improvement', value: '8.5–17 %' },
      { label: 'Target set beforehand', value: '20 %' },
    ],
    source: 'dronecore docs/DRONECORE_PROJECT_REPORT.md (Phase 2, N-16)',
    status: 'miss',
  },
  {
    slug: 'giving-the-filter-a-wrong-map',
    date: '2026-12-07',
    title: 'Giving the filter a wrong map, on purpose',
    dek: 'In the twin, the filter was reading the world’s exact elevation model. Real elevation data is not exact.',
    body: [
      'Reading the long-range harness showed that the filter’s ground model and the simulated world’s ground were the same array. Any result over terrain was therefore optimistic in a way no flight could reproduce.',
      'The current phase gives the filter an elevation model with realistic error, with the acceptance criteria written before the code. Earlier results stay as recorded. There are no results from this phase on this site yet.',
    ],
    source: 'dronecore docs/research/49-elevation-error.md; docs/research/48-implementation-plan.md',
    status: 'in progress',
  },
];
