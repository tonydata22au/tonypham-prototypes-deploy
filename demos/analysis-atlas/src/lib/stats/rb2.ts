import { chi2Sf, normalCdf } from '../distributions';
import { normalQuantile } from './multiple';

/** Two-sided p-value for a z score. */
const twoSided = (z: number) => 2 * normalCdf(-Math.abs(z));

/** Two-proportion z-test. The test uses the pooled share; the interval for the gap uses each group's own share. */
export function twoPropZ(x1: number, n1: number, x2: number, n2: number, level = 0.95) {
  const p1 = x1 / n1, p2 = x2 / n2, diff = p2 - p1, pooled = (x1 + x2) / (n1 + n2);
  const se0 = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
  const se = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2), crit = normalQuantile(1 - (1 - level) / 2);
  const z = se0 > 0 ? diff / se0 : NaN;
  return { p1, p2, diff, z, p: Number.isFinite(z) ? twoSided(z) : NaN, lo: diff - crit * se, hi: diff + crit * se };
}

/** Rows per group to detect a gap `delta` in a number whose spread is `sd`: n = 2 (z_alpha/2 + z_beta)^2 sd^2 / delta^2. */
export function sampleSizeMean(sd: number, delta: number, alpha: number, power: number) {
  const z = normalQuantile(1 - alpha / 2) + normalQuantile(power);
  return (2 * z * z * sd * sd) / (delta * delta);
}

/** Rows per group to tell two rates apart: n = (z_alpha/2 + z_beta)^2 [p1(1-p1) + p2(1-p2)] / (p1 - p2)^2. */
export function sampleSizeProps(p1: number, p2: number, alpha: number, power: number) {
  const z = normalQuantile(1 - alpha / 2) + normalQuantile(power);
  return (z * z * (p1 * (1 - p1) + p2 * (1 - p2))) / ((p1 - p2) * (p1 - p2));
}

/** Wilson score interval and the plain "Wald" interval for x successes out of n. */
export function wilson(x: number, n: number, level = 0.95) {
  const z = normalQuantile(1 - (1 - level) / 2), p = x / n, z2 = z * z, d = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / d, half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / d;
  const w = z * Math.sqrt((p * (1 - p)) / n);
  return { p, lo: centre - half, hi: centre + half, waldLo: p - w, waldHi: p + w };
}

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const variance = (a: number[]) => { const m = mean(a); return a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1); };

/** Cohen's d (pooled spread) and Hedges' g (d times the small-sample factor 1 - 3 / (4 (n1 + n2) - 9)). */
export function effectSize(a: number[], b: number[]) {
  const n1 = a.length, n2 = b.length;
  const sp = Math.sqrt(((n1 - 1) * variance(a) + (n2 - 1) * variance(b)) / (n1 + n2 - 2));
  const d = sp > 0 ? (mean(b) - mean(a)) / sp : NaN;
  return { d, g: d * (1 - 3 / (4 * (n1 + n2) - 9)) };
}

/** Holm step-down adjusted p-values (same order as the input). Reject where adjusted p is below alpha. */
export function holmAdjust(p: number[]) {
  const order = p.map((v, i) => [v, i] as const).sort((x, y) => x[0] - y[0]);
  const out = new Array<number>(p.length);
  let run = 0;
  order.forEach(([v, i], rank) => { run = Math.max(run, Math.min(1, (p.length - rank) * v)); out[i] = run; });
  return out;
}

/** Chi-square goodness-of-fit of observed counts against expected shares (they must sum to 1). */
export function sampleRatio(observed: number[], shares: number[]) {
  const total = observed.reduce((s, v) => s + v, 0);
  const chi2 = observed.reduce((s, o, i) => s + (o - total * shares[i]) ** 2 / (total * shares[i]), 0);
  const df = observed.length - 1;
  return { chi2, df, p: chi2Sf(chi2, df) };
}

/** A count that sits `z` standard errors from n x rate. Lets sliders move a big sample without reshuffling it. */
export const noisyCount = (n: number, rate: number, z: number) =>
  Math.min(n, Math.max(0, Math.round(n * rate + Math.sqrt(n * rate * (1 - rate)) * z)));
