import { fSf } from '../distributions';
import { qrSolve } from './linalg';
/** Trailing moving average: out[i] is the mean of the last `w` values up to i. NaN until the window fills (pandas rolling(w).mean()). */
export function movingAverage(y: number[], w: number): number[] {
  let sum = 0;
  return y.map((v, i) => {
    sum += v;
    if (i >= w) sum -= y[i - w];
    return i >= w - 1 ? sum / w : NaN;
  });
}

/**
 * Additive Holt-Winters with fixed smoothing weights (alpha = level, beta = trend, gamma = season; the beta* form that statsmodels uses).
 * Start values come from the first two seasons, so it needs at least 2m points. `fitted[i]` is the one-step-ahead guess for y[i];
 * `forecast` has `h` steps beyond the end. Everything is NaN when there is too little history.
 */
export function holtWinters(y: number[], m: number, alpha: number, beta: number, gamma: number, h: number) {
  const nan = (k: number) => Array<number>(k).fill(NaN);
  if (m < 2 || y.length < 2 * m) return { fitted: nan(y.length), forecast: nan(h) };
  const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  let level = avg(y.slice(0, m)), trend = (avg(y.slice(m, 2 * m)) - level) / m;
  const season = y.slice(0, m).map((v) => v - level), fitted: number[] = [];
  for (let t = 0; t < y.length; t++) {
    const s = season[t % m];
    fitted.push(level + trend + s);
    const prev = level + trend;
    level = alpha * (y[t] - s) + (1 - alpha) * prev;
    trend = beta * (level - (prev - trend)) + (1 - beta) * trend;
    season[t % m] = gamma * (y[t] - prev) + (1 - gamma) * s;
  }
  const forecast = Array.from({ length: h }, (_, k) => level + (k + 1) * trend + season[(y.length + k) % m]);
  return { fitted, forecast };
}

/**
 * Kalman filter for a hidden level that drifts (variance q per step) and is read with noise (variance r).
 * Starts from "know nothing" (level 0, variance 1e6, the approximate-diffuse start statsmodels uses). Returns the filtered level at each step.
 */
export function kalmanLocalLevel(y: number[], q: number, r: number): number[] {
  let x = 0, p = 1e6;
  return y.map((v) => {
    const pp = p + q, k = pp / (pp + r);
    x += k * (v - x);
    p = (1 - k) * pp;
    return x;
  });
}

/** Granger test that x helps predict y: F test of `lag` lags of x added to a regression of y on its own `lag` lags (statsmodels ssr_ftest). */
export function grangerF(y: number[], x: number[], lag: number): { f: number; p: number } {
  const bad = { f: NaN, p: NaN }, n = y.length - lag, k = Math.round(lag);
  if (!(k >= 1) || x.length !== y.length || n <= 2 * k + 1) return bad;
  const own = (t: number) => Array.from({ length: k }, (_, j) => y[t - 1 - j]);
  const rows = Array.from({ length: n }, (_, i) => i + k);
  const target = rows.map((t) => y[t]);
  const rss = (X: number[][]) => qrSolve(X, target).rss;
  const small = rss(rows.map((t) => [1, ...own(t)]));
  const full = rss(rows.map((t) => [1, ...own(t), ...Array.from({ length: k }, (_, j) => x[t - 1 - j])]));
  if (!Number.isFinite(small) || !(full > 1e-12)) return bad;
  const df = n - 2 * k - 1, f = ((small - full) / k / full) * df;
  return { f, p: fSf(f, k, df) };
}

/** Slope of y on x with one intercept per group (fixed effects, by demeaning inside each group) and with one shared intercept (pooled). */
export function panelSlopes(x: number[], y: number[], id: number[]): { fixed: number; pooled: number } {
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  const slope = (a: number[], b: number[]) => {
    const ma = mean(a), mb = mean(b);
    const sxx = a.reduce((s, v) => s + (v - ma) ** 2, 0);
    return sxx > 1e-12 ? a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0) / sxx : NaN;
  };
  const dx = x.slice(), dy = y.slice();
  for (const g of new Set(id)) {
    const at = id.flatMap((v, i) => (v === g ? [i] : [])), mx = mean(at.map((i) => x[i])), my = mean(at.map((i) => y[i]));
    at.forEach((i) => { dx[i] = x[i] - mx; dy[i] = y[i] - my; });
  }
  return { fixed: slope(dx, dy), pooled: slope(x, y) };
}
