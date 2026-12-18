/* rb6e: conditional (multinomial) logit for choice tasks, and the newsvendor order quantity. Pure functions, no randomness. */
import { normalCdf } from '../distributions';
import { normalQuantile } from './multiple';

/** Inverse of a small square matrix by Gauss-Jordan with partial pivoting; null when singular. */
function invert(a: number[][]): number[][] | null {
  const k = a.length, m = a.map((r, i) => [...r, ...Array.from({ length: k }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    if (Math.abs(m[p][c]) < 1e-12) return null;
    [m[c], m[p]] = [m[p], m[c]];
    const d = m[c][c];
    m[c] = m[c].map((v) => v / d);
    for (let r = 0; r < k; r++) if (r !== c) { const f = m[r][c]; m[r] = m[r].map((v, j) => v - f * m[c][j]); }
  }
  return m.map((r) => r.slice(k));
}

/**
 * Conditional logit by Newton steps. x[task][offer] is the attribute vector of each offer; choice[task] is the index of the chosen offer.
 * P(offer j) = exp(x_j . b) / sum over offers exp(x . b). The error scale is fixed (standard Gumbel, variance pi^2/6), so weights only compare within one model.
 * Same estimator as statsmodels ConditionalLogit with one group per task. Returns weights, standard errors and the log-likelihood;
 * if the information matrix is singular (for example perfect separation) the last good step is kept and se is 0.
 */
export function conditionalLogit(x: number[][][], choice: number[], iters = 50) {
  const k = x[0][0].length;
  let b = new Array(k).fill(0), ll = -Infinity, info: number[][] | null = null;
  const pass = (bb: number[]) => {
    let l = 0;
    const g = new Array(k).fill(0), h = Array.from({ length: k }, () => new Array(k).fill(0));
    for (let t = 0; t < x.length; t++) {
      const v = x[t].map((row) => row.reduce((s, xv, i) => s + xv * bb[i], 0)), mx = Math.max(...v);
      const e = v.map((u) => Math.exp(u - mx)), tot = e.reduce((s, u) => s + u, 0), pr = e.map((u) => u / tot);
      l += v[choice[t]] - mx - Math.log(tot);
      const mean = new Array(k).fill(0);
      x[t].forEach((row, j) => row.forEach((xv, i) => { mean[i] += pr[j] * xv; }));
      for (let i = 0; i < k; i++) g[i] += x[t][choice[t]][i] - mean[i];
      x[t].forEach((row, j) => { for (let i = 0; i < k; i++) for (let m = 0; m < k; m++) h[i][m] += pr[j] * (row[i] - mean[i]) * (row[m] - mean[m]); });
    }
    return { l, g, h };
  };
  for (let it = 0; it < iters; it++) {
    const { l, g, h } = pass(b);
    ll = l; info = h;
    const inv = invert(h);
    if (!inv) break;
    const step = inv.map((r) => r.reduce((s, v, i) => s + v * g[i], 0));
    let f = 1, nb = b.map((v, i) => v + step[i]);
    while (f > 1e-6 && pass(nb).l < l - 1e-12) { f /= 2; nb = b.map((v, i) => v + f * step[i]); }
    const done = Math.max(...step.map(Math.abs)) < 1e-10;
    b = nb;
    if (done) break;
  }
  const last = pass(b), inv = invert(last.h);
  return { coef: b, se: inv ? inv.map((r, i) => Math.sqrt(Math.max(r[i], 0))) : b.map(() => 0), loglik: last.l, info: info ?? last.h };
}

/** Underage cost per unit (a missed sale): price - cost. Overage cost per unit (an unsold unit): cost - salvage. The critical ratio is cu / (cu + co). Needs salvage < cost < price. */
export const criticalRatio = (price: number, cost: number, salvage: number): number => (price - cost) / (price - cost + (cost - salvage));

/** Standard normal density. */
const pdf = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);

/**
 * Expected profit when ordering q against normal demand: sold = mean - sd * L(z) with the standard normal loss function L(z) = pdf(z) - z (1 - cdf(z)).
 * Profit = price x sold + salvage x (q - sold) - cost x q. Normal demand can dip below 0 in theory; the formula ignores that tail.
 */
export function newsvendorProfit(q: number, mean: number, sd: number, price: number, cost: number, salvage: number): number {
  const z = sd > 0 ? (q - mean) / sd : 0;
  const sold = sd > 0 ? mean - sd * (pdf(z) - z * (1 - normalCdf(z))) : Math.min(q, mean);
  return price * sold + salvage * (q - sold) - cost * q;
}

/** Best order quantity: the demand quantile at the critical ratio, mean + z x sd. */
export function newsvendorBest(mean: number, sd: number, price: number, cost: number, salvage: number) {
  const ratio = criticalRatio(price, cost, salvage), z = normalQuantile(ratio);
  return { ratio, z, q: mean + z * sd };
}
