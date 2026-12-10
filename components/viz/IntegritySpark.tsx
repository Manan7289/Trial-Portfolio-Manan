import gnss from '@/public/data/dronecore/gnss.json';
import { area, line, scale } from '@/lib/charts';

/*
 * Error against its own reported 3σ along a recorded 1 km SITL leg with GNSS off (dronecore doc 45, trial 1).
 * Used on the home page and in the GNSS case-study header, where it is the shared element between the two.
 * The error line draws when the chart reaches the screen (wrap it in data-reveal="draw").
 */
type Trial = { trace: number[][]; trace_fields: string[]; guard: [number, string][]; nav_err_max_m: number };

export default function IntegritySpark() {
  const trial = (gnss as unknown as { sitl_leg_doc45: { trials: Trial[] } }).sitl_leg_doc45.trials[0];
  const f = trial.trace_fields;
  const it = f.indexOf('t');
  const ie = f.indexOf('err_m');
  const is = f.indexOf('sigma3_m');
  const rows = trial.trace.filter((r) => r[is] != null);
  const t0 = rows[0][it];
  const t1 = rows[rows.length - 1][it];
  const ymax = 30;
  const x = scale(t0, t1, 0, 600);
  const y = scale(0, ymax, 200, 30);
  const sig = rows.map((r) => [x(r[it]), y(Math.min(ymax, r[is]))] as [number, number]);
  const err = rows.map((r) => [x(r[it]), y(Math.min(ymax, r[ie]))] as [number, number]);
  const landReq = trial.guard.find((g) => g[1].startsWith('LAND_REQUEST'));
  return (
    <svg viewBox="0 0 600 232" className="spark block w-full h-auto" role="img" aria-label={`Position error stayed below its reported three-sigma bound for the whole recorded leg; worst ${trial.nav_err_max_m.toFixed(1)} metres.`}>
      {[0, 10, 20, 30].map((v) => (
        <g key={v}>
          <line x1={0} x2={600} y1={y(v)} y2={y(v)} stroke={v ? 'var(--color-rule-soft)' : 'var(--color-rule)'} strokeWidth={1} />
          {v > 0 && (
            <text x={4} y={y(v) - 4} fontSize={11} className="chart-t" fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
              {v} m
            </text>
          )}
        </g>
      ))}
      <path d={area(sig, y(0))} fill="var(--color-sage)" opacity={0.18} />
      <path d={line(sig)} fill="none" stroke="var(--color-sage)" strokeWidth={1.5} />
      <path d={line(err)} pathLength={1} className="draw-path" fill="none" stroke="var(--color-accent)" strokeWidth={2} strokeLinejoin="round" />
      {landReq && (
        <g>
          <line x1={x(landReq[0])} x2={x(landReq[0])} y1={30} y2={200} stroke="var(--color-ink)" strokeDasharray="3 3" />
          <text x={x(landReq[0]) - 6} y={46} textAnchor="end" fontSize={11} className="chart-t" fill="var(--color-ink)" fontFamily="var(--font-mono)">
            LAND request
          </text>
        </g>
      )}
      <text x={596} y={226} textAnchor="end" fontSize={11} className="chart-t" fill="var(--color-ink-2)" fontFamily="var(--font-mono)">
        {Math.round(t1 - t0)} s with GNSS off
      </text>
    </svg>
  );
}

