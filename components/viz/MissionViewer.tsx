'use client';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { MISSIONS, type Mission, type V3, drawPos, fmtOutcome, indexAt, lerp3, missionUrl } from '@/lib/mission';
import { PLAYBACK_SPEEDS } from '@/lib/motion';

/**
 * Replays signed dronecore SITL records (ArduCopter 4.7.2 / PX4 1.16 SIH) as SVG.
 * One requestAnimationFrame loop writes attributes directly; React re-renders only when the mode or the
 * latest event changes. Pauses off-screen and in background tabs. Positions between the ~1 Hz log samples
 * are linear interpolation for display only; readouts say so.
 */

type View = 'plan' | 'oblique';
const COS30 = Math.cos(Math.PI / 6);

function proj(p: V3, k: number): [number, number] {
  // k = 0: plan view (east right, north up). k = 1: oblique isometric view. Blended linearly for the transition.
  const pu = p[0];
  const pv = -p[1];
  const ou = (p[0] - p[1]) * COS30;
  const ov = (p[0] + p[1]) * 0.5 - p[2];
  return [pu + (ou - pu) * k, pv + (ov - pv) * k];
}

const MODE_TONE: Record<string, string> = {
  PREFLIGHT: '#55605b',
  ARMING: '#55605b',
  TAKEOFF: '#8fa596',
  MISSION: '#e9e6dc',
  RTL: '#e0885e',
  LAND: '#a3aaa3',
  DISARMED: '#55605b',
  HOLD: '#e0885e',
  ASSESS: '#e0885e',
  DIVERT: '#e0885e',
};
const tone = (m: string) => MODE_TONE[m] ?? '#c9c4b6';
/** Tones too dark for the plate's dark text; the badge switches to light text on these. */
const DARK_TONES = new Set(['#55605b']);

/**
 * Loads a recording. A `seed` passed from the server is used without a fetch, so the first render already has the
 * viewer's full height (no layout shift, and scroll restoration lands where the reader left). While another recording
 * loads, the last one stays on screen instead of collapsing to a placeholder.
 */
function useMission(demo: string, ap: 'ardupilot' | 'px4', seed?: Mission) {
  const key = `${demo}-${ap}`;
  const [state, setState] = useState<{ key: string; mission: Mission | null; error: boolean }>(
    seed ? { key: seed.id, mission: seed, error: false } : { key: '', mission: null, error: false },
  );
  useEffect(() => {
    if (state.key === key && state.mission) return;
    let alive = true;
    fetch(missionUrl(demo, ap))
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((m: Mission) => alive && setState({ key, mission: m, error: false }))
      .catch(() => alive && setState((s) => ({ key, mission: s.mission, error: true })));
    return () => {
      alive = false;
    };
    // state is read only to skip a fetch for what is already loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, ap, key]);
  return { mission: state.mission, error: state.key === key && state.error, loading: state.key !== key };
}

const REDUCED_Q = '(prefers-reduced-motion: reduce)';
function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia(REDUCED_Q);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
const getReduced = () => window.matchMedia(REDUCED_Q).matches;

export default function MissionViewer({
  initial = 'demo-5c-compass',
  id = 'mission',
  seed,
}: {
  initial?: string;
  id?: string;
  /** the initial recording (ArduCopter), passed from a server component */
  seed?: unknown;
}) {
  const [demo, setDemo] = useState(initial);
  const [ap, setAp] = useState<'ardupilot' | 'px4'>('ardupilot');
  const [view, setView] = useState<View>('oblique');
  const [speed, setSpeed] = useState<number>(4);
  const [playing, setPlaying] = useState(false);
  const reduced = useSyncExternalStore(subscribeReduced, getReduced, () => false);
  const { mission, error, loading } = useMission(demo, ap, seed as Mission | undefined);

  return (
    <div className="plate survey rounded-[2px] border border-plate-rule" id={id} aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-plate-rule">
        <div className="seg" role="group" aria-label="Recorded mission">
          {MISSIONS.map((m) => (
            <button key={m.demo} type="button" aria-pressed={demo === m.demo} onClick={() => setDemo(m.demo)}>
              {m.title}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="seg" role="group" aria-label="Autopilot firmware">
            {(['ardupilot', 'px4'] as const).map((a) => (
              <button key={a} type="button" aria-pressed={ap === a} onClick={() => setAp(a)}>
                {a === 'ardupilot' ? 'ArduCopter' : 'PX4'}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="View">
            {(['plan', 'oblique'] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
                {v === 'plan' ? 'Plan' : 'Oblique'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <p className="px-5 pt-3 t-small text-accent-light">That recording could not be loaded; showing the previous one.</p>}
      {mission ? (
        <Replay
          key={mission.id}
          mission={mission}
          view={view}
          speed={speed}
          setSpeed={setSpeed}
          playing={playing}
          setPlaying={setPlaying}
          reduced={reduced}
        />
      ) : (
        <div className="aspect-[16/10] md:aspect-[16/8] grid place-items-center t-data text-plate-ink-2">
          {error ? 'The recording could not be loaded.' : 'Loading the recording…'}
        </div>
      )}
    </div>
  );
}

function Replay({
  mission,
  view,
  speed,
  setSpeed,
  playing,
  setPlaying,
  reduced,
}: {
  mission: Mission;
  view: View;
  speed: number;
  setSpeed: (n: number) => void;
  playing: boolean;
  setPlaying: (b: boolean | ((p: boolean) => boolean)) => void;
  reduced: boolean;
}) {
  const S = mission.samples;
  const t0 = S[0][0];
  const t1 = S[S.length - 1][0];
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const progRef = useRef<SVGPathElement>(null);
  const desRef = useRef<SVGPathElement>(null);
  const shadowRef = useRef<SVGPathElement>(null);
  const markerRef = useRef<SVGGElement>(null);
  const markerShadowRef = useRef<SVGCircleElement>(null);
  const dropRef = useRef<SVGLineElement>(null);
  const eventDotsRef = useRef<SVGGElement>(null);
  const scrubRef = useRef<HTMLInputElement>(null);
  const headRef = useRef<SVGLineElement>(null);
  const gridRef = useRef<SVGPathElement>(null);
  const out = useRef<Record<string, HTMLElement | null>>({});
  const tRef = useRef(reduced ? t1 : t0);
  const kRef = useRef(view === 'oblique' ? 1 : 0);
  const [cursor, setCursor] = useState({ mode: 0, ev: 0 });
  const cursorRef = useRef(cursor);
  const [atEnd, setAtEnd] = useState(reduced);

  // Pre-computed per-sample data
  const pts = useMemo(() => S.map((s) => drawPos(s) ?? ([0, 0, 0] as V3)), [S]);
  const des = useMemo(() => S.map((s) => s[4]), [S]);
  const cum = useMemo(() => {
    // cumulative 3D distance, so the drawn line advances with the marker independent of projection
    const c = [0];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      c.push(c[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    return c;
  }, [pts]);
  const total = cum[cum.length - 1] || 1;
  const decisionsAt = useMemo(
    () =>
      mission.decisions
        .filter((d) => d.kind !== 'PREFLIGHT')
        .map((d) => {
          const i = indexAt(S, d.t);
          const j = Math.min(i + 1, S.length - 1);
          const k = Math.min(1, Math.max(0, (d.t - S[i][0]) / (S[j][0] - S[i][0] || 1)));
          return { ...d, p: lerp3(pts[i], pts[j], k) };
        }),
    [mission.decisions, S, pts],
  );

  const extent = useMemo(() => {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const f = (v: number, up: boolean) => (up ? Math.ceil(v / 10) * 10 + 10 : Math.floor(v / 10) * 10 - 10);
    return {
      x0: f(Math.min(...xs), false),
      x1: f(Math.max(...xs), true),
      y0: f(Math.min(...ys), false),
      y1: f(Math.max(...ys), true),
    };
  }, [pts]);

  const bounds = useCallback(
    (k: number) => {
      let minU = Infinity;
      let minV = Infinity;
      let maxU = -Infinity;
      let maxV = -Infinity;
      const add = (p: V3) => {
        const [u, v] = proj(p, k);
        minU = Math.min(minU, u);
        maxU = Math.max(maxU, u);
        minV = Math.min(minV, v);
        maxV = Math.max(maxV, v);
      };
      pts.forEach(add);
      pts.forEach((p) => add([p[0], p[1], 0]));
      des.forEach((d) => d && add(d));
      const w = maxU - minU;
      const h = maxV - minV;
      const pad = Math.max(w, h) * 0.1 + 4;
      // keep the frame's aspect so short, tall paths do not become slivers
      const W = Math.max(w + pad * 2, (h + pad * 2) * 1.7);
      const H = Math.max(h + pad * 2, W / 1.7);
      const cu = (minU + maxU) / 2;
      const cv = (minV + maxV) / 2;
      return [cu - W / 2, cv - H / 2, W, H] as const;
    },
    [pts, des],
  );

  const geometry = useCallback(
    (k: number) => {
      const d = (arr: (V3 | null)[]) => {
        let s = '';
        let pen = false;
        for (const p of arr) {
          if (!p) {
            pen = false;
            continue;
          }
          const [u, v] = proj(p, k);
          s += `${pen ? 'L' : 'M'}${u.toFixed(2)} ${v.toFixed(2)}`;
          pen = true;
        }
        return s;
      };
      const g: string[] = [];
      for (let x = extent.x0; x <= extent.x1; x += 10) {
        const a = proj([x, extent.y0, 0], k);
        const b = proj([x, extent.y1, 0], k);
        g.push(`M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`);
      }
      for (let y = extent.y0; y <= extent.y1; y += 10) {
        const a = proj([extent.x0, y, 0], k);
        const b = proj([extent.x1, y, 0], k);
        g.push(`M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`);
      }
      return {
        path: d(pts),
        shadow: d(pts.map((p) => [p[0], p[1], 0] as V3)),
        des: d(des),
        grid: g.join(''),
        vb: bounds(k),
      };
    },
    [pts, des, bounds, extent],
  );

  // Draw the state at time t with projection blend k
  const frame = useCallback(
    (t: number, k: number, redrawGeometry: boolean) => {
      if (redrawGeometry) {
        const g = geometry(k);
        svgRef.current?.setAttribute('viewBox', g.vb.map((n) => n.toFixed(2)).join(' '));
        pathRef.current?.setAttribute('d', g.path);
        progRef.current?.setAttribute('d', g.path);
        shadowRef.current?.setAttribute('d', g.shadow);
        desRef.current?.setAttribute('d', g.des);
        gridRef.current?.setAttribute('d', g.grid);
        shadowRef.current?.setAttribute('opacity', String(k));
        eventDotsRef.current?.querySelectorAll('circle').forEach((c, i) => {
          const [u, v] = proj(decisionsAt[i].p, k);
          c.setAttribute('cx', u.toFixed(2));
          c.setAttribute('cy', v.toFixed(2));
        });
        const sw = Math.max(g.vb[2], g.vb[3]) / 300;
        svgRef.current?.style.setProperty('--sw', sw.toFixed(3));
      }
      const i = indexAt(S, t);
      const j = Math.min(i + 1, S.length - 1);
      const span = S[j][0] - S[i][0] || 1;
      const f = Math.min(1, Math.max(0, (t - S[i][0]) / span));
      const p = lerp3(pts[i], pts[j], f);
      const [u, v] = proj(p, k);
      const [su, sv] = proj([p[0], p[1], 0], k);
      markerRef.current?.setAttribute('transform', `translate(${u.toFixed(2)} ${v.toFixed(2)})`);
      markerShadowRef.current?.setAttribute('cx', su.toFixed(2));
      markerShadowRef.current?.setAttribute('cy', sv.toFixed(2));
      markerShadowRef.current?.setAttribute('opacity', String(0.6 * k));
      dropRef.current?.setAttribute('x1', u.toFixed(2));
      dropRef.current?.setAttribute('y1', v.toFixed(2));
      dropRef.current?.setAttribute('x2', su.toFixed(2));
      dropRef.current?.setAttribute('y2', sv.toFixed(2));
      dropRef.current?.setAttribute('opacity', String(0.5 * k));
      const len = cum[i] + (cum[j] - cum[i]) * f;
      progRef.current?.setAttribute('stroke-dashoffset', String(1 - len / total));

      // readouts: recorded fields come from the nearer sample; position is interpolated
      const s = S[f < 0.5 ? i : j];
      const truth = s[2];
      const est = s[3];
      const errM = truth && est ? Math.hypot(truth[0] - est[0], truth[1] - est[1], truth[2] - est[2]) : null;
      const vel = Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]) / span;
      const o = out.current;
      if (!o.t && rootRef.current) {
        rootRef.current.querySelectorAll<HTMLElement>('[data-out]').forEach((n) => {
          o[n.dataset.out as string] = n;
        });
      }
      if (o.t) o.t.textContent = `T+${(t - t0).toFixed(1).padStart(5, '0')} s`;
      if (o.pos) o.pos.textContent = `${p[0].toFixed(1)} E · ${p[1].toFixed(1)} N · ${p[2].toFixed(1)} up`;
      if (o.alt) o.alt.textContent = `${p[2].toFixed(1)} m`;
      if (o.vel) o.vel.textContent = `${vel.toFixed(1)} m/s`;
      if (o.err) o.err.textContent = errM == null ? '—' : `${errM.toFixed(2)} m`;
      if (o.sig) o.sig.textContent = s[5] == null ? '—' : `${s[5].toFixed(2)} m`;
      if (o.gnss) o.gnss.textContent = s[7] == null ? '—' : s[7] ? 'healthy' : 'lost';
      if (o.failed) o.failed.textContent = s[8]?.length ? s[8].join(', ') : 'none';
      if (o.conf) o.conf.textContent = s[6] ?? '—';
      const frac = (t - t0) / (t1 - t0 || 1);
      if (scrubRef.current && document.activeElement !== scrubRef.current) scrubRef.current.value = String(t);
      scrubRef.current?.setAttribute('aria-valuetext', `T plus ${Math.round(t - t0)} seconds, ${mission.modes[s[1]]}`);
      headRef.current?.setAttribute('x1', (frac * 1000).toFixed(1));
      headRef.current?.setAttribute('x2', (frac * 1000).toFixed(1));

      // low-frequency React state: mode and latest event
      let ev = 0;
      while (ev < mission.events.length - 1 && mission.events[ev + 1][0] <= t) ev++;
      const mode = s[1];
      if (mode !== cursorRef.current.mode || ev !== cursorRef.current.ev) {
        cursorRef.current = { mode, ev };
        setCursor({ mode, ev });
      }
    },
    [S, pts, cum, total, t0, t1, geometry, decisionsAt, mission.modes, mission.events],
  );

  // initial draw
  useEffect(() => {
    frame(tRef.current, kRef.current, true);
  }, [frame]);

  // smooth projection change between plan and oblique (Level 2 motion, 700 ms)
  useEffect(() => {
    const target = view === 'oblique' ? 1 : 0;
    const from = kRef.current;
    if (from === target) return;
    if (reduced) {
      kRef.current = target;
      frame(tRef.current, target, true);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const step = (now: number) => {
      const x = Math.min(1, (now - start) / 700);
      kRef.current = from + (target - from) * ease(x);
      frame(tRef.current, kRef.current, true);
      if (x < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [view, reduced, frame]);

  // autoplay once when first visible (never for reduced motion)
  useEffect(() => {
    if (reduced) return;
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setPlaying(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced, setPlaying]);

  // playback loop: runs only while playing, visible and the tab is shown
  useEffect(() => {
    if (!playing) return;
    const el = rootRef.current;
    let raf = 0;
    let last = 0;
    let visible = true;
    let shown = !document.hidden;
    if (tRef.current >= t1) tRef.current = t0;
    const tick = (now: number) => {
      raf = 0;
      if (!last) setAtEnd(false);
      if (!visible || !shown) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      tRef.current = Math.min(t1, tRef.current + dt * speed);
      frame(tRef.current, kRef.current, false);
      if (tRef.current >= t1) {
        setAtEnd(true);
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    const resume = () => {
      if (visible && shown && !raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      resume();
    });
    if (el) io.observe(el);
    const onVis = () => {
      shown = !document.hidden;
      resume();
    };
    document.addEventListener('visibilitychange', onVis);
    resume();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [playing, speed, frame, t0, t1, setPlaying]);

  const onScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    tRef.current = Number(e.target.value);
    setAtEnd(tRef.current >= t1);
    frame(tRef.current, kRef.current, false);
  };

  // altitude trace and mode bands for the timeline
  const trace = useMemo(() => {
    const zs = pts.map((p) => p[2]);
    const zmax = Math.max(5, ...zs);
    const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * 1000;
    const y = (z: number) => 70 - (z / zmax) * 60;
    const d = S.map((s, i) => `${i ? 'L' : 'M'}${x(s[0]).toFixed(1)} ${y(pts[i][2]).toFixed(1)}`).join('');
    const bands: { x0: number; x1: number; mode: string }[] = [];
    S.forEach((s, i) => {
      const m = mission.modes[s[1]];
      const next = x(S[Math.min(i + 1, S.length - 1)][0]);
      const last = bands[bands.length - 1];
      if (last && last.mode === m) last.x1 = next;
      else bands.push({ x0: x(s[0]), x1: next, mode: m });
    });
    return {
      d,
      zmax,
      bands,
      ticks: decisionsAt.map((dd) => ({ x: x(dd.t), kind: dd.kind })),
    };
  }, [S, pts, t0, t1, mission.modes, decisionsAt]);

  const m = mission.metrics;
  const fault = m.fault_responses?.[0];
  const mode = mission.modes[cursor.mode];
  const recent = mission.events.slice(Math.max(0, cursor.ev - 2), cursor.ev + 1);
  const sw = (n: number) => ({ strokeWidth: `calc(var(--sw) * ${n})` });
  const r = (n: number) => ({ r: `calc(var(--sw) * ${n})` }) as React.CSSProperties;

  return (
    <div ref={rootRef}>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="relative min-w-0 border-b lg:border-b-0 lg:border-r border-plate-rule">
          <svg
            ref={svgRef}
            className="block w-full aspect-[16/11] sm:aspect-[16/9.4]"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={`${mission.title}: recorded ${mission.autopilot} ${mission.firmware} software-in-the-loop flight, ${Math.round(m.duration_s)} seconds. Outcome: ${fmtOutcome(m.outcome)}.`}
            style={{ ['--sw' as string]: '0.4' }}
          >
            <path ref={gridRef} fill="none" stroke="rgb(233 230 220 / 0.08)" style={sw(0.6)} />
            <path ref={shadowRef} fill="none" stroke="rgb(233 230 220 / 0.22)" strokeDasharray="1 1.5" style={sw(0.8)} />
            <path ref={desRef} fill="none" stroke="#8fa596" strokeOpacity={0.6} strokeDasharray="2 2" style={sw(0.9)} />
            <path ref={pathRef} fill="none" stroke="rgb(233 230 220 / 0.25)" strokeLinejoin="round" style={sw(1.1)} />
            <path
              ref={progRef}
              fill="none"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1}
              stroke="#e0885e"
              strokeLinejoin="round"
              strokeLinecap="round"
              style={sw(2)}
            />
            <g ref={eventDotsRef}>
              {decisionsAt.map((d, i) => (
                <circle
                  key={i}
                  style={{ ...r(3.2), ...sw(1) }}
                  fill={d.kind === 'RECOVERY' || d.kind === 'HEALTH' ? '#e0885e' : '#161b1a'}
                  stroke="#e9e6dc"
                >
                  <title>{`T+${(d.t - t0).toFixed(1)} s · ${d.kind}: ${d.summary}`}</title>
                </circle>
              ))}
            </g>
            <line ref={dropRef} stroke="#e9e6dc" strokeDasharray="1 1" style={sw(0.7)} />
            <circle ref={markerShadowRef} fill="#000" style={r(2.4)} />
            <g ref={markerRef}>
              <circle fill="rgb(224 136 94 / 0.18)" style={r(7)} />
              <circle fill="#e9e6dc" style={r(2.2)} />
            </g>
          </svg>
          <div className="absolute left-4 top-3 t-data text-plate-ink pointer-events-none" aria-hidden>
            <span data-out="t">T+000.0 s</span>
            <span
              className="ml-3 px-1.5 py-0.5 rounded-[1px] transition-colors duration-200"
              style={{ background: tone(mode), color: DARK_TONES.has(tone(mode)) ? '#e9e6dc' : '#161b1a' }}
            >
              {mode}
            </span>
          </div>
          <div className="absolute right-4 top-3 t-data text-[11.5px] text-plate-ink-2 pointer-events-none hidden sm:block" aria-hidden>
            {view === 'plan' ? 'plan · north up · 10 m grid' : 'oblique · 10 m grid'}
          </div>
          <div
            className="px-4 pb-3 pt-1 sm:p-0 sm:absolute sm:left-4 sm:right-4 sm:bottom-3 flex flex-wrap gap-x-4 gap-y-1 t-data text-[11.5px] text-plate-ink-2 pointer-events-none"
            aria-hidden
          >
            <span>
              <span className="inline-block w-4 h-[2px] align-middle bg-accent-light mr-1.5" />
              flown (simulator truth)
            </span>
            <span>
              <span className="inline-block w-4 border-t border-dashed border-[#8fa596] align-middle mr-1.5" />
              commanded setpoints
            </span>
            <span>
              <span className="inline-block w-2 h-2 rounded-full bg-accent-light align-middle mr-1.5" />
              fault or recovery
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5 t-data grid grid-cols-2 lg:grid-cols-1 gap-x-6 content-start">
          <div>
            <p className="t-label !text-[11px] uppercase tracking-[0.08em] pb-1.5 mb-3 border-b border-plate-rule">Simulator truth</p>
            <dl className="grid content-start gap-y-3">
              <Readout label="Position, local ENU">
                <span data-out="pos">—</span>
              </Readout>
              <Readout label="Altitude">
                <span data-out="alt">—</span>
              </Readout>
              <Readout label="Ground speed (derived)">
                <span data-out="vel">—</span>
              </Readout>
            </dl>
          </div>
          <div className="lg:mt-6">
            <p className="t-label !text-[11px] uppercase tracking-[0.08em] pb-1.5 mb-3 border-b border-plate-rule">
              What dronecore believed
            </p>
            <dl className="grid content-start gap-y-3">
              <Readout label="Its error vs truth">
                <span data-out="err">—</span>
              </Readout>
              <Readout label="Its reported σ">
                <span data-out="sig">—</span>
              </Readout>
              <Readout label="Nav confidence">
                <span data-out="conf">—</span>
              </Readout>
              <Readout label="GNSS">
                <span data-out="gnss">—</span>
              </Readout>
              <Readout label="Sensors marked failed">
                <span data-out="failed">—</span>
              </Readout>
            </dl>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-5 pt-4 border-t border-plate-rule">
        <div className="flex flex-wrap items-center gap-3 mb-2">
          <button
            type="button"
            className="btn btn-solid !min-h-9 !py-1 !px-3.5 !text-[0.8125rem] w-[5.5rem] justify-center"
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? 'Pause' : atEnd ? 'Replay' : 'Play'}
          </button>
          <button
            type="button"
            className="btn btn-ghost !min-h-9 !py-1 !px-3 !text-[0.8125rem]"
            onClick={() => {
              tRef.current = t0;
              setAtEnd(false);
              frame(t0, kRef.current, false);
            }}
          >
            Restart
          </button>
          <div className="seg" role="group" aria-label="Playback speed">
            {PLAYBACK_SPEEDS.map((s) => (
              <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)}>
                {s}×
              </button>
            ))}
          </div>
          <p className="t-data text-plate-ink-2 ml-auto">{Math.round(m.duration_s)} s recorded</p>
        </div>

        <div className="relative">
          <svg viewBox="0 0 1000 80" preserveAspectRatio="none" className="block w-full h-16" aria-hidden>
            {trace.bands.map((b, i) => (
              <rect key={i} x={b.x0} y={74} width={Math.max(0, b.x1 - b.x0)} height={6} fill={tone(b.mode)} opacity={0.85} />
            ))}
            <path d={trace.d} fill="none" stroke="#e9e6dc" strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
            {trace.ticks.map((tk, i) => (
              <line
                key={i}
                x1={tk.x}
                x2={tk.x}
                y1={4}
                y2={74}
                stroke={tk.kind === 'RECOVERY' || tk.kind === 'HEALTH' ? '#e0885e' : 'rgb(233 230 220 / 0.3)'}
                strokeDasharray="2 3"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <line ref={headRef} y1={0} y2={80} stroke="#e0885e" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="absolute left-0 top-0 t-data text-plate-ink-2 text-[11px]" aria-hidden>
            {trace.zmax.toFixed(0)} m
          </span>
        </div>
        <label className="sr-only" htmlFor={`${mission.id}-scrub`}>
          Mission time
        </label>
        <input
          ref={scrubRef}
          id={`${mission.id}-scrub`}
          type="range"
          className="scrub -mt-1"
          min={t0}
          max={t1}
          step={0.1}
          defaultValue={reduced ? t1 : t0}
          onChange={onScrub}
          onPointerDown={() => setPlaying(false)}
          onKeyDown={() => setPlaying(false)}
        />
        <div className="flex justify-between gap-4 t-data text-plate-ink-2 text-[11px] -mt-1" aria-hidden>
          <span>altitude and flight mode</span>
          <span>drag or use arrow keys</span>
        </div>

        <ol className="mt-3 mb-4 space-y-1 t-data min-h-[4.5em]" aria-label="Latest recorded events">
          {recent.map(([t, text], i) => (
            <li key={`${t}-${i}`} className={i === recent.length - 1 ? 'text-plate-ink' : 'text-plate-ink-2'}>
              <span className="text-accent-light mr-2">{`T+${(t - t0).toFixed(1)}`}</span>
              {text}
            </li>
          ))}
        </ol>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-plate-rule">
        <Outcome
          label="Outcome"
          value={fmtOutcome(m.outcome)}
          note={m.recovery ? `recovery: ${m.recovery.replaceAll('_', ' ').toLowerCase()}` : 'no recovery needed'}
        />
        <Outcome
          label={fault ? 'Fault to decision' : 'Collisions'}
          value={fault ? `${fault.response_s.toFixed(2)} s` : String(m.collisions)}
          note={
            fault
              ? `${fault.fault} failed at T+${(fault.injected_t - t0).toFixed(0)} s → ${fault.action}`
              : `${m.replans} replans, ${m.decisions} decisions`
          }
        />
        <Outcome
          label="Landing error"
          value={m.landing_error_m != null ? `${m.landing_error_m.toFixed(2)} m` : '—'}
          note={mission.landing ? `pad ${mission.landing.site}, limit ${mission.landing.limit_m} m` : 'did not land'}
        />
        <Outcome
          label="Estimate error, RMS"
          value={m.est_err_rms_m != null ? `${m.est_err_rms_m.toFixed(3)} m` : '—'}
          note={`nav tick p99 ${m.nav_tick_ms_p99} ms (laptop)`}
        />
      </div>

      <details className="border-t border-plate-rule px-4 sm:px-5 py-3 t-small text-plate-ink-2">
        <summary className="cursor-pointer text-plate-ink">All {mission.events.length} recorded events, as text</summary>
        <table className="mt-3 w-full t-data">
          <caption className="sr-only">Mission events</caption>
          <tbody>
            {mission.events.map(([t, text], i) => (
              <tr key={i} className="border-t border-plate-rule align-top">
                <td className="py-1 pr-4 whitespace-nowrap text-accent-light">T+{(t - t0).toFixed(1)} s</td>
                <td className="py-1">{text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      <p className="border-t border-plate-rule px-4 sm:px-5 py-3 t-data text-[11.5px] leading-relaxed text-plate-ink-2">
        Recorded run, replayed: {mission.autopilot} {mission.firmware} in software-in-the-loop, commanded by dronecore over MAVLink. Run{' '}
        {mission.run} of 3, signed {mission.provenance.signed_utc.slice(0, 10)} at commit {mission.provenance.commit}. The navigator logs
        about once a second; motion between samples is interpolated for display. Estimate error compares dronecore’s estimate with the
        simulator’s truth. Not flown.
      </p>
    </div>
  );
}

function Readout({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="t-label !text-[12px] mb-0.5">{label}</dt>
      <dd className="text-plate-ink">{children}</dd>
    </div>
  );
}

function Outcome({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="px-4 sm:px-5 py-4 border-plate-rule [&:nth-child(n+3)]:border-t lg:[&:nth-child(n+3)]:border-t-0 [&:nth-child(even)]:border-l lg:[&:nth-child(n+2)]:border-l">
      <p className="t-label !text-[12px]">{label}</p>
      <p className="font-display text-xl sm:text-2xl tracking-tight mt-1 leading-tight">{value}</p>
      <p className="t-data text-[11.5px] text-plate-ink-2 mt-1">{note}</p>
    </div>
  );
}
