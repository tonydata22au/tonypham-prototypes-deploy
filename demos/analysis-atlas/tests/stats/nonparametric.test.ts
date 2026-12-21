import { describe, it, expect } from 'vitest';
import { chiSquare, cochransQ, fisherExact, friedman, gTest, kruskalWallis, mannWhitney, mantelHaenszel, mcnemar, moodsMedian, signTest, wilcoxonSignedRank } from '@/lib/stats/nonparametric';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
const d = inputs.nonparametric, ref = reference.nonparametric;
/** Absolute 1e-4, and for small p-values (below 0.01) a relative 1e-3 so 5e-10 cannot pass as 5e-5. */
const pClose = (got: number, want: number) => {
  expect(Math.abs(got - want)).toBeLessThan(1e-4);
  if (want < 0.01) expect(rel(got, want)).toBeLessThan(1e-3);
};
const close = (got: { p: number } & Record<string, number>, want: { p: number } & Record<string, number>, keys: string[]) => {
  for (const k of keys) expect(rel(got[k], want[k]), k).toBeLessThan(1e-6);
  pClose(got.p, want.p);
};

describe('rank and categorical tests vs scipy / statsmodels', () => {
  it('Mann-Whitney U matches mannwhitneyu (asymptotic, continuity)', () => close(mannWhitney(d.a, d.b), ref.mannWhitney, ['u']));
  it('Wilcoxon matches wilcoxon (wilcox zeros, no correction, approx)', () => close(wilcoxonSignedRank(d.diffs), ref.wilcoxon, ['t']));
  it('Kruskal-Wallis matches kruskal', () => close(kruskalWallis(d.groups), ref.kruskal, ['h']));
  it('Friedman matches friedmanchisquare', () => close(friedman(d.friedman), ref.friedman, ['chi']));
  it("Mood's median matches median_test (3 groups, and 2 groups with Yates)", () => {
    close(moodsMedian(d.groups), ref.mood, ['chi']);
    close(moodsMedian([d.a, d.b]), ref.mood2, ['chi']);
  });
  it('sign test matches binomtest(k, n, 0.5)', () => pClose(signTest(d.signK, d.signN).p, ref.sign.p));
  it('chi-square matches chi2_contingency(correction=False)', () => close(chiSquare(d.table), ref.chiSquare, ['stat', 'df']));
  it('G-test matches chi2_contingency(lambda_=log-likelihood)', () => close(gTest(d.table), ref.gTest, ['stat', 'df']));
  it('Fisher exact matches fisher_exact', () => {
    close(fisherExact(d.table2), ref.fisher, ['or']);
    close(fisherExact(d.small), ref.fisherSmall, ['or']);
  });
  it('McNemar matches statsmodels mcnemar(exact=False, correction=True)', () => close(mcnemar(d.mcnemar), ref.mcnemar, ['stat']));
  it("Cochran's Q matches statsmodels cochrans_q", () => close(cochransQ(d.cochran), ref.cochran, ['q']));
  it('Mantel-Haenszel matches StratifiedTable.test_null_odds(correction=True)', () => {
    const r = mantelHaenszel(d.strata);
    close(r, ref.mantelHaenszel, ['stat']);
    expect(rel(r.oddsRatio, ref.mantelHaenszel.or)).toBeLessThan(1e-6);
  });
});

describe('rank and categorical edges: NaN, never a throw', () => {
  it('no spread, empty cells or too few values', () => {
    for (const r of [
      mannWhitney([1, 1, 1], [1, 1, 1]), mannWhitney([], [1]), wilcoxonSignedRank([0, 0, 0]), kruskalWallis([[2, 2], [2, 2]]), kruskalWallis([[1]]),
      friedman([[1, 1], [1, 1]]), moodsMedian([[1, 1], [1, 1]]), signTest(0, 0), chiSquare([[5, 0], [5, 0]]), gTest([[0, 0], [0, 0]]),
      fisherExact([[0, 0], [0, 0]]), mcnemar([[5, 0], [0, 5]]), cochransQ([[1, 1], [1, 1]]), mantelHaenszel([[[1, 0], [0, 0]]]),
    ]) expect(Number.isNaN(r.p)).toBe(true);
  });
});
