import Link from 'next/link';
import MissionViewer from '@/components/viz/MissionViewer';
import { DRONECORE } from '@/data/facts';

/* What has and has not been shown, on one line: the counts are set as data, not as hero numbers. */
const LEDGER = [
  { k: 'SITL demonstration runs', v: DRONECORE.sitlDemos.value },
  { k: 'safety cases in SITL', v: DRONECORE.safetyCases.value },
  { k: 'tests passing', v: DRONECORE.tests.passed.toLocaleString('en') },
  { k: 'flights on a real aircraft', v: '0' },
];

export default function Flagship() {
  return (
    <section id="work" aria-labelledby="flagship-title" className="plate">
      <div className="wrap pt-[clamp(4rem,9vw,7rem)] pb-[clamp(4rem,8vw,6rem)]">
        <div className="grid-12 gap-y-6">
          <div className="col-span-12 lg:col-span-6">
            <p className="t-data text-[12px] text-plate-ink-2">Flagship · personal project · Jun 2026 to now</p>
            <h2 id="flagship-title" className="t-h1 mt-4">
              dronecore
            </h2>
          </div>
          <div className="col-span-12 lg:col-span-6 lg:pt-10">
            <p className="t-lede text-plate-ink max-w-[38rem]">
              Onboard autonomy for multirotors. It estimates where the aircraft is and how far to trust that, watches sensors, motors,
              battery and wind, and chooses between continuing, returning, diverting or landing, with a written record of why.
            </p>
            <Link href="/work/dronecore" className="mt-6 inline-flex items-center gap-2 text-plate-ink link">
              Architecture, evidence and limits{' '}
              <span className="arrow" aria-hidden>
                →
              </span>
            </Link>
          </div>
        </div>

        <dl className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-y border-plate-rule py-4">
          {LEDGER.map((s) => (
            <div key={s.k} className="flex items-baseline gap-2">
              <dt className="t-small text-plate-ink-2 order-2">{s.k}</dt>
              <dd className="t-data text-[15px] text-plate-ink order-1">{s.v}</dd>
            </div>
          ))}
        </dl>

        <figure className="mt-10">
          <MissionViewer initial="demo-1-complete-flight" />
          <figcaption className="mt-4 t-small text-plate-ink-2 max-w-[52rem]">
            Seven recorded missions, replayed from their records. Pick a scenario and a firmware, then scrub: the readout on the right is
            what dronecore believed at that moment, next to the simulator&apos;s truth.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
