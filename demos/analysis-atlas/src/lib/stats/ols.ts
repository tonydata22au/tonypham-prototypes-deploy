import { tCdf } from '../distributions';
import { backSolve, qrSolve, xtxInverse } from './linalg';

/** Ordinary least squares. X must already include the intercept column. */
export function ols(X: number[][], y: number[], names: string[]) {
  const n = X.length;
  const p = names.length;
  const df = n - p;
  const { R, qty, rss } = qrSolve(X, y);
  const beta = backSolve(R, qty);
  const inv = xtxInverse(R);
  const sigma2 = rss / df;
  const mean = y.reduce((s, a) => s + a, 0) / n;
  const tss = y.reduce((s, a) => s + (a - mean) ** 2, 0);
  const coef: Record<string, number> = {};
  const se: Record<string, number> = {};
  const t: Record<string, number> = {};
  const pv: Record<string, number> = {};
  names.forEach((name, i) => {
    coef[name] = beta[i];
    se[name] = Math.sqrt(sigma2 * inv[i][i]);
    t[name] = beta[i] / se[name];
    pv[name] = 2 * (1 - tCdf(Math.abs(t[name]), df));
  });
  return { coef, se, t, p: pv, r2: 1 - rss / tss, df };
}
