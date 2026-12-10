import Link from 'next/link';
import d0 from '@/public/data/dronecore/mission-demo-0-preflight-refusal-ardupilot.json';
import d1 from '@/public/data/dronecore/mission-demo-1-complete-flight-ardupilot.json';
import d2 from '@/public/data/dronecore/mission-demo-2-urban-3d-ardupilot.json';
import d4 from '@/public/data/dronecore/mission-demo-4-wildlife-ardupilot.json';
import d5b from '@/public/data/dronecore/mission-demo-5b-comms-loss-ardupilot.json';
import d5c from '@/public/data/dronecore/mission-demo-5c-compass-ardupilot.json';
import d5e from '@/public/data/dronecore/mission-demo-5e-lidar-failure-ardupilot.json';
import d5h from '@/public/data/dronecore/mission-demo-5h-landing-blocked-ardupilot.json';
import type { Mission } from '@/lib/mission';
import { AVAILABILITY, EMAIL, RESUME_PDF } from '@/data/site';

/*
 * The hero is a flight-test log: the eight demonstration scenarios as dronecore flew them against
 * ArduCopter in SITL (run 1 of 3 each), altitude against one shared time axis. Every mark is read
 * from the signed record at build time; nothing here is drawn by hand.
 */

const T_MAX = 250; // s, the longest run is 249.5 s
const Z_MAX = 36; // m, the highest point is 35.6 m
const W = 300;
const H = 32;

type Row = {
  title: string;
  m: Mission;
  note: string;
  marks: { t: number; label: string }[];
};

const fmt = (t: number) => `T+${Math.round(t)} s`;

function rowFor(title: string, raw: unknown): Row {
  const m = raw as Mission;
  const mt = m.metrics;
  const landed = mt.landed_at ? `landed on pad ${mt.landed_at}, ${mt.landing_error_m} m off` : '';
  const fault = mt.fault_responses[0];
  const rec = m.decisions.find((d) => d.kind === 'RECOVERY');
  const avoid = m.decisions.filter((d) => d.kind === 'AVOID' && d.summary.startsWith('evasive'));

  if (mt.outcome === 'REFUSED_PREFLIGHT') {
    const why = (m.decisions[0]?.summary ?? '').replace('refused to fly: ', '').toLowerCase().replace(', ', ' and ');
    return {
      title,
      m,
      note: `refused before arming: ${why} checks failed`,
      marks: [],
    };
  }
  if (fault) {
    return {
      title,
      m,
      note: `${fault.fault === 'lidar_fail' ? 'rangefinder' : fault.fault} failed at ${fmt(fault.injected_t)}; ${fault.action} after ${fault.response_s} s; ${landed}`,
      marks: [{ t: fault.injected_t, label: 'fault' }],
    };
  }
  if (rec) {
    const [trigger, action] = rec.summary.split(': ');
    const act = action.startsWith('DIVERT:') ? `diverted to pad ${action.slice(7)}` : action;
    return {
      title,
      m,
      note: `${trigger === 'COMM_LOST' ? 'link lost' : 'pad A blocked'} at ${fmt(rec.t)}; ${act}; ${landed}`,
      marks: [{ t: rec.t, label: 'decision' }],
    };
  }
  if (avoid.length) {
    return {
      title,
      m,
      note: `${avoid.length} evasive manoeuvres from birds, closest ${mt.min_obstacle_clearance_m} m; ${landed}`,
      marks: avoid.map((a) => ({ t: a.t, label: 'avoid' })),
    };
  }
  if (mt.replans) {
    return {
      title,
      m,
      note: `${mt.replans} replans around obstacles missing from the map, closest ${mt.min_obstacle_clearance_m} m; ${landed}`,
      marks: [],
    };
  }
  return { title, m, note: `route flown as planned; ${landed}`, marks: [] };
}

const ROWS: Row[] = [
  rowFor('Preflight refusal', d0),
  rowFor('Complete flight', d1),
  rowFor('Unmapped obstacles', d2),
  rowFor('Moving objects', d4),
  rowFor('Link lost', d5b),
  rowFor('Compass fails', d5c),
  rowFor('Rangefinder fails', d5e),
  rowFor('Pad blocked', d5h),
];

const x = (t: number) => (t / T_MAX) * W;
const y = (z: number) => H - 1 - (Math.max(0, z) / Z_MAX) * (H - 3);

function altitudePath(m: Mission) {
  return m.samples
    .map((s, i) => {
      const p = s[2] ?? s[3];
      return p ? `${i ? 'L' : 'M'}${x(s[0]).toFixed(1)} ${y(p[2]).toFixed(2)}` : '';
    })
    .join('');
}

function FlightLog() {
  const ref = ROWS[1].m.provenance;
  return (
    <figure aria-labelledby="log-cap">
      <div className="flex items-baseline justify-between gap-4 border-b border-ink pb-2 t-data text-[11px] text-ink-2">
        <span>Flight log · dronecore on ArduCopter 4.7.2, SITL</span>
        <span className="hidden sm:inline">altitude, 0–{T_MAX} s</span>
      </div>
      <ol>
        {ROWS.map((r, i) => {
          const d = altitudePath(r.m);
          return (
            <li
              key={r.title}
              className="grid grid-cols-[1fr_auto] sm:grid-cols-[8.5rem_1fr] gap-x-4 gap-y-1 py-2.5 border-b border-rule-soft"
            >
              <p className="text-[0.875rem] font-medium leading-snug">{r.title}</p>
              <p className="sm:hidden t-data text-[11px] text-ink-2 self-baseline">
                {r.m.metrics.duration_s > 5 ? `${Math.round(r.m.metrics.duration_s)} s` : 'no flight'}
              </p>
              <div className="col-span-2 sm:col-span-1 sm:row-span-2 min-w-0">
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block w-full h-8" aria-hidden>
                  <line x1={0} x2={W} y1={H - 1} y2={H - 1} stroke="var(--color-rule)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                  {r.m.metrics.duration_s > 5 ? (
                    <path
                      d={d}
                      pathLength={1}
                      className="draw-path draw-fast"
                      style={{ ['--d' as string]: `${200 + i * 90}ms` }}
                      fill="none"
                      stroke="var(--color-ink)"
                      strokeWidth={1.25}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  ) : (
                    <path d={`M0 ${H - 1}h5`} stroke="var(--color-accent)" strokeWidth={3} vectorEffect="non-scaling-stroke" />
                  )}
                  {r.marks.map((mk) => (
                    <line
                      key={`${mk.label}${mk.t}`}
                      x1={x(mk.t)}
                      x2={x(mk.t)}
                      y1={1}
                      y2={H - 1}
                      stroke="var(--color-accent)"
                      strokeWidth={1.5}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                </svg>
                <p className="mt-1 t-data text-[11px] leading-snug text-ink-2">{r.note}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <figcaption id="log-cap" className="mt-3 t-small text-ink-2">
        Eight recorded runs, one per row, on a shared time axis. Orange marks the injected fault or the decision that answered it. Run 1 of
        3 per scenario, signed {ref.signed_utc.slice(0, 10)} at commit {ref.commit}. Software-in-the-loop, not flown.
      </figcaption>
    </figure>
  );
}

export default function Hero() {
  return (
    <section aria-labelledby="hero-name">
      <div className="wrap pt-[clamp(2.5rem,7vh,5.5rem)] pb-[clamp(3.5rem,9vh,6.5rem)]">
        <p className="t-data text-[12px] text-ink-2">Robotics and autonomy software · B.Tech CSE, Bennett University</p>
        <h1 id="hero-name" className="t-display mt-4 text-[clamp(3.4rem,10.5vw,9.5rem)]">
          Manan Garg
        </h1>
        <div className="grid-12 gap-y-12 mt-[clamp(2rem,5vh,3.5rem)]">
          <div className="col-span-12 lg:col-span-5 flex flex-col">
            <p className="t-lede text-ink max-w-[34rem]">
              I write the software that lets a drone know where it is, notice when it can no longer trust that, and decide what to do about
              it. My main project, dronecore, runs against unmodified ArduPilot and PX4 firmware in software-in-the-loop. It has not flown a
              real aircraft yet.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/work/dronecore" className="btn btn-solid">
                dronecore case study{' '}
                <span className="arrow" aria-hidden>
                  →
                </span>
              </Link>
              <a href={RESUME_PDF} className="btn btn-ghost" target="_blank" rel="noopener">
                Resume (PDF)
              </a>
            </div>
            <p className="mt-6 text-[0.9375rem]">
              <a href={`mailto:${EMAIL}`} className="link">
                {EMAIL.toLowerCase()}
              </a>
            </p>
            <p className="mt-10 pt-5 border-t border-rule-soft t-small text-ink-2 max-w-[30rem]">{AVAILABILITY}</p>
          </div>
          <div className="col-span-12 lg:col-span-7 lg:pl-8">
            <FlightLog />
          </div>
        </div>
      </div>
    </section>
  );
}
