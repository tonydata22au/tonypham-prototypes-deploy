import { describe, it, expect } from 'vitest';
import { croston, crostonPath, theta } from '@/lib/stats/rb5b';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = (inputs as any).rb5b, ref = (reference as any).rb5b;

describe('rb5b q07 techniques vs numpy / statsmodels', () => {
  it('Croston and SBA match the reference loop', () => {
    const c = croston(d.croston.y, d.croston.alpha);
    expect(c.size).toBeCloseTo(ref.croston.size, 9);
    expect(c.interval).toBeCloseTo(ref.croston.interval, 9);
    expect(c.classic).toBeCloseTo(ref.croston.classic, 9);
    expect(c.sba).toBeCloseTo(ref.croston.sba, 9);
  });
  it('SBA is exactly (1 - alpha / 2) times classic Croston', () => {
    const c = croston(d.croston.y, d.croston.alpha);
    expect(c.sba).toBeCloseTo((1 - d.croston.alpha / 2) * c.classic, 12);
  });
  it('the one-pass path ends where croston() ends, and is 0 before the first sale', () => {
    const y = d.croston.y, path = crostonPath(y, d.croston.alpha), c = croston(y, d.croston.alpha);
    expect(path.classic.at(-1)).toBeCloseTo(c.classic, 12);
    expect(path.sba.at(-1)).toBeCloseTo(c.sba, 12);
    expect(path.classic[0]).toBe(0);
  });
  it('a series with no sale gives 0, not NaN', () => {
    expect(croston([0, 0, 0], 0.2).classic).toBe(0);
  });
  it('Theta forecasts match statsmodels ThetaModel', () => {
    const f = theta(d.theta.y, ref.theta.alpha, d.theta.h).forecast;
    f.forEach((v, i) => expect(v).toBeCloseTo(ref.theta.forecast[i], 6));
  });
});
