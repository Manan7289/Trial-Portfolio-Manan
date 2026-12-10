'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { RESUME_PDF } from '@/data/site';
import { EASE_OUT, DUR } from '@/lib/motion';

const LINKS = [
  { href: '/#work', id: 'work', label: 'Work' },
  { href: '/#notes', id: 'notes', label: 'Notes' },
  { href: '/#about', id: 'about', label: 'About' },
  { href: '/#contact', id: 'contact', label: 'Contact' },
];

export default function Nav() {
  const pathname = usePathname();
  const onHome = pathname === '/';
  const [homeActive, setActive] = useState<string | null>(null);
  const active = onHome ? homeActive : pathname.startsWith('/work') ? 'work' : pathname.startsWith('/notes') ? 'notes' : null;
  const [open, setOpen] = useState(false);
  // close the mobile menu on navigation (state adjusted during render, not in an effect)
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
  }
  const barRef = useRef<HTMLDivElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);

  // Active section on the home page; on other routes, the section the route belongs to
  useEffect(() => {
    if (!onHome) return;
    const els = LINKS.map((l) => document.getElementById(l.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
        else if (window.scrollY < window.innerHeight * 0.5) setActive(null);
      },
      { rootMargin: '-35% 0px -55% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [onHome, pathname]);

  // Reading progress: one passive listener, rAF-throttled, writes a transform only
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        menuBtn.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="bg-paper/90 backdrop-blur-[6px] border-b border-rule-soft">
        <nav aria-label="Primary" className="wrap flex h-16 items-center justify-between gap-6">
          <Link href="/" className="group flex items-baseline gap-3" aria-label="Manan Garg, home">
            <Monogram />
            <span className="hidden sm:inline font-serif text-[1.15rem] tracking-[-0.01em]">Manan Garg</span>
          </Link>

          <ul className="hidden md:flex items-center gap-1">
            {LINKS.map((l) => (
              <li key={l.id} className="relative">
                <Link
                  href={l.href}
                  aria-current={active === l.id ? (onHome ? 'location' : 'page') : undefined}
                  className={`relative block px-3 py-2 text-[0.9375rem] transition-colors duration-150 ${
                    active === l.id ? 'text-ink' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {l.label}
                  {active === l.id && (
                    <motion.span
                      layoutId="nav-indicator"
                      className="absolute left-3 right-3 -bottom-px h-[2px] bg-accent"
                      transition={{ type: 'spring', stiffness: 520, damping: 42 }}
                    />
                  )}
                </Link>
              </li>
            ))}
            <li className="ml-3">
              <a href={RESUME_PDF} target="_blank" rel="noopener" className="btn btn-ghost !min-h-9 !py-1.5 !px-3.5 !text-[0.875rem]">
                Resume <span className="arrow arrow-up" aria-hidden>↗</span>
              </a>
            </li>
          </ul>

          <button
            ref={menuBtn}
            type="button"
            className="md:hidden -mr-2 px-2 py-2 text-[0.9375rem]"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? 'Close' : 'Menu'}
          </button>
        </nav>
        <div aria-hidden className="h-px origin-left bg-accent will-change-transform" ref={barRef} style={{ transform: 'scaleX(0)' }} />
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: DUR.ui, ease: EASE_OUT }}
            className="md:hidden bg-paper border-b border-rule shadow-[0_24px_40px_-28px_rgb(28_34_32/0.4)]"
          >
            <ul className="wrap py-4">
              {LINKS.map((l, i) => (
                <motion.li
                  key={l.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: DUR.ui, ease: EASE_OUT, delay: 0.03 * i }}
                >
                  <Link href={l.href} onClick={() => setOpen(false)} className="flex items-baseline justify-between py-3 border-b border-rule-soft">
                    <span className="font-serif text-3xl tracking-tight">{l.label}</span>
                    <span className="arrow text-ink-2" aria-hidden>→</span>
                  </Link>
                </motion.li>
              ))}
              <li className="pt-5">
                <a href={RESUME_PDF} target="_blank" rel="noopener" className="btn btn-solid w-full justify-between">
                  Resume (PDF) <span aria-hidden>↗</span>
                </a>
              </li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

/** Typographic monogram: M and G on one baseline, cut by a hairline like a flight path. */
export function Monogram({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden className={`relative inline-flex items-baseline font-serif text-[1.35rem] leading-none tracking-[-0.06em] ${className}`}>
      <span>M</span>
      <span className="text-accent">G</span>
      <span className="absolute left-[-2px] right-[-3px] top-[58%] h-px bg-ink/70 origin-left transition-transform duration-300 group-hover:scale-x-110" />
    </span>
  );
}
