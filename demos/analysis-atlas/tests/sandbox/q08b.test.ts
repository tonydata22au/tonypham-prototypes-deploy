import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';
import { neighbourOverlap } from '@/lib/stats/dimred';

const IDS = ['pca', 'kernel-pca', 'svd', 'ica', 'nmf', 't-sne', 'umap', 'mds', 'pacmap'];
const MAPS = ['kernel-pca', 't-sne', 'umap', 'pacmap'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q08'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q08b sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only PCA is real; the rest say they are illustrative', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(id === 'pca' ? 'real' : 'illustrative');
  });
  it('PCA: one hidden driver and no noise puts everything in the first component', async () => {
    const v = (await run('pca', { drivers: 1, noise: 0 })).o.values;
    expect(v.pc1).toBeGreaterThan(99.9);
    expect(v.k90).toBe(1);
  });
  it('PCA: more hidden drivers need more components, and noise flattens the picture', async () => {
    const one = (await run('pca', { drivers: 1, noise: 0.3 })).o.values, four = (await run('pca', { drivers: 4, noise: 0.3 })).o.values;
    expect(four.k90).toBeGreaterThan(one.k90);
    expect(four.top2).toBeLessThan(one.top2);
    expect((await run('pca', { drivers: 2, noise: 2 })).o.values.top2).toBeLessThan((await run('pca', { drivers: 2, noise: 0.1 })).o.values.top2);
  });
  it('PCA: the scree chart sums to 100% and never rises', async () => {
    const c = (await run('pca')).o.chart;
    expect(c?.type).toBe('bars');
    if (c?.type === 'bars') {
      expect(c.bars.reduce((s, b) => s + b.value, 0)).toBeCloseTo(100, 6);
      c.bars.forEach((b, i, a) => i && expect(b.value).toBeLessThanOrEqual(a[i - 1].value + 1e-9));
    }
  });
  it('neighbour overlap is 1 for an unchanged table and NaN when there are too few rows', () => {
    const X = Array.from({ length: 12 }, (_, i) => [i * 1.7 % 5, i * 2.3 % 7]);
    expect(neighbourOverlap(X, X)).toBe(1);
    expect(neighbourOverlap(X.slice(0, 4), X.slice(0, 4))).toBeNaN();
  });
  it.each(IDS.filter((i) => i !== 'pca'))('%s: the plain PCA baseline is exact and the method never does worse than it', async (id) => {
    const v = (await run(id)).o.values;
    expect(v.baseline).toBeGreaterThanOrEqual(0);
    expect(v.methodScore).toBeGreaterThanOrEqual(v.baseline - 1e-9);
  });
  it.each(['svd', 'mds'])('%s gives the same answer as plain PCA on centred numbers, so it gains nothing', async (id) => {
    expect((await run(id)).o.values.gain).toBe(0);
  });
  it.each(MAPS)('%s helps most when the data bends away from a flat sheet', async (id) => {
    const bent = (await run(id, { bend: 1 })).o.values.gain, flat = (await run(id, { bend: 0 })).o.values.gain;
    expect(bent).toBeGreaterThan(flat);
    expect(flat).toBeLessThan(5);
  });
  it('ICA helps most when the hidden signals are not bell-shaped', async () => {
    expect((await run('ica', { bell: 0 })).o.values.gain).toBeGreaterThan((await run('ica', { bell: 1 })).o.values.gain);
  });
  it('NMF removes the minus signs that PCA puts in its building blocks', async () => {
    const v = (await run('nmf')).o.values;
    expect(v.baseline).toBeGreaterThan(0);
    expect(v.methodScore).toBe(100);
  });
});
