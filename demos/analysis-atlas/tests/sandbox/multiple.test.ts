import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const REAL = ['bonferroni', 'benjamini-hochberg', 'fisher-combined-p', 'stouffer-z', 'bayesian-ab-test', 'sprt', 'cuped',
  'random-effects-meta-analysis', 'always-valid-p-values', 'delta-method'];
const ILLUSTRATIVE = ['tukey-hsd', 'group-sequential-design'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q02'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q02c sandboxes', () => {
  it.each([...REAL, ...ILLUSTRATIVE])('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.mode).toBe(REAL.includes(id) ? 'real' : 'illustrative');
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('the research methods carry a key paper', async () => {
    const all = await loadDetails('q02');
    expect(all['always-valid-p-values'].keyPaper?.url).toBe('https://arxiv.org/abs/1512.04922');
    expect(all['delta-method'].keyPaper?.url).toBe('https://arxiv.org/abs/1803.06336');
  });
  it('Bonferroni and BH: real effects survive, pure noise does not, and BH keeps at least as many as Bonferroni', async () => {
    for (const id of ['bonferroni', 'benjamini-hochberg']) {
      expect((await run(id, { shift: 4, trueCount: 8 })).o.values.rejected, id).toBeGreaterThanOrEqual(1);
      expect((await run(id, { trueCount: 0 })).o.values.rejected, id).toBe(0);
    }
    const [b, h] = [await run('bonferroni', { shift: 3, trueCount: 8 }), await run('benjamini-hochberg', { shift: 3, trueCount: 8 })];
    expect(h.o.values.rejected).toBeGreaterThanOrEqual(b.o.values.rejected);
  });
  it.each(['fisher-combined-p', 'stouffer-z'])('%s: a clear shift gives a small p and no shift does not', async (id) => {
    expect((await run(id, { shift: 1.5, tests: 8, spread: 0 })).o.values.p, id).toBeLessThan(0.05);
    expect((await run(id, { shift: 0, spread: 0, strong: 0 })).o.values.p, id).toBeGreaterThanOrEqual(0.05);
  });
  it('Bayesian A/B: a big lift is nearly certain and no lift is not', async () => {
    expect((await run('bayesian-ab-test', { lift: 0.06, n: 2000 })).o.values.probB).toBeGreaterThan(0.95);
    const none = (await run('bayesian-ab-test', { lift: 0 })).o.values.probB;
    expect(none).toBeGreaterThan(0.05);
    expect(none).toBeLessThan(0.95);
  });
  it('SPRT: a real rise stops on "yes", no rise stops on "no"', async () => {
    expect((await run('sprt', { trueRate: 0.45, p0: 0.2, lift: 0.15 })).o.values.decision).toBe(1);
    expect((await run('sprt', { trueRate: 0.2, p0: 0.2, lift: 0.15 })).o.values.decision).toBe(-1);
  });
  it('CUPED: a strong link to the pre-period shrinks the p-value, no link changes little', async () => {
    const hi = (await run('cuped', { rho: 0.9, effect: 3 })).o.values, lo = (await run('cuped', { rho: 0, effect: 3 })).o.values;
    expect(hi.p).toBeLessThan(hi.naiveP);
    expect(hi.varReduction).toBeGreaterThan(0.7);
    expect(lo.varReduction).toBeLessThan(0.2);
  });
  it('random-effects meta-analysis: a real effect is flagged, no effect is not', async () => {
    expect((await run('random-effects-meta-analysis', { effect: 0.6, tau: 0.1 })).o.values.p).toBeLessThan(0.05);
    expect((await run('random-effects-meta-analysis', { effect: 0, tau: 0.1 })).o.values.p).toBeGreaterThanOrEqual(0.05);
  });
  it('always-valid p: a real shift is flagged, no shift is not', async () => {
    expect((await run('always-valid-p-values', { shift: 0.8, n: 300 })).o.values.p).toBeLessThan(0.05);
    expect((await run('always-valid-p-values', { shift: 0, n: 300 })).o.values.p).toBeGreaterThanOrEqual(0.05);
  });
  it('delta method: the honest error bar is positive and finite', async () => {
    const v = (await run('delta-method')).o.values;
    expect(v.se).toBeGreaterThan(0);
    expect(Number.isFinite(v.naiveSe)).toBe(true);
  });
  it("Tukey's HSD and group sequential design: a big effect is flagged, none is not", async () => {
    expect((await run('tukey-hsd', { gap: 8, n: 30 })).o.values.flagged).toBeGreaterThanOrEqual(1);
    expect((await run('tukey-hsd', { gap: 0 })).o.values.flagged).toBe(0);
    expect((await run('group-sequential-design', { effect: 4 })).o.values.crossed).toBe(1);
    expect((await run('group-sequential-design', { effect: 0 })).o.values.crossed).toBe(0);
  });
  it('a sandbox with nothing to measure says "Not enough variation", never NaN', async () => {
    expect((await run('bayesian-ab-test', { n: 0 })).banner).toBe('Not enough variation to tell yet');
    expect((await run('delta-method', { cv: 0, noise: 0 })).banner).not.toMatch(/NaN|Infinity/);
  });
});
