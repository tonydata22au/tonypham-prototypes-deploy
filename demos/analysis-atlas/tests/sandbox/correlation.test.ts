import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q03'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('correlation sandboxes', () => {
  it.each(['pearson', 'spearman', 'kendall'])('%s has 4-5 real sliders and a deterministic result', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.o.values).toEqual(b.o.values);
  });
  it('spearman banner reads like "ρ = 0.86 → strong upward trend: as X rises, Y keeps rising"', async () => {
    const { banner } = await run('spearman');
    expect(banner).toMatch(/^ρ = 0\.\d+ → strong upward trend: as X rises, Y keeps rising$/);
  });
  it('an extreme point hurts Pearson more than Spearman or Kendall', async () => {
    const drop = async (id: string, k: string) => (await run(id)).o.values[k] - (await run(id, { extreme: 10 })).o.values[k];
    const [pr, sp, kt] = [await drop('pearson', 'r'), await drop('spearman', 'rho'), await drop('kendall', 'tau')];
    expect(pr).toBeGreaterThan(sp);
    expect(pr).toBeGreaterThan(kt);
  });
  it('no trend and no noise gives "Not enough variation", not NaN', async () => {
    for (const id of ['pearson', 'spearman', 'kendall']) {
      expect((await run(id, { strength: 0, noise: 0 })).banner).toBe('Not enough variation to tell yet');
    }
  });
});
