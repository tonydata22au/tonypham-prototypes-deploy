import { logGamma, normalCdf } from '../../lib/distributions';
import type { Rng, VerdictRule } from '../types';

/** A number for a KaTeX string, or "n/a" when the sandbox has no valid result. */
export const tex = (v: number, digits = 2) => (Number.isFinite(v) ? v.toFixed(digits) : '\\text{n/a}');

const POOL = 100; // the largest group any slider allows
/** A fixed pool of standard normals per group, drawn up front, so moving one slider never reshuffles the dots. */
export const pools = (rng: Rng, groups: number) => Array.from({ length: groups }, () => Array.from({ length: POOL }, () => rng.normal()));

/** The first n values of a pool, placed at `mean` with spread `sd`. */
export const take = (z: number[], n: number, mean: number, sd: number) => z.slice(0, Math.round(n)).map((v) => mean + sd * v);

export const pRules = (yes: string, no: string): VerdictRule[] => [
  { when: 'the p-value is below 0.05', metric: 'p', op: 'lt', value: 0.05, means: yes },
  { when: 'the p-value is 0.05 or higher', metric: 'p', op: 'gte', value: 0.05, means: no },
];

export const groupsChart = (rows: [string, number[]][]) => ({ type: 'groups' as const, groups: rows.map(([label, values]) => ({ label, values })) });

/** Fixed uniforms per group (up to 300 people), drawn up front, so moving a slider never changes who says yes. */
export const unifs = (rng: Rng, groups: number) => Array.from({ length: groups }, () => Array.from({ length: 300 }, () => rng.next()));

/** How many of the first n people say yes when the yes-rate is `rate`. */
export const yesCount = (u: number[], n: number, rate: number) => u.slice(0, Math.round(n)).filter((v) => v < rate).length;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Groups × (yes, no) counts for the chi-square and G-test sandboxes: group j has yes-rate base + gap × j. */
export const yesNoTable = (rng: Rng, p: Record<string, number>) => {
  const u = unifs(rng, 4);
  return Array.from({ length: Math.round(p.groups) }, (_, j) => {
    const yes = yesCount(u[j], p.n, clamp01(p.base + p.gap * j));
    return [yes, Math.round(p.n) - yes];
  });
};

/** `size` fixed uniforms (for yes/no streams), drawn up front so no slider reshuffles who says yes. */
export const unifPool = (rng: Rng, size: number) => Array.from({ length: size }, () => rng.next());
/** `size` fixed standard normals. */
export const normPool = (rng: Rng, size: number) => Array.from({ length: size }, () => rng.normal());

/** Two-sided p-values for `tests` z-tests; the first `trueCount` have a real shift. Drawn from a fixed pool of 100, so moving a slider keeps the same noise. */
export const manyTests = (rng: Rng, p: Record<string, number>) => {
  const z = normPool(rng, 100), m = Math.round(p.tests), real = Math.min(Math.round(p.trueCount), m);
  return { real, pv: z.slice(0, m).map((v, i) => Math.max(1e-300, 2 * normalCdf(-Math.abs(v + (i < real ? p.shift : 0))))) };
};

/** One-sided p-values from `tests` independent studies for Fisher's and Stouffer's sandboxes. `strong` is extra evidence added to study 1 only. */
export const studyPs = (rng: Rng, p: Record<string, number>) => {
  const a = normPool(rng, 12), b = normPool(rng, 12);
  return a.slice(0, Math.round(p.tests)).map((v, i) => Math.max(1e-12, normalCdf(-(v + p.shift + p.spread * b[i] + (i === 0 ? p.strong : 0)))));
};

/** The Beta(a, b) density at x. */
export const betaPdf = (x: number, a: number, b: number) => Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) - (logGamma(a) + logGamma(b) - logGamma(a + b)));

export const tableChart =(header: string[], rows: (string | number)[][]) => ({ type: 'table' as const, header, rows: rows.map((r) => r.map(String)) });
export const barsChart = (rows: [string, number][]) => ({ type: 'bars' as const, bars: rows.map(([label, value]) => ({ label, value })) });
