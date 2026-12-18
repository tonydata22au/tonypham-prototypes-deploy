import { chi2Sf, logGamma, normalCdf, tCdf } from '../distributions';

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
const mean = (a: number[]) => sum(a) / a.length;
const variance = (a: number[]) => { const m = mean(a); return sum(a.map((v) => (v - m) ** 2)) / (a.length - 1); };
const NO_SPREAD = 1e-12; // below this a statistic divides by (almost) zero, so there is nothing to measure
const okP = (p: number[]) => p.every((v) => v >= 0 && v <= 1);
const logBeta = (a: number, b: number) => logGamma(a) + logGamma(b) - logGamma(a + b);

/** The z with normalCdf(z) = p: Acklam's rational start (about 1e-9 off), then one Halley step against normalCdf. */
export function normalQuantile(p: number): number {
  if (!(p > 0 && p < 1)) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  let x: number;
  if (p < 0.02425 || p > 1 - 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p < 0.5 ? p : 1 - p));
    x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    if (p > 0.5) x = -x;
  } else {
    const q = p - 0.5, r = q * q;
    x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  const u = (normalCdf(x) - p) * Math.sqrt(2 * Math.PI) * Math.exp((x * x) / 2);
  return x - u / (1 + (x * u) / 2);
}

/** statsmodels multipletests(method='bonferroni'): each p-value times the number of tests, capped at 1. */
export function bonferroni(p: number[], alpha: number) {
  const adjusted = p.map((v) => Math.min(1, v * p.length));
  return { adjusted, reject: adjusted.map((v) => v <= alpha), rejected: adjusted.filter((v) => v <= alpha).length };
}

/** statsmodels multipletests(method='fdr_bh'): adjusted p = running minimum of p(i) · m / i from the largest p down. */
export function benjaminiHochberg(p: number[], alpha: number) {
  const m = p.length, order = p.map((_, i) => i).sort((a, b) => p[a] - p[b]), adjusted = new Array<number>(m);
  let low = 1;
  for (let r = m - 1; r >= 0; r--) { low = Math.min(low, (p[order[r]] * m) / (r + 1)); adjusted[order[r]] = low; }
  return { adjusted, reject: adjusted.map((v) => v <= alpha), rejected: adjusted.filter((v) => v <= alpha).length };
}

/** scipy.stats.combine_pvalues(method='fisher'): −2 Σ ln p follows a chi-square with 2k degrees of freedom. */
export function fisherCombined(p: number[]) {
  if (!p.length || !okP(p)) return { stat: NaN, df: NaN, p: NaN };
  const stat = -2 * sum(p.map(Math.log));
  return { stat, df: 2 * p.length, p: stat === Infinity ? 0 : chi2Sf(stat, 2 * p.length) };
}

/** scipy.stats.combine_pvalues(method='stouffer', weights=w): Σ w_i z_i / √(Σ w_i²), where z_i is the z-score of p_i (one-sided). Equal weights by default. */
export function stouffer(p: number[], weights: number[] = p.map(() => 1)) {
  if (!p.length || !okP(p) || weights.length !== p.length || !weights.every((w) => w > 0)) return { z: NaN, p: NaN };
  const z = -sum(p.map((v, i) => weights[i] * normalQuantile(v))) / Math.sqrt(sum(weights.map((w) => w * w)));
  return { z, p: normalCdf(-z) };
}

/** Evan Miller's closed form for P(B beats A) with uniform Beta(1, 1) priors. Counts are whole numbers with 0 ≤ successes ≤ n. */
export function bayesAB(sA: number, nA: number, sB: number, nB: number) {
  const whole = (s: number, n: number) => Number.isInteger(s) && Number.isInteger(n) && n >= 1 && s >= 0 && s <= n;
  if (!whole(sA, nA) || !whole(sB, nB)) return { probB: NaN, meanA: NaN, meanB: NaN, aA: NaN, bA: NaN, aB: NaN, bB: NaN };
  const aA = 1 + sA, bA = 1 + nA - sA, aB = 1 + sB, bB = 1 + nB - sB;
  let probB = 0;
  for (let i = 0; i < aB; i++) probB += Math.exp(logBeta(aA + i, bA + bB) - Math.log(bB + i) - logBeta(1 + i, bB) - logBeta(aA, bA));
  return { probB: Math.min(1, probB), meanA: aA / (aA + bA), meanB: aB / (aB + bB), aA, bA, aB, bB };
}

/** Wald's SPRT for yes/no data (xs of 0 or 1): H0 rate p0 against H1 rate p1. `path[i]` is the log-likelihood ratio after i + 1 people. */
export function sprt(xs: number[], p0: number, p1: number, alpha: number, beta: number) {
  const open = (v: number) => v > 0 && v < 1;
  if (![p0, p1, alpha, beta].every(open) || p0 === p1 || alpha + beta >= 1) return { path: [] as number[], upper: NaN, lower: NaN, stopAt: 0, decision: 'continue' as const, llr: NaN };
  const upper = Math.log((1 - beta) / alpha), lower = Math.log(beta / (1 - alpha));
  const yes = Math.log(p1 / p0), no = Math.log((1 - p1) / (1 - p0));
  let acc = 0;
  const path = xs.map((x) => (acc += x ? yes : no));
  const hit = path.findIndex((v) => v >= upper || v <= lower);
  return { path, upper, lower, stopAt: hit + 1, decision: hit < 0 ? ('continue' as const) : path[hit] >= upper ? ('accept-h1' as const) : ('accept-h0' as const), llr: path.length ? path[path.length - 1] : 0 };
}

/** CUPED (Deng et al. 2013): Y − θ(X − mean X) with θ = cov(X, Y) / var(X) from both groups together, then Welch's t on the adjusted values. */
export function cuped(yC: number[], xC: number[], yT: number[], xT: number[]) {
  const bad = { theta: NaN, diff: NaN, se: NaN, t: NaN, p: NaN, naiveDiff: NaN, naiveSe: NaN, naiveT: NaN, naiveP: NaN, varReduction: NaN };
  if (yC.length !== xC.length || yT.length !== xT.length || yC.length < 2 || yT.length < 2) return bad;
  const x = [...xC, ...xT], y = [...yC, ...yT], mx = mean(x), my = mean(y), vx = variance(x);
  if (!(vx > NO_SPREAD)) return bad;
  const cov = sum(x.map((v, i) => (v - mx) * (y[i] - my))) / (x.length - 1), theta = cov / vx;
  const rho2 = vx * variance(y) > NO_SPREAD ? cov ** 2 / (vx * variance(y)) : 0;
  const welch = (t: number[], c: number[]) => {
    const vt = variance(t) / t.length, vc = variance(c) / c.length, se = Math.sqrt(vt + vc), diff = mean(t) - mean(c);
    if (!(se > NO_SPREAD)) return { diff, se, t: NaN, p: NaN };
    const df = (vt + vc) ** 2 / (vt ** 2 / (t.length - 1) + vc ** 2 / (c.length - 1)), tt = diff / se;
    return { diff, se, t: tt, p: 2 * (1 - tCdf(Math.abs(tt), df)) };
  };
  const adj = (yy: number[], xx: number[]) => yy.map((v, i) => v - theta * (xx[i] - mx));
  const a = welch(adj(yT, xT), adj(yC, xC)), n = welch(yT, yC);
  return { theta, diff: a.diff, se: a.se, t: a.t, p: a.p, naiveDiff: n.diff, naiveSe: n.se, naiveT: n.t, naiveP: n.p, varReduction: rho2 };
}

/** statsmodels combine_effects(method_re='dl'): DerSimonian-Laird, with the between-study variance cut at zero. */
export function randomEffects(effects: number[], variances: number[]) {
  const k = effects.length, bad = { effect: NaN, se: NaN, p: NaN, lo: NaN, hi: NaN, tau2: NaN, q: NaN, i2: NaN, fixed: NaN, weights: [] as number[] };
  if (k < 2 || variances.length !== k || !variances.every((v) => v > 0 && Number.isFinite(v)) || !effects.every(Number.isFinite)) return bad;
  const w = variances.map((v) => 1 / v), sw = sum(w), fixed = sum(w.map((v, i) => v * effects[i])) / sw;
  const q = sum(w.map((v, i) => v * (effects[i] - fixed) ** 2)), c = sw - sum(w.map((v) => v * v)) / sw;
  const tau2 = Math.max(0, (q - (k - 1)) / c), wr = variances.map((v) => 1 / (v + tau2)), swr = sum(wr);
  const effect = sum(wr.map((v, i) => v * effects[i])) / swr, se = Math.sqrt(1 / swr);
  return { effect, se, p: 2 * normalCdf(-Math.abs(effect / se)), lo: effect - 1.959963984540054 * se, hi: effect + 1.959963984540054 * se, tau2, q, i2: q > 0 ? Math.max(0, (q - (k - 1)) / q) : 0, fixed, weights: wr.map((v) => v / swr) };
}

/** Always-valid p-value from a normal mixture SPRT (Johari et al.). `xs` are observed differences with known variance σ²; the mixing spread is τ². */
export function alwaysValid(xs: number[], sigma2: number, tau2: number) {
  if (!(sigma2 > 0 && tau2 > 0)) return { lambda: xs.map(() => NaN), p: xs.map(() => NaN) };
  let acc = 0, low = 1;
  const lambda: number[] = [], p: number[] = [];
  xs.forEach((x, i) => {
    acc += x;
    const n = i + 1, xbar = acc / n, logL = 0.5 * Math.log(sigma2 / (sigma2 + n * tau2)) + (n * n * tau2 * xbar * xbar) / (2 * sigma2 * (sigma2 + n * tau2));
    lambda.push(Math.exp(logL));
    low = Math.min(low, Math.exp(-logL)); // the p-value never goes back up
    p.push(low);
  });
  return { lambda, p };
}

/** Delta method for mean(x) / mean(y) over users (Deng et al. 2018): variance g'Σg / n, with g = (1/ȳ, −x̄/ȳ²). `naiveSe` ignores that ȳ varies. */
export function deltaRatio(x: number[], y: number[]) {
  const n = x.length, bad = { ratio: NaN, se: NaN, naiveSe: NaN };
  if (n < 2 || y.length !== n) return bad;
  const mx = mean(x), my = mean(y);
  if (!(Math.abs(my) > NO_SPREAD)) return bad;
  const vx = variance(x), vy = variance(y), cxy = sum(x.map((v, i) => (v - mx) * (y[i] - my))) / (n - 1);
  const v = (vx / my ** 2 - (2 * mx * cxy) / my ** 3 + (mx ** 2 * vy) / my ** 4) / n;
  return { ratio: mx / my, se: Math.sqrt(Math.max(0, v)), naiveSe: Math.sqrt(vx / n) / Math.abs(my) };
}
