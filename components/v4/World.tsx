'use client';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import SiteModel from './SiteModel';
import FlightPath from './FlightPath';
import { CENTER, SIZE } from './terrain';
import { showStillAfterError } from './mode';
import { INITIAL, STATE, fill, readMarks, settled, type Stops } from './state';
import Stage, { CAD_SIZE, DEPTH_ID, DEPTH_SIZE, DEPTH_TOP, STAGE, gnssAnchors } from './Stage';
import { GNSS_LABELS, type GnssLabelId, type GnssLabelText } from './gnss';
import { RIG, type RigKey, rigPose, rigValues } from './rig';
import { FLYBY, flyPosition, flybyClearance, flyU, groundAt, sample } from './flyby';
import { LANDING, MISSION, PAD_FIRST, PAD_NEXT, PAD_POS, T_RECOVERY, ALT_AT_RECOVERY, posAt } from './mission';
import { indexAt } from '@/lib/mission';
import { isScenePaused, subscribeScenePause } from '@/lib/scene-pause';

// development only: lets a test script read the animation state
if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined')
  Object.assign(window, {
    __v4: STATE,
    __gsap: gsap,
    __fly: flybyClearance,
    __flyAt: (u: number) => flyPosition(u, new THREE.Vector3()).toArray(),
    __ground: groundAt,
    __flyLen: FLYBY.length,
  });

const FOG = '#ecebe6';
const FOV = 22;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const C = V(CENTER.x, 0, CENTER.z);
const P = STAGE;
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Camera position for a rig key. */
function poseOf(k: RigKey) {
  const pos = V(0, 0, 0);
  const tgt = V(0, 0, 0);
  rigPose(rigValues(k), pos, tgt);
  return { pos, tgt };
}

// Project the footprint once at each chapter's authored camera key. Sizes are in units of
// viewport height at the base lens. The live camera blends these framings during its hand-offs.
function footprint(k: RigKey, width: number, depth: number) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 2, 9000);
  const { pos, tgt } = poseOf(k);
  camera.position.copy(pos);
  camera.lookAt(tgt);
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

// GNSS: the pair of strips spans about 44 m of plateau across and 205 m along; its end labels need about 120 px of the width
// besides on a narrow screen (short forms); beside the copy, about 110 px left of home and 30 px past the turn
const exhibits = [null, { ...footprint(RIG.gnss, 44, 205), pad: 120, sides: [110, 30] },
  { ...footprint(RIG.cad, CAD_SIZE.w, CAD_SIZE.h), pad: 0, sides: [0, 0] },
  { ...footprint(RIG.depth, DEPTH_SIZE, DEPTH_SIZE), pad: 0, sides: [0, 0] }];
const closeLens = Math.tan(20 * Math.PI / 180) / Math.tan(FOV * Math.PI / 360);
// the whole model at the close, a little over the block's side for the plinth and terraces
const closing = footprint(RIG.close, SIZE * 1.12, SIZE * 1.12);

function CameraRig({ reduced }: { reduced: boolean }) {
  const v = useMemo(
    () => ({
      cp: V(0, 0, 0),
      ct: V(0, 0, 0),
      fp: V(0, 0, 0),
      ft: V(0, 0, 0),
      ap: V(0, 0, 0),
      hp: V(0, 0, 0),
      ht: V(0, 0, 0),
      dir: V(0, 0, 0),
      look: V(0, 0, 0),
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
      if (isScenePaused()) return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [invalidate, reduced]);

  // Measure the mobile space between prose and provenance when it changes. Scroll reads no layout.
  const slots = useRef<{ start: number; end: number; pin: number; panelHeight: number; center: number; height: number; right: number }[]>([]);
  const closeLeft = useRef(0);
  useLayoutEffect(() => {
    const elements = Array.from(document.querySelectorAll<HTMLElement>('.v4-scene-slot'));
    const closeInner = document.querySelector<HTMLElement>('.v4-close-inner');
    const measure = () => {
      closeLeft.current = closeInner ? closeInner.getBoundingClientRect().left : 0;
      slots.current = elements.map(el => {
        const sticky = el.closest<HTMLElement>('.v4-sticky')!;
        const section = sticky.parentElement!.getBoundingClientRect();
        // On short screens the reader can scroll through the copy before the panel pins.
        const panelHeight = sticky.offsetHeight;
        sticky.style.setProperty('--v4-panel-height', panelHeight + 'px');
        const pin = parseFloat(getComputedStyle(sticky).top) || 0;
        // beside the copy (wide screens), the exhibit fits between the panel's right edge and the chapter rail
        const panel = sticky.querySelector<HTMLElement>('.v4-panel');
        return { start: section.top + scrollY, end: section.bottom + scrollY - panelHeight, panelHeight,
          pin, center: el.offsetTop + el.offsetHeight / 2, height: el.offsetHeight,
          right: panel ? panel.getBoundingClientRect().right : 0 };
      });
      invalidate();
    };
    measure();
    // The sticky inset can change on a height-only resize without the panel changing size.
    window.addEventListener('resize', measure);
    const observer = new ResizeObserver(measure);
    if (closeInner) observer.observe(closeInner);
    for (const el of elements) {
      observer.observe(el);
      observer.observe(el.closest<HTMLElement>('.v4-sticky')!);
      observer.observe(el.previousElementSibling!);
    }
    return () => {
      window.removeEventListener('resize', measure);
      observer.disconnect();
    };
  }, [invalidate]);

  useFrame(({ camera, size }, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const S = STATE;
    // the base camera: an orbit round the rig's target
    rigPose(S, v.cp, v.ct);

    // tall screens: widen the lens so the model keeps the width it has on a landscape screen (moving the camera
    // back instead would push the model into the fog), and bring the close cameras in by the same factor
    const portrait = size.width < size.height;
    const wide = portrait ? Math.min(2, 0.85 / (size.width / size.height)) : 1;
    const flightLens = 1 + Math.max(S.follow, S.flyPos * S.flyPos) * (closeLens - 1);
    const k = (portrait ? 1.7 / wide : 1) / flightLens;

    // the flyby's chase camera: behind the aircraft at its smoothed heading, closing to the follow camera's first
    // pose by touchdown
    if (S.flyLook > 0.0005 || S.flyPos > 0.0005) {
      const u = flyU(S.fly);
      flyPosition(u, v.ap);
      const far = smooth(((1 - u) * FLYBY.length) / 140);
      const cd = (16 + 4 * far) * k;
      const cl = (4.5 + 3 * far) * k;
      const orb = sample(FLYBY.chase, u);
      v.hp.set(v.ap.x + Math.sin(orb) * cd, v.ap.y + cl, v.ap.z + Math.cos(orb) * cd);
      // never inside the terraces (a margin that shrinks to nothing at the pad, where the follow camera sits lower)
      const g = groundAt(v.hp.x, v.hp.z) + 1 + 4 * far;
      if (v.hp.y < g) v.hp.setY(g);
      // once behind it, look a little ahead along the path while it is far from the pad, so the model stays in the
      // picture; while locking on, look at the aircraft itself
      // Cap the lead in scene units so a long approach keeps the subject in frame.
      flyPosition(Math.min(1, u + 8 / FLYBY.length), v.ht);
      v.ht.lerp(v.ap, 1 - 0.45 * far * smooth(S.flyPos));
      v.ht.setY(v.ht.y + 0.2);
      v.cp.lerp(v.hp, smooth(S.flyPos));
      // blend the direction of view, not the point looked at: the base target is a kilometre away and the aircraft
      // a few metres, and a point blend would keep looking at the far one until the very end
      const wl = smooth(S.flyLook);
      v.dir.subVectors(v.ct, v.cp);
      const l0 = v.dir.length();
      v.look.subVectors(v.ht, v.cp);
      const l1 = v.look.length();
      v.dir.divideScalar(l0).lerp(v.look.divideScalar(l1), wl).normalize();
      v.ct.copy(v.cp).addScaledVector(v.dir, l0 + (l1 - l0) * wl);
    }

    // follow camera, round the aircraft's recorded position
    posAt(S.missionT, v.d);
    v.fp.set(v.d[0] + Math.sin(S.orbit) * S.dist * k, v.d[1] + S.lift * k, v.d[2] + Math.cos(S.orbit) * S.dist * k);
    v.ft.set(v.d[0], v.d[1] + 0.2, v.d[2]);
    const w = smooth(S.follow); // hold the subject longer at each hand-off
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
    // Looking nearly straight down (CadastraAI is at 88.6°), world-up gives lookAt no stable roll: a small sideways
    // nudge from the parallax would swing the map round. There, screen-up comes from the rig's azimuth instead (the
    // two agree when nothing is nudged, so the blend is seamless).
    const vertical = clamp01((-v.dir.y - 0.94) / 0.05);
    const vs = vertical * vertical * (3 - 2 * vertical);
    cam.up.set(-Math.sin(S.raz) * vs, 1 - vs, -Math.cos(S.raz) * vs).normalize();
    v.right.crossVectors(v.dir, cam.up).normalize();
    v.up.crossVectors(v.right, v.dir);
    v.cp.addScaledVector(v.right, p.sx * dist * 0.018).addScaledVector(v.up, -p.sy * dist * 0.01);

    cam.position.copy(v.cp);
    cam.lookAt(v.ct);
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __cam: THREE.Camera }).__cam = cam;

    // lens shift: the hero puts the model beside the text (right on wide screens, lower on tall ones); on tall
    // screens the flight chapter's text sits on the top half, so the followed aircraft is framed lower too
    let f = S.film;
    let down = portrait ? 0.16 * Math.abs(f) + 0.2 * w : 0;
    let lens = wide * flightLens;
    if (slots.current[0]?.height) {
      // Each exhibit has a different footprint. Fit it into its own measured opening.
      // Blend adjacent framings on the same keys as the camera, including in reverse.
      const baseLens = lens;
      let shift = 0;
      let total = 0;
      for (let i = 0; i < slots.current.length; i++) {
        const weight = i === 0 ? Math.max(w, (1 - S.follow) * S.ov) : Math.max(0, 1 - Math.abs(S.focus - i));
        if (!weight) continue;
        const slot = slots.current[i];
        // Enforce the sticky panel's bottom constraint even on the first reduced-motion
        // frame, when the computed inset can still reflect the initial header offset.
        const pin = Math.min(slot.pin, size.height - slot.panelHeight);
        const top = reduced ? pin : Math.min(Math.max(slot.start - scrollY, pin), slot.end - scrollY);
        const subject = exhibits[i];
        // Leave room above the geometry for its projected annotation.
        const fit = subject ? Math.max(baseLens, subject.height * size.height / Math.max(1, slot.height - (i === 1 ? 58 : 44)),
          subject.width * size.height / Math.max(1, size.width - 24 - (size.width < 768 ? subject.pad : 0))) : baseLens;
        const center = (top + slot.center + (subject ? 12 : 0)) / size.height - 0.5;
        shift += weight * (center + (subject?.centerY ?? 0) / fit);
        lens += weight * (fit - baseLens);
        total += weight;
      }
      down = down * Math.max(0, 1 - total) + shift;
    } else if (!portrait && slots.current.length) {
      // Wide screens: each exhibit sits right of the copy, centred in the space between the copy and the rail (by the
      // lens shift) and fitted into it; a subject that already fits keeps the authored lens.
      const baseLens = lens;
      const film = f;
      // the chapter rail (from 1100 px) and its current-chapter label take the right edge
      const rail = size.width >= 1100 ? 190 : 40;
      for (let i = 1; i < slots.current.length; i++) {
        const weight = Math.max(0, 1 - Math.abs(S.focus - i));
        const subject = exhibits[i];
        if (!weight || !subject) continue;
        // centre it in the opening, less the room its own labels take at each end (the lens shift moves it there),
        // then fit it
        const left = slots.current[i].right + 32 + subject.sides[0];
        const half = (size.width - rail - subject.sides[1] - left) / 2;
        f += weight * (((left + half) / size.width - 0.5) / 0.24 - film);
        const fit = Math.max(baseLens, subject.width * size.height / Math.max(160, 2 * half),
          subject.height * size.height / Math.max(160, size.height - 160));
        lens += weight * (fit - baseLens);
      }
      // the close: the model left of the closing copy, as the pull-back arrives (warm runs over exactly that move)
      const wc = S.warm;
      if (wc > 0 && closeLeft.current > 0) {
        const halfc = (closeLeft.current - 40 - 24) / 2;
        f += wc * (((24 + halfc) / size.width - 0.5) / 0.24 - f);
        const fitc = Math.max(baseLens, closing.width * size.height / Math.max(160, 2 * halfc));
        lens += wc * (fitc - baseLens);
      }
    }
    const fov = 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * lens) * 180 / Math.PI;
    if (Math.abs(cam.fov - fov) > 0.001) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    if (Math.abs(f) > 0.001 || Math.abs(down) > 0.001) {
      const W = size.width;
      const H = size.height;
      cam.setViewOffset(W, H, (portrait || slots.current[0]?.height) ? 0 : -0.24 * W * f, -down * H, W, H);
    } else if (cam.view?.enabled) cam.clearViewOffset();

    if (Math.abs(p.x - p.sx) > 1e-3 || Math.abs(p.y - p.sy) > 1e-3) invalidate();
  });
  return null;
}

/** Stops drawing while something covers the page (the résumé dialog); the scene's state is untouched. */
function PauseWhenCovered() {
  const setFrameloop = useThree((s) => s.setFrameloop);
  const invalidate = useThree((s) => s.invalidate);
  const frameloop = useThree((s) => s.frameloop);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __frameloop: string }).__frameloop = frameloop;
  }, [frameloop]);
  useLayoutEffect(() => {
    const sync = () => {
      setFrameloop(isScenePaused() ? 'never' : 'demand');
      if (!isScenePaused()) invalidate();
    };
    if (isScenePaused()) sync(); // The scene can finish loading beneath an open dialog.
    return subscribeScenePause(sync);
  }, [setFrameloop, invalidate]);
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
    let enter = performance.now();
    let lastPaint = enter;
    let pausedAt = isScenePaused() ? enter : null;
    let intro = !visited.current && !reduced && window.scrollY < 40;
    visited.current = true;
    const target = () => {
      const progress = Math.min(1, Math.max(0, window.scrollY / extent));
      return reduced ? settled(stops, progress, (innerHeight * 0.5) / extent) : Math.min(progress, timeline.duration());
    };
    const rebuild = () => {
      timeline?.kill();
      const build = intro ? STATE.build : 1;
      Object.assign(STATE, INITIAL, { build });
      extent = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      timeline = gsap.timeline({ paused: true, defaults: { immediateRender: false } });
      stops = fill(timeline, readMarks());
      from = to = target();
      timeline.time(to);
      invalidate();
    };
    const ease = gsap.parseEase('power3.out');
    const progressAt = (now: number) => {
      if (reduced || from === to || now >= started + 1100) return to;
      return from + (to - from) * ease((now - started) / 1100);
    };
    const onScroll = () => {
      if (isScenePaused()) return;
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
      if (pausedAt !== null) return;
      lastPaint = now;
      const progress = progressAt(now);
      timeline.time(progress);
      if (intro) {
        const t = Math.max(0, Math.min(1, (now - enter - 150) / 2800));
        STATE.build = stack(t);
        intro = t < 1;
      }
      if (intro || progress !== to) invalidate();
    };
    STATE.build = intro ? 0 : 1;
    rebuild();
    const unsubscribe = subscribeScenePause(() => {
      if (isScenePaused()) {
        pausedAt = lastPaint;
      } else if (pausedAt !== null) {
        // Resume the intro and any in-flight scroll easing from their last painted frame.
        const elapsed = performance.now() - pausedAt;
        started += elapsed;
        enter += elapsed;
        pausedAt = null;
        onScroll();
      }
    });
    const observer = new ResizeObserver(rebuild);
    observer.observe(document.body);
    window.addEventListener('resize', rebuild);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      unsubscribe();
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
 * The only shadow caster that moves is the terrain, while its layers stack up and while the hills press flat or rise
 * again; the light is fixed. So the shadow map is drawn while `build` or `flat` changes and then kept, instead of
 * re-rendering the 2048 px depth pass every frame.
 */
function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const light = useRef<THREE.DirectionalLight>(null);
  const shadowAt = useRef({ build: -1, flat: -1 });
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
    const { build, flat } = STATE;
    const last = shadowAt.current;
    const ends = (x: number, was: number) => (x === 1 || x === 0) && was !== x;
    if (Math.abs(build - last.build) > 0.025 || ends(build, last.build) || Math.abs(flat - last.flat) > 0.01 || ends(flat, last.flat)) {
      last.build = build;
      last.flat = flat;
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

const STAGE_LABELS = ['k0', 'k1', 'k2', 'dT', 'dP', 'dN'];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Label anchors on the plateau's later chapters; each set shows only while its chapter has the camera. */
function stageAnchors(): Record<string, [number, number, number, number]> {
  const S = STATE;
  const on = (i: number) => Math.max(0, 1 - Math.abs(S.focus - i) * 2);
  // the orthoimage's north-east corner, and the relief's; the relief's south-west corner for the new-sample note
  const kx = P.x + CAD_SIZE.w / 2;
  const kz = P.z - CAD_SIZE.h / 2;
  const dx = P.x + DEPTH_SIZE / 2;
  const dz = P.z - DEPTH_SIZE / 2;
  const cad = on(2) * clamp01(S.cadReveal * 1.5 - 0.5) * (1 - S.depthReveal);
  const out: Record<string, [number, number, number, number]> = {
    k0: [kx, 0.3, kz, cad * clamp01(1 - S.cadStep * 2)],
    k1: [kx, 0.3, kz, cad * clamp01(1 - Math.abs(S.cadStep - 1) * 2)],
    k2: [kx, 0.3, kz, cad * clamp01((S.cadStep - 1.5) * 2)],
    dT: [dx, DEPTH_TOP, dz, on(3) * S.depthRise * (1 - S.depthMix)],
    dP: [dx, DEPTH_TOP, dz, on(3) * S.depthRise * S.depthMix],
    // the new-sample note holds the corner until the heights rise and their labels take it
    dN: [dx, DEPTH_TOP, dz, on(3) * clamp01(S.depthReveal * 2 - 0.6) * (1 - clamp01(S.depthRise * 3))],
  };
  const g = on(1) * S.gnssOn;
  if (g > 0) {
    const anchors = gnssAnchors();
    for (const id in anchors) anchors[id][3] *= g;
    Object.assign(out, anchors);
  } else {
    // every label is written each frame, so a hidden one cannot keep the opacity it had when it was last shown
    for (const id in GNSS_LABELS) out[id] = [0, 0, 0, 0];
  }
  return out;
}

/** Projects a few 3D points to the HTML labels and writes the record readout; DOM writes only, no React state. */
function Labels() {
  const v = useMemo(() => new THREE.Vector3(), []);
  const d = useMemo(() => [0, 0, 0] as [number, number, number], []);
  const ac = useMemo(() => new THREE.Vector3(), []);
  const els = useRef<Record<string, HTMLElement | null>>({});
  const widths = useRef(new WeakMap<Element, number>());
  const last = useRef({ clock: '', alt: '', mode: '' });
  useEffect(() => {
    const sizes = widths.current;
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) sizes.set(entry.target, entry.contentRect.width);
    });
    for (const id of ['H', 'B', 'C', 'R', 'Q', ...STAGE_LABELS, ...Object.keys(GNSS_LABELS)]) {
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
    const shown = Math.max(S.follow, S.ov) * S.route;
    // the aircraft's label: during the flyby it says the flight is not recorded
    const flying = S.fly > 0 && S.fly < 1;
    if (flying) flyPosition(flyU(S.fly), ac);
    else ac.set(d[0], d[1], d[2]);
    const quad = flying ? clamp01((S.flyLook - 0.4) * 3) : clamp01((S.follow - 0.85) / 0.15);
    const anchors: Record<string, [number, number, number, number]> = {
      H: [PAD_POS.H[0], 0, PAD_POS.H[2], shown],
      B: [PAD_POS[PAD_FIRST][0], 0, PAD_POS[PAD_FIRST][2], shown],
      C: [PAD_POS[PAD_NEXT][0], 0, PAD_POS[PAD_NEXT][2], shown],
      R: [rec[0], rec[1], rec[2], t >= T_RECOVERY ? shown : 0],
      Q: [ac.x, ac.y + 0.25, ac.z, quad * S.route],
      ...stageAnchors(),
    };
    const q = els.current.Q;
    if (q) q.dataset.state = flying ? 'fly' : '';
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
        if (!el.dataset.place) {
          const w = widths.current.get(el) ?? 0;
          const side = sx + 9 + w > size.width - 8 ? 'left' : '';
          if (el.dataset.side !== side) el.dataset.side = side;
        }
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

export default function World({ reduced, gnssLabels }: { reduced: boolean; gnssLabels?: GnssLabelText }) {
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
          camera={{ fov: FOV, near: 2, far: 9000, position: poseOf(RIG.hero).pos.toArray() }}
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
          <PauseWhenCovered />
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
        {(Object.keys(GNSS_LABELS) as GnssLabelId[]).map((id) => (
          <span key={id} data-l={id} data-place={GNSS_LABELS[id]} className={`v4-label v4-label-g${id.startsWith('gd') ? ' v4-label-quiet' : ''}`}>
            <span className="v4-lg-long">{gnssLabels?.[id][0]}</span>
            <span className="v4-lg-short">{gnssLabels?.[id][1]}</span>
          </span>
        ))}
        <span data-l="k0" className="v4-label">
          Roofs <em className="v4-em-on">teammates’ model</em>
        </span>
        <span data-l="k1" className="v4-label">
          Land cover
        </span>
        <span data-l="k2" className="v4-label">
          Parcels <em className="v4-em-on">teammates’ model</em>
        </span>
        <span data-l="dT" className="v4-label v4-label-chip">
          LiDAR truth
        </span>
        <span data-l="dP" className="v4-label v4-label-key v4-label-chip">
          Model prediction
        </span>
        <span data-l="dN" className="v4-label v4-label-key v4-label-chip">
          New, unrelated sample: GAMUS tile {DEPTH_ID}, Philadelphia
        </span>
        <span data-l="Q" className="v4-label v4-label-quiet">
          illustrative aircraft
          <em>this flyby is not from the record</em>
        </span>
      </div>
    </>
  );
}
