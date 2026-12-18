import { describe, it, expect } from 'vitest';
import { elasticNet, polyFit, ridge } from '@/lib/stats/regression';
import { ols } from '@/lib/stats/ols';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
const d = inputs.regression, ref = reference.regression;

describe('regression vs statsmodels / scikit-learn', () => {
  it('OLS with four inputs matches statsmodels.OLS', () => {
    const names = ['c', 'a', 'b', 'd', 'e'];
    const r = ols(d.X.map((row) => [1, ...row]), d.y, names);
    names.forEach((nm, i) => {
      expect(rel(r.coef[nm], ref.ols.coef[i]), `coef ${nm}`).toBeLessThan(1e-6);
      expect(rel(r.se[nm], ref.ols.se[i]), `se ${nm}`).toBeLessThan(1e-6);
      expect(Math.abs(r.p[nm] - ref.ols.p[i]), `p ${nm}`).toBeLessThan(1e-4);
    });
    expect(rel(r.r2, ref.ols.r2)).toBeLessThan(1e-6);
  });
  it('cubic polyFit matches OLS on 1, x, x^2, x^3', () => {
    const f = polyFit(d.px, d.py, 3);
    ref.poly3.coef.forEach((c, i) => expect(rel(f.coef[i], c), `coef ${i}`).toBeLessThan(1e-6));
    expect(rel(f.r2, ref.poly3.r2)).toBeLessThan(1e-6);
    expect(rel(f.adjR2, ref.poly3.adjR2)).toBeLessThan(1e-6);
    expect(f.predict(0)).toBeCloseTo(f.coef[0], 10);
  });
  it('ridge matches sklearn Ridge(alpha=5)', () => {
    const r = ridge(d.X, d.y, ref.ridge.alpha);
    expect(rel(r.intercept, ref.ridge.intercept)).toBeLessThan(1e-6);
    ref.ridge.coef.forEach((c, i) => expect(rel(r.coef[i], c), `coef ${i}`).toBeLessThan(1e-6));
  });
  it('lasso matches sklearn Lasso(alpha=0.4), including exact zeros', () => {
    const r = elasticNet(d.X, d.y, ref.lasso.alpha, 1);
    expect(rel(r.intercept, ref.lasso.intercept)).toBeLessThan(1e-6);
    ref.lasso.coef.forEach((c, i) => expect(Math.abs(r.coef[i] - c), `coef ${i}`).toBeLessThan(1e-6));
    expect(ref.lasso.coef.some((c) => c === 0)).toBe(true);
    ref.lasso.coef.forEach((c, i) => { if (c === 0) expect(r.coef[i]).toBe(0); });
  });
  it('elastic net matches sklearn ElasticNet(alpha=0.4, l1_ratio=0.5)', () => {
    const r = elasticNet(d.X, d.y, ref.enet.alpha, ref.enet.l1Ratio);
    expect(rel(r.intercept, ref.enet.intercept)).toBeLessThan(1e-6);
    ref.enet.coef.forEach((c, i) => expect(Math.abs(r.coef[i] - c), `coef ${i}`).toBeLessThan(1e-6));
  });
  it('ridge with alpha 0 is OLS, a huge alpha shrinks to the mean', () => {
    const r0 = ridge(d.X, d.y, 0), big = ridge(d.X, d.y, 1e12);
    expect(rel(r0.coef[0], ref.ols.coef[1])).toBeLessThan(1e-6);
    big.coef.forEach((c) => expect(Math.abs(c)).toBeLessThan(1e-6));
  });
  it('edges return NaN, never throw', () => {
    expect(polyFit([1, 2], [1, 2], 3).r2).toBeNaN();
    expect(polyFit([1, 1, 1, 1], [1, 2, 3, 4], 2).r2).toBeNaN();
    expect(ridge([[1], [1], [1]], [1, 2, 3], 0.5).coef[0]).toBe(0);
    expect(elasticNet([[1], [1], [1]], [1, 2, 3], 0.5, 1).coef[0]).toBe(0);
  });
});
