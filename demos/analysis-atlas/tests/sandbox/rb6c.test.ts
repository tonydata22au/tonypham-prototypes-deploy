import { describe, it, expect } from 'vitest';
import kappa from '@/content/q11/methods/inter-rater-agreement';
import keyword from '@/content/q11/methods/keyword-coding';
import lexicon from '@/content/q11/methods/lexicon-sentiment';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const DETAILS = { 'inter-rater-agreement': kappa, 'keyword-coding': keyword, 'lexicon-sentiment': lexicon };
const IDS = Object.keys(DETAILS);
const run = (id: string, over: Record<string, number> = {}) => {
  const d = DETAILS[id as keyof typeof DETAILS];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, rule: pickVerdict(d.interpretingResults.rules, o), banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};
const rank = (id: string, v: number, metric: string) => {
  const d = DETAILS[id as keyof typeof DETAILS], r = pickVerdict(d.interpretingResults.rules, { values: { [metric]: v } });
  return r ? d.interpretingResults.rules.indexOf(r) : -1;
};

describe('rb6c sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders with help, is real, deterministic, finite at the ends and gives a verdict', (id) => {
    const a = run(id), b = run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    a.d.sandbox.params.forEach((s) => { expect(s.meaning).toBeTruthy(); expect(s.fromData).toBeTruthy(); });
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
    for (const k of Object.keys(a.o.values)) expect(a.d.sandbox.labels[k], `${id} label ${k}`).toBeDefined();
    for (const end of ['min', 'max'] as const) {
      const o = run(id, Object.fromEntries(a.d.sandbox.params.map((s) => [s.key, s[end]]))).o;
      for (const [k, v] of Object.entries(o.values)) expect(Number.isFinite(v), `${id} ${k} at ${end}`).toBe(true);
    }
  });
  it('every slider grid point gives a verdict', () => {
    for (const id of IDS) {
      const d = DETAILS[id as keyof typeof DETAILS];
      for (const s of d.sandbox.params) for (const v of [s.min, (s.min + s.max) / 2, s.max]) expect(run(id, { [s.key]: v }).rule, `${id} ${s.key}=${v}`).not.toBeNull();
    }
  });

  describe('kappa', () => {
    it('kappa = (observed - chance) / (1 - chance)', () => {
      const { o } = run('inter-rater-agreement');
      expect(o.values.kappa).toBeCloseTo((o.values.po - o.values.pe) / (1 - o.values.pe), 9);
    });
    it('two accurate coders agree strongly, and the strong-agreement rule fires', () => {
      const r = run('inter-rater-agreement', { accA: 1, accB: 1, n: 200 });
      expect(r.o.values.kappa).toBeGreaterThan(0.9);
      expect(r.rule?.means).toBe(r.d.interpretingResults.rules.find((x) => x.op === 'gte')!.means);
    });
    it('coder B who mostly picks the wrong label gives a negative kappa, and the below-chance rule fires', () => {
      const r = run('inter-rater-agreement', { accA: 1, accB: 0.05, k: 2, n: 200 });
      expect(r.o.values.kappa).toBeLessThan(-0.2);
      expect(r.rule?.means).toBe(r.d.interpretingResults.rules.find((x) => x.op === 'lt')!.means);
    });
    it('a tiny negative kappa counts as about chance, same as a tiny positive one (abs rule)', () => {
      const rules = kappa.interpretingResults.rules, ch = rules.find((x) => x.op === 'abs-lt')!;
      expect(pickVerdict(rules, { values: { kappa: -0.1 } })?.means).toBe(ch.means);
      expect(pickVerdict(rules, { values: { kappa: 0.1 } })?.means).toBe(ch.means);
    });
    it('a very common main category lowers kappa even when most labels agree', () => {
      const rare = run('inter-rater-agreement', { share: 0.5, accA: 0.97, accB: 0.97, n: 400 }), common = run('inter-rater-agreement', { share: 0.95, accA: 0.97, accB: 0.97, n: 400 });
      expect(common.o.values.po).toBeGreaterThan(0.85);
      expect(common.o.values.kappa).toBeLessThan(rare.o.values.kappa);
    });
    it('verdict index never rises (never gets worse) as kappa rises over -1 to 1', () => {
      let last = Infinity;
      for (let v = -1; v <= 1.0001; v += 0.05) { const r = rank('inter-rater-agreement', v, 'kappa'); expect(r).toBeGreaterThanOrEqual(0); expect(r).toBeLessThanOrEqual(last); last = r; }
    });
  });

  describe('keyword coding', () => {
    it('a full list with no false friends has precision and recall of 100%', () => {
      const { o } = run('keyword-coding', { cover: 1, falseFriend: 0 });
      expect(o.values.precision).toBe(100);
      expect(o.values.recall).toBe(100);
      expect(o.values.weakest).toBe(100);
    });
    it('a short list lowers recall; false friends lower precision; weakest is the smaller of the two', () => {
      const short = run('keyword-coding', { cover: 0.3, falseFriend: 0 }).o.values, ff = run('keyword-coding', { cover: 1, falseFriend: 0.3 }).o.values;
      expect(short.recall).toBeLessThan(90);
      expect(ff.precision).toBeLessThan(95);
      expect(short.weakest).toBe(Math.min(short.precision, short.recall));
    });
    it('rules: weak list fires the low rule, strong list the high rule, and a better weakest is never ranked worse', () => {
      const low = run('keyword-coding', { cover: 0.1, other: 0.5 }), hi = run('keyword-coding', { cover: 1, falseFriend: 0 });
      expect(low.rule?.means).toBe(low.d.interpretingResults.rules.find((x) => x.op === 'lt')!.means);
      expect(hi.rule?.means).toBe(hi.d.interpretingResults.rules.find((x) => x.op === 'gte')!.means);
      let last = Infinity;
      for (let v = 0; v <= 100; v += 5) { const r = rank('keyword-coding', v, 'weakest'); expect(r).toBeGreaterThanOrEqual(0); expect(r).toBeLessThanOrEqual(last); last = r; }
    });
  });

  describe('lexicon sentiment', () => {
    it('with clean texts and full negation handling the list scores most texts right', () => {
      const { o } = run('lexicon-sentiment', { strength: 1, negated: 0.1, unknown: 0 });
      expect(o.values.accuracy).toBeGreaterThan(85);
    });
    it('ignoring negation loses accuracy when many texts negate', () => {
      const ignore = run('lexicon-sentiment', { strength: 0, negated: 0.5, unknown: 0 }).o.values.accuracy, handle = run('lexicon-sentiment', { strength: 1, negated: 0.5, unknown: 0 }).o.values.accuracy;
      expect(handle).toBeGreaterThan(ignore + 15);
    });
    it('texts with words the list does not know score 0 and count as not right, except the 15% mixed texts', () => {
      const { o } = run('lexicon-sentiment', { unknown: 1, negated: 0 });
      expect(o.values.blind).toBeGreaterThan(80);
      expect(o.values.accuracy).toBeLessThan(15);
    });
    it('low accuracy fires the coin-flip rule and high accuracy the usable rule', () => {
      const bad = run('lexicon-sentiment', { unknown: 1 }), good = run('lexicon-sentiment', { strength: 1, negated: 0.1, unknown: 0 });
      expect(bad.rule?.means).toBe(bad.d.interpretingResults.rules.find((x) => x.op === 'lt')!.means);
      expect(good.rule?.means).toBe(good.d.interpretingResults.rules.find((x) => x.op === 'gte')!.means);
    });
  });
});
