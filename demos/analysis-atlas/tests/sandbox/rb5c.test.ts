import { describe, it, expect } from 'vitest';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';
import bt from '@/content/q07/methods/forecast-backtesting';
import bass from '@/content/q07/methods/bass-diffusion';
import { bassAt } from '@/content/q07/methods/bass-diffusion';

const DETAILS = { 'forecast-backtesting': bt, 'bass-diffusion': bass };
const run = (id: keyof typeof DETAILS, over: Record<string, number> = {}) => {
  const d = DETAILS[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, rule: pickVerdict(d.interpretingResults.rules, o), banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('rb5c sandboxes', () => {
  it.each(Object.keys(DETAILS) as (keyof typeof DETAILS)[])('%s: 4-5 sliders, deterministic, finite at the ends, verdict, illustrative', (id) => {
    const a = run(id), b = run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
    expect(a.d.sandbox.mode).toBe('illustrative');
    expect(a.d.sandbox.headline in a.o.values).toBe(true);
    for (const end of ['min', 'max'] as const) {
      const o = run(id, Object.fromEntries(a.d.sandbox.params.map((s) => [s.key, s[end]])));
      for (const [k, v] of Object.entries(o.o.values)) expect(Number.isFinite(v), `${id} ${k} at ${end}`).toBe(true);
      expect(o.banner).toMatch(/→/);
      for (const k of Object.keys(o.o.values)) expect(a.d.sandbox.labels[k], `${id} label ${k}`).toBeTruthy();
    }
  });
  it('MASE is the average miss divided by the naive-forecast miss', () => {
    for (const over of [{}, { h: 1 }, { noise: 25, season: 0 }] as Record<string, number>[]) {
      const v = run('forecast-backtesting', over).o.values;
      expect(v.mase).toBeCloseTo(v.mae / v.scale, 9);
    }
  });
  it('judges the method against the naive forecast at the SAME horizon, not against MASE = 1', () => {
    // at the default h = 4 the naive forecast itself scores above 1, so "MASE >= 1" would call every method no better than naive
    const d = run('forecast-backtesting');
    expect(d.o.values.naiveMase).toBeGreaterThan(1);
    expect(d.o.values.ratio).toBeCloseTo(d.o.values.mase / d.o.values.naiveMase, 9);
    // a method that beats naive at h = 4 is called better even when its own MASE is not below 1
    const better = run('forecast-backtesting', { season: 0, noise: 30, trend: 0, h: 4 });
    expect(better.o.values.mase).toBeLessThan(better.o.values.naiveMase);
    expect(better.o.values.ratio).toBeLessThan(1);
    expect(better.rule?.means).toMatch(/beats the naive|only slightly/);
  });
  it('each verdict rule fires in its own range of method MASE over naive MASE', () => {
    const seen = new Map<string, number>();
    for (const season of [0, 5, 15, 40]) for (const noise of [1, 8, 30]) for (const h of [1, 4, 12]) for (const trend of [0, 1.5]) {
      const r = run('forecast-backtesting', { season, noise, h, trend });
      const ratio = r.o.values.ratio;
      const want = ratio < 0.8 ? 'clear' : ratio < 1 ? 'slight' : 'none';
      const got = /clear margin/.test(r.rule?.means ?? '') ? 'clear' : /only slightly/.test(r.rule?.means ?? '') ? 'slight' : /no better/.test(r.rule?.means ?? '') ? 'none' : '?';
      expect(got, `season ${season} noise ${noise} h ${h} trend ${trend} ratio ${ratio}`).toBe(want);
      seen.set(want, (seen.get(want) ?? 0) + 1);
    }
    expect([...seen.keys()].sort()).toEqual(['clear', 'none', 'slight']);
  });
  it('Bass peak time is negative when copying is weaker than early buying, and the first rule fires', () => {
    const r = run('bass-diffusion', { p: 0.1, q: 0.05 });
    expect(r.o.values.peakT).toBeLessThan(0);
    expect(r.rule?.when).toMatch(/0 or below/);
    const ok = run('bass-diffusion', { p: 0.03, q: 0.4, periods: 40 });
    expect(ok.o.values.peakT).toBeCloseTo(Math.log(0.4 / 0.03) / 0.43, 9);
    expect(ok.rule?.when).toMatch(/inside/);
    expect(run('bass-diffusion', { p: 0.001, q: 0.05, periods: 6 }).rule?.when).toMatch(/after the last period/);
  });
  it('Bass peak sales = early-fan part + copying part = m (p+q)^2 / (4q)', () => {
    const v = run('bass-diffusion', { p: 0.03, q: 0.4, m: 10000 }).o.values;
    expect(v.innov + v.imit).toBeCloseTo(v.rate, 6);
    expect(v.rate).toBeCloseTo((10000 * 0.43 ** 2) / (4 * 0.4), 4);
    const a = bassAt(0.03, 0.4, 10000, 3);
    expect(a.innov + a.imit).toBeCloseTo(a.rate, 9);
  });
});
