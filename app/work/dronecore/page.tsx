import fs from 'node:fs';
import compassSeed from '@/public/data/dronecore/mission-demo-5c-compass-ardupilot.json';
import path from 'node:path';
import type { Metadata } from 'next';
import Image from 'next/image';
import CaseShell, { Chapter, Figure, Note, P } from '@/components/case/CaseShell';
import MissionViewer from '@/components/viz/MissionViewer';
import TwinGallery from '@/components/viz/TwinGallery';
import ArchitectureDiagram from '@/components/viz/ArchitectureDiagram';
import EvidenceMatrix from '@/components/viz/EvidenceMatrix';
import { DRONECORE } from '@/data/facts';
import { EMAIL } from '@/data/site';

export const metadata: Metadata = {
  title: 'dronecore: onboard autonomy for multirotors',
  description:
    'Case study: onboard navigation, health monitoring, mission decisions and recovery for multirotors, run against unmodified ArduCopter and PX4 firmware in software-in-the-loop. 48/48 SITL demonstrations, 17/17 safety cases. Not yet flown.',
  alternates: { canonical: '/work/dronecore' },
};

const CHAPTERS = [
  { id: 'problem', title: 'The problem' },
  { id: 'architecture', title: 'Architecture' },
  { id: 'missions', title: 'Recorded missions' },
  { id: 'failures', title: 'Failure and recovery' },
  { id: 'evidence', title: 'Evidence' },
  { id: 'found', title: 'Found in SITL' },
  { id: 'limits', title: 'Limits' },
  { id: 'next', title: 'What comes next' },
];

type M = {
  title: string;
  autopilot: string;
  metrics: {
    outcome: string;
    recovery: string | null;
    landed_at: string | null;
    landing_error_m: number;
    fault_responses: { fault: string; injected_t: number; decided_t: number; response_s: number; trigger: string; action: string }[];
  };
  decisions: { t: number; kind: string; summary: string }[];
  preflight: { check: string; ok: boolean; detail: string }[] | null;
  provenance: { commit: string };
};

function load(name: string): M {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/data/dronecore', `mission-${name}.json`), 'utf8'));
}

const FAULT_DEMOS = ['demo-5c-compass', 'demo-5e-lidar-failure', 'demo-5b-comms-loss', 'demo-5h-landing-blocked'];
const AUTOPILOTS = [
  ['ardupilot', 'ArduCopter'],
  ['px4', 'PX4'],
] as const;

const GALLERY = [
  { label: 'Unmapped obstacles', src: '/dronecore/demo-2-urban.png', alt: 'Simulated quadrotor routing over a mapped power line between round buildings', cap: 'Unmapped obstacles: a crane missing from the map is found by the lidar model and routed around.' },
  { label: 'Mountain and wind', src: '/dronecore/demo-3-mountain.png', alt: 'Mountain flight with estimated and true wind vectors drawn in the viewer', cap: 'Mountain and weather: wind estimated on board; the recovery is chosen by the ground speed still achievable.' },
  { label: 'Birds', src: '/dronecore/demo-4-wildlife.png', alt: 'Quadrotor making an evasive manoeuvre away from a tracked bird', cap: 'Moving objects: birds are tracked with a constant-velocity prediction and evaded.' },
  { label: 'Blocked pad', src: '/dronecore/demo-5h-landing.png', alt: 'Van parked on a landing pad while the aircraft holds above it', cap: 'Blocked landing: a van is on the pad; the aircraft holds, assesses, then diverts to another pad.' },
];

const FOUND = [
  {
    title: 'A compass fault that never reached PX4',
    body: 'PX4 instance 3 answers as MAVLink system 4. The fault injector sent demo-5c’s compass failure to system 1, so the fault never happened and the run said nothing useful. Fixed by addressing the autopilot’s own system id.',
    source: 'results/sih_lane.md',
  },
  {
    title: 'A motor monitor that tripped on its own warm-up',
    body: 'Before the fix, 10 of 16 PX4 demonstrations passed. Four failed with propulsion FAILED at the end of the take-off climb; a traced flight showed the monitor tripping on its single seeded sample. After the warm-up fix the lane passed.',
    source: 'results/sih_lane.md, before-fix runs at 3b86567',
  },
  {
    title: 'An estimator reset could make the setpoint jump',
    body: 'When the autopilot resets its estimator or moves its origin, local coordinates shift under a plan. Plans are now kept geodetically, and a frame guard turns a reset into a committed stop until the route is re-planned. Tested in unit tests and in the ArduCopter GNSS-glitch safety case.',
    source: 'docs/HAZARD_LOG.md, UCA-1.2 and BE-12',
  },
];

const LIMITS = [
  'Nothing has flown on a real aircraft. There are no hardware-in-the-loop or bench results yet.',
  'The obstacle lidar and object camera are behavioural models: no real point clouds, no real drivers.',
  'Airframe parameters are estimates, not identified from flight logs.',
  'GNSS-denied navigation has run on recorded data, SITL and rendered images, never on a real aircraft’s cameras and IMU.',
  'In the twin, the navigation filter reads the world’s exact elevation model, so terrain results are optimistic until doc 49 is measured.',
  'Python throughout. The fast onboard loop’s median is 6.5–6.9 % of one laptop core against a 10 % bound, but its 95th percentile went over 10 % in two of three runs, and it has not been timed on a companion computer.',
];

const NEXT = [
  'Give the filter a realistically wrong elevation model and re-measure (doc 49, in progress).',
  'Fix the open GNSS-denied misses: cold start over hills, water in wind, bad map fixes.',
  'Bring the onboard loop’s worst case under 10 % of a core, then time it on a Raspberry Pi 5.',
  'Bench test on a real Pixhawk with propellers off, using the staged field programme already in the code.',
  'Tethered hop, then short line flights, each gated by a signed record of the stage before.',
];

export default function DronecorePage() {
  const faults = FAULT_DEMOS.flatMap((d) =>
    AUTOPILOTS.map(([ap, apName]) => {
      const m = load(`${d}-${ap}`);
      return { demo: m.title, apName, m: m.metrics };
    }),
  );
  const rec = load('demo-5c-compass-ardupilot');
  const refusal = load('demo-0-preflight-refusal-ardupilot');

  return (
    <CaseShell
      slug="dronecore"
      kicker="Flagship · personal project · Jun 2026 – present"
      title="dronecore"
      dek="Onboard autonomy for multirotors. It estimates where the aircraft is and how far to trust that, watches its sensors, motors, battery and the wind, and chooses whether to continue, return, divert or land, with a written record of why."
      facts={[
        { k: 'Role', v: 'Designed and built' },
        { k: 'Evidence', v: 'Simulation and SITL; not flown' },
        { k: 'Firmware', v: 'ArduCopter 4.7.2, PX4 1.16' },
        { k: 'Interfaces', v: 'MAVLink v2, GUIDED and OFFBOARD' },
      ]}
      summary={[
        <>A decision layer for drones that has to act before anyone can help: when position, a sensor, the battery or the weather can no longer be trusted, it picks HOLD, divert, RTL or LAND and records why.</>,
        <>It runs against unmodified ArduCopter and PX4 firmware over MAVLink. <span className="num font-medium">{DRONECORE.sitlDemos.value}</span> SITL demonstrations and <span className="num font-medium">{DRONECORE.safetyCases.value}</span> safety cases passed; <span className="num font-medium">{DRONECORE.tests.display}</span> automated tests.</>,
        <>A separate supervisor process trusts nothing the core computes and can only ask the autopilot for HOLD, RTL or LAND.</>,
        <>It has not flown. Every result below says which tier it comes from, and the misses are listed with the passes.</>,
      ]}
      chapters={CHAPTERS}
      media={
        <figure>
          <Image
            src="/dronecore/demo-3-mountain-decision.webp"
            alt="dronecore’s simulation viewer over a mountain: a recovery record reads WIND_LIMIT: RTL, 83 m away at 4.4 m/s over the ground, needs 1754 of 4620 mAh"
            width={600}
            height={420}
            priority
            sizes="(min-width: 1024px) 38vw, 100vw"
            className="w-full h-auto border border-rule"
          />
          <figcaption className="mt-2 t-small text-ink-2">
            Wind estimated on board at 10.2 m/s (true 9.2) passes the 10 m/s limit; it returns because the pad is still reachable. The
            twin, not SITL.
          </figcaption>
        </figure>
      }
    >
      <Chapter id="problem" n={1} title="The problem">
        <P>
          Delivery, inspection and survey flights beyond the pilot’s line of sight depend on the aircraft noticing on its own that its
          position estimate, a sensor, its battery or the wind can no longer be trusted, and choosing a safe outcome. An autopilot
          handles control and its own failsafes well. What it does not do is weigh the mission: which pad is still reachable with the
          charge left, whether the field ahead is flyable in this wind, whether the estimate is good enough to land on.
        </P>
        <P>
          dronecore sits above the autopilot as that layer. It also refuses missions it should not start: below, the preflight record
          from demonstration 0, where the plan needed more energy than the pack held and the forecast wind was over the limit.
        </P>
        <p id="dronecore-table-1" className="t-small text-ink-2 pb-2">Preflight record, demo-0, ArduCopter SITL. Two checks failed, so the mission was refused before arming.</p>
        <div className="overflow-x-auto" role="region" aria-labelledby="dronecore-table-1" tabIndex={0}>
          <table aria-labelledby="dronecore-table-1" className="w-full min-w-[34rem] t-small border-collapse">
            <tbody>
              {refusal.preflight?.map((c) => (
                <tr key={c.check} className="border-t border-rule-soft">
                  <th scope="row" className="py-1.5 pr-4 font-normal text-left whitespace-nowrap">
                    {c.check}
                  </th>
                  <td className={`py-1.5 pr-4 t-data ${c.ok ? 'text-ink-2' : 'text-accent'}`}>{c.ok ? 'pass' : 'FAIL'}</td>
                  <td className="py-1.5 text-ink-2">{c.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Chapter>

      <Chapter id="architecture" n={2} title="Architecture">
        <P>
          The same decision layer serves dronecore’s own 6-DOF simulation twin and real autopilot firmware. Against firmware, the
          autopilot keeps control and land detection; dronecore supplies the estimate grade, the judgement and the mission decisions,
          and streams setpoints. The navigator and the judgement see the world only through the operator’s map and the backend’s
          readings; a static test and a truth-poisoning test keep the simulator’s ground truth out.
        </P>
        <Figure
          n="2.1"
          caption="The onboard pipeline as it runs against autopilot firmware. Select a stage for what it does and which modules implement it."
          source="dronecore docs/SYSTEM_ARCHITECTURE.md §2, §8, §9; src/dronecore/"
        >
          <ArchitectureDiagram />
        </Figure>
        <Note label="Why a second supervisor">
          A bug in the core could stream a bad setpoint as confidently as a good one. The independent supervisor runs as its own
          process with the standard library and pymavlink only, watches the core’s heartbeat and a copy of each setpoint, and keeps its
          fence shrunk by the distance flown before reacting plus the braking distance.
        </Note>
      </Chapter>

      <Chapter id="missions" n={3} title="Recorded missions">
        <P>
          Each mission below is a signed SITL run, replayed from its record. Choose a scenario and autopilot, switch between plan and
          oblique views, and scrub the timeline. Positions between recorded samples are interpolated for display only.
        </P>
        <Figure n="3.1" caption="Seven recorded SITL missions on ArduCopter 4.7.2 and PX4 1.16. Opens on the compass failure: the fault at T+40 s, the return, the landing on pad A.">
          <MissionViewer initial="demo-5c-compass" id="viewer" seed={compassSeed} />
        </Figure>
        <TwinGallery shots={GALLERY} />
      </Chapter>

      <Chapter id="failures" n={4} title="Failure and recovery">
        <P>
          The fault demonstrations inject a failure mid-flight and judge the aircraft on its required outcome: a safe landing at a known
          site. Time to decide is measured from the injection to the first decision record that answers it.
        </P>
        <p id="dronecore-table-2" className="t-small text-ink-2 pb-2">Run 1 of each lane. All 48 runs (8 demonstrations × 2 autopilots × 3) passed.</p>
        <div className="overflow-x-auto" role="region" aria-labelledby="dronecore-table-2" tabIndex={0}>
          <table aria-labelledby="dronecore-table-2" className="w-full min-w-[40rem] t-small border-collapse">
            <thead>
              <tr className="border-b border-ink/70 text-left">
                <th scope="col" className="py-2 pr-3 font-medium">Scenario</th>
                <th scope="col" className="py-2 pr-3 font-medium">Autopilot</th>
                <th scope="col" className="py-2 pr-3 font-medium">Response</th>
                <th scope="col" className="py-2 pr-3 font-medium text-right">Time to decide</th>
                <th scope="col" className="py-2 pr-3 font-medium">Landed</th>
                <th scope="col" className="py-2 font-medium text-right">Landing error</th>
              </tr>
            </thead>
            <tbody>
              {faults.map((f) => {
                const r = f.m.fault_responses[0];
                return (
                  <tr key={f.demo + f.apName} className="border-b border-rule-soft">
                    <td className="py-2 pr-3">{f.demo}</td>
                    <td className="py-2 pr-3 text-ink-2">{f.apName}</td>
                    <td className="py-2 pr-3 t-data">{r ? `${r.trigger} → ${r.action}` : f.m.recovery ?? '—'}</td>
                    <td className="py-2 pr-3 t-data text-right">{r ? `${r.response_s.toFixed(2)} s` : '—'}</td>
                    <td className="py-2 pr-3 t-data">pad {f.m.landed_at}</td>
                    <td className="py-2 t-data text-right">{f.m.landing_error_m.toFixed(2)} m</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Figure n="4.1" caption="The decision record of the compass failure on ArduCopter, as written on board." source={`mission-demo-5c-compass-ardupilot, commit ${rec.provenance.commit}`}>
          <pre tabIndex={0} aria-label="Decision record, as written by dronecore" className="plate border border-plate-rule rounded-[2px] p-4 sm:p-5 overflow-x-auto t-data text-[12.5px] leading-relaxed text-plate-ink">
            {rec.decisions.map((d) => `t=${d.t.toFixed(2).padStart(6, ' ')}  [${d.kind}] ${d.summary}`).join('\n')}
          </pre>
        </Figure>
        <Note>
          Link loss and the blocked pad have no single injected fault time, so their time to decide is not shown. A committed stop,
          where an obstacle appears inside braking distance, is harder: 24/24 in the twin but 16/30 in SITL (next chapter).
        </Note>
      </Chapter>

      <Chapter id="evidence" n={5} title="Evidence">
        <P>
          Every result is a signed record tagged with the tier it reached. The matrix counts passes over attempts per tier. It includes
          the stress runs built to find where navigation fails, which is why those rows are not full.
        </P>
        <div className="my-6">
          <EvidenceMatrix />
        </div>
        <P>
          <span className="num font-medium">{DRONECORE.tests.display}</span> automated tests ({DRONECORE.tests.passed.toLocaleString('en')} passed at commit{' '}
          <span className="num font-medium">{DRONECORE.tests.commit}</span>, {DRONECORE.tests.measured}). Setpoint tracking in SITL is{' '}
          {DRONECORE.trackingRms.value} at 3 m/s.
        </P>
      </Chapter>

      <Chapter id="found" n={6} title="Found in SITL">
        <P>The twin passed all of these. Running against real firmware is what exposed them.</P>
        <ol className="space-y-6 max-w-[44rem]">
          {FOUND.map((b, i) => (
            <li key={b.title} className="grid grid-cols-[2rem_1fr] gap-2">
              <span className="t-data text-accent pt-1">{i + 1}</span>
              <div>
                <h3 className="t-h3">{b.title}</h3>
                <p className="mt-2">{b.body}</p>
                <p className="mt-1 t-data text-[11.5px] text-ink-2">Source: {b.source}</p>
              </div>
            </li>
          ))}
        </ol>
      </Chapter>

      <Chapter id="limits" n={7} title="Limits">
        <ul className="space-y-3 max-w-[44rem]">
          {LIMITS.map((l) => (
            <li key={l} className="flex gap-3">
              <span aria-hidden className="text-accent">—</span>
              <span>{l}</span>
            </li>
          ))}
        </ul>
      </Chapter>

      <Chapter id="next" n={8} title="What comes next">
        <ol className="space-y-3 max-w-[44rem]">
          {NEXT.map((l, i) => (
            <li key={l} className="flex gap-3">
              <span className="t-data text-ink-2 pt-0.5">{i + 1}</span>
              <span>{l}</span>
            </li>
          ))}
        </ol>
        <P>
          The repository is private. For code access or a walkthrough,{' '}
          <a className="link" href={`mailto:${EMAIL}?subject=dronecore`}>
            write to me
          </a>
          .
        </P>
      </Chapter>
    </CaseShell>
  );
}
