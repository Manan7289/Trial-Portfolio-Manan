import Link from 'next/link';
import { ViewTransition } from 'react';
import { neighbours, PROJECTS } from '@/data/projects';
import ChapterNav from './ChapterNav';

export type Chapter = { id: string; title: string };

/**
 * Shared frame for every case study: breadcrumb, title block, a 30-second summary,
 * a sticky chapter list on wide screens, the body, and links to the neighbouring projects.
 */
export default function CaseShell({
  slug,
  kicker,
  title,
  dek,
  facts,
  summary,
  chapters,
  media,
  children,
}: {
  slug: string;
  kicker: string;
  title: string;
  dek: React.ReactNode;
  facts: { k: string; v: React.ReactNode }[];
  summary: React.ReactNode[];
  chapters: Chapter[];
  media?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { prev, next } = neighbours(slug);
  const project = PROJECTS.find((p) => p.slug === slug);
  return (
    <article className="pb-[clamp(4rem,9vw,7rem)]">
      <header className="grain border-b border-rule-soft">
        <div className="wrap pt-[clamp(2rem,6vh,4rem)] pb-[clamp(2.5rem,7vh,5rem)]">
          <nav aria-label="Breadcrumb" className="t-small text-ink-2 enter">
            <Link href="/" className="link-quiet hover:text-ink">
              Home
            </Link>
            <span aria-hidden className="mx-2">/</span>
            <Link href="/#work" className="link-quiet hover:text-ink">
              Work
            </Link>
            <span aria-hidden className="mx-2">/</span>
            <span aria-current="page" className="text-ink">
              {title}
            </span>
          </nav>
          <div className="grid-12 gap-y-10 mt-10">
            <div className={media ? 'col-span-12 lg:col-span-7' : 'col-span-12 lg:col-span-9'}>
              <p className="t-label enter" style={{ ['--d' as string]: '60ms' }}>
                {kicker}
              </p>
              <h1 className="t-h1 mt-4">
                <span className="mask-line">
                  <span style={{ ['--d' as string]: '100ms' }}>{title}</span>
                </span>
              </h1>
              <p className="t-lede mt-6 max-w-[40rem] enter" style={{ ['--d' as string]: '260ms' }}>
                {dek}
              </p>
              <dl className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4 enter" style={{ ['--d' as string]: '360ms' }}>
                {facts.map((f) => (
                  <div key={f.k} className="border-t border-rule pt-2">
                    <dt className="t-small text-ink-2">{f.k}</dt>
                    <dd className="t-small mt-0.5">{f.v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            {media && (
              <div className="col-span-12 lg:col-span-5 lg:pl-4 self-end enter" style={{ ['--d' as string]: '200ms' }}>
                <ViewTransition name={`media-${slug}`} share="morph" default="none">
                  <div>{media}</div>
                </ViewTransition>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="wrap grid-12 gap-y-10 mt-[clamp(2.5rem,6vw,4.5rem)]">
        <aside className="hidden lg:block lg:col-span-3">
          <ChapterNav chapters={chapters} />
        </aside>
        <div className="col-span-12 lg:col-span-9 min-w-0">
          <section aria-labelledby="summary-title" className="bg-paper-deep border-l-2 border-accent px-5 sm:px-7 py-6">
            <h2 id="summary-title" className="t-label">
              In 30 seconds
            </h2>
            <ul className="mt-3 space-y-2.5 t-body">
              {summary.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span aria-hidden className="t-data text-accent pt-0.5">
                    {i + 1}
                  </span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
            {project && <p className="mt-4 t-small text-ink-2">Evidence: {project.evidence}</p>}
          </section>
          {children}
        </div>
      </div>

      <nav aria-label="More work" className="wrap mt-[clamp(4rem,8vw,6rem)] grid grid-cols-1 sm:grid-cols-2 border-t border-ink/70">
        {prev ? (
          <Link href={`/work/${prev.slug}`} className="group py-6 sm:pr-6 border-b sm:border-b-0 border-rule-soft">
            <span className="t-small text-ink-2">← Previous</span>
            <span className="block t-h3 mt-1 group-hover:text-accent transition-colors">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`/work/${next.slug}`} className="group py-6 sm:pl-6 sm:text-right sm:border-l border-rule-soft">
            <span className="t-small text-ink-2">Next →</span>
            <span className="block t-h3 mt-1 group-hover:text-accent transition-colors">{next.title}</span>
          </Link>
        )}
      </nav>
    </article>
  );
}

/** Chapter heading with its anchor; the rule draws on reveal. */
export function Chapter({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24 mt-[clamp(3.5rem,7vw,5.5rem)]">
      <div aria-hidden data-reveal="rule" className="h-px bg-ink/70" />
      <h2 id={`${id}-h`} className="t-h2 mt-5 flex gap-4 items-baseline" data-reveal="rise">
        <span className="t-data text-accent text-[0.95rem]">{String(n).padStart(2, '0')}</span>
        {title}
      </h2>
      <div className="mt-6 space-y-5 t-body">{children}</div>
    </section>
  );
}

/** Text at a readable measure inside a chapter. */
export function P({ children }: { children: React.ReactNode }) {
  return <p className="max-w-[44rem]">{children}</p>;
}

/** Numbered figure with a provenance line. */
export function Figure({ n, caption, source, children }: { n: string; caption: React.ReactNode; source?: string; children: React.ReactNode }) {
  return (
    <figure className="my-8" data-reveal="fade">
      {children}
      <figcaption className="mt-3 t-small text-ink-2 max-w-[46rem]">
        <span className="text-ink">Fig. {n}</span> {caption}
        {source && <span className="block mt-1 t-data text-[11.5px] break-words">Source: {source}</span>}
      </figcaption>
    </figure>
  );
}

/** Method note or caveat set apart from the argument. */
export function Note({ children, label = 'Note' }: { children: React.ReactNode; label?: string }) {
  return (
    <aside className="border-l border-rule pl-4 t-small text-ink-2 max-w-[44rem]">
      <span className="font-medium text-ink">{label}. </span>
      {children}
    </aside>
  );
}
