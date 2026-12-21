import { describe, it, expect } from 'vitest';
import { driftForecast, etsAAN, etsGrid, naiveForecast, seasonalNaiveForecast } from '@/lib/stats/rb5a';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = (inputs as any).rb5a, ref = (reference as any).rb5a;

describe('rb5a benchmark forecasts and ETS(A,A,N)', () => {
  it('seasonal naive repeats the last full cycle', () => {
    seasonalNaiveForecast(d.snaive.y, d.snaive.m, d.snaive.h).forEach((v, i) => expect(v).toBeCloseTo(ref.snaive[i], 9));
  });
  it('seasonal naive is NaN with less than one cycle, and naive repeats the last value', () => {
    expect(Number.isNaN(seasonalNaiveForecast([1, 2], 4, 2)[0])).toBe(true);
    expect(naiveForecast([3, 5], 3)).toEqual([5, 5, 5]);
  });
  it('drift matches the straight line from first to last value', () => {
    driftForecast(d.drift.y, d.drift.h).forEach((v, i) => expect(v).toBeCloseTo(ref.drift[i], 9));
  });
  it('ETS(A,A,N) matches statsmodels ETSModel for fixed weights and start values', () => {
    const e = d.ets, r = etsAAN(e.y, e.alpha, e.beta, e.h, e.l0, e.b0);
    expect(r.sse).toBeCloseTo(ref.ets.sse, 8);
    r.forecast.forEach((v, i) => expect(v).toBeCloseTo(ref.ets.forecast[i], 8));
  });
  it('grid search picks the same weights and error as the reference grid', () => {
    const e = d.ets, g = etsGrid(e.y, e.alphas, e.betas, e.l0, e.b0);
    expect(g.alpha).toBe(ref.ets.best_alpha);
    expect(g.beta).toBe(ref.ets.best_beta);
    expect(g.sse).toBeCloseTo(ref.ets.best_sse, 8);
  });
  it('grid search never returns a trend weight above the level weight, even when the grid offers one', () => {
    const e = d.ets, g = etsGrid(e.y, [0.1, 0.3], [0.05, 0.2, 0.4, 0.9], e.l0, e.b0);
    expect(g.beta).toBeLessThanOrEqual(g.alpha);
    const only = etsGrid(e.y, [0.1], [0.4, 0.9], e.l0, e.b0);
    expect(Number.isFinite(only.sse)).toBe(false); // no allowed pair: nothing is picked
  });
});
