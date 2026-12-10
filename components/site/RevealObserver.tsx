'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/**
 * One IntersectionObserver for every [data-reveal] element on the page. It marks an element once
 * (data-in) and stops watching it, so nothing replays on later scrolls. The CSS in globals.css does the
 * rest; with JavaScript off, or before this runs, content is simply visible.
 */
export default function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.setAttribute('data-in', '');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.01 },
    );
    const scan = () => document.querySelectorAll('[data-reveal]:not([data-in])').forEach((el) => io.observe(el));
    scan();
    // pick up content that mounts later (client components, route changes)
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);
  return null;
}
