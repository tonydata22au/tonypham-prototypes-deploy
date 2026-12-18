import { describe, it, expect } from 'vitest';
import { alwaysValid, bayesAB, benjaminiHochberg, bonferroni, cuped, deltaRatio, fisherCombined, randomEffects, sprt, stouffer } from '@/lib/stats/multiple';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
const d = inputs.multiple, ref = reference.multiple;
const allClose = (got: number[], want: number[]) => got.forEach((g, i) => expect(rel(g, want[i]), `item ${i}`).toBeLessThan(1e-6));

describe('multiple testing and sequential tools vs scipy / statsmodels', () => {
  it('Bonferroni matches multipletests(method="bonferroni")', () => {
    const r = bonferroni(d.pvals, 0.05);
    allClose(r.adjusted, ref.bonferroni.adj);
    expect(r.rejected).toBe(ref.bonferroni.rejected);
  });
  it('Benjamini-Hochberg matches multipletests(method="fdr_bh")', () => {
    const r = benjaminiHochberg(d.pvals, 0.05);
    allClose(r.adjusted, ref.bh.adj);
    expect(r.rejected).toBe(ref.bh.rejected);
  });
  it("Fisher's combined p matches combine_pvalues(method='fisher')", () => {
    const r = fisherCombined(d.pvals);
    expect(rel(r.stat, ref.fisher.stat)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.fisher.p)).toBeLessThan(1e-4);
  });
  it("Stouffer's Z matches combine_pvalues(method='stouffer')", () => {
    const r = stouffer(d.pvals);
    expect(rel(r.z, ref.stouffer.z)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.stouffer.p)).toBeLessThan(1e-4);
  });
  it("weighted Stouffer matches combine_pvalues(method='stouffer', weights=w)", () => {
    const r = stouffer(d.pvals, d.weights);
    expect(rel(r.z, ref.stoufferW.z)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.stoufferW.p)).toBeLessThan(1e-4);
    expect(Number.isNaN(stouffer(d.pvals, [1, 2]).z)).toBe(true);
  });
  it('Bayesian A/B closed form matches numerical integration of the beta densities', () => {
    expect(Math.abs(bayesAB(d.bayes.sA, d.bayes.nA, d.bayes.sB, d.bayes.nB).probB - ref.bayes.probB)).toBeLessThan(1e-6);
    expect(Math.abs(bayesAB(d.bayesSmall.sA, d.bayesSmall.nA, d.bayesSmall.sB, d.bayesSmall.nB).probB - ref.bayesSmall.probB)).toBeLessThan(1e-6);
  });
  it('SPRT matches the binomial log-likelihood ratio and stops where the reference stops', () => {
    const r = sprt(d.sprt.xs, d.sprt.p0, d.sprt.p1, d.sprt.alpha, d.sprt.beta);
    allClose(r.path, ref.sprt.path);
    expect(rel(r.upper, ref.sprt.upper)).toBeLessThan(1e-9);
    expect(rel(r.lower, ref.sprt.lower)).toBeLessThan(1e-9);
    expect(r.stopAt).toBe(ref.sprt.stopAt);
    expect(r.decision).toBe('accept-h0');
  });
  it('CUPED matches pooled-theta adjustment plus a Welch t-test', () => {
    const c = d.cuped, r = cuped(c.yC, c.xC, c.yT, c.xT);
    expect(rel(r.theta, ref.cuped.theta)).toBeLessThan(1e-6);
    expect(rel(r.diff, ref.cuped.diff)).toBeLessThan(1e-6);
    expect(rel(r.t, ref.cuped.t)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.cuped.p)).toBeLessThan(1e-4);
    expect(rel(r.naiveT, ref.cuped.naiveT)).toBeLessThan(1e-6);
  });
  it('random-effects meta-analysis matches statsmodels combine_effects(method_re="dl")', () => {
    const r = randomEffects(d.meta.effects, d.meta.variances);
    for (const [got, want] of [[r.effect, ref.meta.effect], [r.se, ref.meta.se], [r.tau2, ref.meta.tau2], [r.q, ref.meta.q], [r.i2, ref.meta.i2]]) expect(rel(got, want)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.meta.p)).toBeLessThan(1e-4);
  });
  it('always-valid mixture likelihood ratio matches numerical integration', () => {
    const r = alwaysValid(d.mixture.xs, d.mixture.sigma2, d.mixture.tau2);
    expect(rel(r.lambda[r.lambda.length - 1], ref.mixture.lambda)).toBeLessThan(1e-6);
  });
  it("delta method ratio and standard error match g'Σg / n", () => {
    const r = deltaRatio(d.delta.x, d.delta.y);
    expect(rel(r.ratio, ref.delta.ratio)).toBeLessThan(1e-9);
    expect(rel(r.se, ref.delta.se)).toBeLessThan(1e-6);
  });
});

describe('properties the references cannot show', () => {
  it('Bonferroni never lets an adjusted p-value go above 1, and BH adjusted values keep their order', () => {
    expect(Math.max(...bonferroni([0.9, 0.8], 0.05).adjusted)).toBe(1);
    const a = benjaminiHochberg([0.04, 0.001, 0.03, 0.2], 0.05).adjusted;
    expect(a[1]).toBeLessThanOrEqual(a[2]);
    expect(a[2]).toBeLessThanOrEqual(a[0]);
    expect(a[0]).toBeLessThanOrEqual(a[3]);
  });
  it('a negative heterogeneity estimate is cut to zero, so the random-effects answer equals the fixed-effect one', () => {
    const r = randomEffects([0.2, 0.21, 0.19, 0.2], [0.05, 0.05, 0.05, 0.05]);
    expect(r.tau2).toBe(0);
    expect(r.i2).toBe(0);
    expect(r.effect).toBeCloseTo(0.2, 12);
    expect(r.se).toBeCloseTo(Math.sqrt(0.05 / 4), 12);
  });
  it('the always-valid p-value only ever falls, and starts at 1 or below', () => {
    const r = alwaysValid([0.1, -2, 3, 0.2, 4, 3, 2], 1, 0.5);
    expect(r.p[0]).toBeLessThanOrEqual(1);
    r.p.forEach((v, i) => i > 0 && expect(v).toBeLessThanOrEqual(r.p[i - 1]));
  });
  it('CUPED removes variance in proportion to the squared correlation', () => {
    const x = Array.from({ length: 50 }, (_, i) => i), y = x.map((v) => 2 * v + (v % 3));
    expect(cuped(y, x, y.map((v) => v + 1), x).varReduction).toBeGreaterThan(0.95);
  });
  it('the delta-method standard error agrees with a bootstrap to within sampling noise', () => {
    const n = d.delta.x.length;
    let s = 1; const next = () => ((s = (s * 48271) % 2147483647) / 2147483647); // tiny seeded generator
    const rs = Array.from({ length: 2000 }, () => {
      const idx = Array.from({ length: n }, () => Math.floor(next() * n));
      return deltaRatio(idx.map((i) => d.delta.x[i]), idx.map((i) => d.delta.y[i])).ratio;
    });
    const m = rs.reduce((a, b) => a + b, 0) / rs.length, sd = Math.sqrt(rs.reduce((a, b) => a + (b - m) ** 2, 0) / (rs.length - 1));
    expect(rel(deltaRatio(d.delta.x, d.delta.y).se, sd)).toBeLessThan(0.1);
  });
});

describe('multiple-testing edges: NaN, never a throw', () => {
  it('empty or impossible input', () => {
    expect(bonferroni([], 0.05).adjusted).toEqual([]);
    expect(Number.isNaN(fisherCombined([]).p)).toBe(true);
    expect(Number.isNaN(stouffer([]).p)).toBe(true);
    expect(Number.isNaN(bayesAB(5, 0, 1, 10).probB)).toBe(true);
    expect(Number.isNaN(bayesAB(11, 10, 1, 10).probB)).toBe(true);
    expect(Number.isNaN(randomEffects([0.1], [0.1]).effect)).toBe(true);
    expect(Number.isNaN(randomEffects([0.1, 0.2], [0, 0.1]).effect)).toBe(true);
    expect(Number.isNaN(cuped([1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]).t)).toBe(true);
    expect(Number.isNaN(deltaRatio([1, 2], [0, 0]).ratio)).toBe(true);
    expect(Number.isNaN(alwaysValid([1, 2], 0, 1).p[1])).toBe(true);
    expect(sprt([], 0.2, 0.3, 0.05, 0.2).decision).toBe('continue');
    expect(Number.isNaN(sprt([1, 0], 0.3, 0.3, 0.05, 0.2).upper)).toBe(true);
  });
});
