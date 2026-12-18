import { describe, it, expect } from 'vitest';
import { kendallTau, pearson, ranks, spearman } from '@/lib/stats/correlation';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe.each(Object.keys(inputs.correlation) as (keyof typeof inputs.correlation)[])('correlation vs scipy: %s', (name) => {
  const { x, y } = inputs.correlation[name];
  const ref = reference.correlation[name];
  it('pearson matches pearsonr', () => {
    const r = pearson(x, y);
    expect(rel(r.r, ref.pearson.r)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.pearson.p)).toBeLessThan(1e-4);
  });
  it('spearman matches spearmanr', () => {
    const r = spearman(x, y);
    expect(rel(r.rho, ref.spearman.rho)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.spearman.p)).toBeLessThan(1e-4);
  });
  it('kendall matches kendalltau (tau-b, asymptotic)', () => {
    const r = kendallTau(x, y);
    expect(rel(r.tau, ref.kendall.tau)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.kendall.p)).toBeLessThan(1e-4);
  });
});

describe('correlation helpers and edges', () => {
  it('ranks ties get the average rank', () => expect(ranks([10, 20, 20, 30])).toEqual([1, 2.5, 2.5, 4]));
  it('counts concordant and discordant pairs', () => {
    const r = kendallTau([1, 2, 3, 4], [1, 3, 2, 4]);
    expect([r.concordant, r.discordant]).toEqual([5, 1]);
  });
  it('returns NaN, never throws, when a column has no variation or n < 3', () => {
    for (const f of [pearson, spearman, kendallTau]) {
      const r = f([1, 2, 3, 4], [5, 5, 5, 5]);
      expect(Object.values(r).some((v) => Number.isNaN(v))).toBe(true);
      expect(() => f([1, 2], [1, 2])).not.toThrow();
      expect(Number.isNaN(Object.values(f([1, 2], [1, 2]))[0])).toBe(true);
    }
  });
  it('perfect line gives r = 1 with p = 0', () => {
    const r = pearson([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]);
    expect(r.r).toBeCloseTo(1, 12);
    expect(r.p).toBe(0);
  });
});
