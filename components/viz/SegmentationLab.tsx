'use client';
import { useEffect, useRef, useState } from 'react';
import CompareSlider from './CompareSlider';

type InriaSample = { id: string; stats: { e1: { iou_this_crop: number; fp_px: number; fn_px: number }; e4: { iou_this_crop: number; fp_px: number; fn_px: number } } };

const BASE = '/work/cadastraai';
const LAYERS = {
  image: { label: 'Image', src: (id: string) => `${BASE}/${id}-image.webp`, overlay: false },
  gt: { label: 'Ground truth', src: (id: string) => `${BASE}/${id}-gt-overlay.png`, overlay: true },
  e1: { label: 'E1 hackathon U-Net', src: (id: string) => `${BASE}/${id}-e1-overlay.png`, overlay: true },
  e4: { label: 'E4 SegFormer + TTA', src: (id: string) => `${BASE}/${id}-e4-overlay.png`, overlay: true },
  e1err: { label: 'E1 errors', src: (id: string) => `${BASE}/${id}-e1-error.png`, overlay: false },
  e4err: { label: 'E4 errors', src: (id: string) => `${BASE}/${id}-e4-error.png`, overlay: false },
} as const;
type LayerKey = keyof typeof LAYERS;

function Layer({ id, k }: { id: string; k: LayerKey }) {
  const L = LAYERS[k];
  return (
    <div className="absolute inset-0">
      {L.overlay && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`${BASE}/${id}-image.webp`} alt="" className="absolute inset-0 w-full h-full object-cover" draggable={false} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={L.src(id)} alt="" className="absolute inset-0 w-full h-full object-cover [image-rendering:pixelated]" draggable={false} />
    </div>
  );
}

/** Building footprints on Inria test crops: any two layers side by side, with error maps from the real masks. */
export function InriaCompare({ samples }: { samples: InriaSample[] }) {
  const [i, setI] = useState(2);
  const [left, setLeft] = useState<LayerKey>('e1');
  const [right, setRight] = useState<LayerKey>('e4');
  const s = samples[i];
  const pick = (v: LayerKey, set: (k: LayerKey) => void, name: string) => (
    <label className="t-small flex items-center gap-2">
      <span className="text-ink-2">{name}</span>
      <select name={`seg-layer-${name.toLowerCase()}`} value={v} onChange={(e) => set(e.target.value as LayerKey)} className="bg-paper border border-rule rounded-[2px] px-2 py-1 t-small">
        {(Object.keys(LAYERS) as LayerKey[]).map((k) => (
          <option key={k} value={k}>
            {LAYERS[k].label}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_16rem] gap-6">
      <CompareSlider
        key={s.id}
        left={<Layer id={s.id} k={left} />}
        right={<Layer id={s.id} k={right} />}
        leftLabel={LAYERS[left].label}
        rightLabel={LAYERS[right].label}
        label={`Inria crop ${i + 1}`}
        pixelated
      />
      <div className="space-y-5">
        <div className="seg" role="group" aria-label="Test crop">
          {samples.map((x, j) => (
            <button key={x.id} type="button" aria-pressed={i === j} onClick={() => setI(j)}>
              Crop {j + 1}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {pick(left, setLeft, 'Left')}
          {pick(right, setRight, 'Right')}
        </div>
        <dl className="t-small">
          {(['e1', 'e4'] as const).map((k) => (
            <div key={k} className="border-t border-rule-soft py-2">
              <dt className="text-ink-2">{k === 'e1' ? 'E1 hackathon U-Net' : 'E4 SegFormer + TTA'}</dt>
              <dd className="t-data mt-0.5">
                IoU {s.stats[k].iou_this_crop.toFixed(3)} · FP {s.stats[k].fp_px.toLocaleString('en')} px · FN {s.stats[k].fn_px.toLocaleString('en')} px
              </dd>
            </div>
          ))}
        </dl>
        <ul className="t-small text-ink-2 space-y-1">
          <li><span className="inline-block w-3 h-3 align-middle mr-2 bg-[#f1efe7] border border-rule" />correct building (background black)</li>
          <li><span className="inline-block w-3 h-3 align-middle mr-2 bg-[#e0885e]" />false positive</li>
          <li><span className="inline-block w-3 h-3 align-middle mr-2 bg-[#637b69]" />missed building</li>
        </ul>
      </div>
    </div>
  );
}

type UClass = { name: string; rgb: [number, number, number] };
type USample = { id: string; class_share: Record<'gt' | 'e1' | 'e4', Record<string, number>>; pixel_agreement_this_crop?: Record<string, number> };

/**
 * UAVid class explorer: the colour masks are recoloured on a canvas so one class at a time stands out over the image.
 * Masks are the report figure's renders, snapped to the official palette; shares are this crop's pixels only.
 */
export function UavidExplorer({ classes, samples }: { classes: UClass[]; samples: USample[] }) {
  const [i, setI] = useState(0);
  const [src, setSrc] = useState<'gt' | 'e1' | 'e4'>('e4');
  const [cls, setCls] = useState<string>('Building');
  const canvas = useRef<HTMLCanvasElement>(null);
  const s = samples[i];

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    let dead = false;
    const img = new Image();
    img.src = `${BASE}/${s.id}-${src}.png`;
    img.onload = () => {
      if (dead) return;
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height);
      const target = classes.find((k) => k.name === cls)!.rgb;
      const px = d.data;
      for (let p = 0; p < px.length; p += 4) {
        const hit = px[p] === target[0] && px[p + 1] === target[1] && px[p + 2] === target[2];
        if (hit) {
          px[p] = 224;
          px[p + 1] = 136;
          px[p + 2] = 94;
          px[p + 3] = 200;
        } else {
          px[p] = 22;
          px[p + 1] = 27;
          px[p + 2] = 26;
          px[p + 3] = 120;
        }
      }
      ctx.putImageData(d, 0, 0);
    };
    return () => {
      dead = true;
    };
  }, [s.id, src, cls, classes]);

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_18rem] gap-6">
      <div className="relative aspect-square bg-ink overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${BASE}/${s.id}-image.webp`} alt={`UAVid test frame, crop ${i + 1}`} className="absolute inset-0 w-full h-full object-cover" />
        <canvas ref={canvas} className="absolute inset-0 w-full h-full [image-rendering:pixelated]" aria-hidden />
        <span className="absolute left-2 top-2 t-data text-[11px] bg-paper/90 px-1.5 py-0.5">
          {cls} · {src === 'gt' ? 'ground truth' : src.toUpperCase()}
        </span>
      </div>
      <div className="space-y-5">
        <div className="seg" role="group" aria-label="Test frame">
          {samples.map((x, j) => (
            <button key={x.id} type="button" aria-pressed={i === j} onClick={() => setI(j)}>
              Frame {j + 1}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Mask source">
          {(['gt', 'e1', 'e4'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={src === k} onClick={() => setSrc(k)}>
              {k === 'gt' ? 'Truth' : k.toUpperCase()}
            </button>
          ))}
        </div>
        <table className="w-full t-small">
          <caption className="text-left text-ink-2 pb-1">Share of this crop’s pixels, %. Select a class.</caption>
          <thead>
            <tr className="text-ink-2 text-right">
              <th scope="col" className="text-left font-normal">Class</th>
              <th scope="col" className="font-normal pl-3">Truth</th>
              <th scope="col" className="font-normal pl-3">E1</th>
              <th scope="col" className="font-normal pl-3">E4</th>
            </tr>
          </thead>
          <tbody>
            {classes.map((k) => (
              <tr key={k.name} className={`border-t border-rule-soft ${cls === k.name ? 'text-accent' : ''}`}>
                <th scope="row" className="text-left font-normal py-1">
                  <button type="button" onClick={() => setCls(k.name)} aria-pressed={cls === k.name} className="flex items-center gap-2 hover:text-accent text-left">
                    <span className="inline-block w-2.5 h-2.5 shrink-0" style={{ background: `rgb(${k.rgb.join(',')})` }} />
                    {k.name}
                  </button>
                </th>
                {(['gt', 'e1', 'e4'] as const).map((m) => (
                  <td key={m} className="t-data text-right py-1 pl-3">
                    {((s.class_share[m][k.name] ?? 0) * 100).toFixed(1)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
