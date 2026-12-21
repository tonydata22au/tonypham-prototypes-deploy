import { neighbourOverlap, pca } from '../../lib/stats/dimred';
import type { ChartData, Outputs, Params, Rng, SliderSpec, VerdictRule } from '../types';

export { tex } from '../q06/sim';
export { sat } from './sim';

const N = 150, COLS = 12, DRIVERS = 4;
const draw = (n: number, f: () => number) => Array.from({ length: n }, f);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/* ---------- sliders ---------- */

export const colsSlider = (def = 8): SliderSpec => ({ key: 'cols', label: 'Columns in the table', min: 4, max: COLS, step: 1, default: def, meaning: 'How many number columns the table has.', fromData: 'Count the number columns in your file, leaving out ID and date columns.' });
export const rowsSlider = (def = 100): SliderSpec => ({ key: 'rows', label: 'Rows in the table', min: 40, max: N, step: 10, default: def, meaning: 'How many rows (customers, products or events) the table has.', fromData: 'Count the rows in your file after removing duplicates and blank rows.' });
export const noiseSlider = (def = 0.3): SliderSpec => ({ key: 'noise', label: 'How much each column varies at random', min: 0, max: 2, step: 0.1, default: def, meaning: 'How much random scatter hides the real pattern in every column.', fromData: 'Check a column that should barely differ between similar rows, and see how far its values scatter.' });
export const bendSlider = (def = 0.7): SliderSpec => ({ key: 'bend', label: 'How bent the data is (0 = a flat sheet)', min: 0, max: 1, step: 0.1, default: def, meaning: 'How strongly the rows curl away from a flat sheet into a curved surface.', fromData: 'Take two columns you expect to be related and check whether their link flattens or reverses at high values.' });
export const neighbourSlider = (key: string, label: string, def: number): SliderSpec => ({ key, label, min: 5, max: 50, step: 5, default: def, meaning: 'How many nearby rows each row compares itself with; larger values favour the wider layout.', fromData: 'Count the rows in your smallest segment of interest and keep this well below it.' });

/* ---------- real sandbox: PCA ---------- */

/**
 * Columns that are made from `drivers` hidden drivers plus noise. PCA is exact: the share of the variety in each component comes from
 * the covariance matrix. Every random draw is fixed up front, so moving a slider moves the same rows and never reshuffles them.
 */
export function pcaRun(p: Params, rng: Rng): Outputs {
  const load = draw(COLS * DRIVERS, () => rng.normal()), z = draw(N * DRIVERS, () => rng.normal()), e = draw(N * COLS, () => rng.normal());
  const n = Math.round(p.rows), c = Math.round(p.cols), d = Math.round(p.drivers);
  const X = Array.from({ length: n }, (_, i) => Array.from({ length: c }, (_, j) =>
    Array.from({ length: d }, (_, f) => load[j * DRIVERS + f] * z[i * DRIVERS + f]).reduce((s, v) => s + v, 0) + p.noise * e[i * COLS + j]));
  const r = pca(X, c), share = r.ratio.map((v) => 100 * v);
  let run = 0;
  const k90 = share.findIndex((v) => ((run += v), run >= 90 - 1e-9)) + 1;
  const chart: ChartData = { type: 'bars', bars: share.map((v, i) => ({ label: `PC${i + 1}`, value: v })) };
  return { values: { top2: share[0] + (share[1] ?? 0), pc1: share[0], k90: k90 || NaN, drivers: d }, chart };
}

/* ---------- verdict rules ---------- */

/** On a "points better than plain PCA" metric. */
export const gainRules = (what: string, better: string, same: string, cut = 10): VerdictRule[] => [
  { when: `the method ${what} by more than ${cut} points more than plain PCA`, metric: 'gain', op: 'gt', value: cut, means: better },
  { when: `the method is within ${cut} points of plain PCA`, metric: 'gain', op: 'abs-lt', value: cut, means: same },
];

/* ---------- illustrative sandboxes ---------- */

const out = (baseline: number, w: number, labels: [string, string]): Outputs => {
  const method = baseline + (100 - baseline) * clamp(w, 0, 0.9);
  const chart: ChartData = { type: 'bars', bars: [{ label: labels[0], value: baseline }, { label: labels[1], value: method }] };
  return { values: { gain: method - baseline, baseline, methodScore: method }, chart };
};

/**
 * A sheet of rows rolled into a curve across the columns. Plain PCA's flat 2-D map and the share of each row's 5 closest neighbours it keeps are exact.
 * How much of the rest the method rescues is a made-up weight `w` (0 to 0.9) that grows with the bend, so it is flagged illustrative.
 */
export function mapRun(p: Params, rng: Rng, w: (q: Params) => number): Outputs {
  const a = draw(COLS * 2, () => rng.normal()), f = draw(COLS, () => 1 + 2 * rng.next()), ph = draw(COLS, () => 6.28 * rng.next());
  const u = draw(N * 2, () => rng.next()), e = draw(N * COLS, () => rng.normal());
  const n = Math.round(p.rows), c = Math.round(p.cols);
  const X = Array.from({ length: n }, (_, i) => Array.from({ length: c }, (_, j) =>
    a[2 * j] * u[2 * i] + a[2 * j + 1] * u[2 * i + 1] + p.bend * 3 * Math.sin(f[j] * 6.28 * u[2 * i] + ph[j]) + p.noise * 0.5 * e[i * COLS + j]));
  const base = 100 * neighbourOverlap(X, pca(X, 2).scores);
  return out(base, w(p), ['Plain PCA map', 'This method']);
}

/**
 * Hidden signals mixed into the columns. Plain PCA's best match to each hidden signal (average absolute correlation, in points) is exact.
 * How much cleaner ICA pulls them apart is a made-up weight that falls as the signals look more bell-shaped.
 */
export function icaRun(p: Params, rng: Rng): Outputs {
  const mix = draw(COLS * 4, () => rng.normal()), u = draw(N * 4, () => rng.next() - 0.5), g = draw(N * 4, () => rng.normal()), e = draw(N * COLS, () => rng.normal());
  const n = Math.round(p.rows), c = Math.round(p.cols), q = Math.round(p.sources);
  const S = Array.from({ length: n }, (_, i) => Array.from({ length: q }, (_, s) => (1 - p.bell) * u[i * 4 + s] * 3.46 + p.bell * g[i * 4 + s]));
  const X = S.map((row, i) => Array.from({ length: c }, (_, j) => row.reduce((t, v, s) => t + v * mix[j * 4 + s], 0) + p.noise * 0.3 * e[i * COLS + j]));
  const sc = pca(X, q).scores, corr = (a: number[], b: number[]) => {
    const ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length;
    const sab = a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0), saa = a.reduce((s, v) => s + (v - ma) ** 2, 0), sbb = b.reduce((s, v) => s + (v - mb) ** 2, 0);
    return sab / Math.sqrt(saa * sbb);
  };
  const best = Array.from({ length: q }, (_, s) => Math.max(...sc[0].map((_, k) => Math.abs(corr(S.map((r) => r[s]), sc.map((r) => r[k]))))));
  const base = 100 * (best.reduce((s, v) => s + v, 0) / q);
  return out(base, 0.9 * (1 - p.bell) * (1 - 0.3 * p.noise), ['Plain PCA', 'ICA']);
}

/**
 * Rows built by adding up a few positive building blocks. The share of PCA's building-block weights that carry no minus sign is exact.
 * NMF allows no minus signs by design, so its share is 100. How well it fits is not modelled, which is why this is flagged illustrative.
 */
export function nmfRun(p: Params, rng: Rng): Outputs {
  const H = draw(4 * COLS, () => (rng.next() < 0.4 ? 1 + rng.next() : 0)), W = draw(N * 4, () => rng.next() ** 2), e = draw(N * COLS, () => rng.normal());
  const n = Math.round(p.rows), c = Math.round(p.cols), q = Math.round(p.parts);
  const X = Array.from({ length: n }, (_, i) => Array.from({ length: c }, (_, j) =>
    Math.abs(Array.from({ length: q }, (_, s) => W[i * 4 + s] * (H[s * COLS + j] + p.overlap)).reduce((t, v) => t + v, 0) + p.noise * 0.2 * e[i * COLS + j])));
  const comps = pca(X, q).components.flat();
  const base = 100 * (comps.filter((v) => v >= 0).length / comps.length), chart: ChartData = { type: 'bars', bars: [{ label: 'PCA', value: base }, { label: 'NMF', value: 100 }] };
  return { values: { gain: 100 - base, baseline: base, methodScore: 100 }, chart };
}
