'use client';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import SiteModel from './SiteModel';
import FlightPath from './FlightPath';
import { CENTER } from './terrain';
import { showStillAfterError } from './mode';
import { INITIAL, STATE, fill, key, readMarks, settled, type Stops } from './state';
import Stage, { CAD_SIZE, DEPTH_SIZE, DEPTH_TOP, GNSS_LEG, G_LEN, G_WID, STAGE } from './Stage';
import { LANDING, MISSION, PAD_FIRST, PAD_NEXT, PAD_POS, T_RECOVERY, ALT_AT_RECOVERY, posAt } from './mission';
import { indexAt } from '@/lib/mission';

// development only: lets a test script read the animation state
if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined')
  Object.assign(window, { __v4: STATE, __gsap: gsap });

const FOG = '#ecebe6';
const FOV = 22;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/*
 * Master camera path, one key per chapter, sampled with a centripetal Catmull-Rom spline (no overshoot at keys).
 * Every key looks at the one site model: the hero sees it whole, the flight descends onto its plateau, and the
 * later chapters stay over that plateau while it changes: a raking oblique over the contour map (GNSS), straight
 * down onto the orthoimage (CadastraAI), a low three-quarter view of the rising relief (Depth Wizard), then a long
 * pull-back to the whole model from the side opposite the hero.
 */
const C = V(CENTER.x, 0, CENTER.z);
const P = STAGE;
const POS = [
  V(C.x + 780, 540, C.z + 860), // hero
  V(C.x + 300, 250, C.z + 400), // descent
  V(8, 26, 40), // hand-over to the follow camera near take-off
  V(C.x + 150, 175, C.z + 150), // overview of the recorded route
  V(P.x + 135, 300, P.z + 225), // GNSS: high oblique over the contour map, down the plateau's length
  V(P.x, 318, P.z + 12), // CadastraAI: straight down, north up (a few metres off vertical keeps lookAt stable)
  V(P.x + 128, 92, P.z + 140), // Depth Wizard: low three-quarter view of the relief
  V(C.x - 1180, 810, C.z + 1000), // close: the whole model, pulled back
];
const TGT = [
  V(C.x - 10, -4, C.z),
  V(C.x - 10, 4, C.z + 30),
  V(0, 14, -24),
  V(C.x + 2, 4, C.z - 12),
  V(P.x - 6, 0, P.z - 8),
  V(P.x, 0, P.z),
  V(P.x - 4, 3, P.z - 4),
  V(C.x + 20, -12, C.z - 10),
];

// Project the footprint once at each chapter's authored camera key. Sizes are in units of
// viewport height at the base lens. The live camera blends these framings during its hand-offs.
function footprint(key: number, width: number, depth: number) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 2, 9000);
  camera.position.copy(POS[key]);
  camera.lookAt(TGT[key]);
  camera.updateMatrixWorld();
  const bounds = new THREE.Box2();
  for (const dx of [-0.5, 0.5]) {
    for (const dz of [-0.5, 0.5]) {
      const point = V(P.x + dx * width, 0, P.z + dz * depth).project(camera);
      bounds.expandByPoint(new THREE.Vector2(point.x, point.y));
    }
  }
  return { width: (bounds.max.x - bounds.min.x) / 2, height: (bounds.max.y - bounds.min.y) / 2,
    centerY: (bounds.max.y + bounds.min.y) / 4 };
}

const exhibits = [null, footprint(4, G_WID + 12, G_LEN + 18), footprint(5, CAD_SIZE.w, CAD_SIZE.h),
  footprint(6, DEPTH_SIZE, DEPTH_SIZE)];
const closeLens = Math.tan(20 * Math.PI / 180) / Math.tan(FOV * Math.PI / 360);

function CameraRig({ reduced }: { reduced: boolean }) {
  const curves = useMemo(
    () => ({
      pos: new THREE.CatmullRomCurve3(POS, false, 'centripetal'),
      tgt: new THREE.CatmullRomCurve3(TGT, false, 'centripetal'),
    }),
    [],
  );
  const v = useMemo(
    () => ({
      cp: V(0, 0, 0),
      ct: V(0, 0, 0),
      fp: V(0, 0, 0),
      ft: V(0, 0, 0),
      dir: V(0, 0, 0),
      right: V(0, 0, 0),
      up: V(0, 0, 0),
      d: [0, 0, 0] as [number, number, number],
    }),
    [],
  );
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    if (reduced || !fine) {
      Object.assign(pointer.current, { x: 0, y: 0, sx: 0, sy: 0 });
      invalidate();
      return;
    }
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [invalidate, reduced]);

  // Measure the mobile space between prose and provenance when it changes. Scroll reads no layout.
  const slots = useRef<{ start: number; end: number; pin: number; center: number; height: number }[]>([]);
  useLayoutEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('.v4-scene-slot'));
    const measure = () => {
      slots.current = elements.map(el => {
        const sticky = el.closest<HTMLElement>('.v4-sticky')!;
        const section = sticky.parentElement!.getBoundingClientRect();
        // On short screens the reader can scroll through the copy before the panel pins.
        sticky.style.setProperty('--v4-panel-height', sticky.offsetHeight + 'px');
        const pin = parseFloat(getComputedStyle(sticky).top) || 0;
        return { start: section.top + scrollY, end: section.bottom + scrollY - sticky.offsetHeight,
          pin, center: el.offsetTop + el.offsetHeight / 2, height: el.offsetHeight };
      });
      invalidate();
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const el of elements) {
      observer.observe(el);
      observer.observe(el.closest<HTMLElement>('.v4-sticky')!);
      observer.observe(el.previousElementSibling!);
    }
    return () => observer.disconnect();
  }, [invalidate]);

  useFrame(({ camera, size }, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const S = STATE;
    curves.pos.getPoint(S.camU, v.cp);
    curves.tgt.getPoint(S.camU, v.ct);

    // follow camera, round the aircraft's recorded position
    posAt(S.missionT, v.d);
    // tall screens: widen the lens so the model keeps the width it has on a landscape screen (moving the camera
    // back instead would push the model into the fog), and bring the follow camera in by the same factor
    const portrait = size.width < size.height;
    const wide = portrait ? Math.min(2, 0.85 / (size.width / size.height)) : 1;
    const flightLens = 1 + S.follow * (closeLens - 1);
    const k = (portrait ? 1.7 / wide : 1) / flightLens;
    v.fp.set(v.d[0] + Math.sin(S.orbit) * S.dist * k, v.d[1] + S.lift * k, v.d[2] + Math.cos(S.orbit) * S.dist * k);
    v.ft.set(v.d[0], v.d[1] + 0.2, v.d[2]);
    const w = S.follow * S.follow * (3 - 2 * S.follow); // smoothstep: hold the subject longer at each hand-off
    v.cp.lerp(v.fp, w);
    v.ct.lerp(v.ft, w);

    // pointer parallax, damped, in the camera's own plane
    const p = pointer.current;
    const a = 1 - Math.exp(-dt * 3.2);
    p.sx += (p.x - p.sx) * a;
    p.sy += (p.y - p.sy) * a;
    v.dir.subVectors(v.ct, v.cp);
    const dist = v.dir.length();
    v.dir.normalize();
    v.right.crossVectors(v.dir, cam.up).normalize();
    v.up.crossVectors(v.right, v.dir);
    v.cp.addScaledVector(v.right, p.sx * dist * 0.018).addScaledVector(v.up, -p.sy * dist * 0.01);

    cam.position.copy(v.cp);
    cam.lookAt(v.ct);

    // lens shift: the hero puts the model beside the text (right on wide screens, lower on tall ones); on tall
    // screens the flight chapter's text sits on the top half, so the followed aircraft is framed lower too
    const f = S.film;
    let down = portrait ? 0.16 * Math.abs(f) + 0.2 * w : 0;
    let lens = wide * flightLens;
    if (slots.current[0]?.height) {
      // Each exhibit has a different footprint. Fit it into its own measured opening.
      // Blend adjacent framings on the same keys as the camera, including in reverse.
      const baseLens = lens;
      let shift = 0;
      let total = 0;
      for (let i = 0; i < slots.current.length; i++) {
        const weight = i === 0
          ? Math.max(w, (1 - S.follow) * Math.max(0, 1 - Math.abs(S.camU - key(3)) * 7))
          : Math.max(0, 1 - Math.abs(S.focus - i));
        if (!weight) continue;
        const slot = slots.current[i];
        const top = reduced ? slot.pin : Math.min(Math.max(slot.start - scrollY, slot.pin), slot.end - scrollY);
        const subject = exhibits[i];
        // Leave room above the geometry for its projected annotation.
        const fit = subject ? Math.max(baseLens, subject.height * size.height / Math.max(1, slot.height - 44),
          subject.width * size.height / Math.max(1, size.width - 24)) : baseLens;
        const center = (top + slot.center + (subject ? 12 : 0)) / size.height - 0.5;
        shift += weight * (center + (subject?.centerY ?? 0) / fit);
        lens += weight * (fit - baseLens);
        total += weight;
      }
      down = down * Math.max(0, 1 - total) + shift;
    }
    const fov = 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * lens) * 180 / Math.PI;
    if (Math.abs(cam.fov - fov) > 0.001) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    if (Math.abs(f) > 0.001 || Math.abs(down) > 0.001) {
      const W = size.width;
      const H = size.height;
      cam.setViewOffset(W, H, portrait ? 0 : -0.24 * W * f, -down * H, W, H);
    } else if (cam.view?.enabled) cam.clearViewOffset();

    if (Math.abs(p.x - p.sx) > 1e-3 || Math.abs(p.y - p.sy) > 1e-3) invalidate();
  });
  return null;
}

/** The demand loop owns both the scrub and the intro. The paused timeline only samples choreography. */
function Driver({ reduced }: { reduced: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const tick = useRef<((now: number) => void) | null>(null);
  const visited = useRef(false);
  useLayoutEffect(() => {
    let timeline: gsap.core.Timeline;
    let stops: Stops;
    let extent = 1;
    let from = 0;
    let to = 0;
    let started = 0;
    const enter = performance.now();
    let intro = !visited.current && !reduced && window.scrollY < 40;
    visited.current = true;
    const target = () => {
      const progress = Math.min(1, Math.max(0, window.scrollY / extent));
      return reduced ? settled(stops, progress, (innerHeight * 0.5) / extent) : progress;
    };
    const rebuild = () => {
      timeline?.kill();
      const build = intro ? STATE.build : 1;
      Object.assign(STATE, INITIAL, { build });
      extent = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      timeline = gsap.timeline({ paused: true, defaults: { immediateRender: false } });
      stops = fill(timeline, readMarks());
      from = to = target();
      timeline.progress(to);
      invalidate();
    };
    const ease = gsap.parseEase('power3.out');
    const progressAt = (now: number) => {
      if (reduced || from === to || now >= started + 1100) return to;
      return from + (to - from) * ease((now - started) / 1100);
    };
    const onScroll = () => {
      const next = target();
      if (to === next) return;
      // Sample the previous segment at event time. A scroll event can precede every
      // useFrame callback, so reading the last painted value here would starve the scrub.
      const now = performance.now();
      from = progressAt(now);
      to = next;
      started = now;
      invalidate();
    };
    const stack = gsap.parseEase('power2.inOut');
    tick.current = now => {
      const progress = progressAt(now);
      timeline.progress(progress);
      if (intro) {
        const t = Math.max(0, Math.min(1, (now - enter - 150) / 2800));
        STATE.build = stack(t);
        intro = t < 1;
      }
      if (intro || progress !== to) invalidate();
    };
    STATE.build = intro ? 0 : 1;
    rebuild();
    const observer = new ResizeObserver(rebuild);
    observer.observe(document.body);
    window.addEventListener('resize', rebuild);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', rebuild);
      window.removeEventListener('scroll', onScroll);
      timeline.kill();
      tick.current = null;
    };
  }, [invalidate, reduced]);
  useFrame(() => tick.current?.(performance.now()), -2);
  return null;
}

function applyFog(scene: THREE.Scene) {
  const fog = scene.fog as THREE.Fog | null;
  if (fog) {
    fog.near = STATE.fogNear;
    fog.far = STATE.fogFar;
  }
}

/**
 * The only shadow caster that moves is the terrain while its layers stack up; the light is fixed. So the shadow map
 * is drawn while `build` changes and then kept, instead of re-rendering the 2048 px depth pass every frame.
 */
function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const light = useRef<THREE.DirectionalLight>(null);
  const shadowBuild = useRef(-1);
  useLayoutEffect(() => {
    const l = light.current;
    if (!l) return;
    l.target.position.set(C.x, 0, C.z);
    scene.add(l.target);
    return () => {
      scene.remove(l.target);
    };
  }, [scene]);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const cols = useMemo(
    () => ({ day: new THREE.Color('#fff3e2'), dusk: new THREE.Color('#ffcf9e'), sky: new THREE.Color('#f3f4f2'), skyDusk: new THREE.Color('#e9e6f0') }),
    [],
  );
  useFrame(({ gl }) => {
    applyFog(scene);
    gl.shadowMap.autoUpdate = false;
    const build = STATE.build;
    if (Math.abs(build - shadowBuild.current) > 0.025 || (build === 1 && shadowBuild.current !== 1)) {
      shadowBuild.current = build;
      gl.shadowMap.needsUpdate = true;
    }
    // lighting follows the chapter: a flatter, brighter fill while the model is a map; a lower, warmer key at the close
    const l = light.current;
    const h = hemi.current;
    const S = STATE;
    if (l) {
      l.color.copy(cols.day).lerp(cols.dusk, S.warm * 0.8);
      l.intensity = 3.3 - 1.1 * S.map + 0.3 * S.warm;
    }
    if (h) {
      h.color.copy(cols.sky).lerp(cols.skyDusk, S.warm);
      h.intensity = 1.55 + 0.7 * S.map - 0.15 * S.warm;
    }
  });
  const mobile = typeof window !== 'undefined' && window.innerWidth < 768;
  return (
    <>
      <fog attach="fog" args={[FOG, 900, 2600]} />
      <color attach="background" args={[FOG]} />
      <hemisphereLight ref={hemi} args={['#f3f4f2', '#cfcac0', 1.55]} />
      <directionalLight
        ref={light}
        color="#fff3e2"
        intensity={3.3}
        position={[C.x - 460, 250, C.z + 210]}
        castShadow
        shadow-mapSize={[mobile ? 1024 : 2048, mobile ? 1024 : 2048]}
        shadow-camera-left={-430}
        shadow-camera-right={430}
        shadow-camera-top={430}
        shadow-camera-bottom={-430}
        shadow-camera-near={50}
        shadow-camera-far={1700}
        shadow-bias={-0.0004}
        shadow-normalBias={0.6}
      />
    </>
  );
}

const REC_POS = posAt(T_RECOVERY);

const STAGE_LABELS = ['g0', 'gR', 'k0', 'k1', 'k2', 'dT', 'dP'];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Label anchors on the plateau's later chapters; each set shows only while its chapter has the camera. */
function stageAnchors(): Record<string, [number, number, number, number]> {
  const S = STATE;
  const on = (i: number) => Math.max(0, 1 - Math.abs(S.focus - i) * 2);
  const g = GNSS_LEG;
  // the orthoimage's north-east corner, and the relief's
  const kx = P.x + CAD_SIZE.w / 2;
  const kz = P.z - CAD_SIZE.h / 2;
  const dx = P.x + DEPTH_SIZE / 2;
  const dz = P.z - DEPTH_SIZE / 2;
  const cad = on(2) * clamp01(S.cadReveal * 1.5 - 0.5) * (1 - S.depthReveal);
  return {
    g0: [g.start[0], g.start[1], g.start[2], g.ready && S.gnssT > 0.02 ? on(1) * S.gnssOn : 0],
    gR: [g.request[0], g.request[1], g.request[2], g.ready && S.gnssT >= g.requestProgress ? on(1) * S.gnssOn : 0],
    k0: [kx, 0.3, kz, cad * clamp01(1 - S.cadStep * 2)],
    k1: [kx, 0.3, kz, cad * clamp01(1 - Math.abs(S.cadStep - 1) * 2)],
    k2: [kx, 0.3, kz, cad * clamp01((S.cadStep - 1.5) * 2)],
    dT: [dx, DEPTH_TOP, dz, on(3) * S.depthRise * (1 - S.depthMix)],
    dP: [dx, DEPTH_TOP, dz, on(3) * S.depthRise * S.depthMix],
  };
}

/** Projects a few 3D points to the HTML labels and writes the record readout; DOM writes only, no React state. */
function Labels() {
  const v = useMemo(() => new THREE.Vector3(), []);
  const d = useMemo(() => [0, 0, 0] as [number, number, number], []);
  const els = useRef<Record<string, HTMLElement | null>>({});
  const widths = useRef(new WeakMap<Element, number>());
  const last = useRef({ clock: '', alt: '', mode: '' });
  useEffect(() => {
    const sizes = widths.current;
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) sizes.set(entry.target, entry.contentRect.width);
    });
    for (const id of ['H', 'B', 'C', 'R', 'Q', ...STAGE_LABELS]) {
      const label = document.querySelector<HTMLElement>(`[data-l="${id}"]`);
      els.current[id] = label;
      if (label) observer.observe(label);
    }
    return () => observer.disconnect();
  }, []);

  useFrame(({ camera, size }) => {
    // the rig has just moved the camera this frame; its matrices are refreshed only at render, so refresh them now
    camera.updateMatrixWorld();
    const S = STATE;
    const t = S.missionT;
    posAt(t, d);
    const rec = REC_POS;
    // labels show while following the aircraft and again in the overview of the whole route
    const shown = Math.max(S.follow, Math.min(1, Math.max(0, 1 - Math.abs(S.camU - key(3)) / 0.06))) * S.route;
    const anchors: Record<string, [number, number, number, number]> = {
      H: [PAD_POS.H[0], 0, PAD_POS.H[2], shown],
      B: [PAD_POS[PAD_FIRST][0], 0, PAD_POS[PAD_FIRST][2], shown],
      C: [PAD_POS[PAD_NEXT][0], 0, PAD_POS[PAD_NEXT][2], shown],
      R: [rec[0], rec[1], rec[2], t >= T_RECOVERY ? shown : 0],
      Q: [d[0], d[1] + 0.25, d[2], Math.max(0, (S.follow - 0.85) / 0.15) * S.route],
      ...stageAnchors(),
    };
    for (const id in anchors) {
      const el = els.current[id];
      if (!el) continue;
      const [x, y, z, o] = anchors[id];
      v.set(x, y, z).project(camera);
      const behind = v.z > 1;
      const sx = (v.x * 0.5 + 0.5) * size.width;
      const sy = (-v.y * 0.5 + 0.5) * size.height;
      const outside = behind || v.z < -1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1;
      const op = outside || o < 0.02 ? 0 : Math.min(1, o);
      el.style.opacity = op.toFixed(2);
      if (op > 0) {
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        // text that would run off the right edge goes to the left of its point instead
        const w = widths.current.get(el) ?? 0;
        const side = sx + 9 + w > size.width - 8 ? 'left' : '';
        if (el.dataset.side !== side) el.dataset.side = side;
      }
    }
    const b = els.current.B;
    if (b) b.dataset.state = t >= T_RECOVERY ? 'blocked' : '';
    const c = els.current.C;
    if (c) c.dataset.state = t >= MISSION.metrics.duration_s - 0.5 ? 'landed' : '';

    // readout: recorded time, altitude and the autopilot mode from the record
    let i = indexAt(MISSION.samples, t);
    const nx = MISSION.samples[i + 1];
    if (nx && Math.abs(nx[0] - t) < Math.abs(MISSION.samples[i][0] - t)) i += 1;
    const clock = `T+${String(Math.round(t)).padStart(3, '0')} s`;
    const alt = `${d[1].toFixed(1)} m`;
    const mode = MISSION.modes[MISSION.samples[i][1]] ?? '';
    const L = last.current;
    if (clock !== L.clock) {
      L.clock = clock;
      const e = document.getElementById('v4-clock');
      if (e) e.textContent = clock;
    }
    if (alt !== L.alt) {
      L.alt = alt;
      const e = document.getElementById('v4-alt');
      if (e) e.textContent = alt;
    }
    if (mode !== L.mode) {
      L.mode = mode;
      const e = document.getElementById('v4-mode');
      if (e) e.textContent = mode;
    }
  });
  return null;
}

/** Drop the pixel ratio a step after a sustained run of slow frames. */
function Performance({ max }: { max: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const canvas = useThree((s) => s.gl.domElement);
  useEffect(() => {
    canvas.addEventListener('webglcontextlost', showStillAfterError);
    return () => canvas.removeEventListener('webglcontextlost', showStillAfterError);
  }, [canvas]);
  const dpr = useRef(max);
  const windowSum = useRef({ count: 0, ms: 0 });
  useFrame((_, dt) => {
    if (dpr.current <= 1) return;
    const batch = windowSum.current;
    if (dt > 0.1) {
      batch.count = batch.ms = 0;
      return;
    }
    batch.ms += dt * 1000;
    if (++batch.count < 45) return;
    if (batch.ms / batch.count > 24) {
      dpr.current = Math.max(1, dpr.current - 0.25);
      setDpr(dpr.current);
    }
    batch.count = batch.ms = 0;
  });
  return null;
}

export default function World({ reduced }: { reduced: boolean }) {
  const quadRef = useRef<THREE.Group>(null);
  const mobile =
    typeof window !== 'undefined' && (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches);
  const maxDpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  return (
    <>
      <div className="v4-canvas" aria-hidden>
        <Canvas
          frameloop="demand"
          dpr={maxDpr}
          shadows={{ type: THREE.PCFShadowMap }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            alpha: false,
            stencil: false,
          }}
          camera={{ fov: FOV, near: 2, far: 9000, position: POS[0].toArray() }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.NeutralToneMapping;
            gl.toneMappingExposure = 1;
          }}
        >
          <Atmosphere />
          <SiteModel grid={mobile ? 128 : 256} />
          <FlightPath quadRef={quadRef} />
          <Stage />
          <CameraRig reduced={reduced} />
          <Labels />
          <Driver reduced={reduced} />
          <Performance max={maxDpr} />
        </Canvas>
      </div>
      <div className="v4-labels" aria-hidden>
        <span data-l="H" className="v4-label">
          Take-off
        </span>
        <span data-l="B" className="v4-label">
          Pad {PAD_FIRST}
          <em> blocked</em>
        </span>
        <span data-l="C" className="v4-label">
          Pad {PAD_NEXT}
          <em> landed {LANDING.error_m} m from centre</em>
        </span>
        <span data-l="R" className="v4-label v4-label-key">
          T+{Math.round(T_RECOVERY)} s · pad {PAD_FIRST} blocked at {ALT_AT_RECOVERY.toFixed(0)} m; diverts to{' '}
          {PAD_NEXT}
        </span>
        <span data-l="g0" className="v4-label">
          Leg starts, GNSS off
        </span>
        <span data-l="gR" className="v4-label v4-label-key">
          Guard asks to land: 3σ past 20 m
        </span>
        <span data-l="k0" className="v4-label">
          Roofs <em className="v4-em-on">teammates’ model</em>
        </span>
        <span data-l="k1" className="v4-label">
          Land cover
        </span>
        <span data-l="k2" className="v4-label">
          Parcels <em className="v4-em-on">teammates’ model</em>
        </span>
        <span data-l="dT" className="v4-label">
          LiDAR truth
        </span>
        <span data-l="dP" className="v4-label v4-label-key">
          Model prediction
        </span>
        <span data-l="Q" className="v4-label v4-label-quiet">
          illustrative aircraft
        </span>
      </div>
    </>
  );
}
