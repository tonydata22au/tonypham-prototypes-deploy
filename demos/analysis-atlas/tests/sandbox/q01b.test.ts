import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['kolmogorov-smirnov-test', 'skewness', 'kurtosis', 'pareto-abc', 'cohort-analysis', 'rfm', 'z-score', 'modified-z-score', 'tukey-fences'];
const REAL = ['skewness', 'kurtosis', 'pareto-abc', 'z-score', 'modified-z-score', 'tukey-fences'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q01'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q01b sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('the exact ones are real and the rest are illustrative', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('huge values hide each other from the z-score but not from the modified z-score or the fences', async () => {
    const over = { outliers: 4, outlierSize: 8 };
    const z = await run('z-score', over), m = await run('modified-z-score', over), t = await run('tukey-fences', over);
    expect(m.o.values.flagged).toBe(4);
    expect(t.o.values.flagged).toBe(4);
    expect(z.o.values.flagged).toBeLessThan(4);
    expect(z.banner).toMatch(/→/);
    expect((await run('z-score', { outliers: 0 })).o.values.flagged).toBe(0);
    expect((await run('tukey-fences', { outliers: 0 })).banner).toMatch(/no value/);
  });
  it('skewness tells a lopsided shape from a symmetric one', async () => {
    expect((await run('skewness', { skew: 0, outliers: 0, n: 100 })).banner).toMatch(/roughly symmetric/);
    expect((await run('skewness', { skew: 1.2, n: 100 })).banner).toMatch(/long right tail/);
  });
  it('kurtosis rises with huge values', async () => {
    const calm = await run('kurtosis', { outliers: 0, n: 100 }), wild = await run('kurtosis', { outliers: 3, n: 100 });
    expect(wild.o.values.excess).toBeGreaterThan(calm.o.values.excess + 3);
    expect(wild.banner).toMatch(/heavy tails/);
  });
  it('Pareto: a steep drop-off puts most of the value in a few items', async () => {
    const steep = await run('pareto-abc', { steepness: 1.6 }), flat = await run('pareto-abc', { steepness: 0.1 });
    expect(steep.o.values.topShare).toBeGreaterThan(0.8);
    expect(flat.o.values.topShare).toBeLessThan(0.5);
    expect(steep.banner).toMatch(/few items/);
  });
  it('KS flags lopsided data and passes bell-shaped data', async () => {
    expect((await run('kolmogorov-smirnov-test', { skew: 0, outliers: 0, n: 100 })).banner).toMatch(/no clear sign/);
    expect((await run('kolmogorov-smirnov-test', { skew: 1.2, n: 100 })).banner).toMatch(/unlikely/);
  });
  it('cohort retention falls faster when the drop-off slider is higher', async () => {
    expect((await run('cohort-analysis', { dropoff: 0.5 })).o.values.lastRetention)
      .toBeLessThan((await run('cohort-analysis', { dropoff: 0.1 })).o.values.lastRetention);
  });
  it('RFM finds more champions when more customers buy often and recently', async () => {
    expect((await run('rfm', { loyal: 0.6 })).o.values.champions).toBeGreaterThan((await run('rfm', { loyal: 0.1 })).o.values.champions);
  });
});
