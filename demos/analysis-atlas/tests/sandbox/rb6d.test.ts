import { describe, it, expect } from 'vitest';
import vw from '@/content/q12/methods/van-westendorp';
import maxdiff from '@/content/q12/methods/maxdiff';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['van-westendorp', 'maxdiff'];
const DETAILS = { 'van-westendorp': vw, maxdiff };
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = DETAILS[id as keyof typeof DETAILS];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};
const verdict = (id: string, values: Record<string, number>) => pickVerdict(DETAILS[id as keyof typeof DETAILS].interpretingResults.rules, { values })?.means;

describe('rb6d sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders with help text, is real, deterministic, finite at the slider ends and gives a verdict', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    a.d.sandbox.params.forEach((s) => { expect(s.meaning, s.key).toBeTruthy(); expect(s.fromData, s.key).toBeTruthy(); });
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
    expect(Object.keys(a.o.values)).toContain(a.d.sandbox.headline);
    for (const k of Object.keys(a.o.values)) expect(a.d.sandbox.labels[k], `${id} label ${k}`).toBeDefined();
    for (const end of ['min', 'max'] as const) {
      const r = await run(id, Object.fromEntries(a.d.sandbox.params.map((s) => [s.key, s[end]])));
      for (const [k, v] of Object.entries(r.o.values)) expect(Number.isFinite(v), `${id} ${k} at ${end}`).toBe(true);
      expect(r.banner, `${id} verdict at ${end}`).toMatch(/→/);
    }
  });
  it.each(IDS)('%s gives a verdict and finite values over the whole slider grid', async (id) => {
    const d = DETAILS[id as keyof typeof DETAILS];
    const grid = d.sandbox.params.map((s) => [s.min, (s.min + s.max) / 2, s.max]);
    const first = grid[0].flatMap((a) => grid[1].flatMap((b) => grid[2].flatMap((c) => grid[3].map((e) => [a, b, c, e]))));
    for (const vals of first) {
      const r = await run(id, Object.fromEntries(vals.map((v, i) => [d.sandbox.params[i].key, v])));
      expect(r.banner, `${id} ${vals}`).toMatch(/→/);
      for (const v of Object.values(r.o.values)) expect(Number.isFinite(v)).toBe(true);
    }
  });
});

describe('van westendorp sandbox', () => {
  it('finds all four crossings at the defaults, near the hidden typical price, with the range in the right order', async () => {
    const { o, p } = await run('van-westendorp');
    expect(o.values.crossings).toBe(4);
    expect(Math.abs(o.values.opp - p.typical) / p.typical).toBeLessThan(0.1);
    expect(o.values.pmc).toBeLessThan(o.values.pme);
    expect(o.values.widthPct).toBeCloseTo((100 * (o.values.pme - o.values.pmc)) / o.values.opp, 9);
    expect(o.values.oppVsTypical).toBeCloseTo((100 * (o.values.opp - p.typical)) / p.typical, 9);
  });
  it('a wider spread between respondents widens the acceptable range', async () => {
    const narrow = await run('van-westendorp', { spread: 0.1 }), wide = await run('van-westendorp', { spread: 0.4 });
    expect(wide.o.values.widthPct).toBeGreaterThan(narrow.o.values.widthPct);
  });
  it('answers that wobble more than they are spread apart leave too few valid rows, and the "no crossing" rule fires', async () => {
    const r = await run('van-westendorp', { n: 30, noise: 0.2, gap: 0.05 });
    expect(r.o.values.crossings).toBeLessThan(4);
    expect(r.o.values.widthPct).toBe(0);
    expect(r.banner).toContain(vw.interpretingResults.rules.find((x) => x.metric === 'crossings')!.means);
  });
  it('the "no crossing" rule comes first and fires for any crossing count below 4', () => {
    const m = vw.interpretingResults.rules.find((x) => x.metric === 'crossings')!.means;
    for (const c of [0, 1, 2, 3]) expect(verdict('van-westendorp', { crossings: c, widthPct: 30 })).toBe(m);
    expect(verdict('van-westendorp', { crossings: 4, widthPct: 30 })).not.toBe(m);
  });
  it('the width verdict never calls a wider range narrower, over the whole width grid', () => {
    const rules = vw.interpretingResults.rules.filter((r) => r.metric === 'widthPct');
    let last = -1;
    for (let w = 0; w <= 300; w += 1) {
      const idx = rules.findIndex((r) => pickVerdict([r], { values: { widthPct: w } }));
      expect(idx, `width ${w}`).toBeGreaterThanOrEqual(0);
      expect(idx).toBeGreaterThanOrEqual(last);
      last = idx;
    }
  });
});

describe('maxdiff sandbox', () => {
  it('count scores follow the hidden utilities closely with many respondents and calm choices', async () => {
    const { o } = await run('maxdiff', { n: 1000, noise: 0.5 });
    expect(o.values.corr).toBeGreaterThan(0.9);
    expect(o.values.spearman).toBeGreaterThan(0.85);
  });
  it('more respondents and calmer choices both help', async () => {
    const few = await run('maxdiff', { n: 20 }), many = await run('maxdiff', { n: 1000 });
    expect(many.o.values.corr).toBeGreaterThan(few.o.values.corr);
    const calm = await run('maxdiff', { noise: 0.3 }), wild = await run('maxdiff', { noise: 3 });
    expect(calm.o.values.corr).toBeGreaterThan(wild.o.values.corr);
  });
  it('the parts add up: rows = people x questions, times shown = questions x items per question / items, error variance = pi^2/6 x noise^2', async () => {
    const { o, p } = await run('maxdiff', { items: 12, perQ: 4, q: 9, n: 100, noise: 2 });
    expect(o.values.rows).toBe(100 * 9);
    expect(o.values.perItem).toBeCloseTo((9 * 4) / 12, 9);
    expect(o.values.errVar).toBeCloseTo((Math.PI ** 2 / 6) * 4, 9);
    expect(p.items).toBe(12);
  });
  it('more items per question than items is clamped, not broken', async () => {
    const { o } = await run('maxdiff', { items: 4, perQ: 5 });
    expect(Number.isFinite(o.values.corr)).toBe(true);
    expect(o.values.perItem).toBeCloseTo((10 * 4) / 4, 9);
  });
  it('a negative correlation (scores in the wrong order) fires the lowest rule, and the verdict never gets worse as the correlation rises', () => {
    const rules = maxdiff.interpretingResults.rules;
    expect(verdict('maxdiff', { corr: -0.3 })).toBe(rules[rules.length - 1].means);
    let last = rules.length;
    for (let c = -1; c <= 1.0001; c += 0.01) {
      const idx = rules.findIndex((r) => pickVerdict([r], { values: { corr: c } }));
      expect(idx, `corr ${c}`).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThanOrEqual(last);
      last = idx;
    }
  });
});
