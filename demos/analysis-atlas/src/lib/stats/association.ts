import { pearson } from './correlation';
import { chiSquare } from './nonparametric';

/** Point-biserial r = Pearson r between a 0/1 column and a number column (scipy.stats.pointbiserialr). NaN if one group is empty. */
export function pointBiserial(bin: number[], val: number[]) {
  const n1 = bin.filter((b) => b === 1).length, n0 = bin.length - n1;
  const mean = (g: number) => { const v = val.filter((_, i) => (bin[i] === 1) === (g === 1)); return v.reduce((s, a) => s + a, 0) / v.length; };
  if (!n1 || !n0) return { r: NaN, p: NaN, n: bin.length, n1, n0, mean1: NaN, mean0: NaN };
  const { r, p } = pearson(bin, val);
  return { r, p, n: bin.length, n1, n0, mean1: mean(1), mean0: mean(0) };
}

/** Cramér's V = sqrt(χ² / (n · (min(rows, cols) − 1))), no bias correction (scipy.stats.contingency.association). NaN for a 1-row table or no data. */
export function cramersV(t: number[][]) {
  const n = t.flat().reduce((s, a) => s + a, 0), k = Math.min(t.length, t[0]?.length ?? 0) - 1;
  if (k < 1 || n === 0) return { v: NaN, chi2: NaN, p: NaN, df: NaN, n };
  const c = chiSquare(t);
  return { v: Math.sqrt(c.stat / (n * k)), chi2: c.stat, p: c.p, df: c.df, n };
}

/** Mutual information of two label columns in nats, and its arithmetic-mean-normalised form (sklearn mutual_info_score / normalized_mutual_info_score). */
export function mutualInformation(a: number[], b: number[]) {
  const n = a.length, bad = { nats: NaN, bits: NaN, nmi: NaN, hA: NaN, hB: NaN };
  if (n === 0 || b.length !== n) return bad;
  const count = (keys: string[]) => keys.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>());
  const ca = count(a.map(String)), cb = count(b.map(String)), cab = count(a.map((v, i) => `${v}|${b[i]}`));
  let nats = 0;
  for (const [k, c] of cab) { const [x, y] = k.split('|'); nats += (c / n) * Math.log((c * n) / (ca.get(x)! * cb.get(y)!)); }
  const H = (m: Map<string, number>) => -[...m.values()].reduce((s, c) => s + (c / n) * Math.log(c / n), 0);
  const hA = H(ca), hB = H(cb);
  // With one side constant there is nothing to share, so the normalised score is undefined (sklearn returns 1 for two constants).
  return { nats: Math.max(0, nats), bits: Math.max(0, nats) / Math.LN2, nmi: hA + hB > 0 && hA > 0 && hB > 0 ? Math.max(0, nats) / ((hA + hB) / 2) : NaN, hA, hB };
}
