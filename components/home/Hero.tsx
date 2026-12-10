import Link from 'next/link';
import rec from '@/public/data/dronecore/mission-demo-5h-landing-blocked-ardupilot.json';
import type { Mission } from '@/lib/mission';
import { EMAIL, RESUME_PDF } from '@/data/site';

/*
 * The hero's one visual: a single recorded mission, altitude against time, with the supervisor's decision marked
 * where the record puts it. dronecore commanding ArduCopter in SITL, run 1 of 3 of the "pad blocked" scenario.
 * Every mark and every label below is read from the record at build time; nothing is drawn by hand.
 *
 * Motion: the path draws with linear timing, so its progress is proportional to recorded time, and each annotation
 * appears when the line reaches it (delay = t / T of the draw). See docs/ANIMATION_SPEC.md, "Hero".
 */

const m = rec as unknown as Mission;
const T = m.metrics.duration_s;
const Z_MAX = 30;
const W = 1000;
const H = 300;
const DRAW_START = 520; // ms, after the name has risen
const DRAW_DUR = 2600; // ms for the whole recording

const x = (t: number) => (t / T) * W;
const y = (z: number) => H - (Math.max(0, z) / Z_MAX) * H;

function pathOf(i: 2 | 4) {
  let d = '';
  for (const s of m.samples) {
    const p = s[i] ?? (i === 2 ? s[3] : null);
    if (!p) continue;
    d += `${d ? 'L' : 'M'}${x(s[0]).toFixed(1)} ${y(p[2]).toFixed(1)}`;
  }
  return d;
}

/** Altitude of the recorded truth at time t (nearest sample). */
function zAt(t: number) {
  let best = m.samples[0];
  for (const s of m.samples) if (Math.abs(s[0] - t) < Math.abs(best[0] - t)) best = s;
  const p = best[2] ?? best[3];
  return p ? p[2] : 0;
}

const ev = (re: RegExp) => m.events.find(([, s]) => re.test(s));
const firstLand = ev(/MISSION -> LAND \(landing at \w\)/);
const padFirst = firstLand?.[1].match(/at (\w)\)/)?.[1] ?? '?';
const recovery = m.decisions.find((d) => d.kind === 'RECOVERY')!;
const padNext = recovery.summary.split('DIVERT:')[1] ?? '?';
const cruise = ev(/^item 0: goto/);
const cruiseAlt = cruise?.[1].match(/at (\d+) m/)?.[1];
const landed = m.landing!;

type Mark = { t: number; text: string; key?: boolean; end?: boolean; mobile?: boolean };
const MARKS: Mark[] = [
  { t: cruise ? cruise[0] : 18, text: `Out at ${cruiseAlt} m towards pad ${padFirst}` },
  { t: firstLand ? firstLand[0] : 46, text: `Descends to land on ${padFirst}` },
  {
    t: recovery.t,
    text: `Pad ${padFirst} blocked at ${zAt(recovery.t).toFixed(0)} m; the supervisor diverts to ${padNext}`,
    key: true,
    mobile: true,
  },
  { t: T, text: `Down on ${landed.site}, ${landed.error_m} m from centre`, end: true },
];

const delay = (t: number) => `${Math.round(DRAW_START + (t / T) * DRAW_DUR)}ms`;
const v = (name: string, value: string) => ({ [name]: value }) as React.CSSProperties;

function MissionProfile() {
  const prov = m.provenance;
  return (
    <figure aria-labelledby="hero-fig-cap" className="mt-[clamp(1.5rem,4vh,3rem)]">
      <div className="relative h-[clamp(9rem,25vh,16rem)] mt-[clamp(4.5rem,9vh,5.5rem)]">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden>
          {[10, 20].map((z) => (
            <line key={z} x1={0} x2={W} y1={y(z)} y2={y(z)} stroke="var(--color-rule-soft)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ))}
          <line x1={0} x2={W} y1={H} y2={H} stroke="var(--color-ink)" strokeWidth={1} vectorEffect="non-scaling-stroke" className="hero-axis" />
          <path
            d={pathOf(4)}
            fill="none"
            stroke="var(--color-ink-2)"
            strokeWidth={1}
            strokeDasharray="3 4"
            vectorEffect="non-scaling-stroke"
            className="hero-cmd"
          />
          <line
            x1={x(recovery.t)}
            x2={x(recovery.t)}
            y1={0}
            y2={H}
            stroke="var(--color-accent)"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            className="hero-mark"
            style={v('--d', delay(recovery.t))}
          />
          <path
            d={pathOf(2)}
            pathLength={1}
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth={2.25}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            className="hero-flown"
            style={{ ...v('--d', `${DRAW_START}ms`), ...v('--dur', `${DRAW_DUR}ms`) }}
          />
        </svg>

        {/* labels are HTML so they keep their size at any width */}
        {[10, 20].map((z) => (
          <span key={z} aria-hidden className="absolute left-0 -translate-y-full t-data text-[11px] text-ink-2 pb-0.5" style={{ top: `${(y(z) / H) * 100}%` }}>
            {z} m
          </span>
        ))}
        {MARKS.map((mk) => {
          const left = (x(mk.t) / W) * 100;
          const lead = (y(zAt(mk.t)) / H) * 100; // leader line from the top of the box down to the path
          return (
            <div
              key={mk.t}
              aria-hidden
              className={`hero-note absolute top-0 h-full ${mk.mobile ? '' : 'hidden lg:block'}`}
              style={{ ...v('--d', delay(mk.t)), ...(mk.end ? { right: 0 } : { left: `${left}%` }) }}
            >
              <span className={`block w-px ${mk.end ? 'ml-auto' : ''} ${mk.key ? 'bg-accent' : 'bg-ink/35'}`} style={{ height: `${lead}%` }} />
              <p
                className={`absolute bottom-full mb-1.5 w-[min(14.5rem,44vw)] text-[0.8125rem] leading-snug ${mk.end ? 'right-0 text-right' : 'left-0'} ${
                  mk.key ? 'text-accent' : 'text-ink-2'
                }`}
              >
                <span className="t-data text-[11px] block">T+{Math.round(mk.t)} s</span>
                <span className={mk.key ? 'font-medium' : ''}>{mk.text}</span>
              </p>
            </div>
          );
        })}
      </div>
      <div aria-hidden className="mt-2 flex justify-between t-data text-[11px] text-ink-2">
        <span>0 s</span>
        <span>{Math.round(T)} s</span>
      </div>
      <figcaption id="hero-fig-cap" className="mt-4 grid-12 gap-y-2 t-small text-ink-2">
        <span className="col-span-12 md:col-span-7">
          <span className="text-ink">One recorded mission, altitude against time.</span> Solid: where the aircraft was. Dashed: what dronecore
          commanded. The pad it was landing on is blocked; the supervisor chooses another and lands there.
        </span>
        <span className="col-span-12 md:col-span-5 md:text-right">
          Software-in-the-loop on ArduCopter {m.firmware}, not a real flight. Run {m.run} of 3, commit {prov.commit}.
        </span>
      </figcaption>
    </figure>
  );
}

export default function Hero() {
  return (
    <section aria-labelledby="hero-name">
      <div className="wrap pt-[clamp(2rem,6vh,4.5rem)] pb-[clamp(3.5rem,9vh,6rem)]">
        <div className="grid-12 gap-y-6 items-end">
          <div className="col-span-12 lg:col-span-7">
            <p className="hero-fade text-[0.9375rem] font-medium text-ink-2" style={v('--d', '80ms')}>
              Robotics &amp; autonomous systems software
            </p>
            <h1 id="hero-name" className="t-display mt-3 text-[clamp(3.6rem,16.5vw,5.25rem)] lg:text-[clamp(3.6rem,9.4vw,8.75rem)]">
              <span className="hero-mask">
                <span className="hero-rise">Manan Garg</span>
              </span>
            </h1>
          </div>
          <div className="col-span-12 lg:col-span-5 lg:pb-[0.7rem]">
            <p className="t-lede text-ink max-w-[31rem]">
              I build the software that lets a drone work out where it is, judge how far to trust that, and decide what to do when it
              can&apos;t.
            </p>
            <p className="t-body text-ink-2 mt-3 max-w-[31rem]">
              My main project is dronecore, an onboard autonomy stack I designed and built alone, tested in software-in-the-loop against
              unmodified ArduPilot and PX4 firmware.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-4">
          <div className="basis-full lg:basis-auto lg:mr-auto t-small text-ink-2">
            <p>Open to internships · flexible duration · India or abroad</p>
            <p className="mt-1">
              <a href={`mailto:${EMAIL}`} className="link text-ink break-all">
                {EMAIL}
              </a>
            </p>
          </div>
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

        <MissionProfile />
      </div>
    </section>
  );
}
