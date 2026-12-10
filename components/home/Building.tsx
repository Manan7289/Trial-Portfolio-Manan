import Link from 'next/link';
import { NOTES } from '@/data/notes';
import SectionTitle from '@/components/site/SectionTitle';

/** Open work, taken from dronecore docs/research/48-implementation-plan.md (2026-12-07). Nothing here is done yet. */
const OPEN: { area: string; today: string; next: string }[] = [
  {
    area: 'Honest simulation',
    today: 'The twin hands the filter the world’s exact elevation model, so every terrain result is optimistic.',
    next: 'Give the filter an elevation model with realistic, correlated error and measure how much the results move (doc 49).',
  },
  {
    area: 'Cold start over hills',
    today: 'Missed in 0 of 10 runs: the range update uses the terrain slope at a wrong position.',
    next: 'Honest range noise, no sideways correction before the first map fix, then a grid filter.',
  },
  {
    area: 'Water in wind',
    today: 'Missed in 0 of 10 runs: flow is fused over partly water, and drag error is treated as random noise.',
    next: 'Mask water; model the drag error as a slowly varying state.',
  },
  {
    area: 'Bad map fixes',
    today: 'The worst map fix was 43.8 m off; the gate is weak and its three votes are not independent.',
    next: 'Better fix covariance, a consistent-set check and a second filter running as a monitor.',
  },
];

const STATUS_LABEL = { result: 'Result', miss: 'Miss', 'in progress': 'In progress' } as const;

export default function Building() {
  return (
    <>
      <section aria-labelledby="building-title" className="bg-paper-deep">
        <div className="wrap py-[clamp(4.5rem,9vw,7rem)]">
          <SectionTitle
            id="building-title"
            title="Currently building"
            standfirst="The open misses in dronecore’s GNSS-denied work, in the order they are planned. Each has its acceptance written down before the code."
          />
          <ol className="grid-12 gap-y-0">
            {OPEN.map((o, i) => (
              <li
                key={o.area}
                className="col-span-12 grid-12 gap-y-2 py-6 border-t border-rule-soft last:border-b"
                data-reveal="rise"
                style={{ ['--d' as string]: `${i * 60}ms` }}
              >
                <span className="col-span-2 md:col-span-1 t-data text-ink-2 pt-1">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="col-span-10 md:col-span-3 t-h3">{o.area}</h3>
                <p className="col-span-12 md:col-span-4 md:col-start-5 t-small text-ink-2">{o.today}</p>
                <p className="col-span-12 md:col-span-4 t-small">
                  <span className="sr-only">Next: </span>
                  <span aria-hidden className="text-accent mr-1.5">→</span>
                  {o.next}
                </p>
              </li>
            ))}
          </ol>
          <p className="mt-6 t-small text-ink-2">
            Source: dronecore docs/research/48-implementation-plan.md, 2026-12-07. Results are simulation only.
          </p>
        </div>
      </section>

      <section id="notes" aria-labelledby="notes-title" className="scroll-mt-20">
        <div className="wrap py-[clamp(4.5rem,9vw,7rem)]">
          <SectionTitle
            id="notes-title"
            title="Notes"
            standfirst="Short write-ups of things that went wrong or did not work as planned, each retold from a dated dronecore record."
          />
          <ul className="grid-12 gap-y-10 md:gap-x-10">
            {NOTES.map((n, i) => (
              <li key={n.slug} className="col-span-12 md:col-span-6" data-reveal="rise" style={{ ['--d' as string]: `${(i % 2) * 80}ms` }}>
                <Link href={`/notes/${n.slug}`} className="group block border-t border-ink/70 pt-4">
                  <p className="t-small text-ink-2 flex gap-3">
                    <span className={n.status === 'miss' ? 'text-accent' : n.status === 'in progress' ? 'text-sage-ink' : ''}>
                      {STATUS_LABEL[n.status]}
                    </span>
                    {n.date && <time className="t-data text-[12px]">{n.date}</time>}
                  </p>
                  <h3 className="t-h3 mt-2 group-hover:text-accent transition-colors duration-200">{n.title}</h3>
                  <p className="t-body text-ink-2 mt-2">{n.dek}</p>
                  <span className="mt-3 inline-flex items-center gap-2 t-small link">
                    Read <span className="arrow" aria-hidden>→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
