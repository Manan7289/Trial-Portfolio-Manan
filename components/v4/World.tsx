'use client';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import SiteModel from './SiteModel';
import FlightPath from './FlightPath';
import { CENTER } from './terrain';
import { STATE, fill, key, readMarks, settled, type Stops } from './state';
import Stage, { CAD_SIZE, DEPTH_SIZE, DEPTH_TOP, GNSS_LEG, STAGE } from './Stage';
import { LANDING, MISSION, PAD_FIRST, PAD_NEXT, PAD_POS, T_RECOVERY, ALT_AT_RECOVERY, posAt } from './mission';
import { indexAt } from '@/lib/mission';

gsap.registerPlugin(useGSAP);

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

function CameraRig() {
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
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || still) return;
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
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
    const fov = (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) * wide) * 180) / Math.PI;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    const k = portrait ? 1.7 / wide : 1;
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
    const down = portrait ? 0.16 * Math.abs(f) + 0.2 * w : 0;
    if (Math.abs(f) > 0.001 || down > 0.001) {
      const W = size.width;
      const H = size.height;
      cam.setViewOffset(W, H, portrait ? 0 : -0.24 * W * f, -down * H, W, H);
    } else if (cam.view?.enabled) cam.clearViewOffset();

    if (Math.abs(p.x - p.sx) > 1e-3 || Math.abs(p.y - p.sy) > 1e-3) invalidate();
  });
  return null;
}

/**
 * R3F's demand loop stops after each render, and a GSAP update restarts it only for the following frame, so a
 * tween that calls invalidate() alone renders every other frame. While a tween runs, the frame itself asks for
 * the next one. `holdUntil` is the time the last running tween ends.
 */
let holdUntil = 0;
const hold = (ms: number) => {
  holdUntil = Math.max(holdUntil, performance.now() + ms);
};

/** Scroll progress of the document, 0 at the top and 1 at the bottom. */
function scrollProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

/**
 * Owns the timeline: one paused GSAP timeline, scrubbed from native scroll by a damped tween of its progress
 * (the same 0.9 s smoothing ScrollTrigger's scrub gave), plus the intro build. No ScrollTrigger: its always-on
 * rAF loop kept the page drawing 60 frames a second while idle. GSAP's own ticker sleeps when nothing tweens.
 */
function Driver() {
  const invalidate = useThree((s) => s.invalidate);
  useGSAP(() => {
    let tl: gsap.core.Timeline | null = null;
    let seek: ((v: number) => void) | null = null;
    let stops: Stops = [];
    // reduced motion: no scroll-linked camera travel; each chapter shows one settled view, changed in one step
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lead = () => (window.innerHeight * 0.35) / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const target = () => (still ? settled(stops, scrollProgress(), lead()) : scrollProgress());
    const make = () => {
      tl?.kill();
      tl = gsap.timeline({ paused: true, onUpdate: () => invalidate() });
      stops = fill(tl as never, readMarks());
      tl.progress(target());
      seek = still
        ? (v: number) => {
            if (tl && tl.progress() !== v) tl.progress(v);
          }
        : gsap.quickTo(tl, 'progress', {
            duration: 1.1,
            ease: 'power3.out',
          });
      invalidate();
    };
    make();
    const onScroll = () => {
      if (!still) hold(1200);
      seek?.(target());
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    let timer = 0;
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(make, 250);
    };
    window.addEventListener('resize', onResize);
    // chapter heights change when the 3D layout class lands or fonts swap: re-read the marks then too
    const ro = new ResizeObserver(onResize);
    ro.observe(document.body);

    // intro: the terraces stack up, unless the page opened part-way down
    if (window.scrollY > 40 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) STATE.build = 1;
    else {
      hold(3100);
      gsap.fromTo(
        STATE,
        { build: 0 },
        {
          build: 1,
          duration: 2.8,
          delay: 0.15,
          ease: 'power2.inOut',
          onUpdate: () => invalidate(),
        },
      );
    }

    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      clearTimeout(timer);
      tl?.kill();
    };
  });
  useFrame(() => {
    if (performance.now() < holdUntil) invalidate();
  });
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
const shadowSeen: { gl: THREE.WebGLRenderer | null; build: number; size: string } = { gl: null, build: -1, size: '' };
function freezeShadows(gl: THREE.WebGLRenderer, w: number, h: number) {
  gl.shadowMap.autoUpdate = false;
  const size = `${w}x${h}`;
  // while the terraces stack up, redraw the shadow every 2.5 % of the build rather than every frame
  const moved = Math.abs(STATE.build - shadowSeen.build) > 0.025 || (STATE.build === 1 && shadowSeen.build !== 1);
  if (gl !== shadowSeen.gl || moved || size !== shadowSeen.size) {
    shadowSeen.gl = gl;
    shadowSeen.build = STATE.build;
    shadowSeen.size = size;
    gl.shadowMap.needsUpdate = true;
  }
}

function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const light = useRef<THREE.DirectionalLight>(null);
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
  useFrame(({ gl, size }) => {
    applyFog(scene);
    freezeShadows(gl, size.width, size.height);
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
      {/* the sky is a dome, not tone-mapped: three applies fog after tone mapping, so both resolve to exactly the page colour */}
      <mesh renderOrder={-10}>
        <sphereGeometry args={[4200, 24, 12]} />
        <meshBasicMaterial color={FOG} side={THREE.BackSide} fog={false} depthWrite={false} toneMapped={false} />
      </mesh>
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

/** Label widths, read once each (labels hold static text). */
const widths = new WeakMap<HTMLElement, number>();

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
    gR: [g.request[0], g.request[1], g.request[2], g.ready && S.gnssT > 0.88 ? on(1) * S.gnssOn : 0],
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
  const last = useRef({ clock: '', alt: '', mode: '' });
  useEffect(() => {
    for (const id of ['H', 'B', 'C', 'R', 'Q', ...STAGE_LABELS])
      els.current[id] = document.querySelector(`[data-l="${id}"]`);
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
    const portrait = size.width < size.height;
    for (const id in anchors) {
      const el = els.current[id];
      if (!el) continue;
      const [x, y, z, o] = anchors[id];
      v.set(x, y, z).project(camera);
      const behind = v.z > 1;
      const sx = (v.x * 0.5 + 0.5) * size.width;
      const sy = (-v.y * 0.5 + 0.5) * size.height;
      // tall screens: fade labels out above the caption band at the foot of the flight chapter
      const foot = portrait ? Math.min(1, Math.max(0, (size.height - 130 - sy) / 40)) : 1;
      const op = behind || o < 0.02 ? 0 : Math.min(1, o) * foot;
      el.style.opacity = op.toFixed(2);
      if (op > 0) {
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        // text that would run off the right edge goes to the left of its point instead
        // the label's width is read once and cached: reading it every frame after writing transforms forced a layout
        let w = widths.get(el);
        if (w === undefined) {
          w = el.offsetWidth;
          widths.set(el, w);
        }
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

/** Drops the pixel ratio a step when frames run long while moving; records frame times for measurement. */
function Performance({ max }: { max: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const dpr = useRef(max);
  const buf = useRef<number[]>([]);
  useFrame((_, dt) => {
    if (dt > 0.1) return; // first frame after idle
    const b = buf.current;
    b.push(dt * 1000);
    (window as unknown as { __v4frames?: number[] }).__v4frames = b;
    if (b.length > 600) b.splice(0, b.length - 600);
    if (b.length >= 45) {
      const recent = b.slice(-45);
      const avg = recent.reduce((s, x) => s + x, 0) / recent.length;
      if (avg > 24 && dpr.current > 1) {
        dpr.current = Math.max(1, dpr.current - 0.25);
        setDpr(dpr.current);
        b.length = 0;
      }
    }
  });
  return null;
}

export default function World() {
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
          <CameraRig />
          <Labels />
          <Driver />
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
