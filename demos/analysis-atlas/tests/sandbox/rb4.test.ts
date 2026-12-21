import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import type { QuestionId } from '@/content/types';
import { createRng } from '@/lib/rng';
import { pickVerdict } from '@/lib/sandbox/verdict';

const IDS: [QuestionId, string][] = [
  ['q05', 'bg-nbd-clv'], ['q05', 'shifted-beta-geometric'], ['q05', 'random-survival-forest'],
  ['q06', 'geo-lift'], ['q06', 'mediation-analysis'], ['q06', 'refutation-tests'], ['q06', 'tmle'],
];
const get = async (q: QuestionId, id: string) => (await loadDetails(q))[id];

describe('rb4 sandboxes', () => {
  it.each(IDS)('%s/%s: 4-5 sliders, illustrative, deterministic, finite at every extreme, verdict present', async (q, id) => {
    const d = await get(q, id);
    expect(d.sandbox.mode).toBe('illustrative');
    expect(d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(d.sandbox.params.length).toBeLessThanOrEqual(5);
    const base = Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default]));
    const a = d.sandbox.compute(base, createRng(42)), b = d.sandbox.compute(base, createRng(42));
    expect(a.values).toEqual(b.values);
    expect(pickVerdict(d.interpretingResults.rules, a)).not.toBeNull();
    for (const s of d.sandbox.params) for (const v of [s.min, s.max]) {
      const o = d.sandbox.compute({ ...base, [s.key]: v }, createRng(42));
      for (const [k, x] of Object.entries(o.values)) expect(Number.isFinite(x), `${id} ${s.key}=${v} ${k}`).toBe(true);
    }
  });
  // Negative values must fire the negative rule, not the positive one or a gap.
  it.each([
    ['q06', 'geo-lift', 'ratio', -4, /fell short/],
    ['q06', 'mediation-analysis', 'sobel', -3, /negative direction/],
    ['q06', 'refutation-tests', 'ncZ', -3, /more than 2 standard errors/],
  ] as [QuestionId, string, string, number, RegExp][])('%s/%s: %s = %d fires the matching rule', async (q, id, metric, value, re) => {
    const d = await get(q, id);
    const rule = pickVerdict(d.interpretingResults.rules, { values: { [metric]: value } } as never);
    expect(rule?.when).toMatch(re);
  });
});

describe('rb4 fix round 1', () => {
  it('bg-nbd-clv: the parts on screen multiply to the CLV on screen, at several slider positions', async () => {
    const d = await get('q05', 'bg-nbd-clv');
    const base = Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default]));
    for (const over of [{}, { silent: 12 }, { drop: 0.6, ahead: 36 }, { rate: 4, order: 200 }] as Record<string, number>[]) {
      const v = d.sandbox.compute({ ...base, ...over }, createRng(42)).values;
      expect(v.alive * v.buys * v.value).toBeCloseTo(v.clv, 8);
    }
  });

  it('bg-nbd-clv: the substituted line on screen multiplies out to its CLV', async () => {
    const d = await get('q05', 'bg-nbd-clv');
    const base = Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default]));
    const o = d.sandbox.compute(base, createRng(42));
    const line = d.formula.substituted?.(o, base) ?? '';
    const nums = (line.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    const [a, b, c, total] = nums.slice(-4);
    expect(Math.abs(a * b * c - total) / total).toBeLessThan(0.05); // the printed parts are rounded
  });
  it.each([['q06', 'tmle'], ['q05', 'random-survival-forest']] as [QuestionId, string][])('%s/%s: the closer rule fires the right way for positive and negative values', async (q, id) => {
    const d = await get(q, id);
    const pick = (closer: number) => pickVerdict(d.interpretingResults.rules, { values: { closer } } as never)?.when;
    expect(pick(2)).toMatch(/method lands clearly closer|targeted estimate beats/);
    expect(pick(-2)).toMatch(/plain (method|result-model answer)/);
    expect(pick(0.1)).toMatch(/equally close|two answers agree/);
    expect(pick(-0.1)).toMatch(/equally close|two answers agree/);
  });
  it('shifted-beta-geometric and geo-lift sliders respect the minimum the page asks for', async () => {
    const sbg = await get('q05', 'shifted-beta-geometric');
    expect(sbg.sandbox.params.find((s) => s.key === 'seen')?.min).toBeGreaterThanOrEqual(3);
    const geo = await get('q06', 'geo-lift');
    expect(geo.sandbox.params.find((s) => s.key === 'pre')?.min).toBeGreaterThanOrEqual(10);
  });
});
