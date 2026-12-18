import { tCdf } from '../distributions';
import { mean, sd } from './summary';

const NO_SPREAD = 1e-12;

/** Inverse of the t distribution (scipy.stats.t.ppf) by bisection on tCdf, for 0.5 < p < 1. */
export function tQuantile(p: number, df: number) {
  let lo = 0, hi = 1e4;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (tCdf(mid, df) < p) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** Grubbs' test, two-sided: G = max |x - mean| / SD against the critical value built from the t quantile at alpha / 2n. Needs 3 values or more and some spread. */
export function grubbs(a: number[], alpha = 0.05) {
  const n = a.length, s = sd(a), m = mean(a);
  if (n < 3 || !(s > NO_SPREAD)) return { G: NaN, crit: NaN, outlier: false, index: -1 };
  const dev = a.map((v) => Math.abs(v - m)), G = Math.max(...dev) / s;
  const t = tQuantile(1 - alpha / (2 * n), n - 2), crit = ((n - 1) / Math.sqrt(n)) * Math.sqrt((t * t) / (n - 2 + t * t));
  return { G, crit, outlier: G > crit, index: dev.indexOf(Math.max(...dev)) };
}

/** Squared Mahalanobis distance of each 2-D row from the centre, using the sample covariance (as np.cov). `cut` is chi-square(2) at 97.5%, which is exactly -2 ln 0.025. All NaN when the two columns are perfectly related or one is constant. */
export function mahalanobis2d(pts: [number, number][]) {
  const n = pts.length, cut = -2 * Math.log(0.025), mx = mean(pts.map((p) => p[0])), my = mean(pts.map((p) => p[1]));
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
  sxx /= n - 1; syy /= n - 1; sxy /= n - 1;
  const det = sxx * syy - sxy * sxy;
  if (n < 3 || !(det > NO_SPREAD * (sxx * syy + 1))) return { d2: pts.map(() => NaN), cut, flagged: NaN };
  const d2 = pts.map(([x, y]) => ((x - mx) ** 2 * syy - 2 * (x - mx) * (y - my) * sxy + (y - my) ** 2 * sxx) / det);
  return { d2, cut, flagged: d2.filter((v) => v > cut).length };
}

/** Drift between a reference column and a current one: the KS distance (largest gap between the two cumulative curves, as ks_2samp's statistic) and the Population Stability Index over 10 equal-width bins cut from the reference (outer bins open-ended, empty bins floored at 0.0001). NaN when the reference has no spread. */
export function driftScores(ref: number[], cur: number[]) {
  const lo = Math.min(...ref), hi = Math.max(...ref), w = (hi - lo) / 10;
  if (!ref.length || !cur.length || !(w > NO_SPREAD)) return { ks: NaN, psi: NaN };
  const all = [...new Set([...ref, ...cur])].sort((x, y) => x - y), cdf = (v: number[], x: number) => v.filter((t) => t <= x).length / v.length;
  const ks = Math.max(...all.map((x) => Math.abs(cdf(ref, x) - cdf(cur, x))));
  const share = (v: number[]) => {
    const c = Array<number>(10).fill(0);
    for (const x of v) c[Math.min(9, Math.max(0, Math.floor((x - lo) / w)))]++;
    return c.map((k) => Math.max(k / v.length, 1e-4));
  };
  const e = share(ref), a = share(cur);
  return { ks, psi: e.reduce((s, ei, i) => s + (a[i] - ei) * Math.log(a[i] / ei), 0) };
}
