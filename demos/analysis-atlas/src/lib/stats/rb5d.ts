import { mean } from './summary';

/** Sample variance (n - 1). Alpha only uses ratios of variances, so the divisor cancels as long as every variance uses the same one. */
const variance = (a: number[]) => {
  const m = mean(a);
  return a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1);
};

/**
 * Cronbach's alpha: k / (k - 1) * (1 - sum of item variances / variance of the total score). `rows` has one row per respondent, one column per item.
 * It can be below 0 (items that disagree, for example a reverse-keyed item left uncoded). NaN with fewer than 2 items or 2 respondents, or a constant total.
 */
export function cronbachAlpha(rows: number[][]): number {
  const k = rows[0]?.length ?? 0, { itemVarSum, totalVar } = alphaParts(rows);
  return k < 2 || !(totalVar > 0) ? NaN : (k / (k - 1)) * (1 - itemVarSum / totalVar);
}

/** The two variances alpha is built from: the sum of the item variances, and the variance of each respondent's total score. */
export function alphaParts(rows: number[][]) {
  const n = rows.length, k = rows[0]?.length ?? 0;
  if (n < 2 || k < 1) return { itemVarSum: NaN, totalVar: NaN };
  const itemVarSum = Array.from({ length: k }, (_, j) => variance(rows.map((r) => r[j]))).reduce((s, v) => s + v, 0);
  return { itemVarSum, totalVar: variance(rows.map((r) => r.reduce((s, v) => s + v, 0))) };
}

/** Mean of the correlations between every pair of items (the quantity standardised alpha is built from). */
export function meanItemCorr(rows: number[][]): number {
  const k = rows[0]?.length ?? 0, col = (j: number) => rows.map((r) => r[j]);
  let s = 0, c = 0;
  for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) {
    const x = col(a), y = col(b), mx = mean(x), my = mean(y);
    const sxy = x.reduce((t, v, i) => t + (v - mx) * (y[i] - my), 0), sxx = x.reduce((t, v) => t + (v - mx) ** 2, 0), syy = y.reduce((t, v) => t + (v - my) ** 2, 0);
    if (sxx > 0 && syy > 0) { s += sxy / Math.sqrt(sxx * syy); c++; }
  }
  return c ? s / c : NaN;
}

/** scikit-learn StandardScaler on one column: (x - mean) / SD with the POPULATION SD (divide by n, ddof = 0). A constant column becomes all zeros. */
export function standardise(a: number[]): number[] {
  const m = mean(a), s = Math.sqrt(a.reduce((t, v) => t + (v - m) ** 2, 0) / a.length);
  return a.map((v) => (s > 0 ? (v - m) / s : 0));
}

/** scikit-learn MinMaxScaler on one column: (x - min) / (max - min). A constant column becomes all zeros. */
export function minMax(a: number[]): number[] {
  const lo = Math.min(...a), hi = Math.max(...a);
  return a.map((v) => (hi > lo ? (v - lo) / (hi - lo) : 0));
}

/** scikit-learn OneHotEncoder on one column: one 0/1 column per level, levels in sorted order. */
export function oneHot(values: string[]) {
  const levels = [...new Set(values)].sort();
  return { levels, rows: values.map((v) => levels.map((l) => (l === v ? 1 : 0))) };
}

/** For each column, its share of the total squared distance summed over every pair of rows. The shares add to 1 (NaN if no two rows differ). */
export function distanceShares(X: number[][]): number[] {
  const n = X.length, k = X[0]?.length ?? 0, per = Array<number>(k).fill(0);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let m = 0; m < k; m++) per[m] += (X[i][m] - X[j][m]) ** 2;
  const total = per.reduce((s, v) => s + v, 0);
  return per.map((v) => (total > 0 ? v / total : NaN));
}

const centroidOf = (rows: number[][]) => rows[0].map((_, m) => rows.reduce((s, r) => s + r[m], 0) / rows.length);
const dist = (a: number[], b: number[]) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));

function groups(X: number[][], labels: number[]) {
  const ids = [...new Set(labels)];
  return ids.map((g) => X.filter((_, i) => labels[i] === g));
}

/**
 * Calinski-Harabasz (scikit-learn calinski_harabasz_score): [between-group spread / (k - 1)] / [within-group spread / (n - k)]. Higher is better.
 * NaN unless 2 <= k < n. Returns 1 when every group is a single point, as scikit-learn does.
 */
export function calinskiHarabasz(X: number[][], labels: number[]): number {
  const gs = groups(X, labels), n = X.length, k = gs.length;
  if (k < 2 || k >= n) return NaN;
  const all = centroidOf(X);
  let between = 0, within = 0;
  for (const g of gs) {
    const c = centroidOf(g);
    between += g.length * dist(c, all) ** 2;
    within += g.reduce((s, r) => s + dist(r, c) ** 2, 0);
  }
  return within === 0 ? 1 : (between * (n - k)) / (within * (k - 1));
}

/**
 * Davies-Bouldin (scikit-learn davies_bouldin_score): average over groups of the worst ratio (own spread + other spread) / centre distance. Lower is better, 0 or more.
 * NaN unless 2 <= k < n.
 */
export function daviesBouldin(X: number[][], labels: number[]): number {
  const gs = groups(X, labels), n = X.length, k = gs.length;
  if (k < 2 || k >= n) return NaN;
  const cs = gs.map(centroidOf), spread = gs.map((g, i) => g.reduce((s, r) => s + dist(r, cs[i]), 0) / g.length);
  const cd = cs.map((a) => cs.map((b) => dist(a, b)));
  if (cd.every((row) => row.every((v) => v === 0)) || spread.every((v) => v === 0)) return 0;
  let total = 0;
  for (let i = 0; i < k; i++) {
    let worst = 0;
    for (let j = 0; j < k; j++) if (j !== i) worst = Math.max(worst, cd[i][j] > 0 ? (spread[i] + spread[j]) / cd[i][j] : 0);
    total += worst;
  }
  return total / k;
}

/** Same score as `silhouette` in cluster.ts, but one pass over the rows instead of one filter per row. A group of one row adds 0. */
export function pairDistances(X: number[][]): Float64Array {
  const n = X.length, D = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    let s = 0;
    for (let c = 0; c < X[i].length; c++) { const t = X[i][c] - X[j][c]; s += t * t; }
    D[i * n + j] = D[j * n + i] = Math.sqrt(s);
  }
  return D;
}

/** Pass `D = pairDistances(X)` when scoring several labelings of the same rows, so the distances are computed once. */
export function silhouetteFast(X: number[][], labels: number[], D: Float64Array = pairDistances(X)): number {
  const ids = [...new Set(labels)], n = X.length;
  if (ids.length < 2 || ids.length >= n) return NaN;
  const idx = new Map(ids.map((g, i) => [g, i])), lab = labels.map((l) => idx.get(l) as number), size = ids.map(() => 0);
  lab.forEach((l) => size[l]++);
  const sums = X.map(() => new Float64Array(ids.length));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (j !== i) sums[i][lab[j]] += D[i * n + j];
  let total = 0;
  for (let i = 0; i < n; i++) {
    if (size[lab[i]] < 2) continue;
    const a = sums[i][lab[i]] / (size[lab[i]] - 1);
    let b = Infinity;
    for (let g = 0; g < ids.length; g++) if (g !== lab[i]) b = Math.min(b, sums[i][g] / size[g]);
    total += Math.max(a, b) > 0 ? (b - a) / Math.max(a, b) : 0;
  }
  return total / n;
}
