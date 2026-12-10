import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { NOTES } from '@/data/notes';

const LABEL = { result: 'Result', miss: 'Miss', 'in progress': 'In progress' } as const;

export function generateStaticParams() {
  return NOTES.map((n) => ({ slug: n.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const n = NOTES.find((x) => x.slug === slug);
  if (!n) return {};
  return { title: n.title, description: n.dek, alternates: { canonical: `/notes/${n.slug}` } };
}

export default async function NotePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const i = NOTES.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  const n = NOTES[i];
  const next = NOTES[(i + 1) % NOTES.length];
  return (
    <article className="wrap pt-[clamp(2rem,6vh,4rem)] pb-[clamp(4rem,9vw,7rem)]">
      <nav aria-label="Breadcrumb" className="t-small text-ink-2 enter">
        <Link href="/" className="link-quiet hover:text-ink">
          Home
        </Link>
        <span aria-hidden className="mx-2">/</span>
        <Link href="/notes" className="link-quiet hover:text-ink">
          Notes
        </Link>
        <span aria-hidden className="mx-2">/</span>
        <span aria-current="page" className="text-ink">
          {n.title}
        </span>
      </nav>
      <div className="grid-12 gap-y-10 mt-10">
        <header className="col-span-12 lg:col-span-8">
          <p className="t-small enter">
            <span className={n.status === 'miss' ? 'text-accent' : n.status === 'in progress' ? 'text-sage' : 'text-ink-2'}>{LABEL[n.status]}</span>
            {n.date && <time className="t-data text-[12px] text-ink-2 ml-3">{n.date}</time>}
          </p>
          <h1 className="t-h1 mt-4">
            <span className="mask-line">
              <span>{n.title}</span>
            </span>
          </h1>
          <p className="t-lede mt-6 text-ink-2 enter" style={{ ['--d' as string]: '200ms' }}>
            {n.dek}
          </p>
        </header>
        <div className="col-span-12 lg:col-span-7 space-y-5 t-body">
          {n.body.map((p, k) => (
            <p key={k}>{p}</p>
          ))}
          <p className="t-small text-ink-2 border-t border-rule-soft pt-4">
            <span className="text-ink">Source.</span> {n.source}
          </p>
          {n.related && (
            <p>
              <Link href={n.related.href} className="link inline-flex gap-2">
                {n.related.label} <span className="arrow" aria-hidden>→</span>
              </Link>
            </p>
          )}
        </div>
        {n.numbers && (
          <aside className="col-span-12 lg:col-span-4 lg:col-start-9" aria-label="Numbers">
            <dl className="border-t border-ink/70">
              {n.numbers.map((x) => (
                <div key={x.label} className="border-b border-rule-soft py-3">
                  <dt className="t-small text-ink-2">{x.label}</dt>
                  <dd className="font-serif text-[1.6rem] leading-tight mt-1 num">{x.value}</dd>
                </div>
              ))}
            </dl>
          </aside>
        )}
      </div>
      <nav aria-label="Next note" className="mt-[clamp(3rem,7vw,5rem)] border-t border-ink/70 pt-6">
        <Link href={`/notes/${next.slug}`} className="group block">
          <span className="t-small text-ink-2">Next note →</span>
          <span className="block t-h3 mt-1 group-hover:text-accent transition-colors">{next.title}</span>
        </Link>
      </nav>
    </article>
  );
}
