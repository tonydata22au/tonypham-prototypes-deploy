import { pearson } from '../../lib/stats/correlation';
import type { Params, Rng, SliderSpec, VerdictRule } from '../types';

export { tex } from './scatter';

const POOL = 600; // the most people or baskets any slider allows
/** Fixed draws up front, in a fixed order, so moving one slider never reshuffles who is in the data. */
const draw = (n: number, f: () => number) => Array.from({ length: n }, f);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const barsOf = (rows: [string, number][]) => ({ type: 'bars' as const, bars: rows.map(([label, value]) => ({ label, value })) });

/* ---------- two category columns (Cramér's V, mutual information) ---------- */

export const labelParams = (): SliderSpec[] => [
  { key: 'link', label: 'How strongly the columns are linked', min: 0, max: 1, step: 0.05, default: 0.6, meaning: 'How closely one category column predicts the other.', fromData: 'Build a pivot table of the two columns and see whether counts pile up in a few cells.' },
  { key: 'k', label: 'Categories in each column', min: 2, max: 5, step: 1, default: 3, meaning: 'How many different values each category column has.', fromData: 'Count the distinct values in each column, for example with a pivot table.' },
  { key: 'n', label: 'Number of people', min: 30, max: 600, step: 10, default: 200, meaning: 'How many people or rows are in the table.', fromData: 'The number of rows in your file after you remove blanks.' },
  { key: 'lopsided', label: 'How uneven the category sizes are', min: 0, max: 1, step: 0.1, default: 0, meaning: 'How unevenly people spread across the categories.', fromData: 'Count rows per category and compare the biggest group with the smallest.' },
];

/** Column A has k categories; column B copies A with chance `link`, otherwise it is drawn at random. */
export function twoLabels(p: Params, rng: Rng) {
  const u = draw(POOL, () => rng.next()), v = draw(POOL, () => rng.next()), w = draw(POOL, () => rng.next());
  const n = Math.round(p.n), k = Math.round(p.k), a: number[] = [], b: number[] = [];
  for (let i = 0; i < n; i++) {
    const ai = Math.min(k - 1, Math.floor(u[i] ** (1 + 2 * p.lopsided) * k));
    a.push(ai);
    b.push(w[i] < p.link ? ai : Math.min(k - 1, Math.floor(v[i] * k)));
  }
  return { a, b, k };
}

/** Counts table of two label columns, with all-zero rows and columns dropped (a chi-square cannot use them). */
export function labelTable(a: number[], b: number[], k: number) {
  const t = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  a.forEach((x, i) => { t[x][b[i]]++; });
  const rows = t.filter((r) => r.some((c) => c > 0));
  const cols = [...Array(k).keys()].filter((j) => rows.some((r) => r[j] > 0));
  return rows.map((r) => cols.map((j) => r[j]));
}

/* ---------- a link of any shape (distance correlation, MIC, xi, Phi-K) ---------- */

export const shapeParams = (): SliderSpec[] => [
  { key: 'shape', label: 'Shape of the link (0 line, 1 U, 2 wave)', min: 0, max: 2, step: 1, default: 1, meaning: 'The pattern that links the columns: straight line, U or wave.', fromData: 'Plot the two columns and note whether the dots form a line, a U or a wave.' },
  { key: 'strength', label: 'Strength of the link', min: 0, max: 1, step: 0.05, default: 0.9, meaning: 'How tightly the dots follow the pattern.', fromData: 'Plot the two columns against each other: count the rows far from the trend line.' },
  { key: 'noise', label: 'Scatter around the pattern', min: 0, max: 2, step: 0.1, default: 0.5, meaning: 'How far rows stray from the pattern for reasons you cannot explain.', fromData: 'Check how far rows sit above or below the visible pattern in your scatter chart.' },
  { key: 'n', label: 'Number of points', min: 20, max: 300, step: 10, default: 100, meaning: 'How many rows enter the score.', fromData: 'The row count of your two columns after you remove blanks.' },
];

/** How a method's score is bent by the sample size: `gain` scales it, `lose` shrinks it on small samples, `floor` adds a small-sample bump. */
export type ScoreBias = { gain: number; lose: number; floor: number };

/**
 * Illustrative only. Dots follow a line, a U or a wave plus noise. The score is a made-up curve of
 * signal-to-noise bent by `bias`; Pearson's r is the real calculation on the same dots, for contrast.
 */
export function anyShape(p: Params, rng: Rng, bias: ScoreBias) {
  const u = draw(300, () => rng.next()), z = draw(300, () => rng.normal()), jit = rng.normal();
  const n = Math.round(p.n), points: [number, number][] = [];
  const base = (x: number) => (p.shape === 0 ? x : p.shape === 1 ? 2 * (x * x - 1 / 3) : Math.sin(2 * Math.PI * x));
  const sd = p.shape === 0 ? Math.sqrt(1 / 3) : p.shape === 1 ? 0.596 : Math.SQRT1_2;
  for (let i = 0; i < n; i++) { const x = 2 * u[i] - 1; points.push([x, p.strength * base(x) + 0.5 * p.noise * z[i]]); }
  const snr = (p.strength * sd) / Math.max(0.5 * p.noise, 1e-9), s = (snr * snr) / (1 + snr * snr);
  const score = clamp01(bias.gain * s * (1 - bias.lose / n) + bias.floor / Math.sqrt(n) + 0.02 * jit);
  const r = pearson(points.map((q) => q[0]), points.map((q) => q[1])).r;
  return { values: { score, pearson: r, n }, chart: { type: 'scatter' as const, points } };
}

export const shapeRules = (what: string): VerdictRule[] => [
  { when: 'the score is 0.6 or higher', metric: 'score', op: 'gte', value: 0.6, means: `strong link: ${what} reads Y from X closely, whatever the shape` },
  { when: 'the score is 0.3 to 0.6', metric: 'score', op: 'gte', value: 0.3, means: `some link: ${what} sees a pattern, but with a lot of scatter` },
  { when: 'the score is below 0.3', metric: 'score', op: 'lt', value: 0.3, means: 'little or no link: X tells you almost nothing about Y' },
];

/* ---------- shopping baskets (Apriori, FP-Growth, association rules) ---------- */

export const basketParams = (): SliderSpec[] => [
  { key: 'baskets', label: 'Number of baskets', min: 50, max: 500, step: 10, default: 200, meaning: 'How many orders or baskets are in the data.', fromData: 'The number of distinct order ids in your transaction table.' },
  { key: 'pull', label: 'How strongly A pulls B into the basket', min: 0, max: 1, step: 0.05, default: 0.6, meaning: 'How much buying A makes buying B more likely.', fromData: 'Compare the share of baskets with B among baskets with A against all baskets.' },
  { key: 'pop', label: 'How popular item A is (%)', min: 5, max: 60, step: 5, default: 30, meaning: 'The share of baskets that contain item A.', fromData: 'Baskets containing item A divided by all baskets, from your order table.' },
  { key: 'minSupport', label: 'Minimum support (% of baskets)', min: 2, max: 40, step: 1, default: 10, meaning: 'The smallest share of baskets a combination must appear in to count.', fromData: 'Count the baskets in your file; pick a share such as 1 percent of that count, then adjust.' },
  { key: 'minConf', label: 'Minimum confidence (%)', min: 10, max: 90, step: 5, default: 50, meaning: 'How often B must follow A for a rule to count.', fromData: 'Baskets with both A and B divided by baskets with A, from your order table.' },
];

const ITEMS = 8, OTHER = [0.45, 0.35, 0.25, 0.2, 0.15, 0.1];
const SETS = (() => { const m: number[] = []; for (let x = 1; x < 1 << ITEMS; x++) if (x.toString(2).replace(/0/g, '').length <= 3) m.push(x); return m; })();
const size = (m: number) => m.toString(2).replace(/0/g, '').length;

/** Baskets of 8 items. Item A (0) and item B (1) are the pair we care about; the other six are independent. Counts every 1-, 2- and 3-item set. */
export function baskets(p: Params, rng: Rng) {
  const u = draw(500 * ITEMS, () => rng.next());
  const n = Math.round(p.baskets), bag: number[] = [];
  for (let i = 0; i < n; i++) {
    const row = u.slice(i * ITEMS, (i + 1) * ITEMS);
    const a = row[0] < p.pop / 100;
    let mask = a ? 1 : 0;
    if (row[1] < (a ? 0.3 + 0.6 * p.pull : 0.3)) mask |= 2;
    OTHER.forEach((q, j) => { if (row[2 + j] < q) mask |= 1 << (2 + j); });
    bag.push(mask);
  }
  const count = new Map<number, number>();
  for (const m of SETS) count.set(m, bag.filter((b) => (b & m) === m).length);
  const need = Math.ceil((p.minSupport / 100) * n);
  const frequent = SETS.filter((m) => count.get(m)! >= need);
  const f1 = frequent.filter((m) => size(m) === 1), f2 = new Set(frequent.filter((m) => size(m) === 2));
  const pairsTested = (f1.length * (f1.length - 1)) / 2;
  const triplesTested = SETS.filter((m) => size(m) === 3 && subPairs(m).every((q) => f2.has(q))).length; // Apriori only tries a triple whose pairs are all frequent
  const sA = count.get(1)! / n, sB = count.get(2)! / n, sAB = count.get(3)! / n;
  const conf = sA > 0 ? sAB / sA : NaN;
  const rules = [...f2].reduce((s, m) => s + ruleCount(m, count, need, p.minConf), 0);
  return { n, count, frequent, sets: { f1: f1.length, f2: f2.size, f3: frequent.filter((m) => size(m) === 3).length }, pairsTested, triplesTested, sA, sB, sAB, conf, lift: conf / sB, rules };
}
function subPairs(m: number) { const bits = [...Array(ITEMS).keys()].filter((j) => m & (1 << j)); return [[0, 1], [0, 2], [1, 2]].map(([x, y]) => (1 << bits[x]) | (1 << bits[y])); }
/** Rules X → Y from one frequent pair that clear the confidence bar (each direction counts). */
function ruleCount(m: number, count: Map<number, number>, need: number, minConf: number) {
  const bits = [...Array(ITEMS).keys()].filter((j) => m & (1 << j)).map((j) => 1 << j);
  return bits.filter((x) => count.get(m)! / count.get(x)! >= minConf / 100 && count.get(x)! >= need).length;
}
