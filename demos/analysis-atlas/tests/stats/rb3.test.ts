import { describe, it, expect } from 'vitest';
import { fisherZInterval, partialCorr, vifs } from '@/lib/stats/rb3';
import { pearson } from '@/lib/stats/correlation';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = inputs.rb3, ref = reference.rb3;

describe('rb3 q03 techniques vs scipy / numpy', () => {
  it('Fisher-z interval matches tanh(arctanh(r) ± z/sqrt(n-3))', () => {
    const f = fisherZInterval(d.fisher.r, d.fisher.n, d.fisher.level);
    expect(f.lo).toBeCloseTo(ref.fisher.lo, 9);
    expect(f.hi).toBeCloseTo(ref.fisher.hi, 9);
  });
  it('Fisher-z interval handles a negative r and stays inside -1 to 1', () => {
    const f = fisherZInterval(-0.9, 8);
    expect(f.lo).toBeGreaterThanOrEqual(-1);
    expect(f.hi).toBeLessThan(0);
    expect(f.hi).toBeCloseTo(-fisherZInterval(0.9, 8).lo, 12);
  });
  it('Fisher-z interval is undefined below 4 rows', () => {
    expect(Number.isNaN(fisherZInterval(0.5, 3).lo)).toBe(true);
  });
  it('partial correlation matches the residual correlation', () => {
    const r = partialCorr(pearson(d.partial.x, d.partial.y).r, pearson(d.partial.x, d.partial.z).r, pearson(d.partial.y, d.partial.z).r);
    expect(r).toBeCloseTo(ref.partial, 9);
  });
  it('VIF matches the 1 / (1 - R squared) from statsmodels', () => {
    const v = vifs(d.vif[0].map((_, i) => d.vif.map((c) => c[i])));
    v.forEach((x, i) => expect(x).toBeCloseTo(ref.vif[i], 6));
  });
  it('VIF is infinite for an exact copy of a column', () => {
    const a = [1, 2, 3, 4, 5, 7];
    expect(vifs(a.map((v, i) => [v, 2 * v, i * i]))[0]).toBe(Infinity);
  });
});
