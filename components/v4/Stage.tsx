'use client';
/**
 * Chapters 02–04 happen on the site model's own plateau, each built from its project's own record or imagery.
 * Data loads after the scene is up (about 330 kB in all), so the first chapter never waits for it.
 *
 *  - GNSS-denied navigation: one ArduCopter SITL leg flown without GNSS (gnss.json, doc 45), drawn over the plateau
 *    while the terrain turns into a contour map. Along the plateau's length is the along-track position, across it
 *    is time; the pale band is the filter's own 3σ bound and the copper band the actual navigation error, both drawn
 *    three times wider than the track's scale.
 *  - CadastraAI: the team's workbench on drone orthoimagery (Singh Nagar, Vijayawada; OpenAerialMap, 2.9 cm), seen
 *    from straight above: roofs, then land cover, then parcels, each scanning in over the last. The same three
 *    crops the case study shows; nothing redrawn.
 *  - Depth Wizard: one GAMUS test tile scans in over that, then rises at true scale into its LiDAR heights and then
 *    the model's predicted heights.
 *
 * The scan-wipe is one GLSL function shared by the orthoimage and the tile: a straight edge crosses the image on a
 * diagonal, with a thin copper line at the edge while it moves.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { STATE } from './state';
import { CENTER } from './terrain';

const COPPER = '#b0623a';
const SAGE = '#8fa38c';

/** Centre of the stage: the middle of the plateau. */
export const STAGE = new THREE.Vector3(CENTER.x, 0, CENTER.z);

/* ---------- shared scan-wipe ---------- */

const WIPE_GLSL = /* glsl */ `
  // 1 where the wipe has passed, 0 ahead of it; d runs 0..1 across the image on a diagonal
  float wipeD(vec2 uv) { return dot(uv, vec2(0.62, 0.38)); }
  float wipe(float d, float f) {
    float p = mix(-0.04, 1.04, f);
    return 1.0 - smoothstep(p - 0.004, p + 0.004, d);
  }
  float scanLine(float d, float f) {
    float p = mix(-0.04, 1.04, f);
    float on = step(0.002, f) * step(f, 0.998);
    return on * exp(-pow((d - p) / 0.0045, 2.0));
  }
`;
const SCAN = new THREE.Color(COPPER);

/* ---------- GNSS ---------- */

export const GNSS_LEG = {
  // filled from the record when it loads; the labels read these
  start: [0, 0, 0] as [number, number, number],
  request: [0, 0, 0] as [number, number, number],
  ready: false,
  requestProgress: 1,
};

type Trial = { trace: number[][]; guard: [number, string][]; nav_err_max_m: number };

export const G_LEN = 196; // along the plateau (along-track axis), world units
export const G_WID = 72; // across the plateau (time axis)
/** Width multiplier for the error and 3σ bands, stated in the chapter's caption. */
export const GNSS_BAND = 3;

function buildGnss(trial: Trial) {
  const c = STAGE;
  const rows = trial.trace; // [t, x, err_m, sigma3_m, ...]
  const t0 = rows[0][0];
  const t1 = rows[rows.length - 1][0];
  const xs = rows.map((r) => r[1]);
  const xmin = Math.min(...xs);
  const xmax = Math.max(...xs);
  const k = G_LEN / Math.max(1, xmax - xmin); // world units per metre, the same for track, error and bound
  // along-track runs north (−z) from the south end of the plateau; time runs west → east
  const Z = (x: number) => c.z + G_LEN / 2 - (x - xmin) * k;
  const X = (t: number) => c.x - G_WID / 2 + ((t - t0) / (t1 - t0)) * G_WID;
  const y = 0.25;

  // a ribbon of half-width w(r) along the position axis, two vertices per sample
  const ribbon = (w: (r: number[]) => number, lift: number) => {
    const pos = new Float32Array(rows.length * 6);
    rows.forEach((r, i) => {
      const x = X(r[0]);
      const z = Z(r[1]);
      const h = w(r) * k;
      pos.set([x, y + lift, z - h, x, y + lift, z + h], i * 6);
    });
    const idx: number[] = [];
    for (let i = 0; i < rows.length - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  };
  // at the track's own scale a 9 m error beside a 500 m leg is a hairline, so both bands are drawn GNSS_BAND× wider
  const bound = ribbon((r) => r[3] * GNSS_BAND, 0);
  const error = ribbon((r) => r[2] * GNSS_BAND, 0.05);
  // the estimated track itself, a constant 0.9-unit ink ribbon so it reads at the chapter's distance
  const line = ribbon(() => 0.45 / k, 0.1);

  // axis ticks every 100 m along the leg, at the west edge
  const ticks: THREE.Vector3[] = [];
  for (let m = Math.ceil(xmin / 100) * 100; m <= xmax; m += 100) {
    const z = Z(m);
    ticks.push(new THREE.Vector3(c.x - G_WID / 2 - 6, y, z), new THREE.Vector3(c.x - G_WID / 2 - 1.5, y, z));
  }
  const tickGeo = new THREE.BufferGeometry().setFromPoints(ticks);

  const req = trial.guard.find(([, s]) => s.startsWith('LAND_REQUEST'));
  const iReq = req ? rows.findIndex((r) => r[0] >= req[0]) : rows.length - 1;
  GNSS_LEG.start = [X(t0), y, Z(rows[0][1])];
  GNSS_LEG.request = [X(rows[iReq][0]), y, Z(rows[iReq][1])];
  GNSS_LEG.requestProgress = iReq / (rows.length - 1);
  GNSS_LEG.ready = !!req;
  return { bound, error, line, tickGeo, n: rows.length };
}

type GnssBuilt = ReturnType<typeof buildGnss>;

type GnssMats = {
  bound: THREE.MeshBasicMaterial;
  error: THREE.MeshBasicMaterial;
  line: THREE.MeshBasicMaterial;
  tick: THREE.LineBasicMaterial;
};

/** Per frame, outside React: fade and draw the leg up to the scroll position. */
function stepGnss(mats: GnssMats, built: GnssBuilt | null, group: THREE.Group | null) {
  const on = STATE.gnssOn;
  if (group) group.visible = on > 0.005;
  mats.bound.opacity = 0.6 * on;
  mats.error.opacity = 0.9 * on;
  mats.line.opacity = on;
  mats.tick.opacity = 0.5 * on;
  if (!built) return;
  const seg = Math.max(0, Math.min(built.n - 1, Math.round(STATE.gnssT * (built.n - 1))));
  built.bound.setDrawRange(0, seg * 6);
  built.error.setDrawRange(0, seg * 6);
  built.line.setDrawRange(0, seg * 6);
}

function GnssLeg() {
  const [built, setBuilt] = useState<GnssBuilt | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/data/dronecore/gnss.json', { signal: controller.signal })
      .then((r) => r.json())
      .then((g) => {
        if (controller.signal.aborted) return;
        setBuilt(buildGnss(g.sitl_leg_doc45.trials[0] as Trial));
        invalidate();
      })
      .catch(() => {});
    return () => {
      GNSS_LEG.ready = false;
      controller.abort();
    };
  }, [invalidate]);
  const mats = useMemo<GnssMats>(
    () => ({
      bound: new THREE.MeshBasicMaterial({ color: SAGE, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      error: new THREE.MeshBasicMaterial({ color: COPPER, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      line: new THREE.MeshBasicMaterial({ color: '#1c2220', transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      tick: new THREE.LineBasicMaterial({ color: '#1c2220', transparent: true }),
    }),
    [],
  );
  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
    },
    [mats],
  );
  useEffect(
    () => () => {
      if (!built) return;
      built.bound.dispose();
      built.error.dispose();
      built.line.dispose();
      built.tickGeo.dispose();
    },
    [built],
  );
  const ticks = useMemo(() => (built ? new THREE.LineSegments(built.tickGeo, mats.tick) : null), [built, mats]);
  const groupRef = useRef<THREE.Group>(null);
  useFrame(() => stepGnss(mats, built, groupRef.current));
  if (!built || !ticks) return null;
  return (
    <group ref={groupRef}>
      <mesh geometry={built.bound} material={mats.bound} renderOrder={1} />
      <mesh geometry={built.error} material={mats.error} renderOrder={2} />
      <mesh geometry={built.line} material={mats.line} renderOrder={3} />
      <primitive object={ticks} />
    </group>
  );
}

/* ---------- textures ---------- */

function useTextures(urls: string[]) {
  const invalidate = useThree((s) => s.invalidate);
  const [tex, setTex] = useState<THREE.Texture[] | null>(null);
  const key = urls.join('|');
  useEffect(() => {
    let live = true;
    const loader = new THREE.TextureLoader();
    const owned: THREE.Texture[] = [];
    const load = (url: string) => new Promise<void>((resolve, reject) => {
      owned.push(loader.load(url, () => resolve(), undefined, reject));
    });
    Promise.all(key.split('|').map(load)).then(() => {
      if (!live) return;
      for (const texture of owned) {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
      }
      setTex(owned);
      invalidate();
    }).catch(() => owned.forEach(texture => texture.dispose()));
    return () => {
      live = false;
      owned.forEach(texture => texture.dispose());
    };
  }, [key, invalidate]);
  return tex;
}

/* ---------- CadastraAI ---------- */

/** The workbench crops are 566 × 494 px; on the plateau they are 92 units wide. */
const K_W = 92;
const K_H = (K_W * 494) / 566;
export const CAD_SIZE = { w: K_W, h: K_H };

function bindOrtho(mat: THREE.ShaderMaterial, tex: THREE.Texture[] | null) {
  if (!tex) return;
  mat.uniforms.tA.value = tex[0];
  mat.uniforms.tB.value = tex[1];
  mat.uniforms.tC.value = tex[2];
}

function stepOrtho(mat: THREE.ShaderMaterial, mesh: THREE.Mesh | null, ready: boolean) {
  mat.uniforms.uReveal.value = STATE.cadReveal;
  mat.uniforms.uStep.value = STATE.cadStep;
  // Warm each shader and texture once. Discarding every fragment still submits the mesh.
  if (mesh) mesh.visible = ready && (!mesh.userData.warmed || (STATE.cadReveal > 0 && STATE.depthReveal < 0.999));
}

function markWarm(this: THREE.Object3D) {
  this.userData.warmed = true;
}

function Orthoimage() {
  const tex = useTextures([
    '/work/cadastraai/workbench/buildings.webp',
    '/work/cadastraai/workbench/landcover.webp',
    '/work/cadastraai/workbench/parcels.webp',
  ]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          tA: { value: null },
          tB: { value: null },
          tC: { value: null },
          uReveal: { value: 0 },
          uStep: { value: 0 },
          uScan: { value: SCAN },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D tA; uniform sampler2D tB; uniform sampler2D tC;
          uniform float uReveal; uniform float uStep; uniform vec3 uScan;
          varying vec2 vUv;
          ${WIPE_GLSL}
          void main() {
            float d = wipeD(vUv);
            if (wipe(d, uReveal) < 0.5) discard;
            vec3 c = texture2D(tA, vUv).rgb;
            float s1 = clamp(uStep, 0.0, 1.0);
            float s2 = clamp(uStep - 1.0, 0.0, 1.0);
            c = mix(c, texture2D(tB, vUv).rgb, wipe(d, s1));
            c = mix(c, texture2D(tC, vUv).rgb, wipe(d, s2));
            float line = max(scanLine(d, uReveal), max(scanLine(d, s1), scanLine(d, s2)));
            c = mix(c, uScan, line * 0.9);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => bindOrtho(mat, tex), [tex, mat]);
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame(() => stepOrtho(mat, meshRef.current, !!tex));
  return (
    <mesh ref={meshRef} onAfterRender={markWarm} position={[STAGE.x, 0.3, STAGE.z]} rotation-x={-Math.PI / 2} material={mat} renderOrder={3}>
      <planeGeometry args={[K_W, K_H]} />
    </mesh>
  );
}

/* ---------- Depth Wizard ---------- */

export const DEPTH_ID = 'PHL_4529';
const D_SIZE = 92;
const D_TILE_M = 512 * 0.66; // the tile's ground width in metres (512 px at 0.66 m)
const D_Y = 0.45;

function buildRelief(buf: ArrayBuffer) {
  const u = new Uint16Array(buf);
  const g = u[0];
  const lidar = u.subarray(2, 2 + g * g);
  const pred = u.subarray(2 + g * g, 2 + 2 * g * g);
  const geo = new THREE.PlaneGeometry(D_SIZE, D_SIZE, g - 1, g - 1);
  geo.rotateX(-Math.PI / 2);
  const scale = D_SIZE / D_TILE_M; // world units per metre of height: true scale
  const target = (src: Uint16Array) => {
    const p = new Float32Array(g * g * 3);
    for (let i = 0; i < g * g; i++) p[i * 3 + 1] = (src[i] === 65535 ? 0 : src[i] / 100) * scale;
    return new THREE.BufferAttribute(p, 3);
  };
  // morph targets are offsets from the flat sheet: LiDAR truth, and the model's prediction
  const targets = [target(lidar), target(pred)];
  geo.morphAttributes.position = targets;
  geo.morphTargetsRelative = true;
  // normal offsets for each state, so the light reads the relief
  const base = geo.attributes.normal as THREE.BufferAttribute;
  geo.morphAttributes.normal = targets.map((attr) => {
    const tmp = new THREE.PlaneGeometry(D_SIZE, D_SIZE, g - 1, g - 1);
    tmp.rotateX(-Math.PI / 2);
    const pos = tmp.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, attr.getY(i));
    tmp.computeVertexNormals();
    const n = tmp.attributes.normal as THREE.BufferAttribute;
    const d = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) {
      d[i * 3] = n.getX(i) - base.getX(i);
      d[i * 3 + 1] = n.getY(i) - base.getY(i);
      d[i * 3 + 2] = n.getZ(i) - base.getZ(i);
    }
    tmp.dispose();
    return new THREE.BufferAttribute(d, 3);
  });
  geo.computeBoundingSphere();
  return geo;
}

/** Top of the relief's sheet and its size, for the labels. */
export const DEPTH_TOP = D_Y;
export const DEPTH_SIZE = D_SIZE;

function bindRelief(mat: THREE.MeshStandardMaterial, tex: THREE.Texture[] | null) {
  if (!tex) return;
  mat.map = tex[0];
  mat.needsUpdate = true;
}

function stepRelief(u: { uReveal: { value: number } }, mesh: THREE.Mesh | null, ready: boolean) {
  u.uReveal.value = STATE.depthReveal;
  if (!mesh) return;
  mesh.visible = ready && (!mesh.userData.warmed || STATE.depthReveal > 0);
  // R3F sets the geometry after constructing the mesh, so the influence array has to be made here
  if (!mesh.morphTargetInfluences || mesh.morphTargetInfluences.length !== 2) mesh.updateMorphTargets();
  const inf = mesh.morphTargetInfluences;
  if (!inf) return;
  inf[0] = STATE.depthRise * (1 - STATE.depthMix);
  inf[1] = STATE.depthRise * STATE.depthMix;
}

function Relief() {
  const invalidate = useThree((s) => s.invalidate);
  const [geo, setGeo] = useState<THREE.BufferGeometry | null>(null);
  const tex = useTextures([`/work/depth-wizard/${DEPTH_ID}-rgb.webp`]);
  const meshRef = useRef<THREE.Mesh>(null);
  const { mat, u } = useMemo(() => {
    const u = { uReveal: { value: 0 }, uScan: { value: SCAN } };
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, color: '#ffffff' });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader =
        'varying vec2 vUv2;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vUv2 = uv;');
      shader.fragmentShader =
        `uniform float uReveal; uniform vec3 uScan; varying vec2 vUv2;\n${WIPE_GLSL}\n` +
        shader.fragmentShader
          .replace(
            '#include <clipping_planes_fragment>',
            `#include <clipping_planes_fragment>
             float dW = wipeD(vUv2);
             if (wipe(dW, uReveal) < 0.5) discard;`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             totalEmissiveRadiance += uScan * scanLine(dW, uReveal) * 0.9;`,
          );
    };
    return { mat, u };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/work/depth-wizard/${DEPTH_ID}-heights.bin`, { signal: controller.signal })
      .then((r) => r.arrayBuffer())
      .then((b) => {
        if (controller.signal.aborted) return;
        setGeo(buildRelief(b));
        invalidate();
      })
      .catch(() => {});
    return () => {
      controller.abort();
    };
  }, [invalidate]);
  useEffect(() => () => geo?.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => bindRelief(mat, tex), [tex, mat]);
  useFrame(() => stepRelief(u, meshRef.current, !!tex));
  if (!geo) return null;
  return (
    <mesh ref={meshRef} onAfterRender={markWarm} geometry={geo} material={mat} position={[STAGE.x, D_Y, STAGE.z]} receiveShadow renderOrder={4} />
  );
}

export default function Stage() {
  return (
    <>
      <GnssLeg />
      <Orthoimage />
      <Relief />
    </>
  );
}
