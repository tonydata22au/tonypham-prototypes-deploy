import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

describe('rb1 sandbox verdicts', () => {
  it('winsorising reads a large negative pull (low extremes) the same as a large positive one', async () => {
    const d = (await loadDetails('q01'))['winsorising'];
    const banner = (pull: number) => {
      const o = { values: { plain: 40, winsor: 50, trimmed: 50, median: 50, pull } };
      return bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o));
    };
    expect(banner(-0.6)).toBe(banner(0.6));
    expect(banner(-0.6)).toMatch(/driving the average/);
    expect(banner(-0.05)).toMatch(/barely move/);
  });
});

describe('rb1 cross-tab edge case', () => {
  it('top-1 box with both segments at the bottom of the scale gives an empty column: no crash', async () => {
    const d = (await loadDetails('q01'))['cross-tab'];
    const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), k: 1, meanA: 1, meanB: 1, spread: 0.5 };
    const o = d.sandbox.compute(p, createRng(42));
    expect(() => bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o))).not.toThrow();
  });
});
