import type { Metadata } from 'next';
import Link from 'next/link';
import { NOTES } from '@/data/notes';

export const metadata: Metadata = {
  title: 'Engineering notes',
  description: 'Short write-ups of results, misses and work in progress from dronecore, each retold from a dated project record.',
  alternates: { canonical: '/notes' },
};

const LABEL = { result: 'Result', miss: 'Miss', 'in progress': 'In progress' } as const;

export default function NotesIndex() {
  return (
    <div className="wrap pt-[clamp(2rem,6vh,4rem)] pb-[clamp(4rem,9vw,7rem)]">
      <nav aria-label="Breadcrumb" className="t-small text-ink-2 enter">
        <Link href="/" className="link-quiet hover:text-ink">
          Home
        </Link>
        <span aria-hidden className="mx-2">/</span>
        <span aria-current="page" className="text-ink">
          Notes
        </span>
      </nav>
      <h1 className="t-h1 mt-8">
        <span className="mask-line">
          <span>Notes</span>
        </span>
      </h1>
      <p className="t-lede mt-6 max-w-[40rem] text-ink-2 enter" style={{ ['--d' as string]: '200ms' }}>
        Things that went wrong, or did not work as planned, in dronecore. Each note retells a dated record from the project and names it.
      </p>
      <ol className="mt-12 border-t border-ink/70">
        {NOTES.map((n) => (
          <li key={n.slug} className="border-b border-rule-soft" data-reveal="rise">
            <Link href={`/notes/${n.slug}`} className="group grid md:grid-cols-[10rem_1fr] gap-2 md:gap-8 py-7">
              <p className="t-small text-ink-2">
                <span className={n.status === 'miss' ? 'text-accent' : n.status === 'in progress' ? 'text-sage' : ''}>{LABEL[n.status]}</span>
                {n.date && <time className="block t-data text-[12px] mt-1">{n.date}</time>}
              </p>
              <div>
                <h2 className="t-h3 group-hover:text-accent transition-colors duration-200">{n.title}</h2>
                <p className="t-body text-ink-2 mt-2 max-w-[44rem]">{n.dek}</p>
              </div>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
