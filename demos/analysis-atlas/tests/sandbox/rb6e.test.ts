import { describe, it, expect } from 'vitest';
import cbc from '@/content/q12/methods/choice-based-conjoint';
import nv from '@/content/q12/methods/newsvendor';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['choice-based-conjoint', 'newsvendor'];
const DETAILS = { 'choice-based-conjoint': cbc, newsvendor: nv };
const run = (id: string, over: Record<string, number> = {}) => {
  const d = DETAILS[id as keyof typeof DETAILS];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, rule: pickVerdict(d.interpretingResults.rules, o), banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};
const grid = (id: string) => DETAILS[id as keyof typeof DETAILS].sandbox.params.map((s) => [...new Set([s.min, s.default, s.max])]);

describe('rb6e sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is real, deterministic, finite at the slider ends and gives a verdict', (id) => {
    const a = run(id), b = run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
    expect(a.d.fixedConstants?.length).toBeGreaterThan(0);
    for (const k of Object.keys(a.o.values)) expect(a.d.sandbox.labels[k], `${id} label ${k}`).toBeDefined();
    for (const end of ['min', 'max'] as const) {
      const o = run(id, Object.fromEntries(a.d.sandbox.params.map((s) => [s.key, s[end]]))).o;
      for (const [k, v] of Object.entries(o.values)) expect(Number.isFinite(v), `${id} ${k} at ${end}`).toBe(true);
    }
  });

  it('conjoint: fitted willingness to pay is feature weight / -price weight, near the true value on the default data', () => {
    const { o } = run('choice-based-conjoint');
    expect(o.values.wtp).toBeCloseTo(-o.values.bFeat / o.values.bPrice, 9);
    expect(o.values.trueWtp).toBeCloseTo(0.9 / (0.6 / 10), 9);
    expect(Math.abs(o.values.wtp - o.values.trueWtp)).toBeLessThan(5);
  });
  it('conjoint: more people sharpen the estimate (smaller price error), and the weight signs match the truth', () => {
    const small = run('choice-based-conjoint', { people: 30, tasks: 4 }).o, big = run('choice-based-conjoint', { people: 400, tasks: 12 }).o;
    expect(big.values.sePrice).toBeLessThan(small.values.sePrice);
    expect(big.values.bPrice).toBeLessThan(0);
    expect(big.values.bFeat).toBeGreaterThan(0);
  });
  it('conjoint: a feature nobody values gives a "no clear value" verdict, a strong one a "clear value" verdict', () => {
    const none = run('choice-based-conjoint', { feature: 0, people: 100, tasks: 8 }), strong = run('choice-based-conjoint', { feature: 2, people: 200, tasks: 8 });
    const rules = cbc.interpretingResults.rules;
    expect(none.rule?.op).toBe('abs-lt');
    expect(none.rule?.means).toBe(rules.find((r) => r.op === 'abs-lt')!.means);
    expect(strong.rule?.op).toBe('abs-gte');
  });
  it('conjoint: a negative feature z (customers dislike it) picks the same rule as the matching positive z', () => {
    const v = (z: number) => pickVerdict(cbc.interpretingResults.rules, { values: { zFeat: z, priceOk: 1 } })?.means;
    expect(v(-5)).toBe(v(5));
    expect(v(-5)).toBeDefined();
    expect(v(0.5)).toBe(v(-0.5));
    expect(v(5)).not.toBe(v(0.5));
  });
  it('conjoint: a price weight that is not negative gets its own verdict, not a willingness to pay', () => {
    const r = pickVerdict(cbc.interpretingResults.rules, { values: { zFeat: 9, priceOk: 0 } });
    expect(r?.metric).toBe('priceOk');
  });
  it('conjoint sweep: every slider position gives a verdict that follows the rule table', () => {
    const [peo, tas, pr, ft] = grid('choice-based-conjoint');
    for (const people of peo) for (const tasks of tas) for (const price of pr) for (const feature of ft) {
      const r = run('choice-based-conjoint', { people, tasks, price, feature });
      const { zFeat, priceOk } = r.o.values;
      expect(r.rule, `${people} ${tasks} ${price} ${feature}`).not.toBeNull();
      if (priceOk === 0) expect(r.rule!.metric).toBe('priceOk');
      else expect(r.rule!.op).toBe(Math.abs(zFeat) >= 2 ? 'abs-gte' : 'abs-lt');
    }
  }, 60000);

  it('newsvendor: the default critical ratio, best quantity and gain match the hand calculation', () => {
    const { o } = run('newsvendor');
    expect(o.values.ratio).toBeCloseTo(o.values.cu / (o.values.cu + o.values.co), 12);
    expect(o.values.cu).toBe(6);
    expect(o.values.co).toBe(4);
    expect(o.values.bestQty).toBeCloseTo(o.values.mean + o.values.z * o.values.spread, 9);
    expect(o.values.gain).toBeCloseTo(o.values.bestProfit - o.values.meanProfit, 9);
    expect(o.values.safety).toBeCloseTo(o.values.z * o.values.spread, 9);
  });
  it('newsvendor: a thin margin orders below the mean (negative safety stock), a fat margin above', () => {
    expect(run('newsvendor', { price: 8, cost: 7, salvage: 0 }).o.values.bestQty).toBeLessThan(100);
    expect(run('newsvendor', { price: 30, cost: 3, salvage: 2 }).o.values.bestQty).toBeGreaterThan(100);
    expect(run('newsvendor', { price: 8, cost: 7, salvage: 0 }).o.values.safety).toBeLessThan(0);
  });
  it('newsvendor sweep: the best quantity never earns less than ordering the mean, and the gain share picks the matching rule', () => {
    const [m, s, pr, c, sv] = grid('newsvendor');
    for (const mean of m) for (const spread of s) for (const price of pr) for (const cost of c) for (const salvage of sv) {
      const r = run('newsvendor', { mean, spread, price, cost, salvage });
      const v = r.o.values;
      expect(v.gain, `gain ${mean} ${spread} ${price} ${cost} ${salvage}`).toBeGreaterThanOrEqual(-1e-9);
      expect(v.gainShare).toBeGreaterThanOrEqual(-1e-9);
      expect(r.rule).not.toBeNull();
      const want = v.gainShare >= 5 ? 'gte' : v.gainShare >= 1 ? 'between' : 'lt';
      expect(r.rule!.op).toBe(want);
    }
  });
  it('newsvendor: the more it gains over ordering the mean, the stronger the verdict never reverses', () => {
    const rank = (g: number) => nv.interpretingResults.rules.findIndex((r) => r === pickVerdict(nv.interpretingResults.rules, { values: { gainShare: g } }));
    const order = [0, 0.5, 0.99, 1, 3, 4.9, 5, 40].map(rank);
    expect(new Set(order).size).toBe(3);
    const bandOf = (g: number) => (g >= 5 ? 2 : g >= 1 ? 1 : 0);
    const sorted = [0, 0.5, 0.99, 1, 3, 4.9, 5, 40].map((g) => [bandOf(g), rank(g)]);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i][0] === sorted[i - 1][0]).toBe(sorted[i][1] === sorted[i - 1][1]);
  });
});
