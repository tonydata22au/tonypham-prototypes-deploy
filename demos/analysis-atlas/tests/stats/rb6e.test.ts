import { describe, it, expect } from 'vitest';
import { conditionalLogit, criticalRatio, newsvendorBest, newsvendorProfit } from '@/lib/stats/rb6e';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = (inputs as any).rb6e, ref = (reference as any).rb6e;

describe('rb6e conditional logit (choice-based conjoint)', () => {
  const rows = d.cbc.price.map((p: number[], i: number) => p.map((v, a) => [v - 30, d.cbc.feat[i][a]]));
  const fit = conditionalLogit(rows, d.cbc.choice);
  it('matches statsmodels ConditionalLogit: weights, errors and log-likelihood', () => {
    fit.coef.forEach((v, i) => expect(v).toBeCloseTo(ref.cbc.coef[i], 6));
    fit.se.forEach((v, i) => expect(v).toBeCloseTo(ref.cbc.se[i], 6));
    expect(fit.loglik).toBeCloseTo(ref.cbc.llf, 6);
  });
  it('agrees with the scipy BFGS optimum and gives willingness to pay = feature weight / -price weight', () => {
    fit.coef.forEach((v, i) => expect(v).toBeCloseTo(ref.cbc.scipy_coef[i], 4));
    expect(-fit.coef[1] / fit.coef[0]).toBeCloseTo(ref.cbc.wtp, 3);
  });
});

describe('rb6e newsvendor', () => {
  const n = d.nv, args = [n.mu, n.sd, n.price, n.cost, n.salvage] as const;
  it('critical ratio is cu / (cu + co) and the best quantity is the normal quantile at it', () => {
    expect(criticalRatio(n.price, n.cost, n.salvage)).toBeCloseTo(ref.nv.ratio, 12);
    const b = newsvendorBest(...args);
    expect(b.z).toBeCloseTo(ref.nv.z, 8);
    expect(b.q).toBeCloseTo(ref.nv.q_star, 6);
    expect(b.q).toBeCloseTo(n.mu + b.z * n.sd, 12);
  });
  it('expected profit (loss-function closed form) matches the scipy closed form and the quad integral', () => {
    expect(newsvendorProfit(n.mu, ...args)).toBeCloseTo(ref.nv.profit_mean, 6);
    expect(newsvendorProfit(n.mu, ...args)).toBeCloseTo(ref.nv.profit_mean_quad, 5);
    expect(newsvendorProfit(newsvendorBest(...args).q, ...args)).toBeCloseTo(ref.nv.profit_star_quad, 5);
    n.qs.forEach((q: number, i: number) => expect(newsvendorProfit(q, ...args)).toBeCloseTo(ref.nv.profit_at_qs_quad[i], 5));
  });
  it('the best quantity is never beaten by any quantity on a grid', () => {
    const best = newsvendorProfit(newsvendorBest(...args).q, ...args);
    for (let q = 20; q <= 180; q += 0.5) expect(newsvendorProfit(q, ...args)).toBeLessThanOrEqual(best + 1e-9);
  });
});
