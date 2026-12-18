import { describe, it, expect } from 'vitest';
import snaive from '@/content/q07/methods/seasonal-naive';
import ets from '@/content/q07/methods/ets';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['seasonal-naive', 'ets'];
// Imported directly from the page files.
const DETAILS = { 'seasonal-naive': snaive, ets };
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = DETAILS[id as keyof typeof DETAILS];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('rb5a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is real, deterministic, finite at the slider ends and gives a verdict', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
    for (const k of Object.keys(a.o.values)) expect(a.d.sandbox.labels[k], `${id} label ${k}`).toBeDefined();
    for (const end of ['min', 'max'] as const) {
      const o = (await run(id, Object.fromEntries(a.d.sandbox.params.map((s) => [s.key, s[end]])))).o;
      for (const [k, v] of Object.entries(o.values)) expect(Number.isFinite(v), `${id} ${k} at ${end}`).toBe(true);
    }
  });
  it('seasonal naive beats plain naive on a strong season, and the lift is 100 x (1 - ratio of misses)', async () => {
    const { o } = await run('seasonal-naive', { season: 25, noise: 1 });
    expect(o.values.lift).toBeGreaterThan(15);
    expect(o.values.lift).toBeCloseTo(100 * (1 - o.values.snMiss / o.values.naiveMiss), 9);
  });
  it('a flat, noise-free series gives a lift of 0, not NaN', async () => {
    const { o } = await run('seasonal-naive', { season: 0, noise: 0, trend: 0 });
    expect(o.values.lift).toBe(0);
  });
  it('seasonal naive with no season and heavy noise is worse than plain naive, and the "worse" rule fires', async () => {
    const r = await run('seasonal-naive', { season: 0, noise: 10, trend: 0, n: 96 });
    const worse = r.d.interpretingResults.rules.find((x) => x.op === 'lte')!;
    expect(r.o.values.lift).toBeLessThanOrEqual(-15);
    expect(pickVerdict(r.d.interpretingResults.rules, r.o)?.means).toBe(worse.means);
    expect(r.o.values.lift).toBeLessThan(0);
  });
  it.each(IDS)('%s verdict rules pick the right rule for a negative lift, a small lift and a big lift', async (id) => {
    const d = DETAILS[id as keyof typeof DETAILS], v = (lift: number) => pickVerdict(d.interpretingResults.rules, { values: { lift } })?.means;
    expect(v(-40)).toBe(d.interpretingResults.rules.find((r) => r.op === 'lte')!.means);
    expect(v(40)).toBe(d.interpretingResults.rules.find((r) => r.op === 'gte')!.means);
    expect(v(-5)).toBe(d.interpretingResults.rules.find((r) => r.op === 'abs-lt')!.means);
    expect(v(5)).toBe(v(-5));
    expect(v(15)).toBeDefined();
    expect(v(-15)).toBeDefined();
  });
  it('ETS beats the last value on a steady trend with little noise, and the grid weights are on the grid', async () => {
    const { o } = await run('ets', { trend: 2, noise: 1, alpha: 0.5, share: 0.4 });
    expect(o.values.lift).toBeGreaterThan(15);
    expect(o.values.lift).toBeCloseTo(100 * (1 - o.values.etsMiss / o.values.naiveMiss), 9);
    expect([0.1, 0.3, 0.5, 0.7, 0.9]).toContain(o.values.bestAlpha);
    expect([0.05, 0.1, 0.2, 0.4]).toContain(o.values.bestBeta);
  });
  it('ETS trend weight never exceeds the level weight, for the sliders and for the grid pick', async () => {
    for (const alpha of [0.05, 0.3, 0.95]) for (const share of [0.05, 0.5, 1]) for (const noise of [0, 3, 10]) {
      const { o } = await run('ets', { alpha, share, noise });
      expect(o.values.beta, `alpha ${alpha} share ${share}`).toBeCloseTo(alpha * share, 12);
      expect(o.values.beta).toBeLessThanOrEqual(alpha);
      expect(o.values.bestBeta).toBeLessThanOrEqual(o.values.bestAlpha);
    }
  });
  it('ETS with a negative trend still gives a verdict and finite values', async () => {
    const r = await run('ets', { trend: -1 });
    expect(r.banner).toMatch(/→/);
    expect(r.o.values.lift).toBeGreaterThan(-100);
  });
});
