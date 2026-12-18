import { normalCdf } from '../distributions';
import { backSolve, qrSolve, xtxInverse } from './linalg';

export type Link = 'logit' | 'probit';
const pdf = (z: number) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);

/**
 * Yes/no regression (logit or probit) by iteratively reweighted least squares. X must include the intercept column; y is 0 or 1.
 * Matches statsmodels Logit and GLM(Binomial(probit)): Wald z tests from the expected information (X'WX)^-1.
 * All NaN when the fit cannot be trusted: one answer only, perfect separation (weights run off), or singular inputs.
 */
export function binaryFit(X: number[][], y: number[], link: Link = 'logit') {
  const k = X[0].length, nan = () => Array<number>(k).fill(NaN);
  const fail = { coef: nan(), se: nan(), p: nan(), loglik: NaN };
  const ones = y.reduce((s, v) => s + v, 0);
  if (ones === 0 || ones === y.length) return fail;
  const cl = (m: number) => Math.min(1 - 1e-12, Math.max(1e-12, m));
  const mean = (eta: number) => cl(link === 'logit' ? 1 / (1 + Math.exp(-eta)) : normalCdf(eta));
  try {
    let beta = Array<number>(k).fill(0), R: number[][] = [];
    for (let it = 0; it < 100; it++) {
      const eta = X.map((r) => r.reduce((s, v, j) => s + v * beta[j], 0)), mu = eta.map(mean);
      const d = eta.map((e, i) => Math.max(1e-12, link === 'logit' ? mu[i] * (1 - mu[i]) : pdf(e))); // dmu/deta
      const sw = d.map((di, i) => Math.sqrt((di * di) / (mu[i] * (1 - mu[i])))); // sqrt of the weights
      const fit = qrSolve(X.map((r, i) => r.map((v) => v * sw[i])), eta.map((e, i) => (e + (y[i] - mu[i]) / d[i]) * sw[i]));
      R = fit.R;
      const next = backSolve(R, fit.qty), step = Math.max(...next.map((b, j) => Math.abs(b - beta[j])));
      beta = next;
      if (step < 1e-10) break;
    }
    const se = xtxInverse(R).map((row, i) => Math.sqrt(row[i]));
    const loglik = X.reduce((s, r, i) => { const m = mean(r.reduce((a, v, j) => a + v * beta[j], 0)); return s + (y[i] ? Math.log(m) : Math.log(1 - m)); }, 0);
    // shortcut: |weight| > 25 is read as perfect separation (the true weights run to infinity); upgrade with a Firth penalty if real data needs it
    if (![...beta, ...se, loglik].every(Number.isFinite) || beta.some((b) => Math.abs(b) > 25)) return fail;
    return { coef: beta, se, p: beta.map((b, i) => 2 * (1 - normalCdf(Math.abs(b / se[i])))), loglik };
  } catch { return fail; }
}
