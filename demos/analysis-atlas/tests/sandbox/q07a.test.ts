import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['moving-average', 'holt-winters', 'stl-decomposition', 'kalman-filter', 'arima', 'sarima', 'arimax', 'var-model', 'vecm', 'prophet', 'tbats'];
const REAL = ['moving-average', 'holt-winters', 'kalman-filter'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q07'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q07a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only moving average, Holt-Winters and the Kalman filter are real; the rest say they are illustrative', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('moving average cuts the noise on a flat line, and over-smooths a strong cycle with a wide window', async () => {
    expect((await run('moving-average', { window: 7, noise: 5, cycle: 0, trend: 0 })).o.values.cut).toBeGreaterThan(40);
    expect((await run('moving-average', { window: 30, noise: 1, cycle: 15, trend: 0 })).o.values.cut).toBeLessThan(-20);
  });
  it('Holt-Winters beats carrying the last value forward on a seasonal series, and not on pure noise', async () => {
    expect((await run('holt-winters', { season: 15, noise: 2, trend: 1 })).o.values.lift).toBeGreaterThan(30);
    expect((await run('holt-winters', { season: 0, noise: 5, trend: 0 })).o.values.lift).toBeLessThan(30);
  });
  it('the Kalman filter lands closer to the true level than the raw readings when they are noisy', async () => {
    expect((await run('kalman-filter', { drift: 0.5, noise: 5, trust: 1 })).o.values.cut).toBeGreaterThan(30);
    expect((await run('kalman-filter', { drift: 5, noise: 0.3, trust: 1 })).o.values.cut).toBeLessThan(30);
  });
  it.each(IDS.filter((i) => !REAL.includes(i)))('%s: the plain forecast miss is exact, and a flat quiet series gives the "not enough" banner', async (id) => {
    const r = await run(id);
    expect(r.o.values.naiveMiss).toBeGreaterThan(0);
    const flat = await run(id, { trend: 0, season: 0, noise: 0, season2: 0, helper: 0, bends: 0 });
    expect(flat.banner).toMatch(/Not enough variation/);
  });
});
