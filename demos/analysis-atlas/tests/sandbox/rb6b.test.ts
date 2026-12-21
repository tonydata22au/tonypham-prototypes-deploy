import { describe, it, expect } from 'vitest';
import permutationImportance from '@/content/q09/methods/permutation-importance';
import priceVolumeMix from '@/content/q09/methods/price-volume-mix';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';

const IDS = ['permutation-importance', 'price-volume-mix'];
const DETAILS = { 'permutation-importance': permutationImportance, 'price-volume-mix': priceVolumeMix };
const run = (id: string, over: Record<string, number> = {}) => {
  const d = DETAILS[id as keyof typeof DETAILS];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};
const verdict = (id: string, values: Record<string, number>) => pickVerdict(DETAILS[id as keyof typeof DETAILS].interpretingResults.rules, { values })?.means;
const ruleBy = (id: string, op: string) => DETAILS[id as keyof typeof DETAILS].interpretingResults.rules.find((r) => r.op === op)!.means;

describe('rb6b sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is real, deterministic, finite at the slider ends and gives a verdict', (id) => {
    const a = run(id), b = run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.d.sandbox.mode).toBe('real');
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
    expect(a.o.values[a.d.sandbox.headline]).toBeDefined();
    for (const k of Object.keys(a.o.values)) expect(a.d.sandbox.labels[k], `${id} label ${k}`).toBeDefined();
    for (const s of a.d.sandbox.params) { expect(s.meaning, `${id} ${s.key}`).toBeTruthy(); expect(s.fromData, `${id} ${s.key}`).toBeTruthy(); }
    for (const end of ['min', 'max'] as const) {
      const o = run(id, Object.fromEntries(a.d.sandbox.params.map((s) => [s.key, s[end]]))).o;
      for (const [k, v] of Object.entries(o.values)) expect(Number.isFinite(v), `${id} ${k} at ${end}`).toBe(true);
    }
  });

  it('linked inputs: shuffling them together costs more than the two single shuffles added up, and the "hidden" rule fires', () => {
    const r = run('permutation-importance', { corr: 0.9, effect1: 1.5, effect2: 1.5, noise: 0.5, rows: 400 });
    expect(r.o.values.gap).toBeGreaterThanOrEqual(20);
    expect(r.o.values.gap).toBeCloseTo(r.o.values.impPair - r.o.values.imp1 - r.o.values.imp2, 9);
    expect(pickVerdict(r.d.interpretingResults.rules, r.o)?.means).toBe(ruleBy('permutation-importance', 'gte'));
  });
  it('unlinked inputs: the single shuffles already add up (gap small) and the other rule fires', () => {
    const r = run('permutation-importance', { corr: 0, rows: 400 });
    expect(r.o.values.gap).toBeLessThan(20);
    expect(pickVerdict(r.d.interpretingResults.rules, r.o)?.means).toBe(ruleBy('permutation-importance', 'lt'));
  });
  it('a negative gap (singles add up to more than the pair) fires the "singles tell the story" rule, not the hidden one', () => {
    expect(verdict('permutation-importance', { gap: -12 })).toBe(ruleBy('permutation-importance', 'lt'));
    expect(verdict('permutation-importance', { gap: 40 })).toBe(ruleBy('permutation-importance', 'gte'));
  });
  it('an input with no effect has importance near 0, and the real input ranks first', () => {
    const { o } = run('permutation-importance', { corr: 0, effect1: 2, effect2: 0, rows: 400 });
    expect(o.values.imp3).toBeLessThan(0.1 * o.values.imp1);
    expect(o.values.imp1).toBeGreaterThan(o.values.imp2);
    expect(o.values.pdSlope1).toBeGreaterThan(1.5);
  });
  it('slider sweep stays finite and gives a verdict', () => {
    for (const corr of [0, 0.5, 0.95]) for (const effect1 of [0, 1.5, 3]) for (const noise of [0, 1, 3]) for (const rows of [100, 400]) {
      const r = run('permutation-importance', { corr, effect1, effect2: 3 - effect1, noise, rows });
      for (const v of Object.values(r.o.values)) expect(Number.isFinite(v)).toBe(true);
      expect(r.banner).toMatch(/→/);
    }
  });

  it('PVM: price, volume and mix add up to the revenue change, whichever base period is chosen', () => {
    for (const base of [0, 1]) for (const priceA of [-20, 0, 20]) for (const volB of [-30, 0, 30]) {
      const { o } = run('price-volume-mix', { base, priceA, volB });
      expect(o.values.price + o.values.volume + o.values.mix).toBeCloseTo(o.values.total, 8);
    }
  });
  it('PVM: swapping the base period changes the split but not the total', () => {
    const a = run('price-volume-mix', { base: 0 }).o.values, b = run('price-volume-mix', { base: 1 }).o.values;
    expect(a.total).toBeCloseTo(b.total, 9);
    expect(Math.abs(a.price - b.price)).toBeGreaterThan(1);
  });
  it('PVM: equal volume growth for both products gives no mix, and the "small mix" rule fires', () => {
    const r = run('price-volume-mix', { volA: 10, volB: 10 });
    expect(r.o.values.mix).toBeCloseTo(0, 8);
    expect(pickVerdict(r.d.interpretingResults.rules, r.o)?.means).toBe(ruleBy('price-volume-mix', 'abs-lt'));
  });
  it('PVM: a negative mix of the same size gets the same verdict as a positive one', () => {
    expect(verdict('price-volume-mix', { mixPct: -6 })).toBe(ruleBy('price-volume-mix', 'abs-gte'));
    expect(verdict('price-volume-mix', { mixPct: 6 })).toBe(verdict('price-volume-mix', { mixPct: -6 }));
    expect(verdict('price-volume-mix', { mixPct: -0.5 })).toBe(ruleBy('price-volume-mix', 'abs-lt'));
  });
  it('PVM: the page really reaches a negative mix (fast growth in the cheap product)', () => {
    const { o } = run('price-volume-mix', { volA: 30, volB: -30, priceA: 0, priceB: 0, base: 0 });
    expect(o.values.mix).toBeLessThan(0);
  });
});

describe('permutation-importance: the sign of the pair-minus-singles gap', () => {
  it('is positive when the inputs are positively linked and both push the outcome the same way', () => {
    for (const corr of [0.5, 0.8, 0.95]) for (const [effect1, effect2] of [[1, 1], [2, 1], [1, 2]]) {
      const { o } = run('permutation-importance', { corr, effect1, effect2, noise: 0.5, rows: 400 });
      expect(o.values.gap, `corr ${corr}, effects ${effect1}/${effect2}`).toBeGreaterThan(0);
    }
  });
  it('is near the cross term 4 · b1 · b2 · covariance, as a share of the outcome variance', () => {
    const [b1, b2, corr, noise] = [1.5, 1.5, 0.9, 0.5];
    const { o } = run('permutation-importance', { corr, effect1: b1, effect2: b2, noise, rows: 400 });
    const varY = b1 * b1 + b2 * b2 + 2 * b1 * b2 * corr + noise * noise;
    const theory = (100 * 4 * b1 * b2 * corr) / varY;
    expect(Math.abs(o.values.gap - theory)).toBeLessThan(0.3 * theory);
  });
  it('is much smaller when the inputs are not linked (the gap is noisy, so compare, do not pin a value)', () => {
    const base = { effect1: 1.5, effect2: 1.5, noise: 0.5, rows: 400 };
    const linked = run('permutation-importance', { ...base, corr: 0.9 }).o.values.gap;
    const unlinked = run('permutation-importance', { ...base, corr: 0 }).o.values.gap;
    expect(Math.abs(unlinked)).toBeLessThan(0.5 * linked);
  });
});
