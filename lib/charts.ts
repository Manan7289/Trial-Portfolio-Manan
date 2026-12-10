/** Small, dependency-free helpers for SVG charts built from recorded data. */

export function scale(d0: number, d1: number, r0: number, r1: number) {
  const k = (r1 - r0) / (d1 - d0 || 1);
  return (v: number) => r0 + (v - d0) * k;
}

export function line(points: [number, number][]) {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
}

/** Closed area between a curve and a baseline y. */
export function area(points: [number, number][], baseY: number) {
  if (!points.length) return '';
  const first = points[0];
  const last = points[points.length - 1];
  return `${line(points)}L${last[0].toFixed(2)} ${baseY.toFixed(2)}L${first[0].toFixed(2)} ${baseY.toFixed(2)}Z`;
}

export function niceTicks(max: number, count = 4) {
  const raw = max / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}
