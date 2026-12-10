import { EVIDENCE, TIERS } from '@/data/facts';

/** Results by evidence tier. Empty tiers are shown as empty, on purpose. */
export default function EvidenceMatrix() {
  return (
    <div className="overflow-x-auto -mx-1 px-1" role="region" aria-label="Evidence by tier" tabIndex={0}>
      <table className="w-full min-w-[40rem] text-left border-collapse">
        <caption className="sr-only">Passed over attempted, by evidence tier. HITL, bench and flight have no results yet.</caption>
        <thead>
          <tr className="border-b border-ink/70">
            <th scope="col" className="py-2 pr-4 t-small font-medium align-bottom w-[38%]">
              What was judged
            </th>
            {TIERS.map((t) => (
              <th key={t.id} scope="col" className="py-2 px-2 t-small font-medium align-bottom text-right" title={t.note}>
                <span className={t.id === 'hitl' || t.id === 'bench' || t.id === 'flight' ? 'text-ink-2' : ''}>{t.name}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {EVIDENCE.map((r) => (
            <tr key={r.name} className="border-b border-rule-soft align-top">
              <th scope="row" className="py-3 pr-4 font-normal t-small">
                {r.name}
                {r.note && <span className="block text-ink-2 mt-0.5">{r.note}</span>}
              </th>
              {TIERS.map((t) => {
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
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 t-small text-ink-2">
        Passed over attempted. Orange marks rows with misses. HITL, bench and flight are empty because nothing has run there yet.
      </p>
    </div>
  );
}
