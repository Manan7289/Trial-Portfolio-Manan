import { EVIDENCE, TIERS } from '@/data/facts';

const UNRUN = ['hitl', 'bench', 'flight'];

/**
 * Results by evidence tier. The tiers nothing has reached yet (HITL, bench, flight) share one
 * column that says so, rather than three columns of dashes.
 */
export default function EvidenceMatrix() {
  const run = TIERS.filter((t) => !UNRUN.includes(t.id));
  return (
    <div className="overflow-x-auto -mx-1 px-1" role="region" aria-label="Evidence by tier" tabIndex={0}>
      <table className="w-full min-w-[36rem] text-left border-collapse">
        <caption className="sr-only">Passed over attempted, by evidence tier. HITL, bench and flight have no results yet.</caption>
        <thead>
          <tr className="border-b border-ink/70">
            <th scope="col" className="py-2 pr-4 t-small font-medium align-bottom w-[38%]">
              What was judged
            </th>
            {run.map((t) => (
              <th key={t.id} scope="col" className="py-2 px-2 t-small font-medium align-bottom text-right" title={t.note}>
                {t.name}
              </th>
            ))}
            <th scope="col" className="py-2 pl-4 t-small font-medium align-bottom text-ink-2 w-[9rem]">
              HITL, bench, flight
            </th>
          </tr>
        </thead>
        <tbody>
          {EVIDENCE.map((r, i) => (
            <tr key={r.name} className="border-b border-rule-soft align-top">
              <th scope="row" className="py-3 pr-4 font-normal t-small">
                {r.name}
                {r.note && <span className="block text-ink-2 mt-0.5">{r.note}</span>}
              </th>
              {run.map((t) => {
                const v = r.cells[t.id];
                const [a, b] = v ? v.split('/').map(Number) : [0, 0];
                const full = v && a === b;
                return (
                  <td key={t.id} className="py-3 px-2 text-right t-data">
                    {v ? (
                      <span className={full ? 'text-ink' : 'text-accent'}>{v}</span>
                    ) : (
                      <span className="text-rule" aria-label="no result">
                        —
                      </span>
                    )}
                  </td>
                );
              })}
              {i === 0 && (
                <td rowSpan={EVIDENCE.length} className="pl-4 align-middle border-l border-rule-soft bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgb(28_34_32/0.05)_6px_7px)]">
                  <span className="t-small text-ink-2">Not run yet</span>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 t-small text-ink-2">
        Passed over attempted. Orange marks rows with misses. Nothing has run on hardware: no HITL, bench or flight results.
      </p>
    </div>
  );
}
