import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['funnel-decomposition', 'prefixspan', 'markov-chain', 'process-mining', 'marketing-mix-model', 'shapley-attribution', 'shap', 'lime',
  'ale-plots', 'counterfactual-explanations', 'predictive-process-monitoring'];
const REAL = ['funnel-decomposition', 'markov-chain', 'shapley-attribution'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q09'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q09a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only funnel decomposition, Markov chain and Shapley attribution are real', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('funnel decomposition: the step that moved most gets the biggest share and shares add to 100', async () => {
    const v = (await run('funnel-decomposition', { d1: 0, d2: 20, d3: 0, d4: 0 })).o.values;
    expect(v.share2).toBeCloseTo(100, 6);
    expect(v.after).toBeGreaterThan(v.before);
    const w = (await run('funnel-decomposition', { d1: -10, d2: 10, d3: 5, d4: 0 })).o.values;
    expect(w.share1 + w.share2 + w.share3 + w.share4).toBeCloseTo(100, 6);
  });
  it('Markov chain: a channel planted with lift gets the most credit and credit adds to 100', async () => {
    const v = (await run('markov-chain', { lift: 0.3 })).o.values;
    expect(v.share1).toBeGreaterThan(v.share2);
    expect(v.share1).toBeGreaterThan(v.share3);
    expect(v.share1 + v.share2 + v.share3).toBeCloseTo(100, 6);
  });
  it('Shapley: credit adds up to the value of all channels, and equal channels get equal credit', async () => {
    const v = (await run('shapley-attribution', { a: 6, b: 6, c: 6, overlap: 0.3 })).o.values;
    expect(v.total).toBeGreaterThan(0);
    expect(v.credit1 + v.credit2 + v.credit3).toBeCloseTo(v.total, 6);
    expect(v.credit1).toBeCloseTo(v.credit2, 9);
  });
  it.each(IDS.filter((i) => !REAL.includes(i)))('%s: the method never does worse than the plain baseline', async (id) => {
    const v = (await run(id)).o.values;
    expect(v.gain).toBeGreaterThanOrEqual(-1e-9);
  });
});
