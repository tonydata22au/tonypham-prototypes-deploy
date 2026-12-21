import { describe, it, expect } from 'vitest';
import { poissonFit } from '@/lib/stats/counts';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
const d = inputs.counts, ref = reference.counts;

describe('Poisson regression vs statsmodels GLM(Poisson)', () => {
  const r = poissonFit(d.X.map((row) => [1, ...row]), d.y);
  it('coefficients, standard errors and deviance match', () => {
    ref.coef.forEach((c, i) => {
      expect(rel(r.coef[i], c), `coef ${i}`).toBeLessThan(1e-6);
      expect(rel(r.se[i], ref.se[i]), `se ${i}`).toBeLessThan(1e-6);
    });
    expect(rel(r.deviance, ref.deviance)).toBeLessThan(1e-6);
  });
  it('p-values match to 1e-4', () => ref.p.forEach((p, i) => expect(Math.abs(r.p[i] - p), `p ${i}`).toBeLessThan(1e-4)));
  it('gives NaN, not a throw or a fake number, when every count is zero', () => {
    const z = poissonFit(d.X.map((row) => [1, ...row]), d.y.map(() => 0));
    expect(z.coef.every(Number.isNaN) && z.se.every(Number.isNaN)).toBe(true);
  });
});
