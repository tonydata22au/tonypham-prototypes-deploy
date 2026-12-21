import { ols } from './ols';
import { normalQuantile } from './multiple';

/** Fisher-z interval for a correlation: tanh(atanh(r) ± z / sqrt(n − 3)). NaN when n < 4 or |r| ≥ 1. */
export function fisherZInterval(r: number, n: number, level = 0.95) {
  if (!(n > 3) || !(Math.abs(r) < 1)) return { z: NaN, se: NaN, lo: NaN, hi: NaN };
  const zr = Math.atanh(r), se = 1 / Math.sqrt(n - 3), crit = normalQuantile(1 - (1 - level) / 2);
  return { z: zr, se, lo: Math.tanh(zr - crit * se), hi: Math.tanh(zr + crit * se) };
}

/** Correlation of x and y after taking out z, from the three plain correlations. */
export const partialCorr = (rxy: number, rxz: number, ryz: number) =>
  (rxy - rxz * ryz) / Math.sqrt((1 - rxz * rxz) * (1 - ryz * ryz));

/** Variance inflation factor of each column (rows × columns): 1 / (1 − R²) from regressing it on the others. */
export function vifs(rows: number[][]): number[] {
  const k = rows[0]?.length ?? 0;
  return Array.from({ length: k }, (_, j) => {
    try {
      const X = rows.map((r) => [1, ...r.filter((_, i) => i !== j)]);
      const r2 = ols(X, rows.map((r) => r[j]), ['b0', ...Array.from({ length: k - 1 }, (_, i) => `b${i + 1}`)]).r2;
      return r2 >= 1 - 1e-12 ? Infinity : 1 / (1 - r2);
    } catch { return Infinity; }
  });
}
