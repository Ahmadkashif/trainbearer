/**
 * Smallest total cost for a linear problem: min c.x with every row a.x >= b and x >= 0.
 * All costs are zero or more, so the dual simplex method can start at once, without a first phase.
 */
export interface Row {
  a: [index: number, factor: number][];
  b: number;
}

const EPS = 1e-9;

export function solve(costs: number[], rows: Row[]): number[] | null {
  const n = costs.length;
  const m = rows.length;
  const width = n + m + 1;
  const t = rows.map((r, i) => {
    const line = new Float64Array(width);
    for (const [j, f] of r.a) line[j] -= f;
    line[n + i] = 1;
    line[width - 1] = -r.b;
    return line;
  });
  const cost = new Float64Array(width);
  costs.forEach((c, j) => (cost[j] = c));
  const basis = rows.map((_, i) => n + i);

  for (let step = 0; ; step++) {
    if (step > 20000) throw new Error("The plan could not be solved");
    // After many steps, take the first row rather than the worst one: slower, but it can't go in circles.
    let out = -1;
    for (let i = 0; i < m; i++) {
      const v = t[i][width - 1];
      if (v >= -EPS) continue;
      if (out < 0 || (step < 2000 ? v < t[out][width - 1] - EPS : basis[i] < basis[out])) out = i;
    }
    if (out < 0) break;
    let into = -1;
    let best = Infinity;
    for (let j = 0; j < width - 1; j++) {
      const f = t[out][j];
      if (f >= -EPS) continue;
      const ratio = cost[j] / -f;
      if (ratio < best - EPS) {
        best = ratio;
        into = j;
      }
    }
    if (into < 0) return null;
    const line = t[out];
    const f = line[into];
    for (let j = 0; j < width; j++) line[j] /= f;
    for (let i = 0; i < m; i++) {
      const g = t[i][into];
      if (i === out || Math.abs(g) < EPS) continue;
      for (let j = 0; j < width; j++) t[i][j] -= g * line[j];
    }
    const g = cost[into];
    for (let j = 0; j < width; j++) cost[j] -= g * line[j];
    basis[out] = into;
  }
  const x = new Array<number>(n).fill(0);
  basis.forEach((j, i) => {
    if (j < n) x[j] = Math.max(0, t[i][width - 1]);
  });
  return x;
}
