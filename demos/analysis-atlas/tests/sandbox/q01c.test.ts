import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['grubbs-test', 'mahalanobis-distance', 'local-outlier-factor', 'isolation-forest', 'one-class-svm', 'autoencoder-anomaly', 'data-drift-detection', 'ecod', 'matrix-profile'];
const REAL = ['grubbs-test', 'mahalanobis-distance', 'data-drift-detection'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q01'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q01c sandboxes', () => {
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
    for (const id of ['data-drift-detection', 'ecod', 'matrix-profile']) expect((await run(id)).d.keyPaper?.url, id).toMatch(/^https?:\/\//);
  });
  it("Grubbs flags one huge value, and two huge values hide each other", async () => {
    const one = await run('grubbs-test', { outliers: 1, outlierSize: 8 }), two = await run('grubbs-test', { outliers: 2, outlierSize: 8 });
    expect(one.o.values.excess).toBeGreaterThan(0);
    expect(one.banner).toMatch(/outlier/);
    expect(two.o.values.G).toBeLessThan(one.o.values.G);
    expect((await run('grubbs-test', { outliers: 0 })).banner).toMatch(/no single value/);
  });
  it('Mahalanobis catches rows that are odd only as a pair, which column checks miss', async () => {
    const m = await run('mahalanobis-distance', { outliers: 2, oddness: 4, relation: 0.9 });
    expect(m.o.values.flagged).toBeGreaterThanOrEqual(2);
    expect(m.o.values.flaggedByColumn).toBeLessThan(m.o.values.flagged);
    expect((await run('mahalanobis-distance', { outliers: 0 })).o.values.flagged).toBeLessThan(4);
  });
  it('drift score rises with the shift and stays low with none', async () => {
    const none = await run('data-drift-detection', { shift: 0, widen: 1 }), big = await run('data-drift-detection', { shift: 2 });
    expect(none.o.values.psi).toBeLessThan(0.1);
    expect(none.banner).toMatch(/steady/);
    expect(big.o.values.psi).toBeGreaterThan(0.25);
    expect(big.banner).toMatch(/shifted/);
  });
  it('the illustrative detectors catch more planted rows when they are further out', async () => {
    for (const id of ['local-outlier-factor', 'isolation-forest', 'one-class-svm', 'autoencoder-anomaly', 'ecod']) {
      const near = await run(id, { distance: 2 }), far = await run(id, { distance: 10 });
      expect(far.o.values.caught, id).toBeGreaterThanOrEqual(near.o.values.caught);
    }
  });
  it('Matrix Profile finds the odd stretch when it is big enough, and says so when there is none', async () => {
    expect((await run('matrix-profile', { dent: 3 })).banner).toMatch(/odd stretch/);
    expect((await run('matrix-profile', { dent: 0 })).banner).toMatch(/nothing/);
  });
});
