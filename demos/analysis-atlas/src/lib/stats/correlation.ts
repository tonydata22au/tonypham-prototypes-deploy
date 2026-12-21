import { normalCdf, tCdf } from '../distributions';

const NAN3 = { r: NaN, p: NaN, n: 0 };
const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
const ok = (x: number[], y: number[]) => x.length === y.length && x.length >= 3;

/** Two-sided p for a t statistic; a perfect fit (|r| = 1) is p = 0. */
const pFromR = (r: number, n: number) => {
  if (Math.abs(r) >= 1) return 0;
  const t = r * Math.sqrt((n - 2) / (1 - r * r));
  return 2 * (1 - tCdf(Math.abs(t), n - 2));
};

/** Pearson's r with its two-sided p (scipy.stats.pearsonr). NaN when n < 3 or a column is constant. */
export function pearson(x: number[], y: number[]) {
  if (!ok(x, y)) return { ...NAN3, sxy: NaN, sxx: NaN, syy: NaN };
  const n = x.length, mx = sum(x) / n, my = sum(y) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  // Tiny sums are float noise from a constant column, not real spread.
  if (sxx < 1e-12 || syy < 1e-12) return { r: NaN, p: NaN, n, sxy, sxx, syy };
  const r = Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
  return { r, p: pFromR(r, n), n, sxy, sxx, syy };
}

/** Ranks from 1, ties share the average rank. */
export function ranks(v: number[]): number[] {
  const order = v.map((_, i) => i).sort((a, b) => v[a] - v[b]);
  const out = new Array<number>(v.length);
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j + 1 < order.length && v[order[j + 1]] === v[order[i]]) j++;
    for (let k = i; k <= j; k++) out[order[k]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return out;
}

/** Spearman's rho = Pearson on the ranks, p from the t approximation (scipy.stats.spearmanr). */
export function spearman(x: number[], y: number[]) {
  if (!ok(x, y)) return { rho: NaN, p: NaN, n: 0, sumD2: NaN };
  const rx = ranks(x), ry = ranks(y);
  const { r, p, n } = pearson(rx, ry);
  const sumD2 = sum(rx.map((a, i) => (a - ry[i]) ** 2));
  return { rho: r, p, n, sumD2 };
}

/** Kendall's tau-b with the tie-corrected normal p (scipy.stats.kendalltau, method='asymptotic'). O(n²), fine for n ≤ 200. */
export function kendallTau(x: number[], y: number[]) {
  const bad = { tau: NaN, p: NaN, n: 0, concordant: NaN, discordant: NaN, pairs: NaN };
  if (!ok(x, y)) return bad;
  const n = x.length;
  let c = 0, d = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const s = Math.sign(x[i] - x[j]) * Math.sign(y[i] - y[j]);
    if (s > 0) c++; else if (s < 0) d++;
  }
  const tieStats = (v: number[]) => {
    const counts = new Map<number, number>();
    for (const a of v) counts.set(a, (counts.get(a) ?? 0) + 1);
    let t = 0, t1 = 0, t2 = 0;
    for (const k of counts.values()) { t += (k * (k - 1)) / 2; t1 += k * (k - 1) * (k - 2); t2 += k * (k - 1) * (2 * k + 5); }
    return { t, t1, t2 };
  };
  const tx = tieStats(x), ty = tieStats(y), tot = (n * (n - 1)) / 2;
  if (tx.t === tot || ty.t === tot) return { ...bad, n, concordant: c, discordant: d, pairs: tot };
  const tau = Math.max(-1, Math.min(1, (c - d) / Math.sqrt((tot - tx.t) * (tot - ty.t))));
  const m = n * (n - 1);
  const v = (m * (2 * n + 5) - tx.t2 - ty.t2) / 18 + (2 * tx.t * ty.t) / m + (tx.t1 * ty.t1) / (9 * m * (n - 2));
  const z = (c - d) / Math.sqrt(v);
  return { tau, p: 2 * (1 - normalCdf(Math.abs(z))), n, concordant: c, discordant: d, pairs: tot };
}
