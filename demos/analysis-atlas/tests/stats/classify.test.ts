import { describe, it, expect } from 'vitest';
import { binaryFit } from '@/lib/stats/classify';
import { conformalQuantile } from '@/lib/stats/conformal';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
const d = inputs.classify, X = d.X.map((r) => [1, ...r]);

describe.each(['logit', 'probit'] as const)('%s regression vs statsmodels', (link) => {
  const r = binaryFit(X, d.y, link), ref = reference.classify[link];
  it('coefficients, standard errors and log-likelihood match to 1e-6', () => {
    ref.coef.forEach((c, i) => {
      expect(rel(r.coef[i], c), `coef ${i}`).toBeLessThan(1e-6);
      expect(rel(r.se[i], ref.se[i]), `se ${i}`).toBeLessThan(1e-6);
    });
    expect(rel(r.loglik, ref.loglik)).toBeLessThan(1e-6);
  });
  it('p-values match to 1e-4', () => ref.p.forEach((p, i) => expect(Math.abs(r.p[i] - p), `p ${i}`).toBeLessThan(1e-4)));
  it('gives NaN, not a fake number, when every answer is the same or the groups separate perfectly', () => {
    expect(binaryFit(X, d.y.map(() => 1), link).coef.every(Number.isNaN)).toBe(true);
    const sep = binaryFit(X, d.X.map((row) => (row[0] > 0 ? 1 : 0)), link);
    expect(sep.coef.every(Number.isNaN)).toBe(true);
  });
});

describe('split conformal quantile vs numpy', () => {
  it.each(reference.conformal)('alpha $alpha', ({ alpha, q }) => expect(conformalQuantile(inputs.conformal.scores, alpha)).toBeCloseTo(q, 9));
  it('is Infinity when there are too few calibration points for the level', () => expect(conformalQuantile([1, 2, 3], 0.05)).toBe(Infinity));
});
