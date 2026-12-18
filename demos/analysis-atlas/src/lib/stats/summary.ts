import { normalCdf } from '../distributions';

const NO_SPREAD = 1e-12; // below this a column is constant, so spread-based tools have nothing to measure
const sorted = (a: number[]) => [...a].sort((x, y) => x - y);

/** np.mean */
export const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);

/** np.percentile (linear interpolation), q in 0..1 */
export function quantile(a: number[], q: number) {
  if (!a.length) return NaN;
  const s = sorted(a), pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/** np.median */
export const median = (a: number[]) => quantile(a, 0.5);

/** scipy.stats.mode: the most common value, the smallest one when several tie. */
export function mode(a: number[]) {
  if (!a.length) return NaN;
  const counts = new Map<number, number>();
  for (const v of a) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0][0];
}

/** np.std with ddof (1 = sample, 0 = whole population). */
export function sd(a: number[], ddof = 1) {
  if (a.length <= ddof) return NaN;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - ddof));
}

/** scipy.stats.iqr */
export const iqr = (a: number[]) => quantile(a, 0.75) - quantile(a, 0.25);

/** scipy.stats.median_abs_deviation; `normal` rescales by 1.4826 so it matches the SD of a bell curve. */
export function mad(a: number[], normal = false) {
  if (!a.length) return NaN;
  const m = median(a), raw = median(a.map((v) => Math.abs(v - m)));
  return normal ? raw * 1.482602218505602 : raw;
}

/** scipy.stats.gaussian_kde with Scott's rule: factor = n^(-1/5), bandwidth = factor × sample SD. `mult` widens or narrows it. */
export function kde(a: number[], mult = 1) {
  const s = sd(a), factor = a.length ** -0.2, bw = s * factor * mult, ok = s > NO_SPREAD && a.length > 1 && mult > 0;
  const at = (x: number) => (ok ? a.reduce((t, v) => t + Math.exp(-0.5 * ((x - v) / bw) ** 2), 0) / (a.length * bw * Math.sqrt(2 * Math.PI)) : NaN);
  return { factor, bw: ok ? bw : NaN, at };
}

/** statsmodels.stats.diagnostic.normal_ad: A squared, and a D'Agostino-Stephens p-value from its small-sample adjustment. */
export function andersonDarling(a: number[]) {
  const n = a.length, bad = { a2: NaN, p: NaN }, s = sd(a);
  if (n < 8 || !(s > NO_SPREAD)) return bad;
  const m = mean(a), z = sorted(a).map((v) => normalCdf((v - m) / s));
  const lg = (v: number) => Math.log(Math.min(1 - 1e-16, Math.max(1e-16, v))); // keep extreme values finite
  let sum = 0;
  for (let i = 0; i < n; i++) sum += (2 * i + 1) * (lg(z[i]) + lg(1 - z[n - 1 - i]));
  const a2 = -n - sum / n, adj = a2 * (1 + 0.75 / n + 2.25 / (n * n));
  const p = adj >= 0.6 ? Math.exp(1.2937 - 5.709 * adj + 0.0186 * adj * adj)
    : adj >= 0.34 ? Math.exp(0.9177 - 4.279 * adj - 1.38 * adj * adj)
    : adj > 0.2 ? 1 - Math.exp(-8.318 + 42.796 * adj - 59.938 * adj * adj)
    : 1 - Math.exp(-13.436 + 101.14 * adj - 223.73 * adj * adj);
  return { a2, p: Math.min(1, Math.max(0, p)) };
}

/** The z where the normal CDF reaches p, found by bisection (accurate to about 1e-14). */
function probit(p: number) {
  let lo = -12, hi = 12;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (normalCdf(mid) < p) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** scipy.stats.probplot(dist='norm'): sorted values against normal quantiles at Filliben's plotting positions, with the fitted line and r. */
export function qqPlot(a: number[]) {
  const n = a.length, sample = sorted(a);
  const bad = { theory: [] as number[], sample, slope: NaN, intercept: NaN, r: NaN };
  if (n < 3) return bad;
  const last = 0.5 ** (1 / n);
  const theory = sample.map((_, i) => probit(i === 0 ? 1 - last : i === n - 1 ? last : (i + 0.6825) / (n + 0.365)));
  const sx = sd(theory), sy = sd(sample);
  if (!(sy > NO_SPREAD)) return { ...bad, theory };
  const mx = mean(theory), my = mean(sample);
  const r = theory.reduce((t, v, i) => t + (v - mx) * (sample[i] - my), 0) / ((n - 1) * sx * sy);
  const slope = (r * sy) / sx;
  return { theory, sample, slope, intercept: my - slope * mx, r };
}

/** Central moments m2, m3, m4 (divide by n), the base of skewness and kurtosis. NaN when there are under 3 values or no spread. */
function moments(a: number[]) {
  const n = a.length, m = mean(a);
  if (n < 3) return null;
  const c = (k: number) => a.reduce((s, v) => s + (v - m) ** k, 0) / n, m2 = c(2);
  return Math.sqrt(m2) > NO_SPREAD ? { n, m2, m3: c(3), m4: c(4) } : null;
}

/** scipy.stats.skew; `bias = false` applies the small-sample correction (needs 3 values or more). */
export function skewness(a: number[], bias = true) {
  const t = moments(a);
  if (!t) return NaN;
  const g1 = t.m3 / t.m2 ** 1.5;
  return bias ? g1 : (g1 * Math.sqrt(t.n * (t.n - 1))) / (t.n - 2);
}

/** scipy.stats.kurtosis (Fisher: a bell curve is 0); `bias = false` applies the small-sample correction (needs 4 values or more). */
export function kurtosis(a: number[], bias = true) {
  const t = moments(a);
  if (!t || (!bias && t.n < 4)) return NaN;
  const g2 = t.m4 / t.m2 ** 2;
  return bias ? g2 - 3 : ((t.n * t.n - 1) * g2 - 3 * (t.n - 1) ** 2) / ((t.n - 2) * (t.n - 3));
}

/** scipy.stats.zscore (ddof = 0): each value's distance from the mean in SDs. All NaN when the column has no spread. */
export function zScores(a: number[]) {
  const s = sd(a, 0), m = mean(a);
  return a.map((v) => (s > NO_SPREAD ? (v - m) / s : NaN));
}

/** Iglewicz-Hoaglin modified Z: 0.6745 (x - median) / MAD. All NaN when the MAD is 0, because it cannot be divided by. */
export function modifiedZ(a: number[]) {
  const m = median(a), d = mad(a);
  return a.map((v) => (d > NO_SPREAD ? (0.6745 * (v - m)) / d : NaN));
}

/** Tukey's fences: Q1 - k × IQR and Q3 + k × IQR (quartiles as np.percentile), and the values outside them. */
export function tukeyFences(a: number[], k = 1.5) {
  const q1 = quantile(a, 0.25), q3 = quantile(a, 0.75), lo = q1 - k * (q3 - q1), hi = q3 + k * (q3 - q1);
  return { q1, q3, lo, hi, flagged: a.filter((v) => v < lo || v > hi) };
}

/** Pareto / ABC: sort biggest first, then the running share of the total. `nA` / `nB` are how many items it takes to reach the A and B cut-offs; `topShare` is what the top 20% of items carry. */
export function paretoShares(a: number[], cutA = 0.8, cutB = 0.95) {
  const total = a.reduce((s, v) => s + v, 0), n = a.length;
  if (!n || !(total > 0)) return { cum: [] as number[], topShare: NaN, nA: NaN, nB: NaN };
  let run = 0;
  const cum = sorted(a).reverse().map((v) => (run += v) / total);
  const reach = (cut: number) => cum.findIndex((v) => v >= cut) + 1;
  return { cum, topShare: cum[Math.ceil(0.2 * n) - 1], nA: reach(cutA), nB: reach(cutB) };
}
