import { describe, it, expect } from 'vitest';
import heuristic from '@/content/q09/methods/heuristic-attribution';
import markov from '@/content/q09/methods/markov-attribution';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['heuristic-attribution', 'markov-attribution'];
// Imported directly from the page files.
const DETAILS = { 'heuristic-attribution': heuristic, 'markov-attribution': markov };
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = DETAILS[id as keyof typeof DETAILS];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};
const sumOf = (o: { values: Record<string, number> }, prefix: string) => [0, 1, 2, 3].reduce((s, i) => s + o.values[prefix + i], 0);

describe('rb6a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is real, deterministic, finite at the slider ends and gives a verdict', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
    expect(a.d.sandbox.labels[a.d.sandbox.headline]).toBeDefined();
    for (const k of Object.keys(a.o.values)) expect(a.d.sandbox.labels[k], `${id} label ${k}`).toBeDefined();
    for (const end of ['min', 'max'] as const) {
      const r = await run(id, Object.fromEntries(a.d.sandbox.params.map((s) => [s.key, s[end]])));
      for (const [k, v] of Object.entries(r.o.values)) expect(Number.isFinite(v), `${id} ${k} at ${end}`).toBe(true);
      expect(r.banner).toMatch(/→/);
    }
  });
  it.each(IDS)('%s: every rule\'s credit shares add up to 100 at every slider grid point', async (id) => {
    const d = DETAILS[id as keyof typeof DETAILS], rules = id === 'markov-attribution' ? ['mk', 'last'] : ['first', 'last', 'lin'];
    for (const base of [0.01, 0.05]) for (const boost of [0, 0.15, 0.3]) for (const open of [0, 0.6, 1]) for (const n of [d.sandbox.params[0].min, d.sandbox.params[0].default]) {
      const { o } = await run(id, { base, boost, open, n });
      if (o.values.conversions === 0) continue;
      for (const r of rules) expect(sumOf(o, r), `${id} ${r}`).toBeCloseTo(100, 8);
    }
  });
  it('heuristic: with journeys that open on awareness channels, first touch and last touch disagree, and the "rules disagree" rule fires', async () => {
    const r = await run('heuristic-attribution', { open: 1, len: 4 });
    expect(r.o.values.first0 + r.o.values.first1).toBeGreaterThan(r.o.values.last0 + r.o.values.last1);
    expect(r.o.values.gap).toBeGreaterThanOrEqual(10);
    expect(pickVerdict(r.d.interpretingResults.rules, r.o)?.means).toBe(r.d.interpretingResults.rules.find((x) => x.op === 'gte')!.means);
  });
  it('heuristic: one-touch journeys make the three rules identical, so the gap is 0 and the "broadly agree" rule fires', async () => {
    const r = await run('heuristic-attribution', { len: 1 });
    expect(r.o.values.gap).toBeCloseTo(0, 9);
    expect(pickVerdict(r.d.interpretingResults.rules, r.o)?.means).toBe(r.d.interpretingResults.rules.find((x) => x.op === 'lt')!.means);
  });
  it('heuristic: the gap is never negative at any slider grid point', async () => {
    for (const len of [1, 3, 6]) for (const open of [0, 0.5, 1]) for (const boost of [0, 0.3]) expect((await run('heuristic-attribution', { len, open, boost })).o.values.gap).toBeGreaterThanOrEqual(0);
  });
  it('markov: the chain keeps the observed conversion rate, so the model chance equals the real rate', async () => {
    const { o } = await run('markov-attribution');
    expect(o.values.pModel).toBeCloseTo(o.values.rate, 9);
  });
  it('markov: with Search planted as the best closer it earns more Markov credit than Display, which adds nothing', async () => {
    const { o } = await run('markov-attribution', { n: 3000, boost: 0.3 });
    expect(o.values.mk3).toBeGreaterThan(o.values.mk1);
  });
  it('markov: verdict rule on the gap to last touch is picked by size, and a gap of 0 reads "close to last touch"', async () => {
    const d = markov, v = (gap: number) => pickVerdict(d.interpretingResults.rules, { values: { gap } })?.means;
    expect(v(15)).toBe(d.interpretingResults.rules.find((r) => r.op === 'abs-gte')!.means);
    expect(v(0)).toBe(d.interpretingResults.rules.find((r) => r.op === 'abs-lt')!.means);
    expect(v(-15)).toBe(v(15)); // size, not sign
  });
  it('markov: no conversions gives all-zero credit and a verdict, not NaN', async () => {
    const r = await run('markov-attribution', { base: 0, boost: 0, n: 200 });
    if (r.o.values.conversions === 0) { expect(r.o.values.mk0).toBe(0); expect(r.o.values.gap).toBe(0); }
    expect(r.banner).toMatch(/→/);
  });
});
