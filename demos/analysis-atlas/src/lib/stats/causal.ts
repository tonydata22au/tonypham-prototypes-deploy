import { tCdf } from '../distributions';
import { ols } from './ols';

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

/** OLS that returns null instead of throwing (empty cell, singular design, no spare degrees of freedom). */
function fit(X: number[][], y: number[], names: string[]) {
  if (y.length <= names.length) return null;
  try { return ols(X, y, names); } catch { return null; }
}

/** Difference-in-Differences: OLS y ~ treat + post + treat:post, the interaction is the effect (statsmodels OLS, non-robust SE). */
export function did(y: number[], treat: number[], post: number[]) {
  const cell = (t: number, p: number) => mean(y.filter((_, i) => treat[i] === t && post[i] === p));
  const r = fit(y.map((_, i) => [1, treat[i], post[i], treat[i] * post[i]]), y, ['const', 'treat', 'post', 'did']);
  const nan = { effect: NaN, se: NaN, p: NaN, treatBefore: NaN, treatAfter: NaN, controlBefore: NaN, controlAfter: NaN };
  if (!r || !Number.isFinite(r.coef.did)) return nan;
  return { effect: r.coef.did, se: r.se.did, p: r.p.did, treatBefore: cell(1, 0), treatAfter: cell(1, 1), controlBefore: cell(0, 0), controlAfter: cell(0, 1) };
}

/** Interrupted Time Series: OLS y ~ t + post + t_since; `post` is the level change and `t_since` the slope change at index breakAt. */
export function its(y: number[], breakAt: number) {
  const t = y.map((_, i) => i);
  const r = fit(t.map((i) => [1, i, i >= breakAt ? 1 : 0, i >= breakAt ? i - breakAt : 0]), y, ['const', 't', 'level', 'slope']);
  if (!r || !Number.isFinite(r.coef.level)) return { level: NaN, levelP: NaN, levelT: NaN, levelSe: NaN, slope: NaN, slopeP: NaN, trend: NaN, intercept: NaN };
  return { level: r.coef.level, levelP: r.p.level, levelT: r.t.level, levelSe: r.se.level, slope: r.coef.slope, slopeP: r.p.slope, trend: r.coef.t, intercept: r.coef.const };
}

/** Regression discontinuity, local linear with a uniform kernel: OLS y ~ x + above + above:x on the points within `bandwidth` of the cutoff. */
export function rdd(x: number[], y: number[], cutoff: number, bandwidth: number) {
  const idx = x.map((v, i) => i).filter((i) => Math.abs(x[i] - cutoff) <= bandwidth);
  const side = idx.filter((i) => x[i] >= cutoff).length;
  const nan = { jump: NaN, se: NaN, p: NaN, n: idx.length, left: [] as number[][], right: [] as number[][] };
  if (side < 2 || idx.length - side < 2) return nan; // each side needs two points to draw a line
  const r = fit(idx.map((i) => { const c = x[i] - cutoff, a = c >= 0 ? 1 : 0; return [1, c, a, a * c]; }), idx.map((i) => y[i]), ['const', 'x', 'jump', 'slope']);
  if (!r) return nan;
  const line = (above: number, lo: number, hi: number) => [lo, hi].map((c) => [c + cutoff, r.coef.const + r.coef.x * c + above * (r.coef.jump + r.coef.slope * c)]);
  return { jump: r.coef.jump, se: r.se.jump, p: r.p.jump, n: idx.length, left: line(0, -bandwidth, 0), right: line(1, 0, bandwidth) };
}

/** Instrumental variables with one instrument (2SLS): effect = cov(z,y)/cov(z,x); SE from the residuals y - a - effect*x (statsmodels IV2SLS). */
export function iv(y: number[], x: number[], z: number[]) {
  const n = y.length, mx = mean(x), my = mean(y), mz = mean(z);
  const szx = z.reduce((s, v, i) => s + (v - mz) * (x[i] - mx), 0), szy = z.reduce((s, v, i) => s + (v - mz) * (y[i] - my), 0);
  const szz = z.reduce((s, v) => s + (v - mz) ** 2, 0);
  const bad = { effect: NaN, se: NaN, p: NaN, firstStageF: NaN, naive: NaN };
  if (n < 4 || szz < 1e-12 || Math.abs(szx) < 1e-12) return bad; // the instrument must move x
  const effect = szy / szx, a = my - effect * mx;
  const sigma2 = y.reduce((s, v, i) => s + (v - a - effect * x[i]) ** 2, 0) / (n - 2);
  const se = Math.sqrt((sigma2 * szz) / szx ** 2);
  const first = fit(z.map((v) => [1, v]), x, ['const', 'z']); // first stage: F = t^2 for one instrument
  const sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0), sxy = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0);
  const p = Number.isFinite(se) && se > 0 ? 2 * (1 - tCdf(Math.abs(effect / se), n - 2)) : NaN;
  return { effect, se, p, firstStageF: first ? first.t.z ** 2 : NaN, naive: sxx > 1e-12 ? sxy / sxx : NaN };
}

/** E-value (VanderWeele & Ding 2017): the risk-ratio strength a hidden factor needs with both treatment and outcome to explain the result away. NaN unless the ratio is positive. */
export function eValue(rr: number, lo?: number, hi?: number) {
  const f = (r: number) => { const q = Math.max(r, 1 / r); return q + Math.sqrt(q * (q - 1)); };
  if (!(rr > 0)) return { e: NaN, eCi: NaN };
  const covers = lo !== undefined && hi !== undefined && lo <= 1 && 1 <= hi;
  const lim = lo === undefined || hi === undefined ? NaN : rr >= 1 ? lo : hi;
  return { e: f(rr), eCi: covers ? 1 : lim > 0 ? f(lim) : NaN };
}
