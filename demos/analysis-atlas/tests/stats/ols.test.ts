import { describe, expect, it } from 'vitest';
import { ols } from '@/lib/stats/ols';

const x = [1, 2, 3, 4, 5];
const y = [2.1, 3.9, 6.2, 7.8, 10.1];
const X = x.map((v) => [1, v]);

describe('ols', () => {
  it('matches statsmodels for a simple regression', () => {
    const r = ols(X, y, ['const', 'x']);
    expect(r.coef.const).toBeCloseTo(0.05, 10);
    expect(r.coef.x).toBeCloseTo(1.99, 10);
    expect(r.se.const).toBeCloseTo(0.1980740602232738, 8);
    expect(r.se.x).toBeCloseTo(0.05972157622389622, 8);
    expect(r.r2).toBeCloseTo(0.9973053289009771, 10);
    expect(Math.abs(r.p.x - 5.941539111755294e-5)).toBeLessThan(1e-8);
    expect(r.df).toBe(3);
    expect(r.t.x).toBeCloseTo(r.coef.x / r.se.x, 10);
  });

  it('throws on a rank-deficient design', () => {
    const bad = x.map((v) => [1, v, v]);
    expect(() => ols(bad, y, ['const', 'a', 'b'])).toThrow(/singular/);
  });
});
