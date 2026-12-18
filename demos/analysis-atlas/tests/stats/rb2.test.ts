import { describe, it, expect } from 'vitest';
import { effectSize, holmAdjust, sampleRatio, sampleSizeMean, sampleSizeProps, twoPropZ, wilson } from '@/lib/stats/rb2';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = inputs.rb2, ref = reference.rb2;
const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);

describe('rb2 q02 techniques vs scipy / statsmodels', () => {
  it('two-proportion z matches statsmodels proportions_ztest, interval matches the unpooled formula', () => {
    const r = twoPropZ(d.props.x1, d.props.n1, d.props.x2, d.props.n2);
    expect(rel(r.z, ref.twoProp.z)).toBeLessThan(1e-9);
    expect(rel(r.p, ref.twoProp.p)).toBeLessThan(1e-6);
    expect(r.lo).toBeCloseTo(ref.twoProp.lo, 6);
    expect(r.hi).toBeCloseTo(ref.twoProp.hi, 6);
  });
  it('sample size for a number matches statsmodels NormalIndPower (it also counts the far tail, so within 0.1%)', () => {
    expect(rel(sampleSizeMean(d.mean.sd, d.mean.delta, d.mean.alpha, d.mean.power), ref.sizeMean)).toBeLessThan(1e-3);
  });
  it('sample size for two rates matches the closed form from scipy norm.ppf', () => {
    expect(rel(sampleSizeProps(d.propSize.p1, d.propSize.p2, d.propSize.alpha, d.propSize.power), ref.sizeProps)).toBeLessThan(1e-7);
  });
  it('the 16 rule of thumb is close to the exact figure at 80% power and 5% two-sided', () => {
    expect(rel(sampleSizeMean(1, 1, 0.05, 0.8), 16)).toBeLessThan(0.02);
  });
  it('Wilson interval matches statsmodels proportion_confint', () => {
    const w = wilson(d.wilson.x, d.wilson.n);
    expect(w.lo).toBeCloseTo(ref.wilson.lo, 7);
    expect(w.hi).toBeCloseTo(ref.wilson.hi, 7);
  });
  it('Wilson stays inside 0..1 where the plain interval does not', () => {
    const w = wilson(1, 20);
    expect(w.waldLo).toBeLessThan(0);
    expect(w.lo).toBeGreaterThan(0);
    expect(wilson(0, 20).hi).toBeGreaterThan(0);
  });
  it("Cohen's d is exact; Hedges' g is within 0.1% of the exact small-sample factor", () => {
    const e = effectSize(d.effect.a, d.effect.b);
    expect(rel(e.d, ref.cohenD)).toBeLessThan(1e-9);
    expect(rel(e.g, ref.hedgesG)).toBeLessThan(1e-3);
    expect(Math.abs(e.g)).toBeLessThan(Math.abs(e.d));
  });
  it('Holm adjusted p-values match statsmodels multipletests', () => {
    holmAdjust(d.holm).forEach((v, i) => expect(v).toBeCloseTo(ref.holm[i], 12));
  });
  it('sample-ratio check matches scipy chisquare', () => {
    const r = sampleRatio(d.srm.obs, d.srm.shares);
    expect(rel(r.chi2, ref.srm.chi2)).toBeLessThan(1e-9);
    expect(rel(r.p, ref.srm.p)).toBeLessThan(1e-6);
  });
});
