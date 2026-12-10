'use client';
import { useMemo, useState } from 'react';
import { area, line, scale } from '@/lib/charts';

export type LegTrial = {
  label: string;
  note: string;
  fields: string[];
  trace: (number | null)[][];
  guard: [number, string][];
  landReq: string;
  errMax: number;
  sigmaMax: number;
  touchdown: number;
};

const LEVEL_FILL: Record<string, string> = {
  NOMINAL: 'var(--color-sage)',
  DEGRADED: 'var(--color-accent-light)',
  LOST: 'var(--color-accent)',
  LOCKED: 'var(--color-rule)',
};

/**
 * Error against the filter's own 3σ along a recorded SITL leg, with the integrity guard's level underneath.
 * Data: dronecore results/g7/sitl_nav_down_a93_west.json and a94_control.json.
 */
export default function GnssLegChart({ trials }: { trials: LegTrial[] }) {
  const [k, setK] = useState(0);
  const tr = trials[k];
  const W = 720;
  const H = 300;
  const top = 14;
  const plotB = 230;
  const bandY = 250;
  const bandH = 14;

  const g = useMemo(() => {
    const it = tr.fields.indexOf('t');
    const ie = tr.fields.indexOf('err_m');
    const is = tr.fields.indexOf('sigma3_m');
    const rows = tr.trace.filter((r) => r[is] != null && r[ie] != null) as number[][];
    const t0 = Math.min(rows[0][it], tr.guard[0]?.[0] ?? rows[0][it]);
    const t1 = Math.max(rows[rows.length - 1][it], tr.guard[tr.guard.length - 1]?.[0] ?? 0);
    const ymax = 30;
    const x = scale(t0, t1, 44, W - 8);
    const y = scale(0, ymax, plotB, top);
    const sig = rows.map((r) => [x(r[it]), y(Math.min(ymax, r[is]))] as [number, number]);
    const err = rows.map((r) => [x(r[it]), y(Math.min(ymax, r[ie]))] as [number, number]);
    const bands = tr.guard
      .filter((gg) => !gg[1].startsWith('LAND_REQUEST'))
      .map((gg, i, arr) => ({ x0: x(gg[0]), x1: x(arr[i + 1]?.[0] ?? t1), level: gg[1] }));
    const land = tr.guard.find((gg) => gg[1].startsWith('LAND_REQUEST'));
    const lost = tr.guard.find((gg) => gg[1] === 'LOST');
    return { x, y, sig, err, bands, land, lost, t0, t1 };
  }, [tr]);

  return (
    <div>
      <div className="seg mb-4" role="group" aria-label="Recorded run">
        {trials.map((t, i) => (
          <button key={t.label} type="button" aria-pressed={i === k} onClick={() => setK(i)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto" role="region" aria-label="Navigation error chart, scrolls sideways" tabIndex={0}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto min-w-[34rem] sm:min-w-0" role="img" aria-label={`${tr.label}: worst navigation error ${tr.errMax.toFixed(1)} m, largest 3 sigma ${tr.sigmaMax.toFixed(1)} m. ${tr.note}`}>
          {[0, 10, 20, 30].map((v) => (
            <g key={v}>
              <line x1={44} x2={W - 8} y1={g.y(v)} y2={g.y(v)} stroke="var(--color-rule-soft)" />
              <text x={38} y={g.y(v) + 4} textAnchor="end" fontSize={11} className="chart-t" fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
                {v} m
              </text>
            </g>
          ))}
          <line x1={44} x2={W - 8} y1={g.y(20)} y2={g.y(20)} stroke="var(--color-ink)" strokeDasharray="2 4" />
          <text x={W - 10} y={g.y(20) - 5} textAnchor="end" fontSize={11} className="chart-t" fill="var(--color-ink)" fontFamily="var(--font-mono)">
            20 m margin
          </text>
          <path d={area(g.sig, g.y(0))} fill="var(--color-sage)" opacity={0.16} />
          <path d={line(g.sig)} fill="none" stroke="var(--color-sage)" strokeWidth={1.5} />
          <path key={k} d={line(g.err)} pathLength={1} className="draw-path" fill="none" stroke="var(--color-accent)" strokeWidth={2} strokeLinejoin="round" />
          {[g.lost && g.land && Math.abs(g.lost[0] - g.land[0]) < 1 ? null : g.land, g.lost].filter(Boolean).map((m) => (
            <g key={m![1]}>
              <line x1={g.x(m![0])} x2={g.x(m![0])} y1={top} y2={bandY + bandH} stroke="var(--color-ink)" strokeDasharray="3 3" />
              <text x={g.x(m![0]) - 5} y={top + 12} textAnchor="end" fontSize={11} className="chart-t" fill="var(--color-ink)" fontFamily="var(--font-mono)">
                {m![1] === 'LOST' ? 'guard LOST' : 'LAND request'}
              </text>
            </g>
          ))}
          <text x={44} y={bandY - 6} fontSize={11} className="chart-t" fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
            integrity guard
          </text>
          {g.bands.map((b, i) => (
            <rect key={i} x={b.x0} y={bandY} width={Math.max(0.5, b.x1 - b.x0)} height={bandH} fill={LEVEL_FILL[b.level] ?? 'var(--color-rule)'} />
          ))}
          <text x={44} y={H - 6} fontSize={11} className="chart-t" fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
            0 s
          </text>
          <text x={W - 8} y={H - 6} textAnchor="end" fontSize={11} className="chart-t" fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
            {Math.round(g.t1 - g.t0)} s after GNSS off
          </text>
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 t-small text-ink-2">
        <span><span className="inline-block w-4 h-0.5 bg-accent align-middle mr-1.5" />navigation error</span>
        <span><span className="inline-block w-4 h-2 bg-sage/30 border-t border-sage align-middle mr-1.5" />filter’s 3σ</span>
        <span><span className="inline-block w-3 h-3 bg-sage align-middle mr-1.5" />NOMINAL</span>
        <span><span className="inline-block w-3 h-3 bg-accent-light align-middle mr-1.5" />DEGRADED</span>
        <span><span className="inline-block w-3 h-3 bg-accent align-middle mr-1.5" />LOST</span>
      </div>
      <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 t-small">
        <div className="border-t border-rule pt-2">
          <dt className="text-ink-2">Worst navigation error</dt>
          <dd className="t-data">{tr.errMax.toFixed(1)} m</dd>
        </div>
        <div className="border-t border-rule pt-2">
          <dt className="text-ink-2">Largest 3σ</dt>
          <dd className="t-data">{tr.sigmaMax.toFixed(1)} m</dd>
        </div>
        <div className="border-t border-rule pt-2">
          <dt className="text-ink-2">Landing asked because</dt>
          <dd className="t-data">{tr.landReq}</dd>
        </div>
        <div className="border-t border-rule pt-2">
          <dt className="text-ink-2">Touchdown from take-off</dt>
          <dd className="t-data">{tr.touchdown.toFixed(1)} m</dd>
        </div>
      </dl>
      <p className="mt-3 t-small text-ink-2">{tr.note}</p>
    </div>
  );
}
