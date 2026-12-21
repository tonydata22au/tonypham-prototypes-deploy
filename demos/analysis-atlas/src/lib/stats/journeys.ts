/**
 * Multiplicative funnel decomposition. Overall conversion is the product of the step rates, so the log of the change
 * splits into one term per step. `shares` are each step's part of that log change and add to 1. NaN for a zero rate or no change.
 */
export function funnelDecompose(before: number[], after: number[]) {
  const ok = before.length > 0 && before.length === after.length && [...before, ...after].every((v) => v > 0);
  const prod = (a: number[]) => a.reduce((s, v) => s * v, 1);
  if (!ok) return { before: NaN, after: NaN, logChange: NaN, shares: before.map(() => NaN) };
  const logs = after.map((v, i) => Math.log(v / before[i])), total = logs.reduce((s, v) => s + v, 0);
  return { before: prod(before), after: prod(after), logChange: total, shares: logs.map((v) => (Math.abs(total) < 1e-12 ? NaN : v / total)) };
}

export interface JourneyRow { path: string[]; conv: number; n: number }

/** Solves A x = b by Gaussian elimination with partial pivoting. Returns null for a singular matrix. */
function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}

/**
 * First-order Markov chain over start, the channels, then conversion or null. `base` is the chance a journey converts, from the
 * absorbing-chain solve (I - Q) x = r. `removal[c]` is the share of that chance lost when channel c is removed (journeys into it end in null).
 */
export function markovRemoval(rows: JourneyRow[], channels: string[]) {
  const states = ['start', ...channels], idx = new Map(states.map((s, i) => [s, i])), k = states.length;
  const prob = (removed?: string) => {
    const Q = Array.from({ length: k }, () => Array<number>(k).fill(0)), R = Array<number>(k).fill(0), tot = Array<number>(k).fill(0);
    for (const r of rows) {
      const seq = ['start', ...r.path, r.conv ? 'conv' : 'null'];
      for (let i = 0; i + 1 < seq.length; i++) {
        const u = idx.get(seq[i]), v = seq[i + 1];
        if (u === undefined) continue;
        tot[u] += r.n;
        if (v === 'conv') R[u] += r.n;
        else if (v !== 'null' && v !== removed && idx.has(v)) Q[u][idx.get(v)!] += r.n;
      }
    }
    for (let u = 0; u < k; u++) if (tot[u] > 0) { R[u] /= tot[u]; for (let v = 0; v < k; v++) Q[u][v] /= tot[u]; }
    const A = Q.map((row, i) => row.map((q, j) => (i === j ? 1 : 0) - q));
    return solve(A, R)?.[0] ?? NaN;
  };
  const base = prob();
  return { base, removal: Object.fromEntries(channels.map((c) => [c, base > 0 ? 1 - prob(c) / base : NaN])) as Record<string, number> };
}

/** Exact Shapley values from the value of every team: `v[mask]` for mask = 0..2^n - 1 (bit i set means player i is in). */
export function shapleyExact(v: number[]): number[] {
  const n = Math.round(Math.log2(v.length)), fact = (m: number): number => (m <= 1 ? 1 : m * fact(m - 1));
  return Array.from({ length: n }, (_, i) => {
    let phi = 0;
    for (let mask = 0; mask < v.length; mask++) {
      if (mask & (1 << i)) continue;
      let size = 0;
      for (let b = mask; b; b &= b - 1) size++;
      phi += (fact(size) * fact(n - size - 1) / fact(n)) * (v[mask | (1 << i)] - v[mask]);
    }
    return phi;
  });
}
