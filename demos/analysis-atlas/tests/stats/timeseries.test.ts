import { describe, it, expect } from 'vitest';
import { grangerF, holtWinters, kalmanLocalLevel, movingAverage, panelSlopes } from '@/lib/stats/timeseries';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
const d = inputs.timeseries, ref = reference.timeseries;

describe('time series vs pandas / statsmodels', () => {
  it('moving average matches pandas rolling mean to 1e-6 (NaN until the window fills)', () => {
    const ma = movingAverage(d.ma.y, d.ma.window);
    expect(ma).toHaveLength(ref.ma.length);
    ref.ma.forEach((v, i) => (v === null ? expect(ma[i]).toBeNaN() : expect(rel(ma[i], v), `i=${i}`).toBeLessThan(1e-6)));
  });
  it('Holt-Winters fitted values and forecast match statsmodels ExponentialSmoothing to 1e-6', () => {
    const h = d.hw, r = holtWinters(h.y, h.m, h.alpha, h.beta, h.gamma, h.h);
    ref.hw.fitted.forEach((v, i) => expect(rel(r.fitted[i], v), `fitted ${i}`).toBeLessThan(1e-6));
    ref.hw.forecast.forEach((v, i) => expect(rel(r.forecast[i], v), `forecast ${i}`).toBeLessThan(1e-6));
  });
  it('Holt-Winters gives NaN, not a crash, when there are fewer than two full seasons', () => {
    expect(holtWinters([1, 2, 3, 4, 5], 4, 0.3, 0.1, 0.2, 2).forecast.every(Number.isNaN)).toBe(true);
  });
  it('Kalman local-level filter matches statsmodels UnobservedComponents to 1e-6', () => {
    const k = kalmanLocalLevel(d.kalman.y, d.kalman.q, d.kalman.r);
    ref.kalman.forEach((v, i) => expect(rel(k[i], v), `t=${i}`).toBeLessThan(1e-6));
  });
  it('Granger F test matches statsmodels grangercausalitytests (ssr_ftest): F to 1e-6, p to 1e-4', () => {
    const g = d.granger, r = grangerF(g.y, g.x, g.lag);
    expect(rel(r.f, ref.granger.f)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.granger.p)).toBeLessThan(1e-4);
  });
  it('Granger gives NaN, not a crash, with too few points or a perfect fit', () => {
    expect(grangerF([1, 2, 3, 4], [1, 2, 3, 4], 2).p).toBeNaN();
    expect(grangerF([0, 0, 0, 0, 0, 0, 0, 0], [1, 2, 3, 4, 5, 6, 7, 8], 1).p).toBeNaN();
  });
  it('panel fixed-effects and pooled slopes match statsmodels OLS to 1e-6', () => {
    const r = panelSlopes(d.panel.x, d.panel.y, d.panel.id);
    expect(rel(r.fixed, ref.panel.fe)).toBeLessThan(1e-6);
    expect(rel(r.pooled, ref.panel.pooled)).toBeLessThan(1e-6);
  });
  it('panel slopes are NaN when x never varies within a group', () => {
    expect(panelSlopes([1, 1, 2, 2], [1, 2, 3, 4], [0, 0, 1, 1]).fixed).toBeNaN();
  });
});
