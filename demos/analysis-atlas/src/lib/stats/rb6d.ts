/* rb6d: Van Westendorp price sensitivity meter crossings, and MaxDiff count scores. Pure functions, no randomness. */

/** Lowest sign change of (a - b) along the grid, placed by linear interpolation. NaN when the curves never change sign. */
export function crossing(grid: number[], a: number[], b: number[]): number {
  const sign = (v: number) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  for (let i = 0; i + 1 < grid.length; i++) {
    const y1 = a[i] - b[i], y2 = a[i + 1] - b[i + 1];
    if (sign(y1) !== sign(y2)) return y2 !== y1 ? grid[i] - (y1 * (grid[i + 1] - grid[i])) / (y2 - y1) : (grid[i] + grid[i + 1]) / 2;
  }
  return NaN;
}

const upperTail = (sorted: number[], x: number) => { // how many values are >= x
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < x) lo = m + 1; else hi = m; }
  return sorted.length - lo;
};
const lowerTail = (sorted: number[], x: number) => { // how many values are <= x
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] <= x) lo = m + 1; else hi = m; }
  return lo;
};

/**
 * rows: [too cheap, bargain, getting expensive, too expensive] per respondent. Kept only when strictly rising.
 * Curves on the grid lo + k*step up to hi: tooCheap and cheap = share naming a price at least x; expensive and tooExp = share naming a price at most x.
 * PMC: not-cheap x tooCheap. PME: tooExp x not-expensive. IDP: expensive x cheap. OPP: tooCheap x tooExp.
 */
export function psmPoints(rows: number[][], step: number, hi: number, lo = 0) {
  const kept = rows.filter((r) => r[0] < r[1] && r[1] < r[2] && r[2] < r[3]), n = kept.length;
  const col = (j: number) => kept.map((r) => r[j]).sort((a, b) => a - b);
  const [tc, ch, ex, te] = [col(0), col(1), col(2), col(3)];
  const m = Math.round((hi - lo) / step) + 1, price = Array.from({ length: m }, (_, k) => lo + k * step);
  const share = (f: (s: number[], x: number) => number, s: number[]) => price.map((x) => (n ? f(s, x) / n : 0));
  const tooCheap = share(upperTail, tc), cheap = share(upperTail, ch), expensive = share(lowerTail, ex), tooExp = share(lowerTail, te);
  const inv = (c: number[]) => c.map((v) => 1 - v);
  const nan = n === 0;
  return {
    nValid: n,
    pmc: nan ? NaN : crossing(price, inv(cheap), tooCheap), pme: nan ? NaN : crossing(price, tooExp, inv(expensive)),
    idp: nan ? NaN : crossing(price, expensive, cheap), opp: nan ? NaN : crossing(price, tooCheap, tooExp),
    curves: { price, tooCheap, cheap, expensive, tooExp },
  };
}

export interface BwTask { shown: number[]; best: number; worst: number }

/** Count score per item: (times best - times worst) / times shown. An item never shown scores 0. */
export function maxdiffScores(tasks: BwTask[], items: number) {
  const shown = Array(items).fill(0), best = Array(items).fill(0), worst = Array(items).fill(0);
  for (const t of tasks) { t.shown.forEach((j) => shown[j]++); best[t.best]++; worst[t.worst]++; }
  return { shown, best, worst, score: shown.map((s, j) => (s > 0 ? (best[j] - worst[j]) / s : 0)) as number[] };
}

/** Pearson correlation; 0 when either side has no spread. */
export function pearsonR(a: number[], b: number[]): number {
  const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
}

const ranks = (v: number[]) => {
  const idx = v.map((_, i) => i).sort((i, j) => v[i] - v[j]), r = Array(v.length).fill(0);
  for (let s = 0; s < idx.length; ) {
    let e = s; while (e + 1 < idx.length && v[idx[e + 1]] === v[idx[s]]) e++;
    for (let k = s; k <= e; k++) r[idx[k]] = (s + e) / 2 + 1;
    s = e + 1;
  }
  return r;
};
/** Spearman rank correlation (Pearson on average ranks). */
export const spearman = (a: number[], b: number[]) => pearsonR(ranks(a), ranks(b));
