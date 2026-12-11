/**
 * The site model: a square block of terraced terrain with a flat survey plateau where the recorded flight happens.
 * Procedural and deterministic (fixed seed), generated once on the client in a few milliseconds.
 *
 * The hills are decoration. The simulated ground in the SITL record is flat, so the recorded path sits over the flat
 * plateau, and the caption says that the hills are not part of the record.
 */
import * as THREE from 'three';
import { PLATEAU } from './rig';

export const SIZE = 360; // m, side of the block
export const STEP = 4.6; // m, height of one terrace
export const BASE = 34; // m, depth of the block below the plateau
export const PLINTH = 7; // m, the graphite base the block stands on
/** Centre of the block: the middle of the recorded flight area (x -4..41 east, 0..170 north). */
export const CENTER = PLATEAU;

const SEED = 7289;

function hash(ix: number, iz: number) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(SEED, 144665);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const fade = (t: number) => t * t * (3 - 2 * t);

function vnoise(x: number, z: number) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fz = fade(z - iz);
  const a = hash(ix, iz);
  const b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1);
  const d = hash(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

function fbm(x: number, z: number, oct = 5) {
  let s = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    // rotate each octave a little so the grid of the value noise never lines up
    const rx = x * 0.8 - z * 0.6;
    const rz = x * 0.6 + z * 0.8;
    s += amp * vnoise(rx * f + i * 17.3, rz * f - i * 9.1);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
    x = rx;
    z = rz;
  }
  return s / norm;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function sdRoundRect(px: number, pz: number, hx: number, hz: number, r: number) {
  const qx = Math.abs(px) - hx + r;
  const qz = Math.abs(pz) - hz + r;
  return Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - r;
}

/** Continuous height before terracing, in metres. 0 on the plateau. */
export function rawHeight(x: number, z: number) {
  const u = x - CENTER.x;
  const v = z - CENTER.z;
  // plateau: a rounded rectangle round the flight area with ~30 m of margin
  const d = sdRoundRect(u, v, 50, 116, 34);
  const m = smoothstep(2, 78, d);
  // few octaves and long wavelengths: broad landforms that read as a cut contour model, not as noise
  const n = fbm(x / 210 + 3.1, z / 210 - 1.7, 3);
  const ridge = 1 - Math.abs(fbm(x / 150 - 5.2, z / 150 + 8.4, 3) * 2 - 1);
  // the block rises towards its north-west corner so the hero silhouette reads as one landform
  const tilt = smoothstep(-80, 240, -(u * 0.75) - v * 0.55);
  return m * (4 + 30 * n * n + 16 * ridge * ridge * m + 34 * tilt * m);
}

/** Terrace a height: flat treads with a steep riser at the top of each step. Returns height and layer index. */
export function terrace(h: number) {
  const q = h / STEP;
  const k = Math.floor(q);
  const s = smoothstep(0.85, 1, q - k);
  return { y: (k + s) * STEP, layer: k + (s > 0.5 ? 1 : 0) };
}

const C_PLATEAU = new THREE.Color('#dedbd2');
const C_IVORY_A = new THREE.Color('#f4f2ec');
const C_IVORY_B = new THREE.Color('#e9e6de');
const C_SAGE = new THREE.Color('#b3bfb0');

export type SiteGeometry = {
  top: THREE.BufferGeometry;
  skirt: THREE.BufferGeometry;
  layers: number;
};

/** Builds the terrain top (grid of n × n cells) and the four strata walls. */
export function buildSite(n: number): SiteGeometry {
  const N = n + 1;
  const half = SIZE / 2;
  const cell = SIZE / n;
  const pos = new Float32Array(N * N * 3);
  const col = new Float32Array(N * N * 3);
  const lay = new Float32Array(N * N);
  const H = new Float32Array(N * N);
  let maxLayer = 0;

  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = CENTER.x - half + i * cell;
      const z = CENTER.z - half + j * cell;
      const t = terrace(rawHeight(x, z));
      const k = j * N + i;
      pos[k * 3] = x;
      pos[k * 3 + 1] = t.y;
      pos[k * 3 + 2] = z;
      H[k] = t.y;
      lay[k] = t.layer;
      if (t.layer > maxLayer) maxLayer = t.layer;
    }
  }

  // Baked ambient occlusion from cavities at two scales: how far below its neighbourhood each vertex sits. The
  // small radius darkens the foot of each riser, the large one the valleys between landforms.
  const blurAt = (R: number) => {
    const tmp = new Float32Array(N * N);
    const out = new Float32Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let d = -R; d <= R; d++) s += H[j * N + Math.min(N - 1, Math.max(0, i + d))];
        tmp[j * N + i] = s / (2 * R + 1);
      }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let d = -R; d <= R; d++) s += tmp[Math.min(N - 1, Math.max(0, j + d)) * N + i];
        out[j * N + i] = s / (2 * R + 1);
      }
    return out;
  };
  const R = Math.max(2, Math.round(n / 64));
  const near = blurAt(R);
  const far = blurAt(R * 5);

  const c = new THREE.Color();
  const ao = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) {
    const L = lay[k];
    if (L <= 0) c.copy(C_PLATEAU);
    else {
      c.copy(L % 2 === 0 ? C_IVORY_A : C_IVORY_B);
      // the lowest terraces lean towards sage, as if planted; higher ones stay pale stone
      const sage = Math.max(0, 1 - (L - 1) / 3) * 0.4;
      c.lerp(C_SAGE, sage);
    }
    const cavNear = Math.min(1, Math.max(0, (near[k] - H[k]) / (STEP * 1.2)));
    const cavFar = Math.min(1, Math.max(0, (far[k] - H[k]) / (STEP * 4)));
    const occ = 1 - 0.26 * cavNear - 0.14 * cavFar;
    ao[k] = occ;
    c.multiplyScalar(occ);
    col[k * 3] = c.r;
    col[k * 3 + 1] = c.g;
    col[k * 3 + 2] = c.b;
  }

  const idx = new Uint32Array(n * n * 6);
  let p = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * N + i;
      const b = a + 1;
      const d = a + N;
      const e = d + 1;
      idx[p++] = a;
      idx[p++] = d;
      idx[p++] = b;
      idx[p++] = b;
      idx[p++] = d;
      idx[p++] = e;
    }

  const top = new THREE.BufferGeometry();
  top.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  top.setAttribute('color', new THREE.BufferAttribute(col, 3));
  top.setAttribute('aLayer', new THREE.BufferAttribute(lay, 1));
  top.setAttribute('aOcc', new THREE.BufferAttribute(ao, 1));
  top.setIndex(new THREE.BufferAttribute(idx, 1));
  top.computeVertexNormals();
  top.computeBoundingSphere();

  // Strata walls: one strip per edge, from the terrain edge down to the base.
  const sp: number[] = [];
  const sn: number[] = [];
  const sl: number[] = [];
  const si: number[] = [];
  const edge = (get: (t: number) => number, normal: [number, number, number]) => {
    const start = sp.length / 3;
    for (let t = 0; t < N; t++) {
      const k = get(t);
      const x = pos[k * 3];
      const z = pos[k * 3 + 2];
      sp.push(x, H[k], z, x, -BASE, z);
      sn.push(...normal, ...normal);
      sl.push(lay[k], 0);
    }
    for (let t = 0; t < n; t++) {
      const a = start + t * 2;
      const b = a + 1;
      const d = a + 2;
      const e = a + 3;
      si.push(a, b, d, d, b, e);
    }
  };
  edge((t) => t, [0, 0, -1]); // north edge (j = 0)
  edge((t) => (N - 1) * N + t, [0, 0, 1]); // south edge
  edge((t) => t * N, [-1, 0, 0]); // west edge
  edge((t) => t * N + (N - 1), [1, 0, 0]); // east edge

  const skirt = new THREE.BufferGeometry();
  skirt.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  skirt.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
  skirt.setAttribute('aLayer', new THREE.Float32BufferAttribute(sl, 1));
  skirt.setIndex(si);
  skirt.computeBoundingSphere();

  // The winding of half the strips faces inwards; render both sides rather than sort it per edge.
  return { top, skirt, layers: maxLayer };
}
