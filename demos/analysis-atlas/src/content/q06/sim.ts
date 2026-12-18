import type { Params, Rng, VerdictRule } from '../types';

/** A number for a KaTeX string, or "n/a" when the sandbox has no valid result. */
export const tex = (v: number, digits = 2) => (Number.isFinite(v) ? v.toFixed(digits) : '\\text{n/a}');

/** est / se, or NaN when there is no spread to measure against (so the banner says "Not enough variation"). */
export const zOf = (est: number, se: number) => (Number.isFinite(est) && Number.isFinite(se) && se > 1e-8 ? est / se : NaN);

/** Up / down / flat verdicts on a signed z-like metric. */
export const zRules = (metric: string, up: string, down: string, flat: string, cut = 2): VerdictRule[] => [
  { when: `the estimate is more than ${cut} standard errors above 0`, metric, op: 'gte', value: cut, means: up },
  { when: `the estimate is more than ${cut} standard errors below 0`, metric, op: 'lte', value: -cut, means: down },
  { when: `the estimate is within ${cut} standard errors of 0`, metric, op: 'abs-lt', value: cut, means: flat },
];

/** For the sandboxes that compare a plain method with a better one on simulated data. */
export const closerRules = (better: string, worse: string, same: string): VerdictRule[] => [
  { when: 'the new method lands clearly closer to the true value', metric: 'closer', op: 'gt', value: 0.5, means: better },
  { when: 'the plain method lands clearly closer to the true value', metric: 'closer', op: 'lt', value: -0.5, means: worse },
  { when: 'both land about equally close', metric: 'closer', op: 'abs-lt', value: 0.5, means: same },
];

export const mean = (a: number[]) => a.reduce((v, x) => v + x, 0) / a.length;
export const sigmoid = (v: number) => 1 / (1 + Math.exp(-v));

/** Simulated people where a hidden-from-the-plain-gap factor x drives both who got the change (t) and the result (y). The planted effect is `effect`. */
export function confounded(p: Params, rng: Rng) {
  const x: number[] = [], t: number[] = [], y: number[] = [], e: number[] = [];
  for (let i = 0; i < Math.round(p.n); i++) {
    const xi = rng.normal(), ei = sigmoid(p.confounding * xi), ti = rng.next() < ei ? 1 : 0;
    x.push(xi); e.push(ei); t.push(ti); y.push(p.effect * ti + 2 * xi + p.noise * rng.normal());
  }
  return { x, t, y, e };
}

/** Bar chart rows that skip any value that is not a number (so a degenerate slider never draws NaN). */
export const barsOf = (rows: [string, number][]) => ({ type: 'bars' as const, bars: rows.filter(([, v]) => Number.isFinite(v)).map(([label, value]) => ({ label, value })) });
