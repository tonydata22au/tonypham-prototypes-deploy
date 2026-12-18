import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['mars', 'decision-tree', 'random-forest', 'xgboost', 'lightgbm', 'catboost', 'tabnet', 'poisson-regression', 'negative-binomial-regression', 'zero-inflated'];
const REAL = ['poisson-regression'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q04'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q04b sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only Poisson regression is real; the rest say they are illustrative', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('Poisson recovers a planted rate ratio, reads flat with no effect, and shows over-spread counts', async () => {
    const strong = await run('poisson-regression', { effect: 0.7, base: 3, n: 150, spread: 0, zeros: 0 });
    expect(strong.o.values.ratio).toBeCloseTo(Math.exp(0.7), 0);
    expect(strong.o.values.p).toBeLessThan(0.001);
    expect((await run('poisson-regression', { effect: 0, n: 150 })).o.values.ratio).toBeCloseTo(1, 0);
    expect((await run('poisson-regression', { spread: 0, zeros: 0, n: 150 })).o.values.disp).toBeLessThan(1.4);
    expect((await run('poisson-regression', { spread: 1.2, n: 150 })).o.values.disp).toBeGreaterThan(1.6);
  });
  it('negative binomial: the Poisson spread check rises with spread, and the honest error is wider than the Poisson one', async () => {
    const calm = await run('negative-binomial-regression', { spread: 0 }), wild = await run('negative-binomial-regression', { spread: 1.2 });
    expect(wild.o.values.disp).toBeGreaterThan(calm.o.values.disp);
    expect(wild.o.values.honestSe).toBeGreaterThan(wild.o.values.poissonSe);
  });
  it('zero-inflated: the zero gap grows with the share of structural zeros', async () => {
    const none = await run('zero-inflated', { zeros: 0 }), many = await run('zero-inflated', { zeros: 0.4 });
    expect(many.o.values.zeroGap).toBeGreaterThan(none.o.values.zeroGap + 0.1);
    expect(many.banner).toMatch(/zero/i);
  });
  it('a tree depth of 1 underfits a bend, and an enormous noisy forest of 1 tree does worse than 200 trees', async () => {
    expect((await run('decision-tree', { depth: 3, bend: 2.5 })).o.values.closer).toBeGreaterThan((await run('decision-tree', { depth: 1, bend: 2.5 })).o.values.closer);
    expect((await run('random-forest', { trees: 200, noise: 2 })).o.values.closer).toBeGreaterThan((await run('random-forest', { trees: 1, noise: 2 })).o.values.closer);
  });
});
