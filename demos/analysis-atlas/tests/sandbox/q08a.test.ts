import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['k-means', 'k-medoids', 'k-prototypes', 'fuzzy-c-means', 'gmm', 'hierarchical-clustering', 'birch', 'dbscan', 'hdbscan', 'optics',
  'spectral-clustering', 'deep-embedded-clustering'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q08'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q08a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only k-means is real; the rest say they are illustrative', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(id === 'k-means' ? 'real' : 'illustrative');
  });
  it('k-means finds well-separated planted groups and does not score a muddle as clear groups', async () => {
    const clear = (await run('k-means', { k: 3, groups: 3, gap: 8, spread: 1 })).o.values;
    expect(clear.silhouette).toBeGreaterThan(0.6);
    expect(clear.purity).toBeGreaterThan(0.95);
    const blur = (await run('k-means', { k: 3, groups: 3, gap: 0, spread: 2 })).o.values;
    expect(blur.silhouette).toBeLessThan(0.5);
    expect(blur.silhouette).toBeLessThan(clear.silhouette - 0.25);
  });
  it('asking k-means for too few groups mixes planted groups together', async () => {
    const few = (await run('k-means', { k: 2, groups: 4, gap: 8 })).o.values.purity, right = (await run('k-means', { k: 4, groups: 4, gap: 8 })).o.values.purity;
    expect(right).toBeGreaterThan(0.95);
    expect(few).toBeLessThan(right - 0.15);
  });
  it('the elbow chart never rises as k grows', async () => {
    const c = (await run('k-means', { groups: 4, gap: 6 })).o.chart;
    expect(c?.type).toBe('bars');
    if (c?.type === 'bars') c.bars.forEach((b, i, a) => i && expect(b.value).toBeLessThanOrEqual(a[i - 1].value + 1e-9));
  });
  it.each(IDS.filter((i) => i !== 'k-means'))('%s: plain K-means is exact and the method never does worse than it', async (id) => {
    const r = await run(id);
    expect(r.o.values.kmeansPurity).toBeGreaterThan(0);
    expect(r.o.values.methodPurity).toBeGreaterThanOrEqual(r.o.values.kmeansPurity - 1e-9);
  });
  it.each(['dbscan', 'hdbscan', 'spectral-clustering', 'deep-embedded-clustering'])('%s helps most when the groups are bent out of round shape', async (id) => {
    const bent = (await run(id, { odd: 1, gap: 4 })).o.values.gain, round = (await run(id, { odd: 0, gap: 8, strays: 0, density: 0 })).o.values.gain;
    expect(bent).toBeGreaterThan(round);
  });
});
