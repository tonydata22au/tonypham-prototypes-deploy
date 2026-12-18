import { conformalQuantile } from '../../lib/stats/conformal';
import { coxFit, kaplanMeier, logRank, nelsonAalen, survivalAt } from '../../lib/stats/survival';
import { probit } from '../q04/sim';
import { barsOf } from '../q06/sim';
import type { ChartData, Outputs, Params, Rng, SliderSpec, VerdictRule } from '../types';

export { tex, zOf, zRules, closerRules, barsOf } from '../q06/sim';

const POOL = 300;
const draw = <T>(n: number, f: () => T) => Array.from({ length: n }, f);
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const GRID = (hi: number, k = 24) => Array.from({ length: k + 1 }, (_, i) => (hi * i) / k);
const pts = (km: { t: number[]; s: number[] }, top = 100): [number, number][] => [[0, top], ...km.t.map((t, i) => [t, top * km.s[i]] as [number, number])];

/* ---------- sliders ---------- */

export const nSlider = (min = 10, max = 300, def = 120): SliderSpec => ({ key: 'n', label: 'Number of people', min, max, step: 5, default: def,
  meaning: 'How many customers or machines you follow.', fromData: 'Count the rows in your file, one per person or account.' });
export const rateSlider = (def = 0.05): SliderSpec => ({ key: 'rate', label: 'Chance of leaving each month', min: 0.01, max: 0.2, step: 0.01, default: def,
  meaning: 'The share of people still here who leave in a typical month.', fromData: 'Divide the leavers in your file by the total months everyone was watched.' });
export const followSlider = (def = 18): SliderSpec => ({ key: 'followUp', label: 'Months you watched them', min: 3, max: 36, step: 1, default: def,
  meaning: 'How long you follow people before you stop looking.', fromData: 'Take the latest date in your file minus the earliest start date, in months.' });
export const lostSlider = (def = 0.3): SliderSpec => ({ key: 'lost', label: 'Share you lose track of early', min: 0, max: 0.6, step: 0.05, default: def,
  meaning: 'The share of people who drop out of view before the event.', fromData: 'Count rows with end flag 0 and a short time, divided by all rows.' });

/* ---------- simulated waiting times with a planted hazard ---------- */

/**
 * People with Weibull waits: S(t) = exp(-(rate t)^shape e^eta). A share `lost` drop out at a random time before `followUp`;
 * everyone else is watched until `followUp`. All draws are fixed up front, so moving a slider never reshuffles the people.
 */
export function people(p: Params, rng: Rng, eta: (g: number, x: number) => number) {
  const u = draw(POOL, () => 1 - rng.next()), v = draw(POOL, () => rng.next()), w = draw(POOL, () => rng.next()), z = draw(POOL, () => rng.normal());
  const n = Math.round(p.n), shape = p.shape ?? 1, lost = p.lost ?? 0;
  const out = { time: [] as number[], event: [] as number[], g: [] as number[], x: [] as number[], eta: [] as number[] };
  for (let i = 0; i < n; i++) {
    const g = i % 2, e = eta(g, z[i]);
    const t = Math.pow(-Math.log(u[i]) / Math.exp(e), 1 / shape) / p.rate, c = v[i] < lost ? w[i] * p.followUp : p.followUp;
    out.time.push(Math.min(t, c)); out.event.push(t <= c ? 1 : 0); out.g.push(g); out.x.push(z[i]); out.eta.push(e);
  }
  return out;
}

/* ---------- real sandboxes ---------- */

export function kmRun(p: Params, rng: Rng): Outputs {
  const d = people(p, rng, () => 0), km = kaplanMeier(d.time, d.event), truth = (t: number) => 100 * Math.exp(-p.rate * t);
  const here = d.time.filter((t) => t >= p.at).length, gone = d.time.filter((t, i) => d.event[i] === 1 && t < p.at).length;
  const s = 100 * survivalAt(km, p.at), naive = here + gone > 0 ? (100 * here) / (here + gone) : NaN, hi = Math.max(p.followUp, p.at);
  const chart: ChartData = { type: 'steps', series: [{ label: 'Kaplan-Meier curve', points: pts(km) }, { label: 'True curve', points: GRID(hi).map((t) => [t, truth(t)] as [number, number]) }] };
  return { values: { s, truth: truth(p.at), err: s - truth(p.at), naive, naiveErr: naive - truth(p.at) }, chart };
}

export function logRankRun(p: Params, rng: Rng): Outputs {
  const d = people(p, rng, (g) => g * Math.log(p.hr)), r = logRank(d.time, d.event, d.g);
  const by = (g: number) => kaplanMeier(d.time.filter((_, i) => d.g[i] === g), d.event.filter((_, i) => d.g[i] === g));
  const chart: ChartData = { type: 'steps', series: [{ label: 'Group A', points: pts(by(0)) }, { label: 'Group B', points: pts(by(1)) }] };
  return { values: { p: r.p, chi2: r.chi2, trueHr: p.hr, observed: r.observed, expected: r.expected }, chart };
}

const stepAt = (t: number[], v: number[], x: number) => { let o = 0; for (let i = 0; i < t.length && t[i] <= x; i++) o = v[i]; return o; };

export function naRun(p: Params, rng: Rng): Outputs {
  const d = people(p, rng, () => 0), na = nelsonAalen(d.time, d.event), T = p.followUp;
  const hT = stepAt(na.t, na.h, T), hHalf = stepAt(na.t, na.h, T / 2), truth = (t: number) => Math.pow(p.rate * t, p.shape);
  const chart: ChartData = { type: 'steps', series: [{ label: 'Nelson-Aalen curve', points: [[0, 0], ...na.t.map((t, i) => [t, na.h[i]] as [number, number])] }, { label: 'True curve', points: GRID(T).map((t) => [t, truth(t)] as [number, number]) }] };
  return { values: { trend: hHalf > 0 ? (hT - hHalf) / hHalf - 1 : NaN, trueTrend: Math.pow(2, p.shape) - 2, h: hT, trueH: truth(T) }, chart };
}

export function coxRun(p: Params, rng: Rng): Outputs {
  const d = people(p, rng, (_, x) => p.effect * x), f = coxFit(d.time, d.event, d.x), hr = Math.exp(f.coef);
  return { values: { hr, z: f.z, p: f.p, trueHr: Math.exp(p.effect) }, chart: barsOf([['True hazard ratio', Math.exp(p.effect)], ['Cox estimate', hr]]) };
}

/** Some people switch a factor on part-way (an upgrade). Time-varying Cox reads it as it happened; the plain version flags "ever upgraded" from day one. */
export function tvCoxRun(p: Params, rng: Rng): Outputs {
  const u = draw(POOL, () => 1 - rng.next()), a = draw(POOL, () => rng.next()), s = draw(POOL, () => 1 - rng.next());
  const time: number[] = [], event: number[] = [], ever: number[] = [], start: number[] = [], stop: number[] = [], x: number[] = [], ev2: number[] = [];
  for (let i = 0; i < Math.round(p.n); i++) {
    const sw = -Math.log(s[i]) / (0.5 * p.rate), up = a[i] < p.upShare, t0 = -Math.log(u[i]) / p.rate;
    const t = up && t0 > sw ? sw + (-Math.log(u[i]) - p.rate * sw) / (p.rate * Math.exp(p.effect)) : t0;
    const end = Math.min(t, p.followUp), e = t <= p.followUp ? 1 : 0, switched = up && sw < end;
    time.push(end); event.push(e); ever.push(switched ? 1 : 0);
    if (switched) { start.push(0, sw); stop.push(sw, end); x.push(0, 1); ev2.push(0, e); } else { start.push(0); stop.push(end); x.push(0); ev2.push(e); }
  }
  const tv = coxFit(stop, ev2, x, start), plain = coxFit(time, event, ever);
  return { values: { hr: Math.exp(tv.coef), z: tv.z, p: tv.p, plainHr: Math.exp(plain.coef), trueHr: Math.exp(p.effect) },
    chart: barsOf([['True hazard ratio', Math.exp(p.effect)], ['Time-varying Cox', Math.exp(tv.coef)], ['Plain Cox (fixed from day one)', Math.exp(plain.coef)]]) };
}

/* ---------- illustrative sandboxes: the plain baseline is real, the method's result is a made-up blend toward the truth ---------- */

/** Share of comparable pairs a risk score orders correctly (the c-index). NaN when no pair can be compared. */
export function cIndex(score: number[], time: number[], event: number[]) {
  let ok = 0, all = 0;
  for (let i = 0; i < time.length; i++) for (let j = 0; j < time.length; j++) {
    if (event[i] === 1 && time[i] < time[j]) { all += 1; ok += score[i] > score[j] ? 1 : score[i] === score[j] ? 0.5 : 0; }
  }
  return all ? ok / all : NaN;
}

export const closerSurvRules = (better: string, worse: string, same: string): VerdictRule[] => [
  { when: 'the method lands clearly closer to the true value', metric: 'closer', op: 'gt', value: 0.5, means: better },
  { when: 'the plain method lands clearly closer to the true value', metric: 'closer', op: 'lt', value: -0.5, means: worse },
  { when: 'both land about equally close', metric: 'closer', op: 'abs-lt', value: 0.5, means: same },
];

/** Many tangled effects: the true risk bends with x, a straight-line Cox only catches the straight part. Plain c-index is real. */
export function rankIllustrate(p: Params, rng: Rng, w: (q: Params) => number): Outputs {
  const d = people({ ...p, rate: 0.05, followUp: 24 }, rng, (_, x) => p.bend * (x * x - 1) + 0.3 * x);
  const f = coxFit(d.time, d.event, d.x), best = cIndex(d.eta, d.time, d.event), plain = cIndex(d.x.map((v) => f.coef * v), d.time, d.event);
  const method = plain + clamp(w(p)) * (best - plain);
  return { values: { closer: 100 * (method - plain), plain: 100 * plain, method: 100 * method, best: 100 * best },
    chart: barsOf([['Straight-line Cox', 100 * plain], ['This method (illustrative)', 100 * method], ['Best possible', 100 * best]]) };
}

/** Median of a mixture of two Weibull groups, by bisection. */
const mixMedian = (eff: number, shape: number, rate: number) => {
  const surv = (t: number) => 0.5 * (Math.exp(-Math.pow(rate * t, shape)) + Math.exp(-Math.pow(rate * t, shape) * Math.exp(eff)));
  let lo = 0, hi = 1e4;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (surv(m) > 0.5) lo = m; else hi = m; }
  return lo;
};

/** A factor stretches or shrinks the wait. One pooled "typical wait" misses both groups; the AFT line is a made-up blend toward each group's true median. */
export function medianIllustrate(p: Params, rng: Rng, w: (q: Params) => number): Outputs {
  const rate = 0.05, d = people({ ...p, rate }, rng, (g) => g * p.effect), shape = p.shape;
  const med = (g: number) => Math.pow(Math.LN2 * Math.exp(-g * p.effect), 1 / shape) / rate, pooled = mixMedian(p.effect, shape, rate);
  const km = kaplanMeier(d.time, d.event), seen = Number.isFinite(km.median) ? km.median : NaN;
  const typical = (med(0) + med(1)) / 2, weight = clamp(w(p) * Math.min(1, p.followUp / pooled));
  const miss = (mean([Math.abs(pooled - med(0)), Math.abs(pooled - med(1))]) / typical) * 100;
  return { values: { closer: weight * miss, miss, left: (1 - weight) * miss, seen, med0: med(0), med1: med(1) },
    chart: barsOf([['One pooled typical wait', pooled], ['True median, group A', med(0)], ['True median, group B', med(1)]]) };
}

/** Two ways for the wait to end. Counting the rival ending as "lost track" overstates the chance of the one you care about. */
export function competingIllustrate(p: Params, rng: Rng, w: (q: Params) => number): Outputs {
  const lam = p.rate, mu = p.rival * lam, n = Math.round(p.n);
  const u1 = draw(POOL, () => 1 - rng.next()), u2 = draw(POOL, () => 1 - rng.next());
  const time: number[] = [], event: number[] = [];
  for (let i = 0; i < n; i++) { const t1 = -Math.log(u1[i]) / lam, t2 = mu > 0 ? -Math.log(u2[i]) / mu : Infinity, e = Math.min(t1, t2); time.push(Math.min(e, p.followUp)); event.push(e <= p.followUp && t1 <= t2 ? 1 : 0); }
  const km = kaplanMeier(time, event), cif = (t: number) => 100 * (lam / (lam + mu)) * (1 - Math.exp(-(lam + mu) * t)), naive = (t: number) => 100 * (1 - Math.exp(-lam * t));
  const weight = clamp(w(p)), bias = Math.abs(naive(p.at) - cif(p.at)), hi = Math.max(p.followUp, p.at);
  const chart: ChartData = { type: 'steps', series: [
    { label: 'Plain 1 minus Kaplan-Meier (sample)', points: [[0, 0], ...km.t.map((t, i) => [t, 100 * (1 - km.s[i])] as [number, number])] },
    { label: 'True chance by each month', points: GRID(hi).map((t) => [t, cif(t)] as [number, number]) },
    { label: 'Fine-Gray (illustrative)', points: GRID(hi).map((t) => [t, cif(t) + (naive(t) - cif(t)) * (1 - weight)] as [number, number]) }] };
  return { values: { closer: weight * bias, bias, left: (1 - weight) * bias, plain: naive(p.at), truth: cif(p.at) }, chart };
}

/** Lifetimes are log-normal around a known centre. The plain bound trusts an over-confident spread; the conformal bound reads the spread off held-back people (the exact split-conformal quantile). Censoring is not simulated. */
export function conformalSurvRun(p: Params, rng: Rng): Outputs {
  const CAL = 300, TEST = 600, row = (m: number) => ({ x: draw(m, () => rng.normal()), z: draw(m, () => rng.normal()) });
  const ca = row(CAL), te = row(TEST), mu = (x: number) => 3 + 0.5 * x, level = p.level / 100, sdModel = p.noise * p.overconf;
  const calib = Math.round(p.calib), scores = ca.x.slice(0, calib).map((x, i) => mu(x) - (mu(x) + p.noise * ca.z[i]));
  const q = conformalQuantile(scores, 1 - level), z = probit(1 - level), ok = Number.isFinite(q);
  const share = (cut: (x: number) => number) => (100 * te.x.filter((x, i) => mu(x) + p.noise * te.z[i] >= cut(x)).length) / TEST;
  const coverage = ok ? share((x) => mu(x) - q) : NaN, plain = share((x) => mu(x) + sdModel * z);
  return { values: { coverage, plainCoverage: plain, gap: ok ? coverage - p.level : NaN, level: p.level },
    chart: ok ? barsOf([['Promised', p.level], ['Plain model bound', plain], ['Conformal bound', coverage]]) : undefined };
}
