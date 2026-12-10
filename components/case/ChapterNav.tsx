'use client';
import { useEffect, useState } from 'react';
import type { Chapter } from './CaseShell';

/** Sticky chapter list; highlights the chapter currently in view. */
export default function ChapterNav({ chapters }: { chapters: Chapter[] }) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    // The active chapter is the last one whose heading has passed 30% of the viewport; none above the first.
    const els = chapters.map((c) => document.getElementById(c.id)).filter(Boolean) as HTMLElement[];
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.3;
      let id: string | null = null;
      for (const el of els) if (el.getBoundingClientRect().top <= line) id = el.id;
      setActive(id);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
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
              <span className="t-data text-[11px] mr-2 text-ink-2">{String(i + 1).padStart(2, '0')}</span>
              {c.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
