'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import Quad from './Quad';
import { DT, LANDING, PAD_FIRST, PAD_NEXT, PAD_POS, PATH, PATH_COUNT, T_RECOVERY, T_START, posAt } from './mission';
import { STATE } from './state';
import { flyAttitude, flyPosition, flyU, groundAt } from './flyby';

const COPPER = '#b0623a';
const INK = '#1c2220';

/** Heading and forward tilt per path sample, for posing the illustrative aircraft. Deterministic, so scrubbing
 *  backwards gives the same pose as forwards. Only the pose is invented; the position is the record's. */
function poses() {
  const yaw = new Float32Array(PATH_COUNT);
  const tilt = new Float32Array(PATH_COUNT);
  let last = 0;
  for (let i = 0; i < PATH_COUNT; i++) {
    const a = Math.max(0, i - 4);
    const b = Math.min(PATH_COUNT - 1, i + 4);
    const dx = PATH[b * 3] - PATH[a * 3];
    const dz = PATH[b * 3 + 2] - PATH[a * 3 + 2];
    const v = Math.hypot(dx, dz) / ((b - a) * DT || 1);
    if (v > 0.8) last = Math.atan2(-dx, -dz);
    yaw[i] = last;
    tilt[i] = Math.min(0.22, v * 0.03);
  }
  // smooth the heading over about two seconds, unwrapping angles first
  const out = new Float32Array(PATH_COUNT);
  for (let i = 1; i < PATH_COUNT; i++) {
    while (yaw[i] - yaw[i - 1] > Math.PI) yaw[i] -= Math.PI * 2;
    while (yaw[i] - yaw[i - 1] < -Math.PI) yaw[i] += Math.PI * 2;
  }
  const W = 8;
  for (let i = 0; i < PATH_COUNT; i++) {
    let s = 0;
    let c = 0;
    for (let d = -W; d <= W; d++) {
      const j = Math.min(PATH_COUNT - 1, Math.max(0, i + d));
      s += yaw[j];
      c++;
    }
    out[i] = s / c;
  }
  return { yaw: out, tilt };
}

function make() {
    // whole route, faint and thin: what is still to come
    const ghostGeo = new LineGeometry();
    ghostGeo.setPositions(PATH);
    const ghostMat = new LineMaterial({ color: COPPER, linewidth: 1, transparent: true, opacity: 0, worldUnits: false, depthWrite: false });
    const ghost = new Line2(ghostGeo, ghostMat);

    // flown so far: solid, drawn up to the aircraft
    const flownGeo = new LineGeometry();
    flownGeo.setPositions(PATH);
    const flownMat = new LineMaterial({ color: COPPER, linewidth: 2.6, worldUnits: false, transparent: true });
    const flown = new Line2(flownGeo, flownMat);
    flown.frustumCulled = false;
    const seg = flownGeo.attributes.instanceStart as THREE.InterleavedBufferAttribute;
    const buf = seg.data as THREE.InterleavedBuffer;
    buf.setUsage(THREE.DynamicDrawUsage);
    const original = Float32Array.from(buf.array as Float32Array);

    // altitude stakes every 4 s of recorded time, from the path down to the ground
    const every = Math.round(4 / DT);
    const st: number[] = [];
    for (let i = 0; i < PATH_COUNT; i += every) {
      const x = PATH[i * 3];
      const y = PATH[i * 3 + 1];
      const z = PATH[i * 3 + 2];
      if (y < 0.5) {
        st.push(x, 0, z, x, 0, z);
        continue;
      }
      st.push(x, y, z, x, 0.02, z);
    }
    const stakeGeo = new THREE.BufferGeometry();
    stakeGeo.setAttribute('position', new THREE.Float32BufferAttribute(st, 3));
    const stakeMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.28 });
    const stakes = new THREE.LineSegments(stakeGeo, stakeMat);
    stakes.frustumCulled = false;

    // pads: a ring at the record's landing limit (3 m) round each pad, and a small cross at its centre
    const ringGeo = new THREE.RingGeometry(LANDING.limit_m - 0.09, LANDING.limit_m, 96);
    const crossGeo = new THREE.PlaneGeometry(1.2, 0.07);
    const padMat = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.75, depthWrite: false });
    const xGeo = new THREE.PlaneGeometry(LANDING.limit_m * 1.7, 0.14);
    const xMat = new THREE.MeshBasicMaterial({ color: COPPER, transparent: true, opacity: 0.9, depthWrite: false });

    // the aircraft's soft shadow on the plateau
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(20,24,22,0.55)');
    grad.addColorStop(1, 'rgba(20,24,22,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const shadowTex = new THREE.CanvasTexture(c);

    return { p: [0, 0, 0] as [number, number, number], last: { seg: -1, t: -1 }, ghost, ghostMat, flown, flownGeo, flownMat, buf, original, stakes, stakeGeo, stakeMat, ringGeo, crossGeo, padMat, xGeo, xMat, shadowTex, every, pose: poses() };
}

type Built = ReturnType<typeof make>;

function step(b: Built, quad: THREE.Group | null, shadow: THREE.Mesh | null, blocked: THREE.Group | null) {
    const t = STATE.missionT;
    // the route clears off the plateau when the next chapter takes it over
    const r = STATE.route;
    b.ghostMat.opacity = 0.32 * STATE.ghost * r;
    b.ghost.visible = STATE.ghost * r > 0.01;
    b.flownMat.opacity = r;
    b.padMat.opacity = 0.75 * r;
    b.xMat.opacity = 0.9 * r;

    // draw the flown path up to the aircraft: full segments, then one partial segment ending at the aircraft
    const p = b.p;
    posAt(t, p);
    const f = (t - T_START) / DT;
    const n = Math.max(0, Math.min(PATH_COUNT - 2, Math.floor(f)));
    if (f > 0 && b.last.t !== t) {
      if (b.last.seg >= 0 && b.last.seg !== n) {
        const o = b.last.seg * 6 + 3;
        b.buf.array.set(b.original.subarray(o, o + 3), o);
        b.buf.addUpdateRange(o, 3);
      }
      const o = n * 6 + 3;
      b.buf.array.set(p, o);
      b.buf.addUpdateRange(o, 3);
      b.last.seg = n;
      b.buf.needsUpdate = true;
      b.last.t = t;
    }
    b.flownGeo.instanceCount = f <= 0 ? 0 : n + 1;
    b.flown.visible = f > 0 && r > 0.01;

    const stakesShown = Math.max(0, Math.floor(f / b.every) + 1);
    b.stakes.geometry.setDrawRange(0, f <= 0 ? 0 : stakesShown * 2);
    b.stakeMat.opacity = 0.28 * Math.min(1, STATE.ghost) * r;

    if (blocked) blocked.visible = t >= T_RECOVERY;

    // aircraft pose: the illustrative flyby's precomputed pose until it touches down, then the record's position
    const q = quad;
    const flying = STATE.fly > 0 && STATE.fly < 1;
    let x = p[0];
    let z = p[2];
    let ground = 0;
    let h = p[1];
    if (q) {
      if (flying) {
        const u = flyU(STATE.fly);
        flyPosition(u, q.position);
        flyAttitude(u, q.quaternion);
        q.visible = r > 0.02;
        x = q.position.x;
        z = q.position.z;
        ground = groundAt(x, z);
        h = q.position.y - ground;
      } else {
        const i = Math.max(0, Math.min(PATH_COUNT - 1, Math.round(f)));
        q.position.set(p[0], p[1] + 0.09, p[2]);
        q.rotation.set(-b.pose.tilt[i], b.pose.yaw[i], 0, 'YXZ');
        q.visible = (STATE.follow > 0.02 || STATE.fly >= 1) && r > 0.02;
      }
    }
    const s = shadow;
    if (s) {
      // off the block there is no ground to fall on
      s.visible = Number.isFinite(ground);
      if (!s.visible) return;
      s.position.set(x, ground + 0.03, z);
      const k = 1 + h * 0.06;
      s.scale.set(k, k, k);
      const shown = flying ? 1 : Math.min(1, STATE.follow * 2);
      (s.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 - h * 0.03) * shown * r;
    }
}

export default function FlightPath({ quadRef }: { quadRef: React.RefObject<THREE.Group | null> }) {
  const groupRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const blockedRef = useRef<THREE.Group>(null);

  const built = useMemo(() => make(), []);

  useEffect(
    () => () => {
      const b = built;
      b.ghost.geometry.dispose();
      b.ghostMat.dispose();
      b.flownGeo.dispose();
      b.flownMat.dispose();
      b.stakeGeo.dispose();
      b.stakeMat.dispose();
      b.ringGeo.dispose();
      b.crossGeo.dispose();
      b.padMat.dispose();
      b.xGeo.dispose();
      b.xMat.dispose();
      b.shadowTex.dispose();
    },
    [built],
  );

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    group.visible = STATE.route > 0.005;
    if (group.visible) step(built, quadRef.current, shadowRef.current, blockedRef.current);
  });

  const pad = (id: string) => PAD_POS[id];
  return (
    <group ref={groupRef}>
      <primitive object={built.ghost} />
      <primitive object={built.flown} />
      <primitive object={built.stakes} />
      {[PAD_FIRST, PAD_NEXT].map((id) => (
        <group key={id} position={[pad(id)[0], 0.04, pad(id)[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh geometry={built.ringGeo} material={built.padMat} />
          <mesh geometry={built.crossGeo} material={built.padMat} />
          <mesh geometry={built.crossGeo} material={built.padMat} rotation={[0, 0, Math.PI / 2]} />
        </group>
      ))}
      <group ref={blockedRef} position={[pad(PAD_FIRST)[0], 0.06, pad(PAD_FIRST)[2]]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <mesh geometry={built.xGeo} material={built.xMat} rotation={[0, 0, Math.PI / 4]} />
        <mesh geometry={built.xGeo} material={built.xMat} rotation={[0, 0, -Math.PI / 4]} />
      </group>
      <group position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh geometry={built.crossGeo} material={built.padMat} />
        <mesh geometry={built.crossGeo} material={built.padMat} rotation={[0, 0, Math.PI / 2]} />
      </group>
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.1, 1.1]} />
        <meshBasicMaterial map={built.shadowTex} transparent depthWrite={false} />
      </mesh>
      <Quad ref={quadRef} />
    </group>
  );
}
