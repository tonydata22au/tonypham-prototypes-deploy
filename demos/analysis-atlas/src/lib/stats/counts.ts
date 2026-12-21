import { normalCdf } from '../distributions';
import { backSolve, qrSolve, xtxInverse } from './linalg';

const dev = (y: number[], mu: number[]) => 2 * y.reduce((s, v, i) => s + (v > 0 ? v * Math.log(v / mu[i]) : 0) - (v - mu[i]), 0);

/**
 * Poisson regression (log link) by iteratively reweighted least squares. X must include the intercept column.
 * Matches statsmodels GLM(family=Poisson): Wald z tests from (X'WX)^-1. All NaN when the fit fails (all zeros, singular inputs).
 */
export function poissonFit(X: number[][], y: number[]) {
  const k = X[0].length, fail = { coef: Array<number>(k).fill(NaN), se: Array<number>(k).fill(NaN), p: Array<number>(k).fill(NaN), deviance: NaN };
  if (y.every((v) => v === 0)) return fail; // no events: the rate runs off to minus infinity
  try {
    let mu = y.map((v) => v + 0.5), d = dev(y, mu), beta = Array<number>(k).fill(0), R: number[][] = [];
    for (let it = 0; it < 100; it++) {
      const sw = mu.map(Math.sqrt), z = mu.map((m, i) => Math.log(m) + (y[i] - m) / m); // working response
      const fit = qrSolve(X.map((r, i) => r.map((v) => v * sw[i])), z.map((v, i) => v * sw[i]));
      R = fit.R;
      beta = backSolve(R, fit.qty);
      mu = X.map((r) => Math.exp(r.reduce((s, v, j) => s + v * beta[j], 0)));
      const next = dev(y, mu), done = Math.abs(next - d) < 1e-13 * (Math.abs(next) + 0.1);
      d = next;
      if (done) break;
    }
    const inv = xtxInverse(R), se = inv.map((row, i) => Math.sqrt(row[i]));
    if (![...beta, ...se, d].every(Number.isFinite)) return fail;
    return { coef: beta, se, p: beta.map((b, i) => 2 * (1 - normalCdf(Math.abs(b / se[i])))), deviance: d };
  } catch { return fail; }
}
