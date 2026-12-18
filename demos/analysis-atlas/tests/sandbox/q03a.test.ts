import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['point-biserial', 'cramers-v', 'distance-correlation', 'mutual-information', 'mic', 'apriori', 'fp-growth', 'association-rules', 'chatterjee-xi', 'phik', 'item2vec'];
const REAL = ['point-biserial', 'cramers-v', 'mutual-information'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q03'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q03a sandboxes', () => {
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
  it('research methods carry their key paper', async () => {
    for (const id of ['chatterjee-xi', 'phik', 'item2vec']) expect((await run(id)).d.keyPaper?.url, id).toMatch(/^https?:\/\//);
  });
  it('point-biserial grows with the gap, and one extreme value drags it down', async () => {
    const none = await run('point-biserial', { gap: 0 }), big = await run('point-biserial', { gap: 20 });
    expect(big.o.values.r).toBeGreaterThan(none.o.values.r);
    expect(big.o.values.r).toBeGreaterThan(0.5);
    expect((await run('point-biserial', { gap: 20, extreme: 8 })).o.values.r).toBeLessThan(big.o.values.r);
  });
  it('point-biserial with too few people in one group says "Not enough variation"', async () => {
    expect((await run('point-biserial', { share: 10, n: 6 })).banner).toBe('Not enough variation to tell yet');
  });
  it("Cramér's V is high for a strong link and low for none", async () => {
    expect((await run('cramers-v', { link: 0.9, n: 300 })).o.values.v).toBeGreaterThan(0.6);
    expect((await run('cramers-v', { link: 0, n: 300 })).o.values.v).toBeLessThan(0.2);
  });
  it('mutual information is above zero by chance on a small sample, and the normalised score rises with the link', async () => {
    const small = await run('mutual-information', { link: 0, n: 30, k: 5 });
    expect(small.o.values.bits).toBeGreaterThan(0);
    expect((await run('mutual-information', { link: 0.9, n: 300 })).o.values.nmi).toBeGreaterThan(small.o.values.nmi);
  });
  it('the any-shape scores see a U-shape that Pearson misses', async () => {
    for (const id of ['distance-correlation', 'mic', 'chatterjee-xi', 'phik']) {
      const r = await run(id, { shape: 1, noise: 0.5 });
      expect(Math.abs(r.o.values.pearson), id).toBeLessThan(0.3);
      expect(r.o.values.score, id).toBeGreaterThan(0.3);
    }
  });
  it('a stronger pull between two items raises lift and the embedding gap, and FP-Growth finds what Apriori finds', async () => {
    const lo = await run('association-rules', { pull: 0 }), hi = await run('association-rules', { pull: 0.9 });
    expect(hi.o.values.lift).toBeGreaterThan(lo.o.values.lift);
    expect(hi.o.values.lift).toBeGreaterThan(1.5);
    expect((await run('fp-growth')).o.values.frequent).toBe((await run('apriori')).o.values.frequent);
    expect((await run('item2vec', { pull: 0.9 })).o.values.gap).toBeGreaterThan((await run('item2vec', { pull: 0.1 })).o.values.gap);
  });
});
