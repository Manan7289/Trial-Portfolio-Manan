'use client';
import { useCallback, useRef, useState } from 'react';

/**
 * Before/after comparison of two aligned layers. The divider is a keyboard slider (arrows, Page keys, Home, End);
 * at 2× or 4× the view can be panned by dragging the image or with Shift + arrows. Both layers share one transform,
 * so zoom and pan stay in sync.
 */
export default function CompareSlider({
  left,
  right,
  leftLabel,
  rightLabel,
  label,
  pixelated = false,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  leftLabel: string;
  rightLabel: string;
  label: string;
  pixelated?: boolean;
}) {
  const [pos, setPos] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ kind: 'split' | 'pan'; x: number; y: number; px: number; py: number } | null>(null);

  const clampPan = useCallback((x: number, y: number, z: number) => {
    const m = (z - 1) / 2; // translate is applied before scale, so this keeps the edges covered
    return { x: Math.max(-m, Math.min(m, x)), y: Math.max(-m, Math.min(m, y)) };
  }, []);

  const setFromClientX = (cx: number) => {
    const r = box.current!.getBoundingClientRect();
    setPos(Math.max(0, Math.min(100, ((cx - r.left) / r.width) * 100)));
  };

  const onDown = (e: React.PointerEvent) => {
    const onHandle = (e.target as HTMLElement).closest('[data-handle]');
    const kind = onHandle || zoom === 1 ? 'split' : 'pan';
    drag.current = { kind, x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (kind === 'split') setFromClientX(e.clientX);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (d.kind === 'split') setFromClientX(e.clientX);
    else {
      const r = box.current!.getBoundingClientRect();
      setPan(clampPan(d.px + (e.clientX - d.x) / r.width, d.py + (e.clientY - d.y) / r.height, zoom));
    }
  };
  const onUp = () => {
    drag.current = null;
  };

  const onKey = (e: React.KeyboardEvent) => {
    const big = e.key === 'PageUp' || e.key === 'PageDown';
    if (e.shiftKey && zoom > 1 && e.key.startsWith('Arrow')) {
      const s = 0.1;
      const dx = e.key === 'ArrowLeft' ? s : e.key === 'ArrowRight' ? -s : 0;
      const dy = e.key === 'ArrowUp' ? s : e.key === 'ArrowDown' ? -s : 0;
      setPan((p) => clampPan(p.x + dx, p.y + dy, zoom));
      e.preventDefault();
      return;
    }
    const step = big ? 10 : 2;
    let v = pos;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'PageDown') v -= step;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'PageUp') v += step;
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = 100;
    else return;
    e.preventDefault();
    setPos(Math.max(0, Math.min(100, v)));
  };

  const setZ = (z: number) => {
    setZoom(z);
    setPan((p) => clampPan(p.x, p.y, z));
  };

  const t = `translate(${pan.x * 100}%, ${pan.y * 100}%) scale(${zoom})`;
  const layer = `absolute inset-0 origin-center ${pixelated ? '[&_img]:[image-rendering:pixelated]' : ''}`;

  return (
    <div>
      <div
        ref={box}
        className={`relative aspect-square overflow-hidden bg-ink select-none touch-none ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-ew-resize'}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <div className={layer} style={{ transform: t }}>
          {right}
        </div>
        <div className={layer} style={{ transform: t, clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          {left}
        </div>
        <div
          data-handle
          role="slider"
          tabIndex={0}
          aria-label={`${label}: divider between ${leftLabel} and ${rightLabel}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pos)}
          aria-valuetext={`${Math.round(pos)} % ${leftLabel}`}
          onKeyDown={onKey}
          className="absolute top-0 bottom-0 w-10 -ml-5 flex justify-center cursor-ew-resize focus-visible:outline-none group"
          style={{ left: `${pos}%` }}
        >
          <span className="w-px h-full bg-paper shadow-[0_0_0_1px_rgba(0,0,0,.25)]" />
          <span className="absolute top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-paper border border-ink/40 grid place-items-center text-[11px] text-ink group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-accent">
            ⇆
          </span>
        </div>
        <span className="pointer-events-none absolute left-2 top-2 t-data text-[11px] bg-paper/90 px-1.5 py-0.5">{leftLabel}</span>
        <span className="pointer-events-none absolute right-2 top-2 t-data text-[11px] bg-paper/90 px-1.5 py-0.5">{rightLabel}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 flex-wrap">
        <div className="seg" role="group" aria-label="Zoom">
          {[1, 2, 4].map((z) => (
            <button key={z} type="button" aria-pressed={zoom === z} onClick={() => setZ(z)}>
              {z}×
            </button>
          ))}
        </div>
        <p className="t-small text-ink-2">{zoom > 1 ? 'Drag the image or Shift + arrows to pan' : 'Drag the divider or use the arrow keys'}</p>
      </div>
    </div>
  );
}
