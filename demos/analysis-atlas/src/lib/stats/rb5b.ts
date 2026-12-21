/** rb5b: Croston, Croston-SBA and the Theta method. Pure functions, no randomness. */

export interface CrostonFit { size: number; interval: number; classic: number; sba: number; demands: number; factor: number }

/** Smooth the demand size and the gap between sales separately, then divide. A series with no sale gives 0. */
export function croston(y: number[], alpha: number): CrostonFit {
  const factor = 1 - alpha / 2;
  const idx: number[] = [];
  y.forEach((v, i) => { if (v > 0) idx.push(i); });
  if (!idx.length) return { size: 0, interval: y.length, classic: 0, sba: 0, demands: 0, factor };
  let z = y[idx[0]], p = idx[0] + 1, last = idx[0];
  for (const i of idx.slice(1)) {
    z = alpha * y[i] + (1 - alpha) * z;
    p = alpha * (i - last) + (1 - alpha) * p;
    last = i;
  }
  const classic = z / p;
  return { size: z, interval: p, classic, sba: factor * classic, demands: idx.length, factor };
}

/** The classic and SBA forecast made after each period (0 until the first sale). Same maths as croston(), one pass. */
export function crostonPath(y: number[], alpha: number): { classic: number[]; sba: number[] } {
  const factor = 1 - alpha / 2, classic: number[] = [], sba: number[] = [];
  let z = 0, p = 0, last = -1, seen = false;
  y.forEach((v, i) => {
    if (v > 0) {
      if (!seen) { z = v; p = i + 1; seen = true; }
      else { z = alpha * v + (1 - alpha) * z; p = alpha * (i - last) + (1 - alpha) * p; }
      last = i;
    }
    const f = seen ? z / p : 0;
    classic.push(f); sba.push(factor * f);
  });
  return { classic, sba };
}

/** Last level of simple exponential smoothing, started at the first value. */
export function sesLevel(y: number[], alpha: number): number {
  return y.slice(1).reduce((l, v) => alpha * v + (1 - alpha) * l, y[0]);
}

/** Least-squares slope of y against 0, 1, ..., T-1. */
export function trendSlope(y: number[]): number {
  const n = y.length, mx = (n - 1) / 2, my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0;
  y.forEach((v, i) => { sxy += (i - mx) * (v - my); sxx += (i - mx) ** 2; });
  return sxx > 0 ? sxy / sxx : 0;
}

/** Theta forecast as statsmodels ThetaModel computes it with theta = 2 and no seasonal step:
 *  SES forecast + (theta - 1) / theta x slope x drift(h), with drift(h) = h - 1 + 1/alpha - (1 - alpha)^T / alpha. */
export function theta(y: number[], alpha: number, h: number, th = 2) {
  const T = y.length, level = sesLevel(y, alpha), slope = trendSlope(y), w = (th - 1) / th;
  const drift = (k: number) => k - 1 + 1 / alpha - (1 - alpha) ** T / alpha;
  return { level, slope, weight: w, drift: drift(1), forecast: Array.from({ length: h }, (_, k) => level + w * slope * drift(k + 1)) };
}
