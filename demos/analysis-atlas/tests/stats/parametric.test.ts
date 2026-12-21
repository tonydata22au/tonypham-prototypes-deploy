import { describe, it, expect } from 'vitest';
import { ancova, anova, fTest, levene, manova, oneSampleT, pairedT, tost, twoSampleT } from '@/lib/stats/parametric';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
const d = inputs.parametric, ref = reference.parametric;
const close = (got: { p: number } & Record<string, number>, want: { p: number } & Record<string, number>, keys: string[]) => {
  for (const k of keys) expect(rel(got[k], want[k]), k).toBeLessThan(1e-6);
  expect(Math.abs(got.p - want.p)).toBeLessThan(1e-4);
};

describe('parametric tests vs scipy / statsmodels', () => {
  it('one-sample t matches ttest_1samp', () => close(oneSampleT(d.a, d.mu), ref.oneSample, ['t', 'df']));
  it('two-sample t matches ttest_ind (equal_var=True)', () => close(twoSampleT(d.a, d.b, true), ref.twoSample, ['t', 'df']));
  it("Welch's t matches ttest_ind (equal_var=False)", () => close(twoSampleT(d.a, d.b, false), ref.welch, ['t', 'df']));
  it('paired t matches ttest_rel', () => close(pairedT(d.pairedA, d.pairedB), ref.paired, ['t', 'df']));
  it('ANOVA matches f_oneway', () => close(anova(d.groups), ref.anova, ['f']));
  it('F-test matches the variance ratio with a doubled tail', () => close(fTest(d.a, d.b), ref.fTest, ['f']));
  it("Levene's matches levene(center='median')", () => close(levene(d.groups), ref.levene, ['w']));
  it('TOST matches statsmodels ttost_ind (pooled)', () => expect(Math.abs(tost(d.a, d.b, d.tost.low, d.tost.upp).p - ref.tost.p)).toBeLessThan(1e-4));
  it('ANCOVA matches OLS y ~ group + covariate', () => {
    const r = ancova(inputs.ancova.y, inputs.ancova.group, inputs.ancova.cov), w = reference.ancova;
    expect(rel(r.adjDiff, w.adjDiff)).toBeLessThan(1e-6);
    expect(rel(r.se, w.se)).toBeLessThan(1e-6);
    expect(rel(r.slope, w.slope)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - w.p)).toBeLessThan(1e-4);
  });
  it("MANOVA matches statsmodels Wilks' lambda", () => {
    const r = manova(inputs.manova.y1, inputs.manova.y2, inputs.manova.group), w = reference.manova;
    close(r, w, ['lambda', 'f', 'df1', 'df2']);
  });
});

describe('parametric edges: NaN, never a throw', () => {
  it('no spread or too few values', () => {
    for (const r of [oneSampleT([3, 3, 3], 3), oneSampleT([1], 0), twoSampleT([1, 1], [2, 2], true), pairedT([1, 2], [2, 3]), tost([1, 1, 1], [1, 1, 1], -1, 1)]) {
      expect(Number.isNaN(r.p)).toBe(true);
    }
    expect(Number.isNaN(anova([[1, 1], [1, 1]]).p)).toBe(true);
    expect(Number.isNaN(fTest([1, 1, 1], [2, 2, 2]).p)).toBe(true);
    expect(Number.isNaN(levene([[1], [2]]).p)).toBe(true);
    expect(Number.isNaN(ancova([1, 2, 3, 4], [0, 0, 1, 1], [1, 1, 1, 1]).p)).toBe(true);
    expect(Number.isNaN(manova([1, 1, 1, 1], [1, 2, 3, 4], [0, 0, 1, 1]).p)).toBe(true);
  });
});
