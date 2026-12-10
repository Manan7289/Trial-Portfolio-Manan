'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import CompareSlider from './CompareSlider';

export type Tile = {
  id: string;
  city: string;
  vmax_m: number;
  mae_m_this_tile: number;
  rmse_m_this_tile: number;
  max_height_lidar_m: number;
  max_height_pred_m: number;
};

const HeightSurface3D = dynamic(() => import('./HeightSurface3D'), {
  ssr: false,
  loading: () => <div className="aspect-[4/3] grid place-items-center bg-plate text-plate-ink-2 t-small">Loading the 3D view…</div>,
});

const BASE = '/work/depth-wizard';
const LAYERS = {
  rgb: 'Satellite image',
  lidar: 'LiDAR height (truth)',
  pred: 'Predicted height',
  abserr: 'Absolute error',
} as const;
type Layer = keyof typeof LAYERS;

export type Heights = { grid: number; gt: Float32Array; pred: Float32Array };

/** Reads a tile's heights.bin: uint16 LE header (grid, grid), then truth and prediction in centimetres; 65535 = no data. */
export async function loadHeights(id: string): Promise<Heights> {
  const buf = await fetch(`${BASE}/${id}-heights.bin`).then((r) => r.arrayBuffer());
  const u = new Uint16Array(buf);
  const grid = u[0];
  const n = grid * grid;
  const conv = (off: number) => {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = u[off + i] === 65535 ? NaN : u[off + i] / 100;
    return out;
  };
  return { grid, gt: conv(2), pred: conv(2 + n) };
}

function Img({ id, layer }: { id: string; layer: Layer }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`${BASE}/${id}-${layer}.webp`} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />;
}

export default function HeightExplorer({ tiles }: { tiles: Tile[] }) {
  const [i, setI] = useState(1);
  const [left, setLeft] = useState<Layer>('rgb');
  const [right, setRight] = useState<Layer>('pred');
  const [h, setH] = useState<{ id: string; d: Heights } | null>(null);
  const [show3d, setShow3d] = useState(false);
  const readout = useRef<HTMLParagraphElement>(null);
  const t = tiles[i];
  const heights = h && h.id === t.id ? h.d : null;

  useEffect(() => {
    let live = true;
    loadHeights(t.id).then((d) => live && setH({ id: t.id, d }));
    return () => {
      live = false;
    };
  }, [t.id]);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!heights || !readout.current) return;
    const box = e.currentTarget.querySelector('.aspect-square');
    if (!box) return;
    const r = box.getBoundingClientRect();
    const gx = Math.floor(((e.clientX - r.left) / r.width) * heights.grid);
    const gy = Math.floor(((e.clientY - r.top) / r.height) * heights.grid);
    if (gx < 0 || gy < 0 || gx >= heights.grid || gy >= heights.grid) return;
    const k = gy * heights.grid + gx;
    const f = (v: number) => (Number.isNaN(v) ? 'no data' : `${v.toFixed(1)} m`);
    readout.current.textContent = `Under the cursor: LiDAR ${f(heights.gt[k])} · predicted ${f(heights.pred[k])}`;
  };

  const pick = (v: Layer, set: (l: Layer) => void, name: string) => (
    <label className="t-small flex items-center gap-2">
      <span className="text-ink-2 w-10">{name}</span>
      <select name={`height-layer-${name.toLowerCase()}`} value={v} onChange={(e) => set(e.target.value as Layer)} className="bg-paper border border-rule rounded-[2px] px-2 py-1 t-small">
        {(Object.keys(LAYERS) as Layer[]).map((k) => (
          <option key={k} value={k}>
            {LAYERS[k]}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_16rem] gap-6">
      <div onPointerMove={onMove}>
        <CompareSlider
          key={t.id}
          left={<Img id={t.id} layer={left} />}
          right={<Img id={t.id} layer={right} />}
          leftLabel={LAYERS[left]}
          rightLabel={LAYERS[right]}
          label={`Tile ${t.id}`}
        />
        <p ref={readout} className="mt-2 t-data text-[12px] text-ink-2 min-h-[1.2em]">
          Move over the image to read heights (2.6 m cells, at 1× zoom).
        </p>
      </div>
      <div className="space-y-5">
        <div className="seg flex-wrap" role="group" aria-label="Test tile">
          {tiles.map((x, j) => (
            <button key={x.id} type="button" aria-pressed={i === j} onClick={() => setI(j)}>
              {x.id.replace('_', ' ')}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {pick(left, setLeft, 'Left')}
          {pick(right, setRight, 'Right')}
        </div>
        <dl className="t-small grid grid-cols-2 gap-x-4">
          {[
            ['MAE, this tile', `${t.mae_m_this_tile.toFixed(2)} m`],
            ['RMSE, this tile', `${t.rmse_m_this_tile.toFixed(2)} m`],
            ['Tallest, LiDAR', `${t.max_height_lidar_m.toFixed(1)} m`],
            ['Tallest, predicted', `${t.max_height_pred_m.toFixed(1)} m`],
          ].map(([k, v]) => (
            <div key={k} className="border-t border-rule-soft py-2">
              <dt className="text-ink-2">{k}</dt>
              <dd className="t-data">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="t-small text-ink-2">Height colour runs from dark at 0 m to orange at {t.vmax_m} m for this tile.</p>
        <button type="button" className="btn btn-ghost w-full justify-center" onClick={() => setShow3d((v) => !v)} aria-expanded={show3d} disabled={!heights}>
          {show3d ? 'Close the 3D view' : 'Open the 3D view'}
        </button>
      </div>
      {show3d && heights && (
        <div className="lg:col-span-2">
          <HeightSurface3D id={t.id} heights={heights} />
        </div>
      )}
    </div>
  );
}
