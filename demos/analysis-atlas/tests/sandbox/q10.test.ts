import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['centrality', 'pagerank', 'community-detection', 'link-prediction', 'dijkstra', 'max-flow-min-cut', 'gnn', 'node2vec',
  'morans-i', 'getis-ord', 'gwr', 'fft', 'wavelets', 'dtw', 'mgwr', 'rocket'];
const REAL = ['pagerank', 'dijkstra', 'morans-i', 'fft'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q10'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q10 sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('only PageRank, Dijkstra, Moran\'s I and FFT are real', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('PageRank: ranks add to 100% and extra links into page 0 raise its rank', async () => {
    const a = (await run('pagerank', { boost: 0 })).o.values, b = (await run('pagerank', { boost: 6 })).o.values;
    expect(b.page0).toBeGreaterThan(a.page0);
    expect(b.top).toBeGreaterThanOrEqual(b.page0 - 1e-9);
  });
  it('Dijkstra: the cheapest route costs at least the straight line and closing every road can strand the end', async () => {
    const v = (await run('dijkstra', { closed: 0, roads: 3 })).o.values;
    expect(v.cost).toBeGreaterThanOrEqual(v.direct - 1e-9);
    expect(v.detour).toBeGreaterThanOrEqual(1 - 1e-9);
    const s = (await run('dijkstra', { closed: 50, roads: 1, towns: 14 })).o.values;
    expect(s.reachable === 1 || Number.isNaN(s.cost)).toBe(true);
  });
  it('FFT: finds the planted main rhythm', async () => {
    const v = (await run('fft', { cycle1: 5, second: 0, noise: 0.5 })).o.values;
    expect(v.peak).toBe(5);
    expect(v.period).toBeCloseTo(64 / 5, 9);
    expect(v.share).toBeGreaterThan(50);
  });
  it("Moran's I: a planted trend clusters the map, and a bigger trend gives a bigger I", async () => {
    const flat = (await run('morans-i', { trend: 0, noise: 1.5 })).o.values, trend = (await run('morans-i', { trend: 1.5, noise: 0.5 })).o.values;
    expect(trend.I).toBeGreaterThan(flat.I);
    expect(trend.z).toBeGreaterThan(1.96);
    expect(trend.I).toBeGreaterThan(trend.expected);
  });
  it.each(IDS.filter((i) => !REAL.includes(i)))('%s: the method never does worse than the plain baseline', async (id) => {
    const v = (await run(id)).o.values;
    expect(v.gain).toBeGreaterThanOrEqual(-1e-9);
  });
});
