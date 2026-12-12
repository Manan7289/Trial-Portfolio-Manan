/**
 * Every number the site publishes, with where it comes from.
 * Mirrors docs/PROJECT_FACTS.md; change both together. Values are copied from the source documents,
 * never computed here. Tiers: model (dronecore's simulation twin), dataset (recorded real data),
 * sitl (autopilot firmware in software-in-the-loop). Nothing has hitl, bench or flight evidence.
 */

export type Tier = 'model' | 'dataset' | 'sitl' | 'hitl' | 'bench' | 'flight';

export const TIERS: { id: Tier; name: string; note: string }[] = [
  { id: 'model', name: 'Simulation', note: 'dronecore’s 6-DOF twin and scenario simulator' },
  { id: 'dataset', name: 'Recorded data', note: 'real sensor data replayed (EuRoC MAV)' },
  { id: 'sitl', name: 'SITL', note: 'ArduCopter 4.7.2 and PX4 1.16 firmware, dronecore in the loop over MAVLink' },
  { id: 'hitl', name: 'HITL', note: 'hardware in the loop' },
  { id: 'bench', name: 'Bench', note: 'real autopilot, propellers off' },
  { id: 'flight', name: 'Flight', note: 'a real aircraft' },
];

/** dronecore/docs/EVIDENCE_MATRIX.md (generated from signed records) and results/FINAL_DEMONSTRATION.md (dfa8495, 2026-12-03). */
export const EVIDENCE: { name: string; cells: Partial<Record<Tier, string>>; note?: string }[] = [
  { name: 'Demonstrations, judged against their required outcome', cells: { model: '42/42', sitl: '48/48' } },
  { name: 'Safety cases: link cut, process kill, freeze, hang, mode change, glitch, supervisor', cells: { sitl: '17/17' } },
  { name: 'Precision landing on the pad', cells: { sitl: '27/30' }, note: 'ArduCopter 20/20, PX4 SIH 7/10' },
  { name: 'Committed stop: obstacle revealed inside braking distance', cells: { model: '24/24', sitl: '16/30' }, note: 'PX4 SIH brakes later than its parameters report; ArduCopter cannot stop short of reveals under about 7.2 m' },
  { name: 'Navigation runs, including GNSS-denied stress runs', cells: { model: '160/221', dataset: '6/6', sitl: '81/107' } },
];

export const DRONECORE = {
  tests: { passed: 2803, display: '2,800+', commit: '42c9d91', measured: '2026-12-09', source: 'dronecore docs/research/48-implementation-plan.md (checks at 42c9d91, default branch)' },
  sitlDemos: { value: '48/48', detail: '8 demonstrations × 2 autopilots × 3 runs', commit: '37c5c0f', signed: '2026-12-03' },
  safetyCases: { value: '17/17', source: 'results/sitl_safety.md' },
  trackingRms: { value: '0.40 m RMS', detail: 'setpoint following at 3 m/s in SITL', source: 'dronecore README' },
  firmware: 'ArduCopter 4.7.2 SITL and PX4 1.16 SIH',
  // dronecore/src/dronecore/scenario/demos/demo-5h-landing-blocked.yaml, world.pads.C
  diversionPad: { eastM: 40, northM: 170 },
  flights: 0,
};

/** results/nav_euroc.md at 717abe9. Tier: dataset. ATE RMSE after a rigid alignment. */
export const EUROC = [
  { seq: 'MH_01_easy', length_m: 80.5, ate_rmse_m: 0.145, ate_max_m: 0.374, frontend_ms: 15.1, estimator_ms: 5.7 },
  { seq: 'MH_02_easy', length_m: 73.4, ate_rmse_m: 0.154, ate_max_m: 0.641, frontend_ms: 15.9, estimator_ms: 5.7 },
  { seq: 'V1_01_easy', length_m: 58.6, ate_rmse_m: 0.053, ate_max_m: 0.098, frontend_ms: 17.3, estimator_ms: 5.6 },
];

/** dronecore/docs/GNSS_DENIED_COVERAGE.md and results/g7/*.json. Tier: model. */
export const GNSS = {
  conditionsMet: '9 of 12',
  drift43: '1.38–1.55 %',
  drift44: '0.92–1.18 %',
  legDoc45: 'met its three limits in 2 of 2 trials (ArduCopter SITL, doc 45)',
  /**
   * The homepage GNSS chapter draws trial 1 of doc 45. Its figures are computed from public/data/dronecore/gnss.json
   * by components/v4/gnss.ts; these are the values that file gives, for the data test to hold them to. Tier: sitl.
   */
  homepageTrial: { mapFixes: 108, marginM: 20, landRequestS: 307, touchdownM: 6.5, sigma3MaxM: 28.5 },
};

/** cadstrai README and results/summary.md. */
export const CADASTRA = {
  roofIoU: { before: 0.52, after: 0.81, on: 'hand-labelled Indian roof crops, held out', model: 'Mask R-CNN roof model, fine-tuned on Indian roofs (team model)' },
  landcoverMIoU: { value: 0.67, on: 'OpenEarthMap validation', model: 'SegFormer-B2' },
  parcelF: { before: 0.49, after: 0.61, model: 'U-Net ResNet34 parcel boundaries' },
  inria: { e1: 0.7395, e3: 0.7853, e1tta: 0.7477, e4: 0.789, e5tta: 0.7952, tiles: 25 },
  uavid: { e1: 0.6344, e3: 0.7004, e1tta: 0.6425, e4: 0.7022, frames: 150 },
};

/** depth-wizard README and docs/RESULTS.md. GAMUS test split, 2,861 tiles, above-ground height in metres. */
export const DEPTH = {
  headline: { run: 'v3a_base', rmse: 3.76, mae: 1.68, corr: 0.864 },
  baselines: [
    { name: 'Predict 0 m everywhere', rmse: 8.62, mae: 4.43, corr: null },
    { name: 'Per-tile mean height (oracle: knows each tile’s true mean)', rmse: 6.24, mae: 4.08, corr: null },
    { name: 'Zero-shot Depth Anything V2 with a global scale fit', rmse: 7.29, mae: 4.79, corr: 0.276 },
  ],
  holdoutDC: { rmse: 6.87, mae: 4.13, corr: 0.759, tiles: 361 },
  lidar3dep: { ours: 14.53, glo30: 17.7, fabdem: 21.45, sites: 8 },
};
