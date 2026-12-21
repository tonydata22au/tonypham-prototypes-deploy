import { chi2Sf, logGamma, normalCdf } from '../distributions';

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
const NO_SPREAD = 1e-12; // below this the statistic divides by (almost) zero, so the test has nothing to measure
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const logChoose = (n: number, k: number) => logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);

/** Average ranks (ties share the mean rank) and the sum of t³ − t over each run of ties. */
function rankAvg(v: number[]) {
  const idx = v.map((_, i) => i).sort((a, b) => v[a] - v[b]), rank = new Array<number>(v.length);
  let tie = 0;
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && v[idx[j + 1]] === v[idx[i]]) j++;
    for (let k = i; k <= j; k++) rank[idx[k]] = (i + j) / 2 + 1;
    tie += (j - i + 1) ** 3 - (j - i + 1);
    i = j + 1;
  }
  return { rank, tie };
}

const BAD_P = { p: NaN };

/** scipy.stats.mannwhitneyu(method='asymptotic', use_continuity=True). `u` is the U of the first group. */
export function mannWhitney(a: number[], b: number[]) {
  const bad = { u: NaN, z: NaN, p: NaN }, [n1, n2] = [a.length, b.length], n = n1 + n2;
  if (n1 < 1 || n2 < 1 || n < 3) return bad;
  const { rank, tie } = rankAvg([...a, ...b]);
  const u1 = sum(rank.slice(0, n1)) - (n1 * (n1 + 1)) / 2, u = Math.max(u1, n1 * n2 - u1);
  const s2 = ((n1 * n2) / 12) * (n + 1 - tie / (n * (n - 1)));
  if (!(s2 > NO_SPREAD)) return bad;
  const z = (u - (n1 * n2) / 2 - 0.5) / Math.sqrt(s2);
  return { u: u1, z, p: Math.min(1, 2 * (1 - normalCdf(z))) };
}

/** scipy.stats.wilcoxon(zero_method='wilcox', correction=False, method='approx'). `t` is the smaller rank sum. */
export function wilcoxonSignedRank(diffs: number[]) {
  const nz = diffs.filter((v) => v !== 0), n = nz.length, bad = { t: NaN, n, p: NaN };
  if (n < 2) return bad;
  const { rank, tie } = rankAvg(nz.map(Math.abs));
  const plus = sum(rank.filter((_, i) => nz[i] > 0)), minus = (n * (n + 1)) / 2 - plus;
  const v = (n * (n + 1) * (2 * n + 1)) / 24 - tie / 48;
  if (!(v > NO_SPREAD)) return bad;
  const z = Math.abs(plus - (n * (n + 1)) / 4) / Math.sqrt(v);
  return { t: Math.min(plus, minus), n, p: Math.min(1, 2 * (1 - normalCdf(z))) };
}

/** scipy.stats.kruskal */
export function kruskalWallis(groups: number[][]) {
  const bad = { h: NaN, df: NaN, p: NaN }, k = groups.length, N = sum(groups.map((g) => g.length));
  if (k < 2 || groups.some((g) => g.length < 1)) return bad;
  const { rank, tie } = rankAvg(groups.flat());
  let at = 0, h = 0;
  for (const g of groups) { h += sum(rank.slice(at, at + g.length)) ** 2 / g.length; at += g.length; }
  const c = 1 - tie / (N ** 3 - N);
  if (!(c > NO_SPREAD)) return bad;
  h = ((12 / (N * (N + 1))) * h - 3 * (N + 1)) / c;
  return { h, df: k - 1, p: chi2Sf(h, k - 1) };
}

/** scipy.stats.friedmanchisquare: `treatments[j][i]` is subject i under treatment j. */
export function friedman(treatments: number[][]) {
  const bad = { chi: NaN, df: NaN, p: NaN }, k = treatments.length, n = treatments[0]?.length ?? 0;
  if (k < 3 || n < 2 || treatments.some((t) => t.length !== n)) return bad;
  const colSum = new Array<number>(k).fill(0);
  let tie = 0;
  for (let i = 0; i < n; i++) {
    const r = rankAvg(treatments.map((t) => t[i]));
    r.rank.forEach((v, j) => { colSum[j] += v; });
    tie += r.tie;
  }
  const c = 1 - tie / (k * (k * k - 1) * n);
  if (!(c > NO_SPREAD)) return bad;
  const chi = ((12 / (k * n * (k + 1))) * sum(colSum.map((v) => v * v)) - 3 * n * (k + 1)) / c;
  return { chi, df: k - 1, p: chi2Sf(chi, k - 1) };
}

/** Chi-square on a table. 'pearson' is chi2_contingency(correction=False); 'log-likelihood' is the G-test. */
function tableTest(t: number[][], kind: 'pearson' | 'log-likelihood', yates = false) {
  const bad = { stat: NaN, df: NaN, p: NaN }, r = t.length, c = t[0]?.length ?? 0;
  if (r < 2 || c < 2 || t.some((row) => row.length !== c)) return bad;
  const rows = t.map(sum), cols = t[0].map((_, j) => sum(t.map((row) => row[j]))), N = sum(rows);
  if (rows.some((v) => v <= 0) || cols.some((v) => v <= 0)) return bad;
  let stat = 0;
  for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) {
    const e = (rows[i] * cols[j]) / N;
    let o = t[i][j];
    if (yates && r === 2 && c === 2) o += Math.sign(e - o) * Math.min(0.5, Math.abs(e - o)); // scipy applies Yates only when df = 1
    stat += kind === 'pearson' ? (o - e) ** 2 / e : o > 0 ? 2 * o * Math.log(o / e) : 0;
  }
  const df = (r - 1) * (c - 1);
  return { stat, df, p: chi2Sf(stat, df) };
}

/** scipy.stats.chi2_contingency(correction=False) */
export const chiSquare = (t: number[][]) => tableTest(t, 'pearson');

/** scipy.stats.chi2_contingency(correction=False, lambda_='log-likelihood') */
export const gTest = (t: number[][]) => tableTest(t, 'log-likelihood');

/** scipy.stats.median_test (ties='below', correction=True): a chi-square on counts above and at-or-below the grand median. */
export function moodsMedian(groups: number[][]) {
  const bad = { chi: NaN, df: NaN, p: NaN };
  if (groups.length < 2 || groups.some((g) => g.length < 1)) return bad;
  const m = median(groups.flat());
  const r = tableTest([groups.map((g) => g.filter((v) => v > m).length), groups.map((g) => g.filter((v) => v <= m).length)], 'pearson', true);
  return { chi: r.stat, df: r.df, p: r.p };
}

/** scipy.stats.binomtest(k, n, 0.5), two-sided. The binomial is symmetric at 0.5, so the p-value is twice the smaller tail. */
export function signTest(k: number, n: number) {
  if (!(n >= 1) || k < 0 || k > n) return BAD_P;
  const lo = Math.min(k, n - k);
  let tail = 0;
  for (let i = 0; i <= lo; i++) tail += Math.exp(logChoose(n, i) - n * Math.LN2);
  return { p: Math.min(1, 2 * tail) };
}

/** scipy.stats.fisher_exact on a 2×2 table: sample odds ratio and the two-sided p (every table as unlikely or less). */
export function fisherExact(t: number[][]) {
  const [[a, b], [c, d]] = t, r1 = a + b, r2 = c + d, c1 = a + c, n = r1 + r2;
  if (!(n > 0) || r1 === 0 || r2 === 0 || c1 === 0 || c1 === n) return { or: NaN, p: NaN };
  const lp = (x: number) => logChoose(r1, x) + logChoose(r2, c1 - x) - logChoose(n, c1);
  const obs = lp(a);
  let p = 0;
  for (let x = Math.max(0, c1 - r2); x <= Math.min(r1, c1); x++) if (lp(x) <= obs + 1e-7) p += Math.exp(lp(x)); // 1e-7 matches scipy's relative tolerance
  return { or: b * c === 0 ? NaN : (a * d) / (b * c), p: Math.min(1, p) };
}

/** statsmodels mcnemar(exact=False, correction=True) on [[both, b], [c, neither]]. */
export function mcnemar(t: number[][]) {
  const b = t[0][1], c = t[1][0];
  if (!(b + c > 0)) return { stat: NaN, p: NaN };
  const stat = (Math.abs(b - c) - 1) ** 2 / (b + c);
  return { stat, p: chi2Sf(stat, 1) };
}

/** statsmodels cochrans_q: `x[i][j]` is 1 when person i answered yes under condition j. */
export function cochransQ(x: number[][]) {
  const bad = { q: NaN, df: NaN, p: NaN }, n = x.length, k = x[0]?.length ?? 0;
  if (n < 2 || k < 3) return bad;
  const col = x[0].map((_, j) => sum(x.map((row) => row[j]))), row = x.map(sum), T = sum(col);
  const den = k * T - sum(row.map((v) => v * v));
  if (!(den > NO_SPREAD)) return bad;
  const q = ((k - 1) * (k * sum(col.map((v) => v * v)) - T * T)) / den;
  return { q, df: k - 1, p: chi2Sf(q, k - 1) };
}

/** statsmodels StratifiedTable.test_null_odds(correction=True), plus the pooled (Mantel-Haenszel) odds ratio. */
export function mantelHaenszel(strata: number[][][]) {
  const bad = { stat: NaN, p: NaN, oddsRatio: NaN };
  if (strata.length < 1) return bad;
  let diff = 0, vari = 0, num = 0, den = 0;
  for (const [[a, b], [c, d]] of strata) {
    const n = a + b + c + d;
    if (n < 2) return bad;
    diff += a - ((a + b) * (a + c)) / n;
    vari += ((a + b) * (c + d) * (a + c) * (b + d)) / (n * n * (n - 1));
    num += (a * d) / n; den += (b * c) / n;
  }
  if (!(vari > NO_SPREAD)) return bad;
  const stat = (Math.abs(diff) - 0.5) ** 2 / vari;
  return { stat, p: chi2Sf(stat, 1), oddsRatio: den > 0 ? num / den : NaN };
}
