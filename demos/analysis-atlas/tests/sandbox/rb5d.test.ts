import { describe, it, expect } from 'vitest';
import type { MethodDetail } from '@/content/types';
import alpha from '@/content/q08/methods/cronbachs-alpha';
import scaling from '@/content/q08/methods/feature-scaling';
import quality from '@/content/q08/methods/cluster-quality-checks';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const PAGES: Record<string, MethodDetail> = { 'cronbachs-alpha': alpha, 'feature-scaling': scaling, 'cluster-quality-checks': quality };
const run = (id: string, over: Record<string, number> = {}) => {
  const d = PAGES[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('rb5d sandboxes', () => {
  it.each(Object.keys(PAGES))('%s has 4-5 sliders, is real, deterministic, finite at the slider ends and gives a verdict', (id) => {
    const a = run(id), b = run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.o.values).toEqual(b.o.values);
    expect(a.o.values[a.d.sandbox.headline]).toBeDefined();
    expect(a.banner).toMatch(/→/);
    for (const end of ['min', 'max'] as const) {
      const o = run(id, Object.fromEntries(a.d.sandbox.params.map((s) => [s.key, s[end]]))).o;
      for (const [k, v] of Object.entries(o.values)) expect(Number.isFinite(v), `${id} ${k} at ${end}`).toBe(true);
      expect(Object.keys(o.values).every((k) => a.d.sandbox.labels[k] !== undefined || k === 'k' || k === 'n')).toBe(true);
    }
  });

  it('alpha: the printed parts multiply to alpha, and an uncoded reverse question drops it', () => {
    const base = run('cronbachs-alpha').o.values, flipped = run('cronbachs-alpha', { reverse: 1 }).o.values;
    expect((base.k / (base.k - 1)) * (1 - base.itemVarSum / base.totalVar)).toBeCloseTo(base.alpha, 12);
    expect(base.alphaRecoded).toBeCloseTo(base.alpha, 12);
    expect(flipped.alpha).toBeLessThan(base.alpha - 0.2);
    expect(flipped.alphaRecoded).toBeCloseTo(base.alpha, 12);
  });
  it('alpha: more shared signal raises it, and no shared signal puts it near zero', () => {
    expect(run('cronbachs-alpha', { signal: 2 }).o.values.alpha).toBeGreaterThan(run('cronbachs-alpha', { signal: 0.5 }).o.values.alpha);
    expect(Math.abs(run('cronbachs-alpha', { signal: 0, n: 300 }).o.values.alpha)).toBeLessThan(0.3);
  });
  it('alpha: a negative alpha fires the "below 0" rule, not the weak or good rules', () => {
    const rules = alpha.interpretingResults.rules, means = (a: number) => pickVerdict(rules, { values: { alpha: a } })?.means;
    expect(means(-0.3)).toBe(rules[2].means);
    expect(means(0.3)).toBe(rules[1].means);
    expect(means(0.85)).toBe(rules[0].means);
    expect(means(0)).toBe(rules[1].means);
    expect(means(0.7)).toBe(rules[0].means);
  });
  it('alpha: a sandbox run with a strong uncoded reverse question can go negative and still gives the "below 0" verdict', () => {
    const r = run('cronbachs-alpha', { items: 3, signal: 2, noise: 0.5, reverse: 1 });
    expect(r.o.values.alpha).toBeLessThan(0);
    expect(r.banner.split('→')[1]).toContain(alpha.interpretingResults.rules[2].means);
  });

  it('scaling: the two columns\' shares add to 100 before and after, and standardising makes them equal', () => {
    const v = run('feature-scaling').o.values;
    expect(v.shareBefore + v.smallBefore).toBeCloseTo(100, 9);
    expect(v.shareAfter + v.smallAfter).toBeCloseTo(100, 9);
    expect(v.shareAfter).toBeCloseTo(50, 9);
    expect(v.shareBefore).toBeGreaterThan(99);
  });
  it('scaling: a bigger unit gap raises the big column\'s share, and scaling lowers it', () => {
    const small = run('feature-scaling', { power: 0 }).o.values, big = run('feature-scaling', { power: 4 }).o.values;
    expect(big.shareBefore).toBeGreaterThan(small.shareBefore);
    expect(big.shareAfter).toBeLessThan(big.shareBefore);
    expect(run('feature-scaling', { method: 2 }).o.values.shareAfter).toBeLessThan(run('feature-scaling').o.values.shareBefore);
  });
  it('scaling: fires the "scale first" rule for a big unit gap and the other rule for none', () => {
    const rules = scaling.interpretingResults.rules;
    expect(pickVerdict(rules, run('feature-scaling', { power: 4 }).o)?.means).toBe(rules[0].means);
    expect(pickVerdict(rules, { values: { shareBefore: 50 } })?.means).toBe(rules[1].means);
  });

  it('cluster quality: the true group count wins on all three scores for clear groups', () => {
    const p = { groups: 3, gap: 8, spread: 1, per: 50 };
    const at = (k: number) => run('cluster-quality-checks', { ...p, k }).o.values;
    expect(at(3).bestK).toBe(3);
    expect(at(3).silhouette).toBeGreaterThan(at(6).silhouette);
    expect(at(3).calinski).toBeGreaterThan(at(6).calinski);
    expect(at(3).davies).toBeLessThan(at(6).davies);
    expect(at(3).silhouette).toBeGreaterThan(0.5);
  });
  it('cluster quality: a negative silhouette fires the "below 0" rule only', () => {
    const rules = quality.interpretingResults.rules, means = (s: number) => pickVerdict(rules, { values: { silhouette: s } })?.means;
    expect(means(-0.2)).toBe(rules[3].means);
    expect(means(0.1)).toBe(rules[2].means);
    expect(means(0.4)).toBe(rules[1].means);
    expect(means(0.7)).toBe(rules[0].means);
    expect(means(1)).toBe(rules[0].means);
    expect(means(-1)).toBe(rules[3].means);
  });
});

describe('cluster-quality-checks speed', () => {
  // The requirement is one animation frame (about 16 ms). A tighter bar failed only under a fully loaded parallel run.
  it('worst case (5 groups, 80 rows each, gap 0 and 2) stays within one frame (16 ms) in its fastest of 7 runs', () => {
    for (const gap of [0, 2]) {
      const times = Array.from({ length: 7 }, () => {
        const t = performance.now();
        run('cluster-quality-checks', { groups: 5, per: 80, k: 8, gap });
        return performance.now() - t;
      });
      expect(Math.min(...times), `gap ${gap}`).toBeLessThan(16);
    }
  });
  it('keeps seed-42 results stable', () => {
    expect(run('cluster-quality-checks').o.values).toEqual(run('cluster-quality-checks').o.values);
  });
});
