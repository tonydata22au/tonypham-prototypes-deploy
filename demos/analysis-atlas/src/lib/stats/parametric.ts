import { fSf, tCdf } from '../distributions';
import { ols } from './ols';

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
const mean = (a: number[]) => sum(a) / a.length;
const svar = (a: number[]) => { const m = mean(a); return sum(a.map((v) => (v - m) ** 2)) / (a.length - 1); };
const NO_SPREAD = 1e-12; // below this a column is constant, so the test has nothing to measure
const tP = (t: number, df: number) => 2 * (1 - tCdf(Math.abs(t), df));
const T_BAD = { t: NaN, df: NaN, p: NaN, diff: NaN, se: NaN };

function tFrom(diff: number, se: number, df: number) {
  if (!(se > NO_SPREAD) || !(df > 0)) return { ...T_BAD, diff };
  const t = diff / se;
  return { t, df, p: tP(t, df), diff, se };
}

/** scipy.stats.ttest_1samp */
export const oneSampleT = (a: number[], mu: number) =>
  a.length < 2 ? T_BAD : tFrom(mean(a) - mu, Math.sqrt(svar(a) / a.length), a.length - 1);

/** scipy.stats.ttest_ind: pooled (equal_var=True) or Welch (equal_var=False). */
export function twoSampleT(a: number[], b: number[], equalVar: boolean) {
  if (a.length < 2 || b.length < 2) return T_BAD;
  const [n1, n2, v1, v2] = [a.length, b.length, svar(a), svar(b)], diff = mean(a) - mean(b);
  if (equalVar) {
    const sp2 = ((n1 - 1) * v1 + (n2 - 1) * v2) / (n1 + n2 - 2);
    return tFrom(diff, Math.sqrt(sp2 * (1 / n1 + 1 / n2)), n1 + n2 - 2);
  }
  const q1 = v1 / n1, q2 = v2 / n2;
  return tFrom(diff, Math.sqrt(q1 + q2), (q1 + q2) ** 2 / (q1 ** 2 / (n1 - 1) + q2 ** 2 / (n2 - 1)));
}

/** scipy.stats.ttest_rel: a one-sample t on the differences. */
export const pairedT = (a: number[], b: number[]) => (a.length !== b.length ? T_BAD : oneSampleT(a.map((v, i) => v - b[i]), 0));

/** scipy.stats.f_oneway */
export function anova(groups: number[][]) {
  const bad = { f: NaN, df1: NaN, df2: NaN, p: NaN, ssb: NaN, ssw: NaN };
  const N = sum(groups.map((g) => g.length)), k = groups.length;
  if (k < 2 || groups.some((g) => g.length < 1) || N - k < 1) return bad;
  const grand = sum(groups.map(sum)) / N;
  const ssb = sum(groups.map((g) => g.length * (mean(g) - grand) ** 2));
  const ssw = sum(groups.map((g) => { const m = mean(g); return sum(g.map((v) => (v - m) ** 2)); }));
  if (!(ssw > NO_SPREAD)) return { ...bad, ssb, ssw };
  const f = ssb / (k - 1) / (ssw / (N - k));
  return { f, df1: k - 1, df2: N - k, p: fSf(f, k - 1, N - k), ssb, ssw };
}

/** F = var(a) / var(b), p = 2 min(cdf, sf) (the reference call in the brief). */
export function fTest(a: number[], b: number[]) {
  if (a.length < 2 || b.length < 2 || !(svar(b) > NO_SPREAD)) return { f: NaN, df1: NaN, df2: NaN, p: NaN };
  const f = svar(a) / svar(b), df1 = a.length - 1, df2 = b.length - 1, sf = fSf(f, df1, df2);
  return { f, df1, df2, p: Math.min(1, 2 * Math.min(sf, 1 - sf)) };
}

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** scipy.stats.levene(center='median'): a one-way ANOVA on distances from each group's median. */
export function levene(groups: number[][]) {
  const r = anova(groups.map((g) => { const m = median(g); return g.map((v) => Math.abs(v - m)); }));
  return { w: r.f, df1: r.df1, df2: r.df2, p: r.p };
}

/** statsmodels ttost_ind(usevar='pooled'): both one-sided tests must pass, so p is the larger one. */
export function tost(a: number[], b: number[], low: number, upp: number) {
  const r = twoSampleT(a, b, true);
  if (!Number.isFinite(r.p)) return { p: NaN, pLower: NaN, pUpper: NaN, diff: r.diff, se: r.se, df: r.df };
  const pLower = 1 - tCdf((r.diff - low) / r.se, r.df), pUpper = tCdf((r.diff - upp) / r.se, r.df);
  return { p: Math.max(pLower, pUpper), pLower, pUpper, diff: r.diff, se: r.se, df: r.df };
}

/** Two groups (0/1) and one covariate: the group gap at the same covariate value (OLS y ~ group + covariate). */
export function ancova(y: number[], group: number[], cov: number[]) {
  const bad = { adjDiff: NaN, se: NaN, p: NaN, slope: NaN };
  if (y.length < 4 || !(svar(cov) > NO_SPREAD)) return bad;
  try {
    const r = ols(y.map((_, i) => [1, group[i], cov[i]]), y, ['const', 'group', 'cov']);
    return { adjDiff: r.coef.group, se: r.se.group, p: r.p.group, slope: r.coef.cov };
  } catch { return bad; } // a design with no spread is singular
}

/** Wilks' lambda for two outcomes. With p = 2 the F conversion is exact. Matches statsmodels MANOVA. */
export function manova(y1: number[], y2: number[], group: number[]) {
  const bad = { lambda: NaN, f: NaN, df1: NaN, df2: NaN, p: NaN };
  const ids = [...new Set(group)], g = ids.length, N = y1.length;
  if (g < 2 || N - g - 1 < 1) return bad;
  const cross = (u: number[], v: number[], idx: number[]) => { const mu = mean(idx.map((i) => u[i])), mv = mean(idx.map((i) => v[i])); return sum(idx.map((i) => (u[i] - mu) * (v[i] - mv))); };
  const all = y1.map((_, i) => i);
  const W = [[0, 0], [0, 0]];
  for (const id of ids) {
    const idx = all.filter((i) => group[i] === id);
    W[0][0] += cross(y1, y1, idx); W[0][1] += cross(y1, y2, idx); W[1][1] += cross(y2, y2, idx);
  }
  const T = [[cross(y1, y1, all), cross(y1, y2, all)], [0, cross(y2, y2, all)]];
  const detW = W[0][0] * W[1][1] - W[0][1] ** 2, detT = T[0][0] * T[1][1] - T[0][1] ** 2;
  if (!(detW > NO_SPREAD) || !(detT > NO_SPREAD)) return bad;
  const lambda = detW / detT, rt = Math.sqrt(lambda), df1 = 2 * (g - 1), df2 = 2 * (N - g - 1);
  const f = ((1 - rt) / rt) * (df2 / df1);
  return { lambda, f, df1, df2, p: fSf(f, df1, df2) };
}
