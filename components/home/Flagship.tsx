import Link from 'next/link';
import MissionViewer from '@/components/viz/MissionViewer';
import { DRONECORE } from '@/data/facts';
import seed from '@/public/data/dronecore/mission-demo-1-complete-flight-ardupilot.json';

/*
 * dronecore on the home page: what it does first, in plain words, then who built it, then the recorded missions.
 * The six stages are the ones in components/viz/ArchitectureDiagram.tsx, which were checked against src/dronecore/.
 */
const STAGES = [
  { k: 'Sense', v: 'Reads the autopilot, GNSS, IMU, cameras and rangefinder over MAVLink.' },
  { k: 'Navigate', v: 'Estimates position and how far that estimate can be trusted.' },
  { k: 'Judge', v: 'Turns sensor, motor, battery and wind health into named hazards.' },
  { k: 'Decide', v: 'Continue, hold, divert, return or land, with a written reason.' },
  { k: 'Plan', v: 'Routes around terrain and obstacles within the airframe’s limits.' },
  { k: 'Command', v: 'Streams setpoints to unmodified ArduPilot or PX4 firmware.' },
];

const LEDGER = [
  { k: 'SITL demonstration runs passed', v: DRONECORE.sitlDemos.value },
  { k: 'safety cases passed in SITL', v: DRONECORE.safetyCases.value },
  { k: 'automated tests passing', v: DRONECORE.tests.display },
];

export default function Flagship() {
  return (
    <section id="work" aria-labelledby="flagship-title" className="plate">
      <div className="wrap pt-[clamp(4rem,9vw,7rem)] pb-[clamp(4rem,8vw,6rem)]">
        <div className="grid-12 gap-y-6">
          <div className="col-span-12 lg:col-span-5">
            <p className="text-[0.9375rem] text-plate-ink-2">Flagship · personal project · since June 2026</p>
            <h2 id="flagship-title" className="t-display mt-3 text-[clamp(3.2rem,7.5vw,6.5rem)]">
              dronecore
            </h2>
          </div>
          <div className="col-span-12 lg:col-span-6 lg:col-start-7 lg:pt-12">
            <p className="t-lede text-plate-ink max-w-[36rem]">
              Onboard autonomy for multirotors. It decides what the aircraft should do when its position, a sensor, the battery or the
              weather can no longer be trusted, and it records why.
            </p>
            <p className="t-body text-plate-ink-2 mt-4 max-w-[36rem]">
              I designed and wrote all of it: the navigator, the health checks, the decision supervisor, the planner, the MAVLink layer, the
              simulation twin it is first tested in, and the test suite.
            </p>
          </div>
        </div>

        {/* The pipeline as one composition: a signal runs through the stages in order when it comes into view. */}
        <ol
          data-reveal="flow"
          className="flow mt-[clamp(3rem,6vw,4.5rem)] grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-x-6 gap-y-8"
          aria-label="What dronecore does, stage by stage"
        >
          {STAGES.map((s, i) => (
            <li key={s.k} className="relative pt-5" style={{ ['--i' as string]: i }}>
              <span aria-hidden className="flow-tick absolute left-0 top-0 h-px w-full bg-plate-rule" />
              <span aria-hidden className="flow-dot absolute left-0 -top-[3px] size-[7px] rounded-full bg-accent-light" />
              <p className="font-display text-[1.35rem] leading-none text-plate-ink">{s.k}</p>
              <p className="t-small text-plate-ink-2 mt-2.5 pr-2">{s.v}</p>
            </li>
          ))}
        </ol>

        <dl className="mt-[clamp(3rem,6vw,4.5rem)] flex flex-wrap items-baseline gap-x-10 gap-y-3 border-y border-plate-rule py-4">
          {LEDGER.map((s) => (
            <div key={s.k} className="flex items-baseline gap-2.5">
              <dt className="t-small text-plate-ink-2 order-2">{s.k}</dt>
              <dd className="t-data text-[15px] text-plate-ink order-1">{s.v}</dd>
            </div>
          ))}
          <div className="lg:ml-auto">
            <dt className="sr-only">Case study</dt>
            <dd>
              <Link href="/work/dronecore" className="inline-flex items-center gap-2 text-plate-ink link">
                Architecture, evidence and limits{' '}
                <span className="arrow" aria-hidden>
                  →
                </span>
              </Link>
            </dd>
          </div>
        </dl>

        <figure className="mt-10">
          <MissionViewer initial="demo-1-complete-flight" seed={seed} />
          <figcaption className="mt-4 t-small text-plate-ink-2 max-w-[52rem]">
            Seven recorded missions, replayed from their records: dronecore commanding ArduCopter or PX4 firmware in software-in-the-loop.
            Pick a scenario, then scrub; the readout on the right is what dronecore believed at that moment, next to the simulator&apos;s
            truth.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
