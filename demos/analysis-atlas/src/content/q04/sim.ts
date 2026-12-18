import { normalCdf } from '../../lib/distributions';
import { binaryFit, type Link } from '../../lib/stats/classify';
import { conformalQuantile } from '../../lib/stats/conformal';
import { poissonFit } from '../../lib/stats/counts';
import { ols } from '../../lib/stats/ols';
import type { ChartData, Outputs, Params, Rng, SliderSpec, VerdictRule } from '../types';

import { barsOf, sigmoid } from '../q06/sim';
export { tex, zOf, zRules, closerRules, barsOf } from '../q06/sim';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const draw = <T>(n: number, f: () => T) => Array.from({ length: n }, f);
const rms = (a: number[]) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);

/** Fit a straight line; NaN slope and intercept when it cannot be fitted (for example all x equal). */
export function line(x: number[], y: number[]) {
  try { const r = ols(x.map((v) => [1, v]), y, ['b0', 'b1']); return { b0: r.coef.b0, b1: r.coef.b1, se: r.se.b1, p: r.p.b1, r2: r.r2 }; }
  catch { return { b0: NaN, b1: NaN, se: NaN, p: NaN, r2: NaN }; }
}

/* ---------- sparse inputs: several columns, a few of which matter (ridge, lasso, elastic net) ---------- */

export const TRUE_BETA = [3, -2, 2.5, 1.5, -1.5, 1, 0.8, -0.6];
const POOL = 200, COLS = 8;

/** Inputs share a common factor so they overlap by `corr`. Draws are fixed up front, so moving a slider never reshuffles the people. */
export function sparseData(p: Params, rng: Rng, k: number) {
  const shared = draw(POOL, () => rng.normal()), z = draw(POOL, () => draw(COLS, () => rng.normal())), e = draw(POOL, () => rng.normal());
  const n = Math.round(p.n), cols = Math.round(p.p ?? COLS), beta = TRUE_BETA.map((b, j) => (j < k ? b : 0)).slice(0, cols);
  const X = Array.from({ length: n }, (_, i) => Array.from({ length: cols }, (_, j) => Math.sqrt(1 - p.corr) * z[i][j] + Math.sqrt(p.corr) * shared[i]));
  const y = X.map((r, i) => 1 + r.reduce((s, v, j) => s + v * beta[j], 0) + p.noise * e[i]);
  return { X, y, beta, cols };
}

export const coefBars = (names: string[], groups: [string, number[]][]) => ({
  type: 'bars' as const,
  bars: groups.flatMap(([tag, v]) => v.slice(0, names.length).map((value, j) => ({ label: `${names[j]} ${tag}`, value }))).filter((b) => Number.isFinite(b.value)),
});

export const mistakeRules = (right: string, close: string, many: string): VerdictRule[] => [
  { when: 'no input was kept wrongly or dropped wrongly', metric: 'mistakes', op: 'lt', value: 1, means: right },
  { when: 'one or two inputs were picked wrongly', metric: 'mistakes', op: 'lte', value: 2, means: close },
  { when: 'three or more inputs were picked wrongly', metric: 'mistakes', op: 'gt', value: 2, means: many },
];

/** Which inputs a fit kept (non-zero) against the true value. */
export function picks(coef: number[], beta: number[]) {
  const kept = coef.filter((c) => c !== 0).length;
  const missed = coef.filter((c, j) => c === 0 && beta[j] !== 0).length;
  const wrong = coef.filter((c, j) => c !== 0 && beta[j] === 0).length;
  const err = rms(coef.map((c, j) => c - beta[j]));
  return { kept, missed, wrong, mistakes: missed + wrong, coefErr: err };
}

/* ---------- illustrative curve sandboxes (quantile, robust, SVR, kriging, GAM, LOESS) ---------- */

export const noiseSlider = (def = 1, max = 3, label = 'Noise'): SliderSpec => ({ key: 'noise', label, min: 0, max, step: 0.1, default: def, meaning: 'How far outcomes scatter around the typical pattern.', fromData: 'Standard deviation of the gaps left after fitting a simple trend to your outcome.' });
export const bendSlider = (def = 1.5): SliderSpec => ({ key: 'bend', label: 'How much the pattern bends', min: 0, max: 3, step: 0.1, default: def, meaning: 'How strongly the real pattern curves instead of running straight.', fromData: 'Plot the outcome against your main input and see how far the dots depart from a line.' });
export const nSlider = (min: number, max: number, def: number, label = 'Number of points'): SliderSpec => ({ key: 'n', label, min, max, step: 1, default: def, meaning: 'How many rows are available to learn from.', fromData: 'The number of filled rows in your table (COUNT(*)).' });

export const truth = (x: number, bend: number) => 2 + 0.6 * x + 2 * bend * Math.sin(0.6 * x);
const GRID = Array.from({ length: 21 }, (_, i) => i / 2);

/** Points around a (possibly bending) trend; optional wild points and noise that grows with x. All draws are fixed up front. */
export function curveData(p: Params, rng: Rng) {
  const POINTS = 150, bend = p.bend ?? 0, out = Math.round(p.outliers ?? 0), fan = p.fan ?? 0;
  const u = draw(POINTS, () => rng.next()), z = draw(POINTS, () => rng.normal()), v = draw(POINTS, () => rng.next());
  const n = Math.round(p.n), x = u.slice(0, n).map((a) => 10 * a);
  const sd = (xi: number) => p.noise * (1 + fan * xi / 2);
  const y = x.map((xi, i) => truth(xi, bend) + sd(xi) * z[i]);
  const wild = new Set(v.slice(0, n).map((r, i) => [r, i] as const).sort((a, b) => a[0] - b[0]).slice(0, Math.min(out, n)).map(([, i]) => i));
  wild.forEach((i) => { y[i] += (p.size ?? 6) * (1 + p.noise); });
  return { x, y, bend, sd };
}

/** Real least-squares line against the true value, and a made-up "better" curve blended toward the truth by `w` (0 to 1). */
export function illustrate(p: Params, rng: Rng, w: (p: Params) => number, shift: (x: number) => number = () => 0): Outputs {
  const { x, y, bend } = curveData(p, rng);
  const l = line(x, y), weight = clamp(w(p), 0, 1);
  const olsErr = rms(GRID.map((g) => l.b0 + l.b1 * g - truth(g, bend)));
  const fit = GRID.map((g) => truth(g, bend) * weight + (l.b0 + l.b1 * g) * (1 - weight) + shift(g));
  const methodErr = rms(fit.map((f, i) => f - truth(GRID[i], bend) - shift(GRID[i])));
  const chart: ChartData | undefined = Number.isFinite(olsErr) ? { type: 'scatter', points: x.map((v, i) => [v, y[i]] as [number, number]), fit: GRID.map((g, i) => [g, fit[i]] as [number, number]) } : undefined;
  return { values: { closer: olsErr - methodErr, olsErr, methodErr }, chart };
}

/** Standard-normal quantile (Abramowitz and Stegun 26.2.23, good to about 4.5e-4). */
export function probit(q: number) {
  const a = Math.min(q, 1 - q), t = Math.sqrt(-2 * Math.log(a));
  const z = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t ** 3);
  return q < 0.5 ? -z : z;
}
export { clamp };

/* ---------- count sandboxes (Poisson, negative binomial, zero-inflated) ---------- */

/** Smallest k with P(Poisson(m) <= k) >= u, using one fixed uniform per row so sliders never reshuffle the counts. */
const poissonQuantile = (u: number, m: number) => {
  let k = 0, pmf = Math.exp(-m), cum = pmf;
  while (cum < u && k < 1000) { k += 1; pmf *= m / k; cum += pmf; }
  return k;
};

/** Counts whose log-rate rises with x. `spread` mixes in extra row-to-row variation; `zeros` is the share of rows that can never count. */
export function countData(p: Params, rng: Rng) {
  const POOL = 150;
  const zx = draw(POOL, () => rng.normal()), g = draw(POOL, () => rng.normal()), u = draw(POOL, () => rng.next()), w = draw(POOL, () => rng.next());
  const n = Math.round(p.n), s = p.spread ?? 0, zs = p.zeros ?? 0;
  const x = zx.slice(0, n);
  const mu = x.map((xi, i) => Math.min(200, p.base * Math.exp(p.effect * xi + s * g[i] - (s * s) / 2)));
  return { x, y: mu.map((m, i) => (w[i] < zs ? 0 : poissonQuantile(u[i], m))) };
}

/** The real Poisson fit on those counts, with its Pearson spread check (about 1 when Poisson is right) and share of zeros. */
export function poissonOn(x: number[], y: number[]) {
  const f = poissonFit(x.map((v) => [1, v]), y);
  const mu = x.map((v) => Math.exp(f.coef[0] + f.coef[1] * v));
  const disp = y.reduce((s, v, i) => s + (v - mu[i]) ** 2 / mu[i], 0) / (y.length - 2);
  const zeroSeen = y.filter((v) => v === 0).length / y.length, zeroExpected = mu.reduce((s, m) => s + Math.exp(-m), 0) / mu.length;
  return { f, mu, disp, zeroSeen, zeroExpected };
}

export const effectSlider = (): SliderSpec => ({ key: 'effect', label: 'How strongly x raises the count', min: -1, max: 1, step: 0.1, default: 0.5, meaning: 'How much the input raises or lowers the count, in percent.', fromData: 'Compare average counts at low and high values of the input column.' });
export const baseSlider = (): SliderSpec => ({ key: 'base', label: 'Typical count when x is average', min: 0.5, max: 10, step: 0.5, default: 2, meaning: 'The count you expect when the input sits at its average.', fromData: 'The average of your count column.' });
export const spreadSlider = (def = 0): SliderSpec => ({ key: 'spread', label: 'Extra variation between rows', min: 0, max: 1.5, step: 0.1, default: def, meaning: 'Row-to-row variation beyond what a plain Poisson count would show.', fromData: 'Variance of your count column divided by its mean; above 1 means extra variation.' });
export const zerosSlider = (def = 0): SliderSpec => ({ key: 'zeros', label: 'Share of rows that can never count', min: 0, max: 0.6, step: 0.05, default: def, meaning: 'The share of rows that could never produce a count.', fromData: 'Share of zeros in your count column that come from rows that could not count.' });

/* ---------- yes/no sandboxes: real logit and probit fits (logistic regression, probit) ---------- */

export const yesNoSliders = (): SliderSpec[] => [
  { key: 'effect', label: 'How strongly x pushes toward "yes"', min: -2, max: 2, step: 0.1, default: 1, meaning: 'How strongly the input pushes the chance of yes up or down.', fromData: 'Compare the yes-rate for low and high values of the input column.' },
  { key: 'base', label: 'Chance of "yes" when x is average', min: 0.05, max: 0.95, step: 0.05, default: 0.4, meaning: 'The chance of yes when the input is typical.', fromData: 'The overall share of yes in your yes/no column.' },
  nSlider(20, 300, 100, 'Number of rows'),
  { key: 'flip', label: 'Share of answers recorded wrongly', min: 0, max: 0.3, step: 0.05, default: 0, meaning: 'The share of yes/no answers logged the wrong way round.', fromData: 'Share of rows in your yes/no column that you know were logged wrongly.' },
];

/** Rows whose chance of "yes" follows the chosen link of x. Draws are fixed up front, so moving a slider never reshuffles the people. */
export function yesNoData(p: Params, rng: Rng, link: Link) {
  const POOL = 300, x0 = draw(POOL, () => rng.normal()), u = draw(POOL, () => rng.next()), f = draw(POOL, () => rng.next());
  const n = Math.round(p.n), b0 = link === 'logit' ? Math.log(p.base / (1 - p.base)) : probit(p.base);
  const x = x0.slice(0, n), cdf = link === 'logit' ? sigmoid : normalCdf;
  const y = x.map((xi, i) => { const yes = u[i] < cdf(b0 + p.effect * xi) ? 1 : 0; return f[i] < p.flip ? 1 - yes : yes; });
  return { x, y };
}

/** The real fit, plus the share of rows it calls right at a 50% cut and the scatter with the fitted chance curve. */
export function yesNoFit(x: number[], y: number[], link: Link) {
  const f = binaryFit(x.map((v) => [1, v]), y, link), cdf = link === 'logit' ? sigmoid : normalCdf;
  const chance = (v: number) => cdf(f.coef[0] + f.coef[1] * v);
  const ok = Number.isFinite(f.coef[1]), lo = Math.min(...x), hi = Math.max(...x);
  const right = ok ? (100 * x.filter((v, i) => (chance(v) > 0.5 ? 1 : 0) === y[i]).length) / x.length : NaN;
  const chart: ChartData | undefined = ok ? { type: 'scatter', points: x.map((v, i) => [v, y[i]] as [number, number]), fit: Array.from({ length: 21 }, (_, i) => lo + ((hi - lo) * i) / 20).map((g) => [g, chance(g)] as [number, number]) } : undefined;
  return { f, right, chart };
}

/* ---------- illustrative classifier sandboxes (LDA, QDA, naive Bayes, KNN, SVM) ---------- */

export const classSliders = (curve = 1.5, noise = 0.8, n = 150): SliderSpec[] => [
  { key: 'sep', label: 'How far apart the groups sit', min: 0.5, max: 3, step: 0.1, default: 1.5, meaning: 'How far apart the group averages sit.', fromData: 'Gap between group averages on a key input, compared with its spread.' },
  { key: 'bend', label: 'How curved the dividing line is', min: 0, max: 3, step: 0.1, default: curve, meaning: 'How curved the line between the groups needs to be.', fromData: 'Plot two inputs coloured by group and see whether a straight line separates them.' },
  { key: 'noise', label: 'Overlap between the groups', min: 0, max: 2, step: 0.1, default: noise, meaning: 'How much the groups overlap.', fromData: 'Share of rows that lie where both groups appear.' },
  nSlider(30, 300, n, 'Number of rows'),
];

/** Two inputs. The planted rule is straight in x1 and bends with x2, so a straight-line classifier loses accuracy as `bend` grows. */
export function classData(p: Params, rng: Rng) {
  const POOL = 300, a = draw(POOL, () => rng.normal()), b = draw(POOL, () => rng.normal()), e = draw(POOL, () => rng.normal());
  const n = Math.round(p.n), score = a.slice(0, n).map((u, i) => p.sep * u + p.bend * (b[i] * b[i] - 1));
  return { X: score.map((_, i) => [a[i], b[i]]), y: score.map((s, i) => (s + p.noise * e[i] > 0 ? 1 : 0)), best: score.map((s) => (s > 0 ? 1 : 0)) };
}

/** Real logistic regression as the plain method; the compared classifier's accuracy is a made-up blend toward the best possible rule (`w` from 0 to 1). */
export function classify(p: Params, rng: Rng, w: (p: Params) => number): Outputs {
  const { X, y, best } = classData(p, rng), f = binaryFit(X.map((r) => [1, ...r]), y);
  const acc = (pred: number[]) => (100 * pred.filter((v, i) => v === y[i]).length) / y.length;
  const logistic = Number.isFinite(f.coef[1]) ? acc(X.map((r) => (sigmoid(f.coef[0] + f.coef[1] * r[0] + f.coef[2] * r[1]) > 0.5 ? 1 : 0))) : NaN, ceiling = acc(best);
  const method = logistic + clamp(w(p), -1, 1) * (ceiling - logistic);
  const chart: ChartData | undefined = Number.isFinite(logistic) ? { type: 'groups', groups: [0, 1].map((c) => ({ label: c ? 'Yes' : 'No', values: X.filter((_, i) => y[i] === c).map((r) => r[0]) })) } : undefined;
  return { values: { gain: method - logistic, logistic, method, ceiling }, chart };
}

export const gainRules = (better: string, worse: string, same: string): VerdictRule[] => [
  { when: 'the classifier gets clearly more rows right than a straight-line logistic regression', metric: 'gain', op: 'gt', value: 2, means: better },
  { when: 'the classifier gets clearly fewer rows right than a straight-line logistic regression', metric: 'gain', op: 'lt', value: -2, means: worse },
  { when: 'both get about the same share right', metric: 'gain', op: 'abs-lt', value: 2, means: same },
];

/* ---------- probability calibration ---------- */

const logit = (q: number) => Math.log(clamp(q, 1e-6, 1 - 1e-6) / (1 - clamp(q, 1e-6, 1 - 1e-6)));
/** Expected calibration error in points: bin the scores in tenths and average |average score - share of yes|, weighted by bin size. */
function ece(score: number[], y: number[]) {
  const bins = Array.from({ length: 10 }, () => ({ n: 0, s: 0, y: 0 }));
  score.forEach((q, i) => { const b = bins[Math.min(9, Math.floor(q * 10))]; b.n += 1; b.s += q; b.y += y[i]; });
  return (100 * bins.reduce((t, b) => t + (b.n ? Math.abs(b.s - b.y) : 0), 0)) / score.length;
}

/** Scores that lean or push to the extremes, then a Platt sigmoid (a logistic fit on the score's log-odds) to repair them. Not Python-checked, so it stays illustrative. */
export function calibrate(p: Params, rng: Rng): Outputs {
  const POOL = 500, lat = draw(POOL, () => rng.normal()), u = draw(POOL, () => rng.next()), n = Math.round(p.n);
  const y = lat.slice(0, n).map((l, i) => (u[i] < sigmoid(p.spread * l) ? 1 : 0)), score = lat.slice(0, n).map((l) => sigmoid(p.overconf * p.spread * l + p.lean));
  const f = binaryFit(score.map((q) => [1, logit(q)]), y), before = ece(score, y);
  const after = Number.isFinite(f.coef[1]) ? ece(score.map((q) => sigmoid(f.coef[0] + f.coef[1] * logit(q))), y) : NaN;
  return { values: { gain: before - after, before, after }, chart: Number.isFinite(after) ? barsOf([['Before', before], ['After Platt scaling', after]]) : undefined };
}
export const calibrationRules = (): VerdictRule[] => [
  { when: 'the calibration miss fell by more than 2 points', metric: 'gain', op: 'gt', value: 2, means: 'the scores were off, and the sigmoid repaired them: a "70%" now comes true about 70% of the time' },
  { when: 'the calibration miss rose by more than 2 points', metric: 'gain', op: 'lt', value: -2, means: 'the correction made it worse, which usually means too few rows to fit it' },
  { when: 'the calibration miss moved by less than 2 points', metric: 'gain', op: 'abs-lt', value: 2, means: 'the scores were already honest, so there is little to fix' },
];

/* ---------- conformal prediction intervals (real: line fit, then the exact split-conformal quantile) ---------- */

/** A straight line fitted on 100 rows, residuals on `calib` held-back rows, and coverage measured on 600 fresh rows. Draws are fixed up front. */
export function conformalRun(p: Params, rng: Rng) {
  const TRAIN = 100, CAL = 300, TEST = 600, row = (m: number) => ({ x: draw(m, () => 10 * rng.next()), z: draw(m, () => rng.normal()) });
  const tr = row(TRAIN), ca = row(CAL), te = row(TEST), sd = (x: number) => p.noise * (1 + (p.fan * x) / 2), mk = (r: { x: number[]; z: number[] }, m: number) => ({ x: r.x.slice(0, m), y: r.x.slice(0, m).map((x, i) => truth(x, 0) + sd(x) * r.z[i]) });
  const T = mk(tr, TRAIN), C = mk(ca, Math.round(p.calib)), E = mk(te, TEST), l = line(T.x, T.y);
  const miss = (d: { x: number[]; y: number[] }) => d.x.map((x, i) => Math.abs(d.y[i] - l.b0 - l.b1 * x));
  const q = conformalQuantile(miss(C), 1 - p.level / 100), covered = (100 * miss(E).filter((m) => m <= q).length) / TEST;
  const ok = Number.isFinite(q) && Number.isFinite(l.b1);
  const chart: ChartData | undefined = ok ? { type: 'scatter', points: E.x.slice(0, 80).map((x, i) => [x, E.y[i]] as [number, number]), fit: GRID.map((g) => [g, l.b0 + l.b1 * g] as [number, number]) } : undefined;
  return { values: { width: ok ? 2 * q : NaN, coverage: ok ? covered : NaN, gap: ok ? covered - p.level : NaN, level: p.level }, chart };
}
