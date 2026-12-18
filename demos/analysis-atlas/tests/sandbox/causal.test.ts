import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['difference-in-differences', 'interrupted-time-series', 'event-study', 'synthetic-control', 'bsts',
  'regression-discontinuity', 'instrumental-variables', 'synthetic-did', 'staggered-did'];
const REAL = ['difference-in-differences', 'interrupted-time-series', 'regression-discontinuity', 'instrumental-variables'];

const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q06'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q06a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, a deterministic result and the right mode', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.d.sandbox.mode).toBe(REAL.includes(id) ? 'real' : 'illustrative');
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).not.toMatch(/NaN|Infinity/);
  });
  it('DiD recovers a planted effect and calls a zero effect "not clear"', async () => {
    const big = await run('difference-in-differences', { effect: 8, noise: 1 });
    expect(big.o.values.effect).toBeGreaterThan(5);
    expect(big.banner).toMatch(/^effect = [\d.]+ → /);
    const none = await run('difference-in-differences', { effect: 0, noise: 3 });
    expect(Math.abs(none.o.values.tstat)).toBeLessThan(2.5);
  });
  it('ITS sliders include "level jump" and "slope change", and the jump is recovered', async () => {
    const { d, o } = await run('interrupted-time-series', { level: 10, noise: 0.5 });
    const labels = d.sandbox.params.map((s) => s.label.toLowerCase());
    expect(labels).toContain('level jump');
    expect(labels).toContain('slope change');
    expect(Math.abs(o.values.level - 10)).toBeLessThan(2);
  });
  it('zero noise gives "Not enough variation", not NaN', async () => {
    for (const id of ['difference-in-differences', 'interrupted-time-series']) {
      expect((await run(id, { noise: 0 })).banner).toBe('Not enough variation to tell yet');
    }
  });
  it('IV beats the naive slope when a hidden factor drives both', async () => {
    const { o } = await run('instrumental-variables', { hidden: 2, strength: 2.5, effect: 2, n: 400 });
    expect(Math.abs(o.values.effect - 2)).toBeLessThan(Math.abs(o.values.naive - 2));
  });
  it('RDD finds a planted jump at the cutoff', async () => {
    const { o } = await run('regression-discontinuity', { jump: 5, noise: 1, n: 200 });
    expect(Math.abs(o.values.jump - 5)).toBeLessThan(2);
  });
});
