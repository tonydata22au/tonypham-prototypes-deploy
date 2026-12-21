import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['one-sample-t-test', 'two-sample-t-test', 'paired-t-test', 'welchs-t-test', 'anova', 'ancova', 'manova', 'f-test', 'levenes-test', 'tost'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q02'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q02a sandboxes', () => {
  it.each(IDS)('%s is real, has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('a large gap is flagged and no gap is not', async () => {
    expect((await run('two-sample-t-test', { diff: 15, nA: 60, nB: 60 })).banner).toMatch(/differ by more than luck/);
    expect((await run('two-sample-t-test', { diff: 0 })).banner).toMatch(/no clear difference/);
  });
  it('TOST passes on a tiny gap in a big sample and fails on a wide one', async () => {
    expect((await run('tost', { diff: 0, n: 100, margin: 4 })).banner).toMatch(/→ equivalent/);
    expect((await run('tost', { diff: 6, margin: 4 })).banner).toMatch(/cannot call them the same/);
  });
  it('zero spread says "Not enough variation", never NaN', async () => {
    expect((await run('one-sample-t-test', { sd: 0, gap: 0 })).banner).toBe('Not enough variation to tell yet');
  });
});
