import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['garch', 'stationarity-tests', 'johansen-cointegration', 'granger-causality', 'changepoint-detection', 'panel-effects', 'mixed-effects',
  'chronos', 'deepar', 'hierarchical-reconciliation', 'timesfm'];
const REAL = ['granger-causality', 'panel-effects'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q07'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q07b sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only Granger causality and panel effects are real; the rest say they are illustrative', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('Granger sees a planted lead and finds none when the link is zero', async () => {
    expect((await run('granger-causality', { link: 0.6, n: 200 })).o.values.p).toBeLessThan(0.01);
    expect((await run('granger-causality', { link: 0, n: 200 })).o.values.p).toBeGreaterThan(0.05);
  });
  it('one line per group beats one shared line when baselines track x, and not when they do not', async () => {
    expect((await run('panel-effects', { tie: 2, effect: 1.5 })).o.values.cut).toBeGreaterThan(50);
    const flat = (await run('panel-effects', { tie: 0, effect: 1.5 })).o.values;
    expect(Math.abs(flat.pooled - flat.fixed)).toBeLessThan(0.3);
    expect(Math.abs((await run('panel-effects', { tie: 2, effect: 1.5 })).o.values.pooled - 1.5)).toBeGreaterThan(0.3);
  });
  it.each(IDS.filter((i) => !REAL.includes(i)))('%s: the plain forecast miss is exact, and a flat quiet series gives the "not enough" banner', async (id) => {
    const r = await run(id);
    expect(r.o.values.naiveMiss).toBeGreaterThan(0);
    const flat = await run(id, { trend: 0, season: 0, noise: 0, jump: 0, gap: 0 });
    expect(flat.banner).toMatch(/Not enough variation/);
  });
});
