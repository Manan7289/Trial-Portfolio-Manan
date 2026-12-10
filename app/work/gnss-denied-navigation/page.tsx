import type { Metadata } from 'next';
import gnss from '@/public/data/dronecore/gnss.json';
import CaseShell, { Chapter, Figure, Note, P } from '@/components/case/CaseShell';
import GnssLegChart, { type LegTrial } from '@/components/viz/GnssLegChart';
import IntegritySpark from '@/components/viz/IntegritySpark';
import { EUROC } from '@/data/facts';
import { scale } from '@/lib/charts';

export const metadata: Metadata = {
  title: 'Navigation without GNSS',
  description:
    'Research case study: dronecore’s GNSS-denied navigator. A stereo-inertial error-state Kalman filter with an integrity guard, 0.05–0.15 m trajectory error on EuRoC, and long-range navigation with downward flow and map fixes, tested in simulation and ArduCopter SITL. Not yet flown.',
  alternates: { canonical: '/work/gnss-denied-navigation' },
};

const CHAPTERS = [
  { id: 'approach', title: 'Approach' },
  { id: 'recorded', title: 'Recorded data' },
  { id: 'conditions', title: 'Twelve conditions' },
  { id: 'long-range', title: 'Drift over 5 km' },
  { id: 'sitl-leg', title: 'A 1 km leg on firmware' },
  { id: 'limits', title: 'Limits and misses' },
];

type Raw = {
  conditions: { row: string; passed: number; n: number; pass: boolean; provenance: { source: string; commit: string } }[];
  long_range: { label: string; provenance: { source: string; commit: string }; rows: { seed: number; distance_m: number; final_err_m: number; final_err_pct: number; inside_3sigma_2d: number }[] }[];
  sitl_leg_doc45: { provenance: { source: string; commit: string }; trials: RawTrial[] };
  sitl_leg_control: { provenance: { source: string; commit: string }; trials: RawTrial[] };
};
type RawTrial = {
  trace_fields: string[];
  trace: (number | null)[][];
  guard: [number, string][];
  land_request: string;
  nav_err_max_m: number;
  sigma3_max_m: number;
  touchdown_from_start_m: number;
  flown_m: number;
};
const G = gnss as unknown as Raw;

function toTrial(t: RawTrial, label: string, note: string): LegTrial {
  return {
    label,
    note,
    fields: t.trace_fields,
    trace: t.trace,
    guard: t.guard,
    landReq: t.land_request,
    errMax: t.nav_err_max_m,
    sigmaMax: t.sigma3_max_m,
    touchdown: t.touchdown_from_start_m,
  };
}

function DriftChart() {
  const W = 640;
  const rowH = 30;
  const groups = G.long_range;
  const H = 40 + groups.length * (groups[0].rows.length * rowH + 34);
  const x = scale(0, 2.2, 150, W - 16);
  const offsets = groups.map((_, i) => 28 + i * (groups[0].rows.length * rowH + 34));
  return (
    <div className="overflow-x-auto" role="region" aria-label="Drift chart, scrolls sideways" tabIndex={0}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto min-w-[34rem] sm:min-w-0" role="img" aria-label="Final position error as a percentage of the 5.3 km distance, per seed, before and after the full-image de-rotation fix. The limit is 2 percent.">
        {[0, 0.5, 1, 1.5, 2].map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={18} y2={H - 14} stroke={v === 2 ? 'var(--color-ink)' : 'var(--color-rule-soft)'} strokeDasharray={v === 2 ? '3 3' : undefined} />
            <text x={x(v)} y={H - 2} textAnchor="middle" fontSize={11} className="chart-t" fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
              {v === 2 ? '2 % limit' : `${v} %`}
            </text>
          </g>
        ))}
        {groups.map((gr, gi) => {
          const y0 = offsets[gi];
          const after = gi === groups.length - 1;
          return (
            <g key={gr.label}>
              <text x={0} y={y0 + 4} fontSize={12} className="chart-t" fill="var(--color-ink)" fontFamily="var(--font-sans)" fontWeight={500}>
                {after ? 'After: whole-image de-rotation' : 'Before: centre-only de-rotation'}
              </text>
              {gr.rows.map((r, i) => {
                const cy = y0 + 22 + i * rowH;
                return (
                  <g key={r.seed}>
                    <text x={0} y={cy + 4} fontSize={11} className="chart-t" fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
                      seed {r.seed}
                    </text>
                    <line x1={x(0)} x2={x(r.final_err_pct)} y1={cy} y2={cy} stroke={after ? 'var(--color-ink)' : 'var(--color-rule)'} strokeWidth={after ? 2 : 1.5} />
                    <circle cx={x(r.final_err_pct)} cy={cy} r={4.5} fill={after ? 'var(--color-accent)' : 'var(--color-paper)'} stroke={after ? 'var(--color-accent)' : 'var(--color-ink-2)'} strokeWidth={1.5} />
                    <text x={x(r.final_err_pct) + 10} y={cy + 4} fontSize={11} className="chart-t" fill="var(--color-ink)" fontFamily="var(--font-mono)">
                      {r.final_err_pct.toFixed(2)} % · {r.final_err_m.toFixed(1)} m
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function ConditionsMatrix() {
  const rows = [...G.conditions].sort((a, b) => a.passed / a.n - b.passed / b.n);
  return (
    <ul className="divide-y divide-rule-soft border-y border-rule-soft">
      {rows.map((r) => (
        <li key={r.row} className="grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(0,15rem)_1fr_auto] items-center gap-x-4 gap-y-1 py-2.5">
          <span className="t-small">{r.row}</span>
          <span className="order-3 sm:order-none col-span-2 sm:col-span-1 flex gap-[3px]" aria-hidden>
            {Array.from({ length: r.n }, (_, i) => (
              <span key={i} className={`h-3 flex-1 max-w-6 ${i < r.passed ? 'bg-ink' : 'bg-accent/25 border border-accent'}`} />
            ))}
          </span>
          <span className={`t-data text-right ${r.pass ? '' : 'text-accent'}`}>
            {r.passed}/{r.n}
            <span className="sr-only">{r.pass ? ' met' : ' missed'}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function GnssPage() {
  const legs: LegTrial[] = [
    toTrial(
      G.sitl_leg_doc45.trials[0],
      'Trial 1, with the fix',
      'Four frame stalls of up to 2.4 s were injected; the guard went DEGRADED at each and came back. Error stayed inside 3σ the whole leg. The LAND request came because 3σ passed the 20 m margin near home.',
    ),
    toTrial(G.sitl_leg_doc45.trials[1], 'Trial 2, with the fix', 'Same leg, another seed. Error stayed inside 3σ; touchdown 0.01 m from take-off.'),
    toTrial(
      G.sitl_leg_control.trials[0],
      'Control, without the fix',
      'Before the fix, the guard read a two-second stall as the camera going dark, declared LOST at 175.8 s and the aircraft landed where it was, 304.8 m from home.',
    ),
  ];
  const conds = G.conditions;
  const met = conds.filter((c) => c.pass).length;

  return (
    <CaseShell
      slug="gnss-denied-navigation"
      kicker="Research · part of dronecore · Nov 2026 – present"
      title="Navigation without GNSS"
      dek="dronecore’s onboard navigator for when satellite positioning is jammed, spoofed or simply absent: a stereo-inertial error-state Kalman filter with an integrity guard, extended to long range with downward optical flow and map matching."
      facts={[
        { k: 'Role', v: 'Designed and built' },
        { k: 'Evidence', v: 'Recorded data, simulation, SITL; not flown' },
        { k: 'EuRoC trajectory error', v: <span className="num">0.05–0.15 m</span> },
        { k: 'Conditions met', v: <span className="num">{met} of {conds.length}</span> },
      ]}
      media={
        <figure data-reveal="draw" className="chart-lg">
          <IntegritySpark />
          <figcaption className="mt-2 t-small text-ink-2">
            Position error (orange) against the filter’s own 3σ (green), 1 km leg with GNSS off, ArduCopter SITL.
          </figcaption>
        </figure>
      }
      summary={[
        <>On three recorded EuRoC sequences, trajectory error is <span className="num font-medium">{EUROC[2].ate_rmse_m.toFixed(3)}–{EUROC[1].ate_rmse_m.toFixed(3)} m</span> RMS, with the front end at 15–17 ms a frame.</>,
        <>In simulation it met <span className="num font-medium">{met} of {conds.length}</span> GNSS-denied conditions. Cold start over hills and water in wind passed none of their ten trials.</>,
        <>A simulator flaw made long range look better than it was. After the fix, drift over 5.3 km without map fixes fell from <span className="num font-medium">1.38–1.55 %</span> to <span className="num font-medium">0.92–1.18 %</span>.</>,
        <>On ArduCopter SITL, a 1 km leg met its three limits in 2 of 2 trials. The evidence matrix still counts 0/2, because the script fails any LAND request over home.</>,
      ]}
      chapters={CHAPTERS}
    >
      <Chapter id="approach" n={1} title="Approach">
        <P>
          Satellite positioning can be jammed, spoofed, or simply out of reach. Without it a drone has to work out where it is from its
          own sensors, and every such estimate drifts. The hard part is knowing how far it has drifted, and acting on that before it
          matters.
        </P>
        <ol
          data-reveal="flow"
          className="flow my-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-7"
          style={{ ['--flow-on' as string]: 'var(--color-ink)', ['--flow-dim' as string]: 'var(--color-ink-2)' }}
          aria-label="How the navigator works, in four steps"
        >
          {[
            { k: 'Measure', v: 'The IMU always; a stereo pair near the ground; a downward camera, map fixes and a rangefinder at height.' },
            { k: 'Estimate', v: 'An error-state Kalman filter carries position, velocity and attitude, and its own uncertainty.' },
            { k: 'Grade', v: 'An integrity guard rates the estimate NOMINAL, DEGRADED or LOST.' },
            { k: 'Act', v: 'The mission layer acts on that grade: carry on, or ask to land once the uncertainty passes its margin.' },
          ].map((st, i) => (
            <li key={st.k} className="relative pt-5" style={{ ['--i' as string]: i }}>
              <span aria-hidden className="flow-tick absolute left-0 top-0 h-px w-full bg-rule" />
              <span aria-hidden className="flow-dot absolute left-0 -top-[3px] size-[7px] rounded-full bg-accent" />
              <p className="font-display text-[1.3rem] leading-none">{st.k}</p>
              <p className="t-small text-ink-2 mt-2.5">{st.v}</p>
            </li>
          ))}
        </ol>
        <P>
          The filter is an error-state Kalman filter: it propagates position, velocity and attitude from the IMU and corrects them with
          whatever the cameras can measure. Close to the ground, a stereo pair tracks features. At height, a downward camera measures how
          far the ground moved between frames, and occasional map fixes match the camera image against a reference map. A rangefinder
          ties height to an elevation model.
        </P>
        <P>
          The filter also reports its own uncertainty, and an integrity guard decides whether to trust it: NOMINAL, DEGRADED or LOST.
          That grade, not the position alone, is what the mission layer acts on. A navigator that is wrong and knows it is usable; one
          that is wrong and confident is not.
        </P>
      </Chapter>

      <Chapter id="recorded" n={2} title="Recorded data">
        <P>
          EuRoC MAV is a public dataset of a real drone’s stereo images and IMU with motion-capture ground truth. Error is the RMS
          trajectory error after a rigid alignment; the limit set before the runs was 0.35 m.
        </P>
        <p id="gnss-denied-navigation-table-1" className="t-small text-ink-2 pb-2">All three passed the 0.35 m limit. Times per frame on a laptop.</p>
        <div className="overflow-x-auto" role="region" aria-labelledby="gnss-denied-navigation-table-1" tabIndex={0}>
          <table aria-labelledby="gnss-denied-navigation-table-1" className="w-full min-w-[36rem] t-small border-collapse">
            <thead>
              <tr className="border-b border-ink/70 text-left">
                <th scope="col" className="py-2 pr-3 font-medium">Sequence</th>
                <th scope="col" className="py-2 pr-3 font-medium text-right">Length</th>
                <th scope="col" className="py-2 pr-3 font-medium text-right">ATE RMSE</th>
                <th scope="col" className="py-2 pr-3 font-medium text-right">ATE max</th>
                <th scope="col" className="py-2 pr-3 font-medium text-right">Front end</th>
                <th scope="col" className="py-2 font-medium text-right">Estimator</th>
              </tr>
            </thead>
            <tbody>
              {EUROC.map((r) => (
                <tr key={r.seq} className="border-b border-rule-soft t-data">
                  <td className="py-2 pr-3">{r.seq}</td>
                  <td className="py-2 pr-3 text-right">{r.length_m} m</td>
                  <td className="py-2 pr-3 text-right text-ink">{r.ate_rmse_m.toFixed(3)} m</td>
                  <td className="py-2 pr-3 text-right">{r.ate_max_m.toFixed(3)} m</td>
                  <td className="py-2 pr-3 text-right">{r.frontend_ms} ms</td>
                  <td className="py-2 text-right">{r.estimator_ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note label="Loop closure">
          Recognising a place already visited and correcting the drift helped, by 8.5–17 %, against a 20 % target set before the run.
          It missed, so it ships switched off.
        </Note>
      </Chapter>

      <Chapter id="conditions" n={3} title="Twelve conditions">
        <P>
          Each condition was flown ten times in dronecore’s twin with GNSS denied, each against an acceptance written before the code.
          A condition counts only if all ten pass.
        </P>
        <Figure n="3.1" caption={`Seeded trials passed, out of ten, per condition; misses first. A condition counts as met only when all ten pass: ${met} of ${conds.length} are.`} source={`dronecore results/g7/a72_*.json, commit ${conds[0].provenance.commit}; tier: simulation`}>
          <ConditionsMatrix />
        </Figure>
        <P>
          Cold start fails because the range update uses the terrain slope at a position that is still wrong. Over water, the flow is
          fused over ground that does not hold still, and drag error is treated as random noise. Both are planned work, with the fix
          defined before the code.
        </P>
      </Chapter>

      <Chapter id="long-range" n={4} title="Drift over 5 km">
        <P>
          The downward camera’s shift has to have the rotation the gyro saw taken out before it becomes a velocity. The first version
          did that for the image centre only. dronecore’s twin flew at a constant attitude in this harness, so it never showed the
          residual; ArduCopter’s real attitude changes did. Taking the rotation out over the whole image fixed it.
        </P>
        <Figure n="4.1" caption="Final error over 5.3 km with no map fixes, three seeds each. The truth stayed inside the filter’s 3σ throughout after the fix." source={`${G.long_range[0].provenance.source} → ${G.long_range[1].provenance.source}; tier: simulation`}>
          <DriftChart />
        </Figure>
      </Chapter>

      <Chapter id="sitl-leg" n={5} title="A 1 km leg on firmware">
        <P>
          The leg flies 500 m out and back at 100 m and 5 m/s on ArduCopter 4.7.2 SITL with GNSS off, using images rendered from the
          map at the true pose. Its limits: error under 15 m, the truth inside 3σ, and the aircraft home. The companion computer was made
          to stall four times, as a real one would.
        </P>
        <Figure n="5.1" caption="Navigation error against the filter’s own 3σ, with the integrity guard’s level below. Choose a run." source={`${G.sitl_leg_doc45.provenance.source}, ${G.sitl_leg_control.provenance.source}; tier: SITL`}>
          <GnssLegChart trials={legs} />
        </Figure>
        <Note label="Why the record says 0/2">
          Both trials met all three limits. The campaign script also fails a run that asks to land before reaching home, and both did,
          because 3σ grew past the 20 m margin over ground with no map fixes. The evidence matrix reports the script’s verdict, so it
          reads 0/2. Deciding whether that request is correct is part of the open landing work.
        </Note>
      </Chapter>

      <Chapter id="limits" n={6} title="Limits and misses">
        <ul className="space-y-3 max-w-[44rem]">
          {[
            'Nothing here has run on a real aircraft’s cameras and IMU. EuRoC is recorded real data; everything else is simulation or SITL.',
            'Images in SITL are rendered from the same map the matcher uses, and the filter reads the world’s exact elevation model, so terrain results are optimistic. Doc 49 gives the filter a realistically wrong elevation model to measure how much.',
            'Three conditions are not met: cold start over hills and water in wind passed 0 of 10 trials each, and low textured altitude passed 9 of 10 (a condition needs all 10).',
            'The worst map fix in testing was 43.8 m off; the gate and its votes need work.',
            'Ground near the end of a route that cannot be matched makes landing the weak point.',
          ].map((l) => (
            <li key={l} className="flex gap-3">
              <span aria-hidden className="text-accent">—</span>
              <span>{l}</span>
            </li>
          ))}
        </ul>
      </Chapter>
    </CaseShell>
  );
}
