import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['ols-regression', 'polynomial-regression', 'ridge', 'lasso', 'elastic-net', 'quantile-regression', 'robust-regression', 'svr', 'kriging', 'gam', 'loess'];
const REAL = ['ols-regression', 'polynomial-regression', 'ridge', 'lasso', 'elastic-net'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q04'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q04a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only the exactly-computed ones are real', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('OLS recovers the planted slope with low noise, loses it in noise, and shows "Not enough variation" with no spread', async () => {
    const clean = await run('ols-regression', { slope: 3, noise: 0.5, n: 60 });
    expect(clean.o.values.slope).toBeCloseTo(3, 0);
    expect(clean.o.values.p).toBeLessThan(0.001);
    expect((await run('ols-regression', { slope: 0.5, noise: 10, n: 8 })).o.values.p).toBeGreaterThan(0.05);
    expect((await run('ols-regression', { spread: 0 })).banner).toBe('Not enough variation to tell yet');
  });
  it('one wild point drags the OLS slope', async () => {
    const base = await run('ols-regression', { slope: 2, noise: 2 }), wild = await run('ols-regression', { slope: 2, noise: 2, outlier: 8 });
    expect(wild.o.values.slope).toBeLessThan(base.o.values.slope);
  });
  it('polynomial: a line misses a bend that degree 2 catches, and degree 6 on few points does worse on new points', async () => {
    const line = await run('polynomial-regression', { degree: 1, bend: 4, noise: 0.5, n: 30 }), quad = await run('polynomial-regression', { degree: 2, bend: 4, noise: 0.5, n: 30 });
    expect(quad.o.values.testR2).toBeGreaterThan(line.o.values.testR2 + 0.1);
    const wiggly = await run('polynomial-regression', { degree: 6, bend: 4, noise: 2, n: 8 });
    expect(wiggly.o.values.testR2).toBeLessThan(quad.o.values.testR2);
    expect(wiggly.o.values.trainR2).toBeGreaterThan(wiggly.o.values.testR2);
  });
  it('ridge beats plain least squares on overlapping inputs, and equals it at alpha 0', async () => {
    expect((await run('ridge', { alpha: 8, corr: 0.9, noise: 4, n: 14 })).o.values.better).toBeGreaterThan(0.1);
    expect(Math.abs((await run('ridge', { alpha: 0 })).o.values.better)).toBeLessThan(1e-9);
  });
  it('lasso keeps all 8 at alpha 0, none at a huge alpha, and a middle value drops the useless ones', async () => {
    expect((await run('lasso', { alpha: 0 })).o.values.kept).toBe(8);
    expect((await run('lasso', { alpha: 1.5, k: 1, noise: 4, n: 20 })).o.values.kept).toBeLessThan(2);
    const mid = await run('lasso', { alpha: 0.3 });
    expect(mid.o.values.kept).toBeLessThan(8);
    expect(mid.o.values.wrong).toBeLessThan(5);
  });
  it('elastic net with the mix at ridge keeps more inputs than with the mix at lasso', async () => {
    const r = await run('elastic-net', { mix: 0 }), l = await run('elastic-net', { mix: 1 });
    expect(r.o.values.kept).toBeGreaterThan(l.o.values.kept);
  });
  it('the illustrative curves win when the pattern bends and have nothing to add on a straight pattern', async () => {
    for (const id of ['svr', 'kriging', 'gam', 'loess']) {
      expect((await run(id, { bend: 3, noise: 0.5, n: 100 })).o.values.closer, id).toBeGreaterThan(0.5);
      expect(Math.abs((await run(id, { bend: 0, noise: 0.5, n: 100 })).o.values.closer), id).toBeLessThan(0.5);
    }
  });
  it('robust regression wins with wild points, and quantile regression puts about q of the points below its line', async () => {
    expect((await run('robust-regression', { outliers: 8, size: 8 })).o.values.closer).toBeGreaterThan(0.5);
    const q = await run('quantile-regression', { q: 0.9, n: 150, noise: 1 });
    expect(Math.abs(q.o.values.gap)).toBeLessThan(0.1);
  });
});
