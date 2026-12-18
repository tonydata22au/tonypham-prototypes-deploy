import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';
import { eValue } from '@/lib/stats/causal';

const IDS = ['propensity-score-matching', 'iptw', 'aipw', 'double-ml', 'causal-forests', 'uplift-meta-learners',
  'causal-dags', 'sem', 'causal-discovery', 'e-value'];

const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q06'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q06b sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, a deterministic result and the right mode', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.d.sandbox.mode).toBe(id === 'e-value' ? 'real' : 'illustrative');
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).not.toMatch(/NaN|Infinity/);
  });
  it('e-value sandbox matches the closed form and flags a fragile result', async () => {
    const { o, banner } = await run('e-value', { rr: 2, spread: 1.5 });
    const ref = eValue(2, 2 / 1.5, 2 * 1.5);
    expect(o.values.evalue).toBeCloseTo(ref.e, 9);
    expect(o.values.evalueCi).toBeCloseTo(ref.eCi, 9);
    expect(banner).toMatch(/^E-value = /);
  });
  it('e-value is 1 when the range covers 1', async () => {
    expect((await run('e-value', { rr: 1.2, spread: 2 })).o.values.evalueCi).toBe(1);
  });
  it('matching and weighting land closer to the truth than the plain gap when confounding is strong', async () => {
    for (const id of ['propensity-score-matching', 'iptw']) {
      const { o } = await run(id, { confounding: 3, n: 800, noise: 1 });
      expect(o.values.closer, id).toBeGreaterThan(0.5);
    }
  });
  it('DML beats the plain slope when the confounder is curved', async () => {
    expect((await run('double-ml', { curve: 3, n: 800, noise: 1 })).o.values.closer).toBeGreaterThan(0.5);
  });
  it('adjusting for a collider biases the DAG estimate', async () => {
    const good = (await run('causal-dags', { adjust: 1, n: 1500 })).o.values, bad = (await run('causal-dags', { adjust: 2, n: 1500 })).o.values;
    expect(Math.abs(good.adjusted - 1)).toBeLessThan(0.3);
    expect(Math.abs(bad.adjusted - 1)).toBeGreaterThan(Math.abs(good.adjusted - 1));
  });
  it('discovery drops the X-Z edge once Y is held fixed in a chain', async () => {
    const { o } = await run('causal-discovery', { strength: 1.5, n: 800, noise: 1 });
    expect(Math.abs(o.values.partial)).toBeLessThan(Math.abs(o.values.raw));
  });
});
