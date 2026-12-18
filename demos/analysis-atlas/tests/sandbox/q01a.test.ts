import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['mean', 'median', 'mode', 'standard-deviation', 'iqr', 'mad', 'kde', 'q-q-plot', 'shapiro-wilk-test', 'anderson-darling-test'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q01'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q01a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('Shapiro-Wilk is the only illustrative one; the rest are real', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode).toBe(id === 'shapiro-wilk-test' ? 'illustrative' : 'real');
  });
  it('huge values pull the mean but not the median', async () => {
    const calm = await run('mean', { outliers: 0 }), wild = await run('mean', { outliers: 3, outlierSize: 15 });
    const meanMove = wild.o.values.mean - calm.o.values.mean, medianMove = Math.abs(wild.o.values.median - calm.o.values.median);
    expect(meanMove).toBeGreaterThan(10);
    expect(medianMove).toBeLessThan(meanMove / 3);
    expect(wild.banner).toMatch(/dragging the mean/);
    expect(calm.banner).toMatch(/fair typical value/);
  });
  it('the IQR and MAD ignore huge values; the SD does not', async () => {
    const calm = { outliers: 0 }, wild = { outliers: 3, outlierSize: 15 };
    for (const id of ['iqr', 'mad']) {
      const [a, b] = [await run(id, calm), await run(id, wild)];
      expect(b.o.values[id] / a.o.values[id], id).toBeLessThan(1.6);
      expect(b.banner, id).toMatch(/stretch/);
    }
    expect((await run('standard-deviation', wild)).banner).toMatch(/inflating/);
  });
  it('the mode finds the favourite when it is strongly preferred', async () => {
    const r = await run('mode', { popular: 4, share: 0.7, kinds: 8, n: 200 });
    expect(r.o.values.mode).toBe(4);
    expect(r.banner).toMatch(/dominates/);
  });
  it('KDE shows two humps for well separated groups and one for none', async () => {
    expect((await run('kde', { gap: 6, smooth: 1 })).o.values.peaks).toBeGreaterThanOrEqual(2);
    expect((await run('kde', { gap: 0, smooth: 1 })).o.values.peaks).toBe(1);
  });
  it('shape tests flag lopsided data and pass bell-shaped data', async () => {
    for (const id of ['q-q-plot', 'shapiro-wilk-test', 'anderson-darling-test']) {
      const bell = await run(id, { skew: 0, outliers: 0, n: 100 }), bent = await run(id, { skew: 1.2, n: 100 });
      expect(bell.banner, id).toMatch(/→ (the points hug|no clear sign)/);
      expect(bent.banner, id).toMatch(/→ (the points bend|the data is unlikely)/);
    }
  });
});
