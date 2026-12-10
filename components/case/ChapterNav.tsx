'use client';
import { useEffect, useState } from 'react';
import type { Chapter } from './CaseShell';

/** Sticky chapter list; highlights the chapter currently in view. */
export default function ChapterNav({ chapters }: { chapters: Chapter[] }) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const els = chapters.map((c) => document.getElementById(c.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: '-20% 0px -60% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [chapters]);
  return (
    <nav aria-label="Chapters" className="sticky top-24">
      <p className="t-label">Chapters</p>
      <ol className="mt-3 border-l border-rule-soft">
        {chapters.map((c, i) => (
          <li key={c.id}>
            <a
              href={`#${c.id}`}
              aria-current={active === c.id ? 'true' : undefined}
              className={`block -ml-px pl-4 py-1.5 t-small border-l transition-colors duration-200 ${
                active === c.id ? 'border-accent text-ink' : 'border-transparent text-ink-2 hover:text-ink'
              }`}
            >
              <span className="t-data text-[11px] mr-2 opacity-70">{String(i + 1).padStart(2, '0')}</span>
              {c.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
