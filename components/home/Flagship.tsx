import Link from 'next/link';
import MissionViewer from '@/components/viz/MissionViewer';
import { DRONECORE } from '@/data/facts';

const STATS = [
  { value: DRONECORE.sitlDemos.value, label: 'SITL demonstration runs passed', note: '8 scenarios, ArduCopter and PX4, 3 runs each' },
  { value: DRONECORE.safetyCases.value, label: 'safety cases passed in SITL', note: 'link cut, process kill, freeze, hang, glitch' },
  { value: DRONECORE.tests.display, label: 'automated tests', note: `${DRONECORE.tests.passed.toLocaleString('en')} passing, ${DRONECORE.tests.measured}` },
  { value: '0', label: 'flights on a real aircraft', note: 'no HITL, bench or flight results yet' },
];

export default function Flagship() {
  return (
    <section id="work" aria-labelledby="flagship-title" className="plate">
      <div className="wrap pt-[clamp(4.5rem,10vw,8rem)] pb-[clamp(4rem,8vw,6rem)]">
        <div className="grid-12 gap-y-8 items-end">
          <div className="col-span-12 lg:col-span-7">
            <p className="t-label mb-5" data-reveal="rise">
              Flagship project · Jun 2026 – present
            </p>
            <h2 id="flagship-title" className="t-h1" data-reveal="rise" style={{ ['--d' as string]: '60ms' }}>
              dronecore
            </h2>
            <p className="t-lede mt-6 max-w-[40rem] text-plate-ink" data-reveal="rise" style={{ ['--d' as string]: '120ms' }}>
              Onboard autonomy for multirotors. It estimates where the aircraft is and how far to trust that, watches sensors, motors,
              battery and wind, and chooses between continuing, returning, diverting or landing, with a written record of why.
            </p>
          </div>
          <div className="col-span-12 lg:col-span-4 lg:col-start-9 t-body text-plate-ink-2" data-reveal="rise" style={{ ['--d' as string]: '180ms' }}>
            <p>
              The same navigator flies a 400 Hz 6-DOF simulation and, over MAVLink, real ArduCopter and PX4 firmware in
              software-in-the-loop. Every result is a signed record tagged with the tier it was reached at.
            </p>
            <Link href="/work/dronecore" className="mt-5 inline-flex items-center gap-2 text-plate-ink link">
              Read the case study <span className="arrow" aria-hidden>→</span>
            </Link>
          </div>
        </div>

        <dl className="grid grid-cols-2 lg:grid-cols-4 mt-14 border-t border-plate-rule">
          {STATS.map((s, i) => (
            <div
              key={s.label}
              className="flex flex-col pt-5 pb-6 pr-4 border-plate-rule [&:nth-child(even)]:pl-4 lg:[&:not(:first-child)]:pl-5 [&:nth-child(even)]:border-l lg:[&:not(:first-child)]:border-l [&:nth-child(n+3)]:border-t lg:[&:nth-child(n+3)]:border-t-0"
              data-reveal="rise"
              style={{ ['--d' as string]: `${i * 70}ms` }}
            >
              <dt className="order-2 mt-3 text-[0.9375rem] text-plate-ink">{s.label}</dt>
              <dd className="order-1 font-serif text-[clamp(2.2rem,4vw,3.4rem)] leading-none tracking-[-0.03em] num">{s.value}</dd>
              <dd className="order-3 t-data text-[11.5px] text-plate-ink-2 mt-1">{s.note}</dd>
            </div>
          ))}
        </dl>

        <figure className="mt-12" data-reveal="fade">
          <MissionViewer initial="demo-1-complete-flight" />
          <figcaption className="mt-4 t-small text-plate-ink-2 max-w-[52rem]">
            <span className="text-plate-ink">Fig. 2</span> Seven of the recorded SITL missions. The fault scenarios inject a failure mid-flight
            and record what the supervisor decided and how long it took. Choose one, switch firmware, scrub the timeline.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
