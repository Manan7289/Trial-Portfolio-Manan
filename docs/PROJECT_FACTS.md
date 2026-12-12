# Project facts

Every number the site publishes, where it comes from, and what it does not mean. `data/facts.ts` holds the same
values for the code; change both together. Values are copied from the source documents, never recomputed on the site.

Evidence tiers used everywhere: **model** (dronecore's simulation twin), **dataset** (recorded real sensor data),
**sitl** (real autopilot firmware in software-in-the-loop). Nothing has HITL, bench or flight evidence, and the site
must never imply otherwise. `scripts/tests/data.test.mjs` fails if any extracted record claims a higher tier.

Last checked: 2026-12-10.

## Credit

| Project | Credit on the site | Basis |
|---|---|---|
| dronecore | Designed and built; personal project | Manan, 2026-12-10: all commits are his (two GitHub identities, `Manan Garg` and `Manan7289`) |
| GNSS-denied navigation | Designed and built; part of dronecore | Same repository |
| CadastraAI | Built the workbench frontend, worked on backend integration with two teammates, ran the study that improved the segmentation models; Team ELAVI | Manan, 2026-12-10 |
| CadastraAI course study | With Panav Gupta, who tested the demo, checked the report's numbers and prepared the presentation | `D:\cadstrai\report\details.json` |
| Depth Wizard | Built with one teammate; both worked across the whole pipeline | Manan, 2026-12-10 |

The roof model and the parcel model in CadastraAI are teammates' work and are labelled that way.

## dronecore

| Fact | Value | Source |
|---|---|---|
| Automated tests | 2,803 passed, 18 skipped, 4 xfailed, 0 failed (shown as "2,800+") | `docs/research/48-implementation-plan.md`, checks at `42c9d91` (2026-12-09), on the default branch `feat/stage0-baseline` |
| SITL demonstrations | 48/48 (8 demonstrations × 2 autopilots × 3 runs) | `results/sitl_autonomy`, signed records at `37c5c0f`, 2026-12-03 |
| Simulation demonstrations | 42/42 | `docs/EVIDENCE_MATRIX.md` |
| Safety cases in SITL | 17/17 | `results/sitl_safety.md` |
| Precision landing, SITL | 27/30 (ArduCopter 20/20, PX4 SIH 7/10) | `docs/EVIDENCE_MATRIX.md` |
| Committed stop | model 24/24, SITL 16/30 | same |
| Navigation runs | model 160/221, dataset 6/6, SITL 81/107 | same |
| Setpoint tracking | 0.40 m RMS at 3 m/s, SITL | dronecore README |
| Firmware | ArduCopter 4.7.2 SITL, PX4 1.16 SIH | mission records |
| Onboard loop CPU | fast loop median 6.5–6.9 % of one laptop core (bound 10 %); 95th percentile 9.4–14.4 %, above 10 % in two of three runs; not timed on a companion computer | doc 48, P4.3 re-measured at `42c9d91` |
| Blocked-pad demo, pad C centre | 40 m east, 170 m north of take-off | `src/dronecore/scenario/demos/demo-5h-landing-blocked.yaml`, `world.pads.C` |
| Real flights | 0 | — |

Superseded figures, kept here so they are not reintroduced: 1,782 tests (v5 profile, 2026-11-21); 2,612 tests
(`results/baseline_p0.md`, 2026-12-07); "about 22 % of a core" (first P4.3 run).

Mission viewer data: `public/data/dronecore/mission-*.json`, 16 files, extracted by `scripts/extract/extract_dronecore.py`.
Positions are recorded; velocity in the readout is derived from position and labelled so.

## GNSS-denied navigation

| Fact | Value | Source |
|---|---|---|
| EuRoC ATE RMSE | MH_01 0.145 m, MH_02 0.154 m, V1_01 0.053 m (limit 0.35 m) | `results/nav_euroc.md` at `717abe9`; tier dataset |
| Conditions met | 9 of 12 (cold start, water in wind and low altitude missed) | `docs/GNSS_DENIED_COVERAGE.md`; tier model |
| Drift over 5.3 km without map fixes | 1.38–1.55 % before the de-rotation fix, 0.92–1.18 % after | `results/g7/a73_long_nofixes.json`, `a83_long_nofixes.json`; tier model |
| 1 km leg on ArduCopter SITL | met its three limits in 2 of 2 trials; worst navigation error 9.06 m | doc 45, `gnss.json`; tier sitl |
| Same leg in the evidence matrix | 0/2, because the script fails any LAND request over home | doc 45 |
| Homepage GNSS chapter, trial 1 of doc 45 | 500 m out and back at 100 m, 5 m/s; 108 accepted map fixes; largest error in the 5 s trace 8.9 m (9.06 m in the full record); error inside the filter's 3σ on every row before the land request; 3σ passed the guard's 20 m margin at T+307 s from the GNSS-off lock, land request; touchdown 6.5 m from the start; 3σ peak 28.5 m | `public/data/dronecore/gnss.json` (`sitl_leg_doc45.trials[0]`: `map_fixes`, `nav_err_max_m`, `inside_3sigma_before_land_request`, `sigma3_max_m`, `land_request`, guard events `LOCKED` 56.9 s and `LAND_REQUEST` 363.5 s, `touchdown_from_start_m`), read at build time by `components/v4/gnss.ts`; tier sitl |

The 11.9 m and 12.6 m figures in doc 45 are autopilot position error, not navigation error. The site uses navigation
error (`err_m`) throughout.

## Homepage skills (helix in the closing section)

`data/skills.ts`: 23 skills taken from the SKILLS section of the résumé, each shown with the project that demonstrates
it and one evidence line restating the résumé's project text or a fact above (48/48 SITL, EuRoC 0.053–0.154 m, 0.40 m
RMS, Inria 0.748 → 0.795, MAE 1.68 m, 2,800+ tests, 108 map fixes). Résumé skills no project here shows (C++,
TypeScript, JavaScript, GeoTIFF, Git, GitHub Actions, FastAPI) are listed under the helix as résumé-only. No skill is
added that the résumé does not list. Flask and GeoJSON credit the CadastraAI team as in the credit table.

## CadastraAI

| Fact | Value | Source |
|---|---|---|
| Inria building IoU, 25 held-out tiles | E1 hackathon U-Net 0.7395 (0.7477 with TTA) → E4 SegFormer-B2 0.789 (with TTA) | `D:\cadstrai\results\summary.md` |
| Inria building IoU, best model of the study | E5 SegFormer-B2 + edge head 0.7892, 0.7952 with TTA + tuned threshold; same-protocol E1 0.7477 (homepage shows 0.748 → 0.795) | `D:\cadstrai\results\summary.md` (Aiml_project, `ml/`, Manan's commits) |
| UAVid mIoU, 150 test frames, 8 classes | E1 0.6344 (0.6425 with TTA) → E4 0.7022 | same |
| E6 (2.5× parameters) | did not beat E5; same 10,000 training steps | same |
| Roof IoU on hand-labelled Indian crops | 0.52 → 0.81 (team's Mask R-CNN roof model) | cadstrai README |
| SIH 2026, problem 26012 | Rank 1 in the college round | Manan |

Segmentation images are crops of the report's figures; error maps are computed from the real masks. Neither test set
is Indian, and the site says so.

## Depth Wizard

| Fact | Value | Source |
|---|---|---|
| GAMUS test split, 2,861 tiles | MAE 1.68 m, RMSE 3.76 m, r 0.864 (run `v3a_base`) | `docs/RESULTS.md` |
| Baselines | predict 0 m: MAE 4.43 / RMSE 8.62; per-tile mean (oracle): 4.08 / 6.24; Depth Anything V2 zero-shot with scale fit: 4.79 / 7.29 | same |
| Washington DC holdout, 361 tiles | MAE 4.13 m, RMSE 6.87 m, r 0.759 | same |
| 3DEP LiDAR, 8 sites, NAIP input | RMSE 14.53 m against GLO-30 17.7 m and FABDEM 21.45 m | same |
| Interactive tiles | from run `v4_gamus_only` (test MAE 1.79 m) | `public/data/vision-manifest.json` |

The earlier "1.41 m MAE against a 4.43 m baseline" mixed a Philadelphia-only result with a whole-test-set baseline. It
was corrected in the current résumé PDF, which reports 1.68 m against the 4.43 m zero baseline.
