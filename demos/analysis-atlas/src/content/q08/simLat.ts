import { purity } from '../../lib/stats/cluster';
import { cca, correspondence, pca, pls1 } from '../../lib/stats/dimred';
import type { ChartData, Outputs, Params, Rng, SliderSpec, VerdictRule } from '../types';

export { tex } from '../q06/sim';

const N = 150, W = 12, SHUFFLES = 8;
const draw = (n: number, f: () => number) => Array.from({ length: n }, f);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const corr = (a: number[], b: number[]) => {
  const ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length;
  const sab = a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0), saa = a.reduce((s, v) => s + (v - ma) ** 2, 0), sbb = b.reduce((s, v) => s + (v - mb) ** 2, 0);
  return sab / Math.sqrt(saa * sbb);
};

/* ---------- sliders ---------- */

export const rowsSlider = (def = 100, min = 40): SliderSpec => ({ key: 'rows', label: 'Rows (people or records)', min, max: N, step: 10, default: def, meaning: 'How many people or records are in the table.', fromData: 'Count the rows in your file after removing duplicates and people who skipped most questions.' });
export const noiseSlider = (def = 0.8): SliderSpec => ({ key: 'noise', label: 'How much answers vary at random', min: 0.2, max: 2, step: 0.2, default: def, meaning: 'How much random variation each column carries beyond the shared pattern.', fromData: 'Check one question column and see how widely answers vary among people who should answer alike.' });

/** Illustrative output: the baseline is exact; the method closes a made-up share `w` (0 to 0.9) of the gap to 100. */
const gap = (baseline: number, w: number, labels: [string, string]): Outputs => {
  const method = baseline + (100 - baseline) * clamp(w, 0, 0.9);
  const chart: ChartData = { type: 'bars', bars: [{ label: labels[0], value: baseline }, { label: labels[1], value: method }] };
  return { values: { gain: method - baseline, baseline, methodScore: method }, chart };
};

/** Verdict rules on the gap in points between the method and its plain baseline. */
export const gainVs = (baseline: string, what: string, better: string, same: string, cut = 10): VerdictRule[] => [
  { when: `the method ${what} by more than ${cut} points more than ${baseline}`, metric: 'gain', op: 'gt', value: cut, means: better },
  { when: `the method is within ${cut} points of ${baseline}`, metric: 'gain', op: 'abs-lt', value: cut, means: same },
];

/* ---------- real sandbox: CCA ---------- */

/**
 * Two sets of columns that both follow two shared hidden drivers, plus noise. The canonical correlations are exact (see `cca`).
 * The "chance" row repeats the same calculation after shuffling the rows of the second set (average of 8 shuffles), so any link is gone: what is left is the
 * correlation CCA finds by luck alone. Every random draw is fixed up front, so moving a slider moves the same rows.
 */
export function ccaRun(p: Params, rng: Rng): Outputs {
  const lx = draw(W * 2, () => rng.normal()), ly = draw(W * 2, () => rng.normal()), z = draw(N * 2, () => rng.normal());
  const ex = draw(N * W, () => rng.normal()), ey = draw(N * W, () => rng.normal()), u = draw(N * SHUFFLES, () => rng.next());
  const n = Math.round(p.rows), c = Math.round(p.cols);
  const set = (l: number[], e: number[]) => Array.from({ length: n }, (_, i) => Array.from({ length: c }, (_, j) =>
    p.link * (l[2 * j] * z[2 * i] + l[2 * j + 1] * z[2 * i + 1]) + p.noise * e[i * W + j]));
  const X = set(lx, ex), Y = set(ly, ey);
  const real = cca(X, Y).corr;
  const luck = Array.from({ length: SHUFFLES }, (_, s) => { // one shuffle is too noisy to call "luck", so average a few
    const order = u.slice(s * N, s * N + n).map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).map((o) => o[1]);
    return cca(X, order.map((i) => Y[i])).corr[0];
  }).reduce((t, v) => t + v, 0) / SHUFFLES;
  const chart: ChartData = { type: 'bars', bars: [...real.map((v, i) => ({ label: `Pair ${i + 1}`, value: v })), { label: 'Pair 1 by luck', value: luck }] };
  return { values: { r1: real[0], r2: real[1] ?? NaN, chance: luck, excess: real[0] - luck }, chart };
}

/* ---------- real sandbox: correspondence analysis ---------- */

/**
 * A table of counts, rows by columns, where `pull` bends each cell's chance away from "rows and columns are unrelated".
 * Every cell starts with one count, so no row or column is empty. Total inertia, the share on each axis and chi-square are exact.
 */
export function caRun(p: Params, rng: Rng): Outputs {
  const u = draw(1000, () => rng.next()), bend = draw(25, () => 2 * rng.next() - 1), rm = draw(5, () => 0.5 + rng.next()), cm = draw(5, () => 0.5 + rng.next());
  const R = Math.round(p.rows), C = Math.round(p.cols), n = Math.round(p.count);
  const w = Array.from({ length: R * C }, (_, k) => rm[Math.floor(k / C)] * cm[k % C] * (1 + p.pull * bend[Math.floor(k / C) * 5 + (k % C)])), tot = w.reduce((s, v) => s + v, 0);
  const T = Array.from({ length: R }, () => Array<number>(C).fill(1));
  for (let t = 0; t < n; t++) {
    let k = 0, acc = w[0] / tot;
    while (acc < u[t] && k < R * C - 1) acc += w[++k] / tot;
    T[Math.floor(k / C)][k % C] += 1;
  }
  const r = correspondence(T), share = r.inertias.map((v) => (100 * v) / r.total);
  const chart: ChartData = { type: 'bars', bars: share.map((v, i) => ({ label: `Axis ${i + 1}`, value: v })) };
  return { values: { total: r.total, axis1: share[0], chi2: r.chi2, p: r.p }, chart };
}

/* ---------- real sandbox: PLS ---------- */

/**
 * Columns driven by a loud hidden factor that has nothing to do with the outcome, and by a quiet one that does. One component of PLS and one
 * of PCA are both exact (see `pls1`, `pca`); the outcome's R-squared in each is compared in points.
 */
export function plsRun(p: Params, rng: Rng): Outputs {
  const load = draw(W, () => 0.6 + rng.next()), zl = draw(N, () => rng.normal()), zq = draw(N, () => rng.normal()), e = draw(N * W, () => rng.normal()), ey = draw(N, () => rng.normal());
  const n = Math.round(p.rows), c = Math.round(p.cols);
  const X = Array.from({ length: n }, (_, i) => Array.from({ length: c }, (_, j) => (j % 2 === 0 ? p.loud * zl[i] : zq[i]) * load[j] + p.noise * e[i * W + j]));
  const y = Array.from({ length: n }, (_, i) => zq[i] + 0.3 * ey[i]);
  const pls = 100 * pls1(X, y).r2, pc1 = pca(X, 1).scores.map((s) => s[0]), pcr = 100 * corr(pc1, y) ** 2;
  const chart: ChartData = { type: 'bars', bars: [{ label: 'One PCA component', value: pcr }, { label: 'One PLS component', value: pls }] };
  return { values: { gain: pls - pcr, pcr, pls }, chart };
}

/* ---------- illustrative sandboxes ---------- */

/**
 * Columns from `traits` hidden traits, each column with its own amount of unique noise. PCA's best match to each hidden trait (average
 * absolute correlation, in points) is exact. How much more factor analysis recovers is a made-up weight that grows as the noise gets
 * more uneven across columns, because PCA treats noise as signal while factor analysis sets it aside.
 */
export function faRun(p: Params, rng: Rng): Outputs {
  const load = draw(W * 3, () => 0.5 + rng.next()), z = draw(N * 3, () => rng.normal()), e = draw(N * W, () => rng.normal()), sd = draw(W, () => rng.next());
  const n = Math.round(p.rows), c = Math.round(p.cols), q = Math.round(p.traits);
  const X = Array.from({ length: n }, (_, i) => Array.from({ length: c }, (_, j) =>
    Array.from({ length: q }, (_, f) => (j % q === f ? load[j * 3 + f] : 0.15 * load[j * 3 + f]) * z[i * 3 + f]).reduce((s, v) => s + v, 0) + p.noise * (0.3 + p.uneven * 3 * sd[j]) * e[i * W + j]));
  const sc = pca(X, q).scores, best = Array.from({ length: q }, (_, f) => Math.max(...sc[0].map((_, k) => Math.abs(corr(z.slice(0, n * 3).filter((_, t) => t % 3 === f), sc.map((r) => r[k]))))));
  return gap(100 * (best.reduce((s, v) => s + v, 0) / q), 0.9 * p.uneven * (1 - 0.3 * clamp(p.noise / 2, 0, 1)), ['Plain PCA', 'Factor analysis']);
}

/**
 * Right and wrong answers from the Rasch model: a person with ability a gets item j right with chance 1 / (1 + e^-(a - b_j)). The correlation
 * between the plain right-answer count and true ability (in points) is exact. How much better IRT ranks people is a made-up weight that
 * grows with how different the items' difficulty and sharpness are, because the plain count treats every item as equal.
 */
export function irtRun(p: Params, rng: Rng): Outputs {
  const ability = draw(N, () => rng.normal()), b = draw(W + 8, () => rng.normal()), a = draw(W + 8, () => rng.next() - 0.5), u = draw(N * (W + 8), () => rng.next());
  const n = Math.round(p.people), m = Math.round(p.items);
  const score = Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => (u[i * (W + 8) + j] < sigmoid((1 + p.sharp * a[j] * 1.5) * (ability[i] - p.spread * b[j])) ? 1 : 0) as number).reduce((s, v) => s + v, 0));
  return gap(100 * Math.abs(corr(score, ability.slice(0, n))), clamp(0.15 + 0.2 * p.spread + 0.4 * p.sharp - 0.01 * m, 0, 1), ['Plain right-answer count', 'IRT ability score']);
}

/**
 * People in hidden types answer yes/no questions, each type with its own yes-chance per question. The share of people put in the right
 * type by splitting the plain count of yes answers into equal groups (purity, in points) is exact. How much of the rest LCA recovers is a
 * made-up weight that grows with how different the types are and with the number of questions.
 */
export function lcaRun(p: Params, rng: Rng): Outputs {
  const sign = draw(4 * W, () => (rng.next() < 0.5 ? -1 : 1)), u = draw(N * W, () => rng.next());
  const n = Math.round(p.rows), q = Math.round(p.questions), k = Math.round(p.classes);
  const truth = Array.from({ length: n }, (_, i) => Math.floor((i * k) / n));
  const yes = truth.map((g, i) => Array.from({ length: q }, (_, j) => (u[i * W + j] < 0.5 + 0.45 * p.sep * sign[g * W + j] ? 1 : 0) as number).reduce((s, v) => s + v, 0));
  const order = yes.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0] || x[1] - y[1]), label = Array<number>(n).fill(0);
  order.forEach(([, i], rank) => { label[i] = Math.floor((rank * k) / n); });
  return gap(100 * purity(label, truth), 0.9 * p.sep * clamp(q / 8, 0.3, 1), ['Split on the plain count of yes answers', 'Latent class analysis']);
}
