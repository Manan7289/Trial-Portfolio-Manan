import Link from 'next/link';
import demo1 from '@/public/data/dronecore/mission-demo-1-complete-flight-ardupilot.json';
import { AVAILABILITY, EMAIL, RESUME_PDF } from '@/data/site';

type Raw = {
  samples: [number, number, number[] | null, number[] | null][];
  modes: string[];
  metrics: { duration_s: number; landing_error_m: number };
  provenance: { commit: string };
};
const M = demo1 as unknown as Raw;

/** Plan view of a recorded SITL mission, built at render time from the signed record. */
function trajectory() {
  const pts = M.samples.map((s) => (s[2] ?? s[3]) as number[]);
  const W = 80;
  const H = 66;
  const ox = 7;
  const oy = 58;
  const u = (x: number) => ox + x;
  const v = (y: number) => oy - y;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${u(p[0]).toFixed(2)} ${v(p[1]).toFixed(2)}`).join('');
  // mode transitions, placed where they happened
  const marks: { x: number; y: number; label: string }[] = [];
  M.samples.forEach((s, i) => {
    if (i && s[1] !== M.samples[i - 1][1]) {
      const m = M.modes[s[1]];
      if (m === 'MISSION' || m === 'LAND') marks.push({ x: u(pts[i][0]), y: v(pts[i][1]), label: m === 'MISSION' ? 'mission' : 'land' });
    }
  });
  const grid: string[] = [];
  for (let x = 0; x <= 70; x += 10) grid.push(`M${u(x)} ${v(-4)}V${v(56)}`);
  for (let y = 0; y <= 50; y += 10) grid.push(`M${u(-4)} ${v(y)}H${u(70)}`);
  return { d, marks, grid: grid.join(''), W, H, start: { x: u(0), y: v(0) } };
}

export default function Hero() {
  const tr = trajectory();
  return (
    <section aria-labelledby="hero-name" className="grain relative overflow-hidden">
      <div className="wrap grid-12 gap-y-10 pt-[clamp(3rem,9vh,7rem)] pb-[clamp(3.5rem,10vh,7rem)]">
        <div className="col-span-12 lg:col-span-7 flex flex-col">
          <p className="enter flex items-center gap-3 text-[0.9375rem] font-medium text-ink-2" style={{ ['--d' as string]: '60ms' }}>
            <span aria-hidden className="inline-block w-8 h-px bg-accent" />
            Robotics &amp; autonomy software
          </p>
          <h1 id="hero-name" className="t-display mt-6 text-[clamp(4.25rem,14.5vw,12.5rem)]">
            <span className="mask-line">
              <span style={{ ['--d' as string]: '120ms' }}>Manan</span>
            </span>
            <span className="mask-line">
              <span style={{ ['--d' as string]: '220ms' }}>Garg</span>
            </span>
          </h1>
          <p className="enter t-lede mt-8 max-w-[34rem] text-ink" style={{ ['--d' as string]: '420ms' }}>
            I write the software that lets a drone know where it is, notice when it can no longer trust that, and decide what to do about
            it. My main project, dronecore, runs against real PX4 and ArduPilot firmware in software-in-the-loop. It has not flown on a
            real aircraft yet, and this site says so wherever it matters.
          </p>
          <div className="enter mt-9 flex flex-wrap items-center gap-3" style={{ ['--d' as string]: '540ms' }}>
            <Link href="/work/dronecore" className="btn btn-solid">
              See dronecore <span className="arrow" aria-hidden>→</span>
            </Link>
            <a href={RESUME_PDF} className="btn btn-ghost" target="_blank" rel="noopener">
              Resume (PDF)
            </a>
            <a href={`mailto:${EMAIL}`} className="link ml-2 text-[0.9375rem]">
              {EMAIL.toLowerCase()}
            </a>
          </div>
          <p className="enter mt-8 t-small text-ink-2 max-w-[34rem] border-l-2 border-accent pl-4" style={{ ['--d' as string]: '640ms' }}>
            {AVAILABILITY}
          </p>
        </div>

        <figure className="col-span-12 lg:col-span-5 lg:pl-6 self-end enter" style={{ ['--d' as string]: '300ms' }}>
          <svg viewBox={`0 0 ${tr.W} ${tr.H}`} className="block w-full h-auto" role="img" aria-labelledby="hero-fig-cap">
            <path d={tr.grid} stroke="var(--color-rule)" strokeWidth={0.12} fill="none" />
            <path d={tr.d} stroke="var(--color-rule)" strokeWidth={0.5} fill="none" strokeLinejoin="round" />
            <path
              d={tr.d}
              pathLength={1}
              className="draw-path"
              style={{ ['--d' as string]: '500ms' }}
              stroke="var(--color-ink)"
              strokeWidth={0.55}
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <circle cx={tr.start.x} cy={tr.start.y} r={1.3} fill="var(--color-accent)" />
            <text x={tr.start.x + 2.2} y={tr.start.y + 3.8} fontSize={2.5} fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
              pad A · take-off and landing
            </text>
            {tr.marks.map((m, i) => (
              <g key={m.label}>
                <line x1={m.x} x2={m.x} y1={m.y - 1.6} y2={m.y + 1.6} stroke="var(--color-accent)" strokeWidth={0.35} />
                {/* both transitions happen over the pad, so the labels stack instead of overlapping */}
                <text x={m.x + 2.2} y={m.y - 2.4 - i * 3} fontSize={2.5} fill="var(--color-accent)" fontFamily="var(--font-mono)">
                  {m.label}
                </text>
              </g>
            ))}
            <g fontFamily="var(--font-mono)" fontSize={2.4} fill="var(--color-ink-2)">
              <path d={`M${tr.start.x} 63H${tr.start.x + 10}`} stroke="var(--color-ink)" strokeWidth={0.3} />
              <text x={tr.start.x + 11.2} y={63.6}>
                10 m
              </text>
              <text x={79} y={6} textAnchor="end">
                N ↑
              </text>
            </g>
          </svg>
          <figcaption id="hero-fig-cap" className="mt-3 t-small text-ink-2">
            <span className="text-ink">Fig. 1</span> Plan view of a recorded flight: take-off, a curved climbing path, return and landing{' '}
            {M.metrics.landing_error_m} m from the pad. dronecore commanding ArduCopter 4.7.2 in software-in-the-loop,{' '}
            {Math.round(M.metrics.duration_s)} s, commit {M.provenance.commit}.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
