import { kmeans, kmeansPlusPlus, purity, silhouette } from '../../lib/stats/cluster';
import type { ChartData, Outputs, Params, Rng, SliderSpec, VerdictRule } from '../types';

export { tex } from '../q06/sim';

const POOL = 400;
const draw = (n: number, f: () => number) => Array.from({ length: n }, f);

/* ---------- sliders ---------- */

export const gapSlider = (def = 6): SliderSpec => ({ key: 'gap', label: 'Distance between group centres', min: 0, max: 10, step: 0.5, default: def, meaning: 'How far apart the group averages sit; larger means groups are easier to tell apart.', fromData: 'After a first run, compare each segment\'s average on your key column with the others\'.' });
export const spreadSlider = (def = 1): SliderSpec => ({ key: 'spread', label: 'How loose each group is', min: 0.5, max: 3, step: 0.25, default: def, meaning: 'How widely rows scatter around their group\'s centre; larger means blurrier groups.', fromData: 'Check how widely your key column ranges inside each segment you found.' });
export const perSlider = (def = 50): SliderSpec => ({ key: 'per', label: 'Rows per group', min: 20, max: 80, step: 10, default: def, meaning: 'How many rows each hidden group holds.', fromData: 'Count the rows in each segment after removing duplicate rows.' });
export const groupsSlider = (def = 3): SliderSpec => ({ key: 'groups', label: 'Real groups hidden in the data', min: 2, max: 5, step: 1, default: def, meaning: 'How many separate groups truly exist in the data.', fromData: 'Count the customer segments or product types your team already uses.' });
export const oddSlider = (label = 'How bent the groups are (0 = round)', def = 0.5): SliderSpec => ({ key: 'odd', label, min: 0, max: 1, step: 0.1, default: def, meaning: 'How far groups depart from round blobs: stretched, bent or chain-like.', fromData: 'Compare how widely two of your columns range inside one segment; very different ranges mean a stretched group.' });
export const straysSlider = (def = 10): SliderSpec => ({ key: 'strays', label: 'Stray rows that belong to no group (%)', min: 0, max: 30, step: 5, default: def, meaning: 'Share of rows that belong to no group, scattered between the groups.', fromData: 'Count the rows far from every segment centre, then divide by the total rows in your file.' });
export const densitySlider = (def = 0.5): SliderSpec => ({ key: 'density', label: 'How unevenly crowded the groups are', min: 0, max: 1, step: 0.1, default: def, meaning: 'How much tighter some groups pack their rows than others.', fromData: 'Count the rows in each segment and compare how widely each ranges on your key column.' });
export const unitSlider = (key: string, label: string, def: number): SliderSpec => ({ key, label, min: 0, max: 1, step: 0.1, default: def });

/* ---------- planted groups ---------- */

/**
 * Rows from `groups` hidden groups on a circle, each a bell-shaped cloud, optionally bent (`odd`) and diluted with stray rows (`strays` %).
 * Every random draw is fixed up front, so moving a slider moves the same rows and never reshuffles them.
 */
export function cloud(p: Params, rng: Rng) {
  const z = draw(2 * POOL, () => rng.normal()), u = draw(2 * POOL, () => rng.next()), w = draw(POOL, () => rng.next());
  const G = Math.round(p.groups), per = Math.round(p.per ?? 50), spread = p.spread ?? 1, odd = p.odd ?? 0, strays = (p.strays ?? 0) / 100, R = p.gap;
  const X: number[][] = [], truth: number[] = [];
  for (let i = 0; i < G * per; i++) {
    const g = Math.floor(i / per);
    if (w[i] < strays) { X.push([(u[2 * i] - 0.5) * (2 * R + 12), (u[2 * i + 1] - 0.5) * (2 * R + 12)]); truth.push(G); continue; }
    const a = (2 * Math.PI * g) / G, sd = spread * (g === 0 ? 1 + 2 * (p.density ?? 0) : 1), lx = z[2 * i] * sd * (1 + 2 * odd), ly = z[2 * i + 1] * sd + odd * 0.35 * lx * lx / (sd + 0.5);
    X.push([R * Math.cos(a) + lx, R * Math.sin(a) + ly]);
    truth.push(g);
  }
  return { X, truth };
}

/** Plain K-means with k-means++ starts, best of 5 by inertia. */
export function bestKmeans(X: number[][], k: number, rng: Rng) {
  let best = kmeans(X, kmeansPlusPlus(X, k, rng), 100);
  for (let r = 1; r < 5; r++) { const t = kmeans(X, kmeansPlusPlus(X, k, rng), 100); if (t.inertia < best.inertia) best = t; }
  return best;
}

/* ---------- verdict rules ---------- */

/** On a "points of rows placed right, beyond plain K-means" metric. */
export const gainRules = (better: string, same: string, cut = 10): VerdictRule[] => [
  { when: `the method puts more than ${cut} points more of the rows in the right group than plain K-means`, metric: 'gain', op: 'gt', value: cut, means: better },
  { when: `the method is within ${cut} points of plain K-means`, metric: 'gain', op: 'abs-lt', value: cut, means: same },
];

/* ---------- real sandbox: k-means ---------- */

/** Hidden groups, K-means asked for k of them. Silhouette and the share of rows in a group that is mostly one hidden group are exact. */
export function kmeansRun(p: Params, rng: Rng): Outputs {
  const { X, truth } = cloud({ ...p, odd: 0, strays: 0 }, rng), k = Math.round(p.k), fit = bestKmeans(X, k, rng);
  const elbow = Array.from({ length: 8 }, (_, i) => ({ label: `k = ${i + 1}`, value: bestKmeans(X, i + 1, rng).inertia }));
  const chart: ChartData = { type: 'bars', bars: elbow.filter((b) => Number.isFinite(b.value)) };
  return { values: { silhouette: silhouette(X, fit.labels), inertia: fit.inertia, purity: purity(fit.labels, truth), k }, chart };
}

/* ---------- illustrative sandboxes ---------- */

/**
 * Plain K-means (asked for the true number of groups) and the share of rows it puts in a group that is mostly one hidden group are exact.
 * How much of the rest the method rescues is a made-up weight `w` (0 to 0.9) that grows with the conditions the method is built for,
 * so it is flagged illustrative.
 */
export function illustrate(p: Params, rng: Rng, w: (q: Params) => number): Outputs {
  const { X, truth } = cloud(p, rng), base = purity(bestKmeans(X, Math.round(p.groups), rng).labels, truth);
  const wt = Math.min(0.9, Math.max(0, w(p))), method = base + (1 - base) * wt;
  const chart: ChartData = { type: 'bars', bars: [{ label: 'Plain K-means', value: 100 * base }, { label: 'This method', value: 100 * method }] };
  return { values: { gain: 100 * (method - base), kmeansPurity: base, methodPurity: method }, chart };
}

/** A made-up saturating share: x / (x + half), 0 at 0. */
export const sat = (x: number, half: number) => x / (x + half);

/** BIRCH's saving: K-means is run for real on the sample (its pass count is exact); BIRCH reads each row once. Scaling to a big table is the made-up part. */
export function birchRun(p: Params, rng: Rng): Outputs {
  const { X, truth } = cloud({ ...p, per: 50, odd: 0, strays: 0 }, rng), km = bestKmeans(X, Math.round(p.groups), rng), base = purity(km.labels, truth);
  const passes = Math.max(1, km.iters), saved = (passes - 1) * p.rows;
  const chart: ChartData = { type: 'bars', bars: [{ label: 'K-means: rows read (millions)', value: passes * p.rows }, { label: 'BIRCH: rows read (millions)', value: p.rows }] };
  return { values: { saved, passes, kmeansPurity: base, methodPurity: base }, chart };
}
