'use client';
/**
 * Chapters 02–04 happen on the site model's own plateau, each built from its project's own record or imagery.
 * Data loads after the scene is up (about 330 kB in all), so the first chapter never waits for it.
 *
 *  - GNSS-denied navigation: doc 45 trial 1 (gnss.json), laid out by gnss.ts. The true route as two lanes, the
 *    estimate's error as a copper band and a ring at the current sample, the filter's 3σ as a pale band with dashed
 *    edges, accepted map fixes as ticks, the guard's 20 m margin as a dotted ring at home. All widths at the route's
 *    scale. Told in steps: the route, the error played back in recorded time, then the 3σ, then the outcome.
 *  - CadastraAI: the team's workbench on drone orthoimagery (Singh Nagar, Vijayawada; OpenAerialMap, 2.9 cm), seen
 *    from straight above once the model has pressed flat into a map: the photograph opens from the plateau's centre,
 *    then roofs, land cover and parcels, each revealed over the last behind a hairline edge. The same three crops
 *    the case study shows; nothing redrawn.
 *  - Depth Wizard: one GAMUS test tile opens over that, then rises at true scale into its LiDAR heights and then the
 *    model's predicted heights.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { STATE } from './state';
import { CENTER } from './terrain';
import { G_LANE, type GnssLayout, type Trial, indexAtFraction, layout } from './gnss';

const COPPER = '#b0623a';
const INK = '#1c2220';
const SAGE = '#8fa38c';
const SAGE_EDGE = '#4f6253';

/** Centre of the stage: the middle of the plateau. */
export const STAGE = new THREE.Vector3(CENTER.x, 0, CENTER.z);

/* ---------- reveals shared by the orthoimage and the tile ---------- */

const REVEAL_GLSL = /* glsl */ `
  // the photograph opens from the middle of the sheet: a rounded square growing outwards
  float irisD(vec2 uv) { vec2 q = abs(uv - 0.5) * 2.0; return mix(max(q.x, q.y), length(q) * 0.75, 0.35); }
  float iris(vec2 uv, float f) { float p = f * 1.08; return 1.0 - smoothstep(p - 0.012, p, irisD(uv)); }
  // each later layer is revealed west to east behind a straight edge
  float wipe(float d, float f) { float p = mix(-0.02, 1.02, f); return 1.0 - smoothstep(p - 0.003, p + 0.003, d); }
  // a graphite hairline marks that edge only while it moves, so the two layers either side can be told apart
  float hair(float d, float f) {
    float p = mix(-0.02, 1.02, f);
    return step(0.002, f) * step(f, 0.998) * (1.0 - smoothstep(0.0, 0.0028, abs(d - p)));
  }
`;

/* ---------- GNSS ---------- */

/** Filled by GnssStory once the record loads; World's label loop reads it. */
export const GNSS_VIEW: { L: GnssLayout | null } = { L: null };

/** A band of half-width w round a lane, one vertex pair per sample, with a moving partial head. */
class Ribbon {
  geo = new THREE.BufferGeometry();
  private full: Float32Array;
  private pos: Float32Array;
  private head = -1;
  private last = NaN;
  readonly count: number;
  constructor(xs: number[], zs: number[], ws: number[], y: number) {
    const n = xs.length;
    this.count = n;
    this.full = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) this.full.set([xs[i] - ws[i], y, zs[i], xs[i] + ws[i], y, zs[i]], i * 6);
    this.pos = this.full.slice();
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const attr = new THREE.BufferAttribute(this.pos, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', attr);
    this.geo.setIndex(idx);
    this.geo.setDrawRange(0, 0);
    this.geo.computeBoundingSphere();
  }
  /** Draw up to fractional sample f (0..count−1). With partial, the last segment ends between samples. */
  set(f: number, partial = true) {
    const n = this.count;
    f = Math.max(0, Math.min(n - 1, f));
    if (!partial) f = Math.floor(f);
    if (f === this.last) return;
    this.last = f;
    let i = Math.floor(f);
    let t = f - i;
    if (i >= n - 1) {
      i = n - 1;
      t = 0;
    }
    const want = t > 1e-4 ? i + 1 : -1;
    if (this.head !== want && this.head >= 0) this.pos.set(this.full.subarray(this.head * 6, this.head * 6 + 6), this.head * 6);
    this.head = want;
    if (want >= 0) {
      for (let c = 0; c < 6; c++) this.pos[want * 6 + c] = this.full[i * 6 + c] + (this.full[want * 6 + c] - this.full[i * 6 + c]) * t;
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.geo.setDrawRange(0, (i + (want >= 0 ? 1 : 0)) * 6);
  }
}

function circlePoints(r = 1, n = 72) {
  const p: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    p.push(Math.cos(a) * r, 0, Math.sin(a) * r);
  }
  return p;
}

function line(points: number[], mat: LineMaterial) {
  const g = new LineGeometry();
  g.setPositions(points);
  const l = new Line2(g, mat);
  l.computeLineDistances();
  l.frustumCulled = false;
  return l;
}

/** Length of the drawn route in metres: out, the half-circle turn, back. */
const routeLength = (L: GnssLayout) => 2 * L.far + Math.PI * G_LANE;

/** A point on the drawn route at distance s metres along it. */
function routeAt(L: GnssLayout, s: number, out: THREE.Vector3) {
  const lane = G_LANE * L.k;
  if (s <= L.far) return out.set(L.xOut, L.y, L.Z(Math.max(0, s)));
  const arc = Math.PI * G_LANE;
  if (s <= L.far + arc) {
    const th = (s - L.far) / G_LANE;
    return out.set(CENTER.x - lane * Math.cos(th), L.y, L.Z(L.far) - lane * Math.sin(th));
  }
  return out.set(L.xBack, L.y, L.Z(Math.max(0, L.far - (s - L.far - arc))));
}

/** Route distance of the truth at fractional sample f. Samples sit on their lane; the turn crosses the arc. */
function routeS(L: GnssLayout, f: number) {
  const span = 0.25;
  const along = (g: number) => {
    const i = Math.max(0, Math.min(L.n - 1, Math.floor(g)));
    const j = Math.min(L.n - 1, i + 1);
    const a = L.rows[i].a + (L.rows[j].a - L.rows[i].a) * (g - i);
    return g <= L.iTurn ? a : L.far + Math.PI * G_LANE + (L.far - a);
  };
  if (Math.abs(f - L.iTurn) >= span) return along(f);
  const s0 = along(L.iTurn - span);
  const s1 = along(L.iTurn + span);
  return s0 + (s1 - s0) * ((f - (L.iTurn - span)) / (2 * span));
}

function buildGnss(L: GnssLayout) {
  const { rows, k, y, Z, xOut, xBack, iTurn, iHome, far } = L;
  const mats = {
    route: new LineMaterial({ color: INK, linewidth: 2, transparent: true, depthWrite: false }),
    edge: new LineMaterial({ color: SAGE_EDGE, linewidth: 1.2, transparent: true, depthWrite: false, dashed: true, dashSize: 2.2, gapSize: 1.5 }),
    ring: new LineMaterial({ color: COPPER, linewidth: 1.8, transparent: true, depthWrite: false }),
    margin: new LineMaterial({ color: INK, linewidth: 1.4, transparent: true, depthWrite: false, dashed: true, dashSize: 0.5, gapSize: 1.6 }),
    sweepEdge: new LineMaterial({ color: SAGE_EDGE, linewidth: 1.2, transparent: true, depthWrite: false, dashed: true, dashSize: 2.2, gapSize: 1.5 }),
    err: new THREE.MeshBasicMaterial({ color: COPPER, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    sigma: new THREE.MeshBasicMaterial({ color: SAGE, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    ink: new THREE.MeshBasicMaterial({ color: INK, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    paper: new THREE.MeshBasicMaterial({ color: '#f6f4ee', transparent: true, depthWrite: false }),
    tick: new THREE.LineBasicMaterial({ color: INK, transparent: true, depthWrite: false }),
    fix: new THREE.LineBasicMaterial({ color: INK, transparent: true, depthWrite: false }),
  };

  // the true route: out along the upper lane, the turn drawn as a half circle beyond 500 m, back along the lower
  const total = routeLength(L);
  const route: number[] = [];
  const v = new THREE.Vector3();
  const SEGS = 240;
  for (let s = 0; s <= SEGS; s++) {
    routeAt(L, (total * s) / SEGS, v);
    route.push(v.x, y + 0.1, v.z);
  }
  const routeLine = line(route, mats.route);

  // travel direction: an arrowhead every 100 m on each lane, at the same distances out and back
  const chev: { f: number; tri: number[] }[] = [];
  const tri = (x: number, z: number, dir: number) => {
    const len = 7 * k;
    const w = 2.6 * k;
    return [x - w, y + 0.12, z + (dir * len) / 2, x + w, y + 0.12, z + (dir * len) / 2, x, y + 0.12, z - (dir * len) / 2];
  };
  for (let a = 50; a < far; a += 100) {
    chev.push({ f: a / total, tri: tri(xOut, Z(a), 1) });
    chev.push({ f: (far + Math.PI * G_LANE + (far - a)) / total, tri: tri(xBack, Z(a), -1) });
  }
  chev.sort((p, q) => p.f - q.f);
  const chevGeo = new THREE.BufferGeometry();
  chevGeo.setAttribute('position', new THREE.Float32BufferAttribute(chev.flatMap((c) => c.tri), 3));
  chevGeo.setDrawRange(0, 0);

  // distance from home: a tick every 100 m above the outbound lane, and a bar joining the lanes at home
  const tk: THREE.Vector3[] = [];
  for (let m = 0; m < far; m += 100) tk.push(new THREE.Vector3(xOut - 17 * k, y, Z(m)), new THREE.Vector3(xOut - 22 * k, y, Z(m)));
  tk.push(new THREE.Vector3(xOut - 4 * k, y, Z(0)), new THREE.Vector3(xBack + 4 * k, y, Z(0)));
  const tickGeo = new THREE.BufferGeometry().setFromPoints(tk);

  // accepted map fixes: a short stroke across the lane at each sample whose count went up
  const fx: THREE.Vector3[] = [];
  for (const i of L.fixRows) {
    const x = L.laneX(i);
    const z = Z(rows[i].a);
    fx.push(new THREE.Vector3(x - 4.5 * k, y + 0.08, z), new THREE.Vector3(x + 4.5 * k, y + 0.08, z));
  }
  const fixGeo = new THREE.BufferGeometry().setFromPoints(fx);
  fixGeo.setDrawRange(0, 0);

  // bands: out from GNSS off to the turn, back from the turn to arrival over home (the hover there is the disc)
  const band = (from: number, to: number, x: number, key: 'err' | 's3', lift: number) => {
    const ids = Array.from({ length: to - from + 1 }, (_, j) => from + j);
    return new Ribbon(ids.map(() => x), ids.map((i) => Z(rows[i].a)), ids.map((i) => rows[i][key] * k), y + lift);
  };
  const errOut = band(0, iTurn, xOut, 'err', 0.04);
  const errBack = band(iTurn, iHome, xBack, 'err', 0.04);
  const sigOut = band(0, iTurn, xOut, 's3', 0);
  const sigBack = band(iTurn, iHome, xBack, 's3', 0);
  const edge = (from: number, to: number, x: number, sign: number) => {
    const p: number[] = [];
    for (let i = from; i <= to; i++) p.push(x + sign * rows[i].s3 * k, y + 0.02, Z(rows[i].a));
    return line(p, mats.edge);
  };
  const edgeLines = [edge(0, iTurn, xOut, -1), edge(0, iTurn, xOut, 1), edge(iTurn, iHome, xBack, -1), edge(iTurn, iHome, xBack, 1)];

  // the current sample: the truth as an ink dot on a paper halo, the estimate somewhere on the copper ring round it
  const ring = line(circlePoints(), mats.ring);
  const dotGeo = new THREE.CircleGeometry(0.75, 24).rotateX(-Math.PI / 2);
  const haloGeo = new THREE.CircleGeometry(1.35, 24).rotateX(-Math.PI / 2);
  // the 3σ sweep's head: a pale disc with a dashed edge, which ends on home at the record's largest 3σ
  const discGeo = new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2);
  const sweepRing = line(circlePoints(), mats.sweepEdge);
  // the guard's margin round home
  const marginRing = line(circlePoints(L.margin * k), mats.margin);

  return {
    L,
    mats,
    routeLine,
    routeSegs: SEGS,
    chev,
    chevGeo,
    tickGeo,
    fixGeo,
    errOut,
    errBack,
    sigOut,
    sigBack,
    edgeLines,
    ring,
    dotGeo,
    haloGeo,
    discGeo,
    sweepRing,
    marginRing,
    home: new THREE.Vector3(xBack, y + 0.03, Z(0)),
  };
}

type GnssBuilt = ReturnType<typeof buildGnss>;

const lerpRow = (L: GnssLayout, f: number, key: 'err' | 's3') => {
  const i = Math.max(0, Math.min(L.n - 1, Math.floor(f)));
  const j = Math.min(L.n - 1, i + 1);
  return L.rows[i][key] + (L.rows[j][key] - L.rows[i][key]) * (f - i);
};

type Refs = { group: THREE.Group | null; dot: THREE.Group | null; sweep: THREE.Group | null };

const written = { step: '', clock: '', dist: '', err: '', sig: '' };

function writeText(id: string, key: keyof typeof written, value: string) {
  if (written[key] === value) return;
  written[key] = value;
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

/** Which step of the story the scroll position is in: 1 the experiment, 2 the route, 3 the error, 4 the 3σ, 5 the outcome. */
export const gnssStep = () =>
  STATE.gS >= 0.999 ? 5 : STATE.gS > 0.001 ? 4 : STATE.gT > 0.001 ? 3 : STATE.gRoute > 0.02 ? 2 : 1;

/** Per frame, outside React: draw the story up to the scroll position and write the readout. */
function stepGnss(b: GnssBuilt, r: Refs) {
  const S = STATE;
  const on = S.gnssOn;
  if (r.group) r.group.visible = on > 0.005;
  const step = String(gnssStep());
  if (written.step !== step) {
    written.step = step;
    const el = document.getElementById('v4-gnss-story');
    if (el) el.dataset.step = step;
  }
  if (on <= 0.005) return;
  const { L, mats } = b;

  // the route draws itself in the travel direction, arrowheads following
  const route = Math.min(1, S.gRoute);
  mats.route.opacity = on;
  b.routeLine.geometry.instanceCount = Math.round(route * b.routeSegs);
  b.routeLine.visible = route > 0.001;
  let shown = 0;
  while (shown < b.chev.length && b.chev[shown].f <= route) shown++;
  b.chevGeo.setDrawRange(0, shown * 3);
  mats.ink.opacity = 0.85 * on;
  mats.paper.opacity = on;
  mats.tick.opacity = 0.5 * on * Math.min(1, route * 4);

  // playback: the error band and ring, sample by sample in recorded time
  const f = indexAtFraction(L, S.gT);
  const playing = S.gT > 0.0005;
  b.errOut.set(playing ? Math.min(f, L.iTurn) : 0);
  b.errBack.set(f > L.iTurn ? Math.min(f, L.iHome) - L.iTurn : 0);
  mats.err.opacity = 0.85 * on;
  let fixes = 0;
  while (fixes < L.fixRows.length && L.fixRows[fixes] <= f + 1e-6) fixes++;
  b.fixGeo.setDrawRange(0, playing ? fixes * 2 : 0);
  mats.fix.opacity = 0.8 * on;
  if (r.dot) {
    r.dot.visible = playing;
    routeAt(L, routeS(L, f), r.dot.position);
    const er = lerpRow(L, f, 'err') * L.k;
    b.ring.scale.setScalar(Math.max(0.001, er));
    b.ring.visible = er > 1.4; // a smaller ring would sit under the dot's halo
    mats.ring.opacity = on;
  }

  // the 3σ, swept over the same samples once the error has played
  const g = indexAtFraction(L, S.gS);
  const sweeping = S.gS > 0.0005;
  b.sigOut.set(sweeping ? Math.min(g, L.iTurn) : 0, false);
  b.sigBack.set(sweeping && g > L.iTurn ? Math.min(g, L.iHome) - L.iTurn : 0, false);
  const outSeg = sweeping ? Math.floor(Math.min(g, L.iTurn)) : 0;
  const backSeg = sweeping && g > L.iTurn ? Math.floor(Math.min(g, L.iHome) - L.iTurn) : 0;
  b.edgeLines[0].geometry.instanceCount = b.edgeLines[1].geometry.instanceCount = outSeg;
  b.edgeLines[2].geometry.instanceCount = b.edgeLines[3].geometry.instanceCount = backSeg;
  mats.sigma.opacity = 0.42 * on;
  mats.edge.opacity = 0.9 * on;
  if (r.sweep) {
    r.sweep.visible = sweeping;
    routeAt(L, routeS(L, g), r.sweep.position);
    const s3 = Math.max(0.001, lerpRow(L, g, 's3') * L.k);
    r.sweep.scale.setScalar(s3);
    mats.sweepEdge.dashScale = s3; // dashes stay the same length on the ground as the ring grows
    mats.sweepEdge.opacity = 0.9 * on;
  }
  // the guard's margin appears as the sweep arrives home
  const near = Math.min(1, Math.max(0, g - (L.iHome - 1)));
  b.marginRing.visible = sweeping && near > 0;
  mats.margin.opacity = on * near;

  // the readout: the sample at or before the playhead, as recorded (no interpolated values)
  const row = L.rows[Math.max(0, Math.min(L.n - 1, Math.floor((S.gS > 0.0005 ? g : f) + 1e-6)))];
  writeText('v4-g-clock', 'clock', `T+${String(Math.max(0, Math.round(row.t - L.tOff))).padStart(3, '0')} s`);
  writeText('v4-g-dist', 'dist', `${Math.max(0, Math.round(row.a))} m`);
  writeText('v4-g-err', 'err', `${row.err.toFixed(1)} m`);
  writeText('v4-g-sig', 'sig', `${row.s3.toFixed(1)} m`);
}

type Anchor = [number, number, number, number];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Label anchors for World's label loop: [x, y, z, opacity], before the chapter's own fade. */
export function gnssAnchors(): Record<string, Anchor> {
  const L = GNSS_VIEW.L;
  const S = STATE;
  if (!L) return {};
  const k = L.k;
  const f = indexAtFraction(L, S.gT);
  const g = indexAtFraction(L, S.gS);
  const route = S.gRoute;
  const w = L.rows[L.iWorst];
  const res = L.rows[L.iResume];
  const iReq = L.tRequest === null ? -1 : L.rows.findIndex((row) => row.t >= (L.tRequest as number));
  const out: Record<string, Anchor> = {
    gH: [CENTER.x, L.y, L.Z(0) + (L.sigmaMax + 4) * k, 1],
    // inside the U of the turn, clear of the arc
    gTurn: [CENTER.x, L.y, L.Z(L.far - 42), clamp01((route - 0.42) * 6)],
    gWorst: [L.xBack + (w.s3 + 3) * k, L.y, L.Z(w.a), f >= L.iWorst ? 1 : 0],
    gFix: [CENTER.x, L.y, L.Z(res.a), (f >= L.iResume ? 1 : 0) * (1 - clamp01(S.gS * 8))],
    gLand: [L.xBack + (L.margin + 3) * k, L.y, L.Z(0), iReq >= 0 && g >= iReq ? 1 : 0],
  };
  for (let m = 100; m < L.far; m += 100) out[`gd${m}`] = [L.xOut - 24 * k, L.y, L.Z(m), clamp01((route * routeLength(L) - m) / 40)];
  return out;
}

function GnssStory() {
  const [built, setBuilt] = useState<GnssBuilt | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const controller = new AbortController();
    for (const key of Object.keys(written) as (keyof typeof written)[]) written[key] = '';
    fetch('/data/dronecore/gnss.json', { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (controller.signal.aborted) return;
        const L = layout(data.sitl_leg_doc45.trials[0] as Trial);
        GNSS_VIEW.L = L;
        setBuilt(buildGnss(L));
        invalidate();
      })
      .catch(() => {});
    return () => {
      GNSS_VIEW.L = null;
      controller.abort();
    };
  }, [invalidate]);
  useEffect(
    () => () => {
      if (!built) return;
      Object.values(built.mats).forEach((m) => m.dispose());
      for (const g of [built.chevGeo, built.tickGeo, built.fixGeo, built.dotGeo, built.haloGeo, built.discGeo]) g.dispose();
      for (const r of [built.errOut, built.errBack, built.sigOut, built.sigBack]) r.geo.dispose();
      for (const l of [built.routeLine, built.ring, built.sweepRing, built.marginRing, ...built.edgeLines]) l.geometry.dispose();
    },
    [built],
  );
  const refs = useRef<Refs>({ group: null, dot: null, sweep: null });
  const ticks = useMemo(() => (built ? new THREE.LineSegments(built.tickGeo, built.mats.tick) : null), [built]);
  const fixes = useMemo(() => (built ? new THREE.LineSegments(built.fixGeo, built.mats.fix) : null), [built]);
  useFrame(() => {
    if (built) stepGnss(built, refs.current);
  });
  if (!built || !ticks || !fixes) return null;
  const R = refs.current;
  return (
    <group ref={(g) => void (R.group = g)} visible={false}>
      <mesh geometry={built.sigOut.geo} material={built.mats.sigma} renderOrder={1} />
      <mesh geometry={built.sigBack.geo} material={built.mats.sigma} renderOrder={1} />
      {built.edgeLines.map((l) => (
        <primitive key={l.uuid} object={l} renderOrder={2} />
      ))}
      <group ref={(g) => void (R.sweep = g)} visible={false}>
        <mesh geometry={built.discGeo} material={built.mats.sigma} renderOrder={1} />
        <primitive object={built.sweepRing} renderOrder={2} />
      </group>
      <primitive object={built.marginRing} position={built.home} renderOrder={2} />
      <mesh geometry={built.errOut.geo} material={built.mats.err} renderOrder={3} />
      <mesh geometry={built.errBack.geo} material={built.mats.err} renderOrder={3} />
      <primitive object={ticks} renderOrder={4} />
      <primitive object={fixes} renderOrder={4} />
      <primitive object={built.routeLine} renderOrder={5} />
      <mesh geometry={built.chevGeo} material={built.mats.ink} renderOrder={6} />
      <group ref={(g) => void (R.dot = g)} visible={false}>
        <primitive object={built.ring} renderOrder={7} />
        <mesh geometry={built.haloGeo} material={built.mats.paper} position-y={0.14} renderOrder={8} />
        <mesh geometry={built.dotGeo} material={built.mats.ink} position-y={0.16} renderOrder={9} />
      </group>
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
const HAIR = new THREE.Color(INK);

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
          uHair: { value: HAIR },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D tA; uniform sampler2D tB; uniform sampler2D tC;
          uniform float uReveal; uniform float uStep; uniform vec3 uHair;
          varying vec2 vUv;
          ${REVEAL_GLSL}
          void main() {
            if (iris(vUv, uReveal) < 0.5) discard;
            vec3 c = texture2D(tA, vUv).rgb;
            float s1 = clamp(uStep, 0.0, 1.0);
            float s2 = clamp(uStep - 1.0, 0.0, 1.0);
            c = mix(c, texture2D(tB, vUv).rgb, wipe(vUv.x, s1));
            c = mix(c, texture2D(tC, vUv).rgb, wipe(vUv.x, s2));
            c = mix(c, uHair, max(hair(vUv.x, s1), hair(vUv.x, s2)) * 0.75);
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
    const u = { uReveal: { value: 0 } };
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, color: '#ffffff' });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader =
        'varying vec2 vUv2;\n' + shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vUv2 = uv;');
      shader.fragmentShader =
        `uniform float uReveal; varying vec2 vUv2;\n${REVEAL_GLSL}\n` +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
           if (iris(vUv2, uReveal) < 0.5) discard;`,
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
      <GnssStory />
      <Orthoimage />
      <Relief />
    </>
  );
}
