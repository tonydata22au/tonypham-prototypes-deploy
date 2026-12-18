import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['mann-whitney-u-test', 'wilcoxon-signed-rank', 'kruskal-wallis', 'friedman-test', 'moods-median-test', 'sign-test',
  'chi-square', 'fisher-exact', 'mcnemar', 'cochrans-q-test', 'g-test', 'mantel-haenszel'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q02'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q02b sandboxes', () => {
  it.each(IDS)('%s is real, has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it.each([
    ['mann-whitney-u-test', { gap: 20, n: 40, extremes: 0 }, { gap: 0, extremes: 0 }],
    ['wilcoxon-signed-rank', { shift: 10, n: 40, extremes: 0 }, { shift: 0, extremes: 0 }],
    ['kruskal-wallis', { gap: 15, n: 30, extremes: 0 }, { gap: 0, extremes: 0 }],
    ['friedman-test', { gap: 10, n: 30, noise: 3 }, { gap: 0 }],
    ['moods-median-test', { gap: 15, n: 40 }, { gap: 0 }],
    ['sign-test', { shift: 10, n: 40, sd: 3 }, { shift: 0 }],
    ['chi-square', { gap: 0.3, n: 200 }, { gap: 0, base: 0.5 }],
    ['g-test', { gap: 0.3, n: 200 }, { gap: 0, base: 0.5 }],
    ['fisher-exact', { rateA: 0.9, rateB: 0.1, nA: 30, nB: 30 }, { rateA: 0.5, rateB: 0.5 }],
    ['mcnemar', { up: 0.4, down: 0.02, n: 200 }, { up: 0.1, down: 0.1 }],
    ['cochrans-q-test', { gap: 0.2, n: 100, k: 5 }, { gap: 0 }],
    ['mantel-haenszel', { gap: 0.3, n: 150 }, { gap: 0 }],
  ] as const)('%s: a big effect is flagged and no effect is not', async (id, big, none) => {
    const b = await run(id, { ...big });
    expect(b.o.values.p, id).toBeLessThan(0.05);
    expect((await run(id, { ...none })).o.values.p, id).toBeGreaterThanOrEqual(0.05);
  });
  it('an all-"no" table says "Not enough variation", never NaN', async () => {
    expect((await run('chi-square', { base: 0, gap: 0 })).banner).toBe('Not enough variation to tell yet');
    expect((await run('fisher-exact', { rateA: 0, rateB: 0 })).banner).toBe('Not enough variation to tell yet');
  });
});
