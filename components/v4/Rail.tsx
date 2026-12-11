'use client';
import { useEffect, useState } from 'react';

/**
 * A small fixed index of the homepage's chapters (wide screens only): any chapter is one click away without
 * scrolling through the journey, and the current one is marked. Plain anchors, so the browser's back button and
 * the URL fragment behave as usual.
 */
export default function Rail({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    const pick = () => {
      // the chapter whose section holds the middle of the viewport
      const mid = window.innerHeight * 0.5;
      let cur: string | null = null;
      for (const el of els) {
        const sec = el.closest('section') ?? el;
        const r = sec.getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) cur = el.id;
      }
      setActive((a) => (a === cur ? a : cur));
    };
    pick();
    window.addEventListener('scroll', pick, { passive: true });
    window.addEventListener('resize', pick);
    return () => {
      window.removeEventListener('scroll', pick);
      window.removeEventListener('resize', pick);
    };
  }, [items]);
  return (
    <nav className="v4-rail" aria-label="Chapters" data-shown={active ? '' : undefined}>
      <ol>
        {items.map((i, n) => (
          <li key={i.id}>
            <a href={`#${i.id}`} aria-current={active === i.id ? 'location' : undefined}>
              <span className="v4-rail-n" aria-hidden>
                {n < 4 ? String(n + 1).padStart(2, '0') : '·'}
              </span>
              <span className="v4-rail-t">{i.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
