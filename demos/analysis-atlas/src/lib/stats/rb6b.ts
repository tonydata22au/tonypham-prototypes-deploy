/* rb6b: permutation importance, partial dependence (straight-line model) and price-volume-mix. Pure functions, no randomness inside. */
import { ols } from './ols';

export interface LinearModel { intercept: number; coefs: number[] }

/** Least-squares line through the rows (X has no intercept column). */
export function fitLinear(X: number[][], y: number[]): LinearModel {
  const p = X[0].length, names = ['b0', ...Array.from({ length: p }, (_, j) => `x${j}`)];
  const { coef } = ols(X.map((r) => [1, ...r]), y, names);
  return { intercept: coef.b0, coefs: names.slice(1).map((k) => coef[k]) };
}
export const predictLinear = (m: LinearModel, X: number[][]): number[] => X.map((r) => m.intercept + r.reduce((s, v, j) => s + v * m.coefs[j], 0));

/** R-squared as scikit-learn r2_score: 1 - residual sum of squares / total sum of squares (0 when y is constant). */
export function r2Score(y: number[], pred: number[]): number {
  const mean = y.reduce((s, v) => s + v, 0) / y.length;
  const tss = y.reduce((s, v) => s + (v - mean) ** 2, 0), rss = y.reduce((s, v, i) => s + (v - pred[i]) ** 2, 0);
  return tss > 1e-12 ? 1 - rss / tss : 0;
}

/**
 * Mean drop in R-squared when the columns `cols` are shuffled, over the given shuffles (each a list of row numbers).
 * Columns in `cols` share one shuffle, so a linked pair keeps its link and loses only its tie to the outcome.
 */
export function permutationImportance(m: LinearModel, X: number[][], y: number[], cols: number[], perms: number[][]): number {
  const base = r2Score(y, predictLinear(m, X));
  const drops = perms.map((perm) => {
    const Xp = X.map((r, i) => r.map((v, j) => (cols.includes(j) ? X[perm[i]][j] : v)));
    return base - r2Score(y, predictLinear(m, Xp));
  });
  return drops.reduce((s, v) => s + v, 0) / drops.length;
}

/** Partial dependence: the average prediction over all rows when column `col` is set to each grid value. */
export const partialDependence = (m: LinearModel, X: number[][], col: number, grid: number[]): number[] =>
  grid.map((g) => predictLinear(m, X.map((r) => r.map((v, j) => (j === col ? g : v)))).reduce((s, v) => s + v, 0) / X.length);

/** Fisher-Yates shuffle of 0..n-1 from a uniform generator. */
export function shuffled(n: number, next: () => number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export interface PvmRow { p0: number; q0: number; p1: number; q1: number }
export interface Pvm { price: number; volume: number; mix: number; total: number }

/**
 * Base period = the earlier one (0).
 *   price  = sum (p1 - p0) x q0                  new price on last period's units
 *   volume = (Q1 - Q0) x sum(p1 x q0) / Q0       total units grow, last period's mix, new prices
 *   mix    = sum p1 x (q1 - q0 x Q1/Q0)          units that moved away from last period's mix, at new prices
 * The three add up to sum(p1 q1) - sum(p0 q0) exactly. Mix is 0 when every product's units grow by the same share.
 */
export function pvm(rows: PvmRow[]): Pvm {
  const Q0 = rows.reduce((s, r) => s + r.q0, 0), Q1 = rows.reduce((s, r) => s + r.q1, 0), g = Q0 > 0 ? Q1 / Q0 : 1;
  const price = rows.reduce((s, r) => s + (r.p1 - r.p0) * r.q0, 0);
  const volume = rows.reduce((s, r) => s + r.p1 * r.q0, 0) * (g - 1);
  const mix = rows.reduce((s, r) => s + r.p1 * (r.q1 - r.q0 * g), 0);
  return { price, volume, mix, total: rows.reduce((s, r) => s + r.p1 * r.q1 - r.p0 * r.q0, 0) };
}

/** Base period = the later one: run the same rules with the periods swapped, then flip the sign so the effects still add to the same total. */
export function pvmBaseLater(rows: PvmRow[]): Pvm {
  const r = pvm(rows.map((x) => ({ p0: x.p1, q0: x.q1, p1: x.p0, q1: x.q0 })));
  return { price: -r.price, volume: -r.volume, mix: -r.mix, total: -r.total };
}
