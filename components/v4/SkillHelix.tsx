'use client';
/**
 * Skills on a helix: the page's one spiral interaction. The content is an ordinary list (each skill, the project that
 * shows it and a link), which is what the server renders and what reduced motion, no JavaScript and screen readers
 * get. With motion on, the names are threaded on a drawn helix whose turn follows the page's scroll position:
 * nothing moves unless the reader scrolls, drags across it or moves through it with the keyboard (Tab, or the arrow
 * keys inside the list), and each of those only scrolls the page. Text faces the reader at every angle; the helix
 * opens round the front name so its project and evidence line can sit under it.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { Skill } from '@/data/skills';
import { isReduced, subscribe } from './mode';

const PER_TURN = 7;
const STEP = (Math.PI * 2) / PER_TURN;

export default function SkillHelix({
  skills,
  titles,
  also,
}: {
  skills: readonly Skill[];
  titles: Record<Skill['project'], string>;
  also: readonly string[];
}) {
  // the server and the first client render show the plain list; motion is decided after hydration
  const reduced = useSyncExternalStore(subscribe, isReduced, () => true);
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const wire = useRef<SVGSVGElement>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const box = root.current;
    const tr = track.current;
    const pinned = pin.current;
    const stage = stageRef.current;
    const svg = wire.current;
    const ol = list.current;
    if (!box || !tr || !pinned || !stage || !svg || !ol) return;
    const items = [...ol.children] as HTMLElement[];
    if (reduced) {
      delete box.dataset.helix;
      for (const li of items) {
        li.removeAttribute('style');
        delete li.dataset.front;
      }
      return;
    }
    box.dataset.helix = 'on';
    const [backPath, frontPath] = [...svg.querySelectorAll('path')];
    const n = items.length;
    const span = (n - 1) * STEP;
    let phi = 0;
    let target = 0;
    let raf = 0;
    let last = 0;
    let front = -1;
    let radius = 120;
    let gap = 40;
    let open = 46;
    let half = 180;
    let persp = 992;

    // height along the axis at angle th from the front: an even climb, opened round the front, more below it (where its
    // project and evidence line go) than above; smooth, so the wire has no kink at the front
    const yAt = (th: number) => {
      const u = th / STEP;
      return u * gap + open * (0.63 + 0.37 * Math.tanh(3 * u)) * Math.tanh(1.6 * u);
    };
    const measure = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      radius = Math.min(125, w * 0.26);
      gap = w < 420 ? 36 : 40;
      open = w < 420 ? 50 : 46;
      half = h / 2 - 8;
      persp = parseFloat(getComputedStyle(stage).perspective) || 992;
      // the wire: the curve every name travels along (fixed: turning moves the names along it, not the curve)
      svg.setAttribute('viewBox', `${-w / 2} ${-h / 2} ${w} ${h}`);
      const d = ['', ''];
      let side = -1;
      for (let th = -span - STEP; th <= span + STEP; th += STEP / 14) {
        const y = yAt(th);
        if (Math.abs(y) > half + 40) continue;
        const z = Math.cos(th) * radius;
        const k = persp / (persp - z);
        const s = z >= 0 ? 1 : 0;
        const pt = `${(Math.sin(th) * radius * k).toFixed(1)} ${(y * k).toFixed(1)}`;
        d[s] += (s === side ? 'L' : 'M') + pt;
        side = s;
      }
      backPath.setAttribute('d', d[0]);
      frontPath.setAttribute('d', d[1]);
    };
    const geometry = () => {
      const r = tr.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(pinned).top) || 0;
      return { r, run: r.height - pinned.offsetHeight, top };
    };
    const progress = () => {
      const { r, run, top } = geometry();
      return run > 0 ? Math.min(1, Math.max(0, (top - r.top) / run)) : 0;
    };
    const render = () => {
      for (let i = 0; i < n; i++) {
        const th = i * STEP - phi;
        const y = yAt(th);
        const near = (Math.cos(th) + 1) / 2;
        const fade = Math.max(0, 1 - (y / half) ** 4); // flat near the middle, so the neighbours keep their contrast
        const el = items[i];
        el.style.transform = `translate3d(${(Math.sin(th) * radius).toFixed(1)}px, ${y.toFixed(1)}px, ${(Math.cos(th) * radius).toFixed(1)}px)`;
        // Perspective and the dashed back wire convey depth. Keep every painted name readable.
        el.style.opacity = Math.abs(y) > half ? '0' : (0.80 + 0.20 * near).toFixed(3);
        el.style.pointerEvents = near > 0.8 && fade > 0.5 ? 'auto' : 'none';
      }
      const f = Math.min(n - 1, Math.max(0, Math.round(phi / STEP)));
      if (f !== front) {
        if (front >= 0) delete items[front].dataset.front;
        items[f].dataset.front = '';
        front = f;
      }
    };
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      phi += (target - phi) * (1 - Math.exp(-dt * 11));
      if (Math.abs(target - phi) < 1e-4) {
        phi = target;
        raf = 0;
      } else raf = requestAnimationFrame(step);
      render();
    };
    const kick = () => {
      target = progress() * span;
      if (!raf && target !== phi) {
        last = performance.now();
        raf = requestAnimationFrame(step);
      }
    };
    // every way of turning the helix scrolls the page to where that turn lives
    const scrollToTurn = (p: number) => {
      const { r, run, top } = geometry();
      window.scrollTo({ top: window.scrollY + r.top - top + Math.min(1, Math.max(0, p)) * run, behavior: 'instant' });
    };
    const onFocus = (e: FocusEvent) => {
      const i = items.indexOf((e.target as HTMLElement).closest('li') as HTMLElement);
      if (i >= 0) {
        scrollToTurn(i / (n - 1));
        // A keyboard user must see the focused link immediately, including a Home/End jump.
        cancelAnimationFrame(raf);
        raf = 0;
        phi = target = i * STEP;
        render();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      const i = items.indexOf((e.target as HTMLElement).closest('li') as HTMLElement);
      if (i < 0) return;
      const next = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      items[Math.min(n - 1, Math.max(0, next))].querySelector('a')?.focus({ preventScroll: true });
    };
    // a sideways drag turns it (vertical swipes stay the browser's own scroll: touch-action pan-y)
    let drag: { id: number; x: number; moved: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, moved: false };
    };
    const onMove = (e: PointerEvent) => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 6) return;
      if (!drag.moved) stage.setPointerCapture(e.pointerId);
      drag.moved = true;
      drag.x = e.clientX;
      const { run } = geometry();
      window.scrollBy({ top: (-dx * 0.012 * run) / span, behavior: 'instant' });
    };
    const onUp = (e: PointerEvent) => {
      if (drag?.id !== e.pointerId) return;
      if (drag.moved && stage.hasPointerCapture(e.pointerId)) {
        stage.releasePointerCapture(e.pointerId);
        // the click that ends a drag is not a click on a link
        const swallow = (c: MouseEvent) => c.preventDefault();
        stage.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => stage.removeEventListener('click', swallow, { capture: true }), 0);
      }
      drag = null;
    };
    const onLeave = () => { if (!drag?.moved) drag = null; };
    const onResize = () => {
      measure();
      kick();
      render();
    };

    measure();
    phi = target = progress() * span;
    render();
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', onResize);
    ol.addEventListener('focusin', onFocus);
    ol.addEventListener('keydown', onKey);
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerleave', onLeave);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', onResize);
      ol.removeEventListener('focusin', onFocus);
      ol.removeEventListener('keydown', onKey);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
    };
  }, [reduced]);

  return (
    <div ref={root} className="v4-skills">
      <div ref={track} className="v4-helix-track">
        <div ref={pin} className="v4-helix-pin">
          <h2 className="v4-h3" id="v4-skills">
            Skills, and where they show
          </h2>
          <p className="v4-skills-note">
            The skills on my résumé that one of these projects demonstrates, each with the project that shows it.
            <span className="v4-helix-hint"> Scroll, drag sideways or use the arrow keys to turn the list.</span>
          </p>
          <div ref={stageRef} className="v4-helix-stage">
            <svg ref={wire} className="v4-helix-wire" aria-hidden focusable="false">
              <path className="v4-wire-back" />
              <path className="v4-wire-front" />
            </svg>
            <ol ref={list} className="v4-helix" aria-labelledby="v4-skills">
              {skills.map((s) => (
                <li key={s.name} className="v4-skill">
                  <span className="v4-skill-name">{s.name}</span>
                  <span className="v4-skill-ev">
                    <a href={`/work/${s.project}`} aria-label={`${s.name}: ${titles[s.project]}`}>
                      {titles[s.project]}
                    </a>
                    : {s.evidence}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <p className="v4-skills-also">Also on the résumé, not shown by a project here: {also.join(', ')}.</p>
    </div>
  );
}
