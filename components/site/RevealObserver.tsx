'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/**
 * One IntersectionObserver for every [data-reveal] element on the page. It marks an element once
 * (data-in) and stops watching it, so nothing replays on later scrolls. The CSS in globals.css does the
 * rest. Nothing is hidden until this has run and set html.reveal-ready, so with JavaScript off, or before
 * hydration, content is simply visible.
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
    // Reduced motion: everything is simply in its final state; nothing is hidden or waits for scroll.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Arm without transitions, so elements already hidden by arming don't animate backwards first.
    const root = document.documentElement;
    root.classList.add('reveal-ready', 'reveal-arming');
    const arm = requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('reveal-arming')));
    const scan = () =>
      document.querySelectorAll('[data-reveal]:not([data-in])').forEach((el) => (still ? el.setAttribute('data-in', '') : io.observe(el)));
    scan();
    // pick up content that mounts later (client components, route changes)
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(arm);
      root.classList.remove('reveal-arming');
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);
  return null;
}
