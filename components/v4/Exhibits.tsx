'use client';
/**
 * Chapters 02–04: three exhibits on the studio floor beside the site model, each built from a project's own record.
 * Data loads after the scene is up (about 270 kB in all), so the first chapter never waits for it.
 *
 *  - GNSS-denied navigation: one ArduCopter SITL leg flown without GNSS (gnss.json, doc 45). Across the plinth is the
 *    along-track position in metres, down it is time; the pale band is the filter's own 3σ bound and the copper band
 *    the actual navigation error, both drawn three times wider than the track's scale.
 *  - CadastraAI: an Inria test crop with the error maps (public/v4/cad-*: the case study's error maps with the
 *    background made transparent and correct pixels faint; nothing else changed) of the hackathon model (E1) and of the study's model (E4)
 *    stacked above it, from the course study's figures.
 *  - Depth Wizard: one GAMUS test tile as a relief at true scale: LiDAR truth, then the model’s prediction.
 */
import { useEffect, useMemo, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { STATE } from './state';

const COPPER = '#b0623a';
const SAGE = '#9fb09c';
const STONE = '#e6e3db';
const FLOOR = -34; // the studio floor, level with the foot of the site model

/** Where each exhibit stands (centre of its plinth on the floor), in world units (1 unit = 1 m of the site model). */
export const EXHIBIT = {
  gnss: new THREE.Vector3(560, FLOOR, -150),
  cad: new THREE.Vector3(560, FLOOR, 230),
  depth: new THREE.Vector3(210, FLOOR, 500),
};

/* ---------- GNSS ---------- */

export const GNSS_LEG = {
  // filled from the record when it loads; the labels read these
  start: [0, 0, 0] as [number, number, number],
  turn: [0, 0, 0] as [number, number, number],
  request: [0, 0, 0] as [number, number, number],
  end: [0, 0, 0] as [number, number, number],
  ready: false,
};

type Trial = { trace: number[][]; guard: [number, string][]; nav_err_max_m: number };

const G_W = 240; // plinth width (along-track axis)
const G_D = 180; // plinth depth (time axis)
const G_TOP = 8;
/** Width multiplier for the error and 3σ bands, stated in the chapter's caption. */
export const GNSS_BAND = 3;

function buildGnss(trial: Trial) {
  const c = EXHIBIT.gnss;
  const rows = trial.trace; // [t, x, err_m, sigma3_m, ...]
  const t0 = rows[0][0];
  const t1 = rows[rows.length - 1][0];
  const xs = rows.map((r) => r[1]);
  const xmin = Math.min(...xs);
  const xmax = Math.max(...xs);
  const k = (G_W - 40) / Math.max(1, xmax - xmin); // world units per metre, the same for track, error and bound
  const X = (x: number) => c.x + (G_W - 40) / 2 - (xmax - x) * k;
  const Z = (t: number) => c.z - (G_D - 30) / 2 + ((t - t0) / (t1 - t0)) * (G_D - 30);
  const y = FLOOR + G_TOP + 0.15;

  // a ribbon of half-width w(r) round the track, two vertices per sample
  const ribbon = (w: (r: number[]) => number, lift: number) => {
    const pos = new Float32Array(rows.length * 6);
    rows.forEach((r, i) => {
      const x = X(r[1]);
      const z = Z(r[0]);
      const h = w(r) * k;
      pos.set([x - h, y + lift, z, x + h, y + lift, z], i * 6);
    });
    const idx: number[] = [];
    for (let i = 0; i < rows.length - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    return g;
  };
  // at the track's own scale a 9 m error beside a 500 m leg is a hairline, so both bands are drawn GNSS_BAND× wider
  const bound = ribbon((r) => r[3] * GNSS_BAND, 0);
  const error = ribbon((r) => r[2] * GNSS_BAND, 0.1);
  const line = new THREE.BufferGeometry().setFromPoints(rows.map((r) => new THREE.Vector3(X(r[1]), y + 0.2, Z(r[0]))));

  // degraded spells of the integrity guard as marks along the plinth's edge
  const marks: number[] = [];
  let open: number | null = null;
  for (const [t, s] of trial.guard) {
    if (s === 'DEGRADED' && open === null) open = t;
    else if (s !== 'DEGRADED' && open !== null) {
      marks.push(open, t);
      open = null;
    }
  }
  const edge = c.x - G_W / 2 + 8;
  const markGeo = new THREE.BufferGeometry().setFromPoints(marks.map((t) => new THREE.Vector3(edge, y, Z(t))));

  const iTurn = xs.indexOf(xmax); // the far end of the out-and-back leg
  const req = trial.guard.find(([, s]) => s.startsWith('LAND_REQUEST'));
  const iReq = req ? rows.findIndex((r) => r[0] >= req[0]) : rows.length - 1;
  GNSS_LEG.start = [X(rows[0][1]), y, Z(t0)];
  GNSS_LEG.turn = [X(xmax), y, Z(rows[iTurn][0])];
  GNSS_LEG.request = [X(rows[iReq][1]), y, Z(rows[iReq][0])];
  GNSS_LEG.end = [X(rows[rows.length - 1][1]), y, Z(t1)];
  GNSS_LEG.ready = true;
  return { bound, error, line, markGeo, n: rows.length };
}

type GnssBuilt = ReturnType<typeof buildGnss>;

function setReveal(b: GnssBuilt | null, f: number) {
  if (!b) return;
  const seg = Math.max(0, Math.min(b.n - 1, Math.round(f * (b.n - 1))));
  b.bound.setDrawRange(0, seg * 6);
  b.error.setDrawRange(0, seg * 6);
  b.line.setDrawRange(0, seg + 1);
}

function GnssExhibit() {
  const [built, setBuilt] = useState<GnssBuilt | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let live = true;
    fetch('/data/dronecore/gnss.json')
      .then((r) => r.json())
      .then((g) => {
        if (!live) return;
        setBuilt(buildGnss(g.sitl_leg_doc45.trials[0] as Trial));
        invalidate();
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [invalidate]);
  useFrame(() => setReveal(built, STATE.gnssT));
  const track = useMemo(
    () => (built ? new THREE.Line(built.line, new THREE.LineBasicMaterial({ color: '#1c2220' })) : null),
    [built],
  );
  const c = EXHIBIT.gnss;
  return (
    <group>
      <Plinth x={c.x} z={c.z} w={G_W} d={G_D} h={G_TOP} />
      {built && (
        <>
          <mesh geometry={built.bound} renderOrder={1}>
            <meshBasicMaterial color={SAGE} transparent opacity={0.55} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={built.error} renderOrder={2}>
            <meshBasicMaterial color={COPPER} transparent opacity={0.85} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <lineSegments geometry={built.markGeo}>
            <lineBasicMaterial color="#6f6a60" />
          </lineSegments>
          {track && <primitive object={track} />}
        </>
      )}
    </group>
  );
}

/* ---------- CadastraAI ---------- */

const K_SIZE = 150;
const CAD_ID = 'inria-2';

function useTextures(urls: string[]) {
  const invalidate = useThree((s) => s.invalidate);
  const [tex, setTex] = useState<THREE.Texture[] | null>(null);
  const key = urls.join('|');
  useEffect(() => {
    let live = true;
    const loader = new THREE.TextureLoader();
    Promise.all(key.split('|').map((u) => loader.loadAsync(u)))
      .then((t) => {
        if (!live) {
          t.forEach((x) => x.dispose());
          return;
        }
        for (const x of t) {
          x.colorSpace = THREE.SRGBColorSpace;
          x.anisotropy = 4;
        }
        setTex(t);
        invalidate();
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [key, invalidate]);
  useEffect(() => () => tex?.forEach((x) => x.dispose()), [tex]);
  return tex;
}

/** Heights of the three sheets, for the labels. */
export const CAD_LAYERS = { photo: 0, e1: 0, e4: 0 };

type CadParts = { photo: THREE.Object3D | null; e1: THREE.Object3D | null; e4: THREE.Object3D | null };

const sheetMat = (o: THREE.Object3D) => (o.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;

function placeCad(p: CadParts) {
  const lift = STATE.cadLift;
  const swap = STATE.cadSwap; // 0: the hackathon model's errors stand out, 1: the study model's
  const base = FLOOR + 10;
  CAD_LAYERS.photo = base + 0.6;
  CAD_LAYERS.e1 = base + 1 + lift * 34;
  CAD_LAYERS.e4 = base + 1.4 + lift * 68;
  if (p.photo) p.photo.position.y = CAD_LAYERS.photo;
  if (p.e1) {
    p.e1.position.y = CAD_LAYERS.e1;
    sheetMat(p.e1).opacity = 0.3 + 0.7 * (1 - swap);
  }
  if (p.e4) {
    p.e4.position.y = CAD_LAYERS.e4;
    sheetMat(p.e4).opacity = 0.3 + 0.7 * Math.max(swap, 1 - lift);
  }
}

function CadExhibit() {
  const tex = useTextures([
    `/work/cadastraai/${CAD_ID}-image.webp`,
    `/v4/cad-${CAD_ID}-e1-error.png`,
    `/v4/cad-${CAD_ID}-e4-error.png`,
  ]);
  const [photo, setPhoto] = useState<THREE.Mesh | null>(null);
  const [e1, setE1] = useState<THREE.Group | null>(null);
  const [e4, setE4] = useState<THREE.Group | null>(null);
  // thin outlines, so the error sheets read as sheets
  const edges = useMemo(() => {
    const h = K_SIZE / 2;
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-h, 0, -h),
      new THREE.Vector3(h, 0, -h),
      new THREE.Vector3(h, 0, h),
      new THREE.Vector3(-h, 0, h),
      new THREE.Vector3(-h, 0, -h),
    ]);
    const mat = new THREE.LineBasicMaterial({ color: '#8a8478', transparent: true, opacity: 0.7 });
    return [new THREE.Line(geo, mat), new THREE.Line(geo, mat)];
  }, []);
  useFrame(() => placeCad({ photo, e1, e4 }));
  const c = EXHIBIT.cad;
  const sheet = (map: THREE.Texture | null, order: number, line: THREE.Line) => (
    <>
      <mesh rotation-x={-Math.PI / 2} renderOrder={order}>
        <planeGeometry args={[K_SIZE, K_SIZE]} />
        <meshBasicMaterial
          map={map}
          visible={!!map}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <primitive object={line} />
    </>
  );
  return (
    <group>
      <Plinth x={c.x} z={c.z} w={K_SIZE + 24} d={K_SIZE + 24} h={10} />
      <group position={[c.x, 0, c.z]}>
        <mesh ref={setPhoto} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[K_SIZE, K_SIZE]} />
          <meshBasicMaterial map={tex?.[0] ?? null} color={tex ? '#ffffff' : '#d9d5cb'} toneMapped={false} />
        </mesh>
        <group ref={setE1}>{sheet(tex?.[1] ?? null, 3, edges[0])}</group>
        <group ref={setE4}>{sheet(tex?.[2] ?? null, 4, edges[1])}</group>
      </group>
    </group>
  );
}

/* ---------- Depth Wizard ---------- */

export const DEPTH_ID = 'PHL_4529';
const D_SIZE = 180;
const D_TILE_M = 512 * 0.66; // the tile's ground width in metres (512 px at 0.66 m)
export const D_EXAG = 1; // vertical scale: heights at true scale
const D_TOP = 12;

function buildRelief(buf: ArrayBuffer) {
  const u = new Uint16Array(buf);
  const g = u[0];
  const lidar = u.subarray(2, 2 + g * g);
  const pred = u.subarray(2 + g * g, 2 + 2 * g * g);
  const geo = new THREE.PlaneGeometry(D_SIZE, D_SIZE, g - 1, g - 1);
  geo.rotateX(-Math.PI / 2);
  const scale = (D_SIZE / D_TILE_M) * D_EXAG; // world units per metre of height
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
  return geo;
}

function shapeRelief(mesh: THREE.Mesh | null) {
  if (!mesh) return;
  // R3F sets the geometry after constructing the mesh, so the influence array has to be made here
  if (!mesh.morphTargetInfluences || mesh.morphTargetInfluences.length !== 2) mesh.updateMorphTargets();
  const inf = mesh.morphTargetInfluences;
  if (!inf) return;
  inf[0] = STATE.depthRise * (1 - STATE.depthMix);
  inf[1] = STATE.depthRise * STATE.depthMix;
}

/** Top of the relief's plinth, for the labels. */
export const DEPTH_TOP = FLOOR + D_TOP;

function DepthExhibit() {
  const invalidate = useThree((s) => s.invalidate);
  const [geo, setGeo] = useState<THREE.BufferGeometry | null>(null);
  const tex = useTextures([`/work/depth-wizard/${DEPTH_ID}-rgb.webp`]);
  const [mesh, setMesh] = useState<THREE.Mesh | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/work/depth-wizard/${DEPTH_ID}-heights.bin`)
      .then((r) => r.arrayBuffer())
      .then((b) => {
        if (!live) return;
        setGeo(buildRelief(b));
        invalidate();
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [invalidate]);
  useEffect(() => () => geo?.dispose(), [geo]);
  useFrame(() => shapeRelief(mesh));
  const c = EXHIBIT.depth;
  return (
    <group>
      <Plinth x={c.x} z={c.z} w={D_SIZE + 20} d={D_SIZE + 20} h={D_TOP} />
      {geo && (
        <mesh
          ref={(m: THREE.Mesh | null) => {
            m?.updateMorphTargets();
            setMesh(m);
          }}
          geometry={geo}
          position={[c.x, DEPTH_TOP + 0.2, c.z]}
        >
          <meshStandardMaterial map={tex?.[0] ?? null} color={tex ? '#ffffff' : STONE} roughness={0.95} />
        </mesh>
      )}
    </group>
  );
}

/* ---------- shared ---------- */

function Plinth({ x, z, w, d, h }: { x: number; z: number; w: number; d: number; h: number }) {
  return (
    <mesh position={[x, FLOOR + h / 2, z]} receiveShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={STONE} roughness={1} />
    </mesh>
  );
}

export default function Exhibits() {
  return (
    <>
      <GnssExhibit />
      <CadExhibit />
      <DepthExhibit />
    </>
  );
}
