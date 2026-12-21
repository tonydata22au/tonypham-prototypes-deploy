import { grangerF, holtWinters, kalmanLocalLevel, movingAverage, panelSlopes } from '../../lib/stats/timeseries';
import type { ChartData, Outputs, Params, Rng, SliderSpec, VerdictRule } from '../types';

export { tex } from '../q06/sim';

const POOL = 120, HOLD = 6, M = 12;
const draw = (n: number, f: () => number) => Array.from({ length: n }, f);
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const rmse = (a: number[], b: number[]) => Math.sqrt(mean(a.map((v, i) => (v - b[i]) ** 2)));
const pts = (y: number[], from = 0): [number, number][] => y.map((v, i) => [from + i, v]);
/** 100 × (1 − new miss / old miss), or NaN when the old miss is zero (nothing to improve on). */
const cutOf = (now: number, before: number) => (Number.isFinite(now) && Number.isFinite(before) && before > 1e-9 ? 100 * (1 - now / before) : NaN);

/* ---------- sliders ---------- */

export const monthsSlider = (min = 36, max = 120, def = 60): SliderSpec => ({ key: 'n', label: 'Months of history', min, max, step: 6, default: def,
  meaning: 'How many months of past data you have.', fromData: 'Count the monthly rows in your table, after removing duplicate months.' });
export const trendSlider = (def = 1): SliderSpec => ({ key: 'trend', label: 'Steady rise per month', min: -1, max: 3, step: 0.25, default: def,
  meaning: 'How much the series climbs each month, on average.', fromData: 'Subtract the first month value from the last, then divide by the months between.' });
export const seasonSlider = (def = 12): SliderSpec => ({ key: 'season', label: 'Size of the yearly swing', min: 0, max: 30, step: 1, default: def,
  meaning: 'How far a typical month sits above or below normal because of the season.', fromData: 'Average the value column for each calendar month, then halve the gap between the highest and lowest averages.' });
export const noiseSlider = (def = 3): SliderSpec => ({ key: 'noise', label: 'How much values bounce at random', min: 0, max: 10, step: 0.5, default: def,
  meaning: 'How much each month wobbles at random after trend and season are removed.', fromData: 'Subtract a 12-month average from the value column and take the typical size of what is left.' });
export const common = (): SliderSpec[] => [monthsSlider(), trendSlider(), seasonSlider(), noiseSlider()];

/* ---------- verdict rules ---------- */

/** On a "% of the plain forecast's miss that was removed" metric. */
export const liftRules = (better: string, worse: string, same: string, metric = 'lift', cut = 15): VerdictRule[] => [
  { when: `the miss is more than ${cut}% smaller than the plain forecast's`, metric, op: 'gt', value: cut, means: better },
  { when: `the miss is more than ${cut}% bigger than the plain forecast's`, metric, op: 'lt', value: -cut, means: worse },
  { when: `the miss is within ${cut}% of the plain forecast's`, metric, op: 'abs-lt', value: cut, means: same },
];

/* ---------- a simulated monthly series with planted structure ---------- */

/** 100 + trend·t + season·sin(2πt/12) + noise·z. The noise draws are fixed up front, so a slider never reshuffles the points. */
export function planted(p: Params, rng: Rng, extra: (t: number) => number = () => 0) {
  const z = draw(POOL, () => rng.normal()), n = Math.round(p.n);
  const truth = Array.from({ length: n }, (_, t) => 100 + p.trend * t + p.season * Math.sin((2 * Math.PI * t) / M) + extra(t));
  return { truth, y: truth.map((v, i) => v + p.noise * z[i]) };
}

/* ---------- real sandboxes ---------- */

/** Smooth a series made of a drift, a slow cycle and noise, then measure how far each version sits from the planted signal. */
export function maRun(p: Params, rng: Rng): Outputs {
  const z = draw(POOL, () => rng.normal()), n = Math.round(p.n), w = Math.round(p.window);
  const truth = Array.from({ length: n }, (_, t) => 50 + p.trend * t + p.cycle * Math.sin((2 * Math.PI * t) / 24));
  const y = truth.map((v, i) => v + p.noise * z[i]), sm = movingAverage(y, w);
  const ok = sm.map((v, i) => (Number.isFinite(v) ? i : -1)).filter((i) => i >= 0);
  const pick = (a: number[]) => ok.map((i) => a[i]);
  const raw = ok.length >= 3 ? rmse(pick(y), pick(truth)) : NaN, smooth = ok.length >= 3 ? rmse(pick(sm), pick(truth)) : NaN;
  const chart: ChartData = { type: 'line', series: [
    { label: 'Raw numbers', points: pts(y) },
    { label: `${w}-period moving average`, points: ok.map((i) => [i, sm[i]] as [number, number]) },
    { label: 'True signal', points: pts(truth) },
  ] };
  return { values: { cut: cutOf(smooth, raw), rawMiss: raw, smoothMiss: smooth, lag: (w - 1) / 2 }, chart };
}

/** Additive Holt-Winters fitted on all but the last 6 months, against carrying the last value forward. */
export function hwRun(p: Params, rng: Rng): Outputs {
  const { y } = planted({ ...p, n: 48 }, rng), fit = y.slice(0, 48 - HOLD), actual = y.slice(48 - HOLD);
  const hw = holtWinters(fit, M, p.alpha, 0.1, p.gamma, HOLD), last = fit[fit.length - 1];
  const mae = (f: number[]) => mean(actual.map((v, i) => Math.abs(v - f[i])));
  const naive = mae(actual.map(() => last)), mine = mae(hw.forecast);
  const chart: ChartData = { type: 'line', marker: 48 - HOLD, series: [
    { label: 'Actual', points: pts(y) },
    { label: 'Holt-Winters forecast', points: pts(hw.forecast, 48 - HOLD) },
    { label: 'Last value carried forward', points: [[47 - HOLD, last], [47, last]] },
  ] };
  return { values: { lift: cutOf(mine, naive), naiveMiss: naive, hwMiss: mine }, chart };
}

/** Hidden level that drifts, read with noise. The filter is told how noisy the readings are, times `trust`. */
export function kalmanRun(p: Params, rng: Rng): Outputs {
  const z1 = draw(POOL, () => rng.normal()), z2 = draw(POOL, () => rng.normal()), n = Math.round(p.n);
  const level: number[] = []; let x = 50;
  for (let t = 0; t < n; t++) { x += p.drift * z1[t]; level.push(x); }
  const y = level.map((v, i) => v + p.noise * z2[i]);
  const kf = kalmanLocalLevel(y, p.drift ** 2, (p.noise * p.trust) ** 2);
  const raw = rmse(y, level), est = rmse(kf, level);
  const chart: ChartData = { type: 'line', series: [
    { label: 'Readings', points: pts(y) }, { label: 'True level', points: pts(level) }, { label: 'Kalman estimate', points: pts(kf) },
  ] };
  return { values: { cut: cutOf(est, raw), rawMiss: raw, kfMiss: est }, chart };
}

/** Two series: x wanders on its own, y follows its own past plus `link` times yesterday's x. Does the Granger F test see the link? */
export function grangerRun(p: Params, rng: Rng): Outputs {
  const zx = draw(300, () => rng.normal()), zy = draw(300, () => rng.normal()), n = Math.round(p.n);
  const x: number[] = [0], y: number[] = [0];
  for (let t = 1; t < n; t++) { x.push(0.6 * x[t - 1] + zx[t]); y.push(p.memory * y[t - 1] + p.link * x[t - 1] + p.noise * zy[t]); }
  const g = grangerF(y, x, Math.round(p.lag));
  const chart: ChartData = { type: 'line', series: [{ label: 'x (the possible leader)', points: pts(x) }, { label: 'y (the series to predict)', points: pts(y) }] };
  return { values: { p: g.p, f: g.f, link: p.link }, chart };
}

/** Groups with their own baselines, where a higher baseline also means a higher x. Compare one shared line with one line per group. */
export function panelRun(p: Params, rng: Rng): Outputs {
  const E = Math.round(p.groups), T = Math.round(p.periods), a = draw(40, () => rng.normal(0, 3));
  const ex = draw(40 * 20, () => rng.normal()), ey = draw(40 * 20, () => rng.normal());
  const id: number[] = [], x: number[] = [], y: number[] = [];
  for (let g = 0; g < E; g++) for (let t = 0; t < T; t++) {
    const i = g * 20 + t, xv = p.tie * a[g] + ex[i];
    id.push(g); x.push(xv); y.push(p.effect * xv + a[g] + p.noise * ey[i]);
  }
  const r = panelSlopes(x, y, id), shared = Math.abs(r.pooled - p.effect), own = Math.abs(r.fixed - p.effect);
  const chart: ChartData = { type: 'bars', bars: [
    { label: 'True effect', value: p.effect }, { label: 'One shared line', value: r.pooled }, { label: 'One line per group', value: r.fixed },
  ].filter((b) => Number.isFinite(b.value)) };
  return { values: { cut: cutOf(own, shared), pooled: r.pooled, fixed: r.fixed, truth: p.effect }, chart };
}

/* ---------- illustrative sandboxes ---------- */

/**
 * The plain forecast (last value carried forward) and its miss on the final 6 months are exact. How much of that miss the method removes
 * is a made-up weight `w` (0 to 0.9) that grows with the structure the method is built for, so it is flagged illustrative.
 */
export function illustrate(p: Params, rng: Rng, w: (q: Params) => number, extra?: (t: number) => number): Outputs {
  const { y } = planted(p, rng, extra), n = y.length, fit = y.slice(0, n - HOLD), actual = y.slice(n - HOLD), last = fit[fit.length - 1];
  const naive = mean(actual.map((v) => Math.abs(v - last))), wt = Math.min(0.9, Math.max(0, w(p)));
  const chart: ChartData = { type: 'line', marker: n - HOLD, series: [
    { label: 'Simulated series', points: pts(y) },
    { label: 'Plain forecast: last value carried forward', points: [[n - HOLD - 1, last], [n - 1, last]] },
  ] };
  return naive > 1e-9
    ? { values: { lift: 100 * wt, naiveMiss: naive, methodMiss: naive * (1 - wt) }, chart }
    : { values: { lift: NaN, naiveMiss: naive, methodMiss: NaN }, chart };
}

/** Saturating "more months help" factor. */
export const history = (n: number, k: number) => 1 - Math.exp(-n / k);
/** Share of the wiggle that is season rather than noise. */
export const seasonShare = (p: Params, extra = 0) => (p.season + extra) / (p.season + extra + p.noise + 1);
