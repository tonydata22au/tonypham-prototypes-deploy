import { describe, it, expect } from 'vitest';
import { PACKS } from '@/content';
import { buildIndex, search } from '@/lib/search';
import scenarios from '../fixtures/scenarios.json';

type Scenario = { id: string; text: string; expect: string | { stopAt: string; methods: string[] } };
const list = scenarios as Scenario[];
const idx = buildIndex(PACKS);

describe('scenarios fixture', () => {
  it('has exactly 20 scenarios with unique ids', () => {
    expect(list).toHaveLength(20);
    expect(new Set(list.map((s) => s.id)).size).toBe(20);
  });
  it('covers all 12 questions', () => {
    const qOf = new Map(PACKS.flatMap((p) => p.methods).map((m) => [m.id, m.question] as const));
    const covered = new Set(list.flatMap((s) => (typeof s.expect === 'string' ? [s.expect] : s.expect.methods)).map((id) => qOf.get(id)));
    expect([...covered].sort()).toEqual(PACKS.map((p) => p.id).sort());
  });
  it('starts with the checkout-button case and includes two-ads and price-and-demand', () => {
    expect(list[0].id).toBe('checkout-button');
    expect(list.find((s) => s.id === 'two-ads')?.expect).toBe('bayesian-ab-test');
    expect(list.find((s) => s.id === 'price-and-demand')?.expect).toBe('spearman');
  });
});

describe('search scenarios', () => {
  for (const s of list) {
    it(s.id, () => {
      const r = search(s.text, idx);
      if (typeof s.expect === 'string') return void expect(r[0]?.id).toBe(s.expect);
      expect(r[0]).toMatchObject({ kind: 'node', id: s.expect.stopAt });
      expect([r[1]?.id, r[2]?.id].sort()).toEqual([...s.expect.methods].sort());
    });
  }
});

describe('search edge cases', () => {
  for (const q of ['', 'the a of', 'zzqx', 'x'.repeat(500)]) {
    it(`returns [] for ${JSON.stringify(q.slice(0, 12))}`, () => expect(search(q, idx)).toEqual([]));
  }
  it('finds spearmans rho', () => expect(search('spearmans rho', idx)[0].id).toBe('spearman'));
  it('returns canonical paths and respects limit', () => {
    const r = search('kriging', idx, 2);
    expect(r.length).toBeLessThanOrEqual(2);
    expect(r[0].path[1]).toBe('q04');
  });
});

describe('minimum score and aliases', () => {
  it('finds Difference-in-Differences from the alias "DiD"', () => {
    expect(search('DiD', buildIndex(PACKS)).map((r) => r.id)).toContain('difference-in-differences');
  });
  it('drops weak one-word matches', () => {
    const idx = buildIndex(PACKS);
    expect(search('home', idx)).toEqual([]);
    expect(search('line', idx).every((r) => r.score >= 5)).toBe(true);
  });
});

describe('everyday relationship wording', () => {
  it('"how strongly are height and weight related" finds a correlation method in the top 3', () => {
    const ids = search('how strongly are height and weight related', idx).slice(0, 3).map((r) => r.id);
    expect(ids.some((id) => id === 'pearson' || id === 'spearman')).toBe(true);
  });
});

describe('all-capitals acronym aliases', () => {
  it('does not match a lowercase word, so "shopping cart" is not Decision tree (alias CART)', () => {
    expect(search('shopping cart', idx)[0]?.id).not.toBe('decision-tree');
    expect(search('What items tend to end up in the same shopping cart together', idx)[0]?.id).not.toBe('decision-tree');
  });
  it('still matches the acronym in capitals, or as the whole query', () => {
    expect(search('CART model', idx).slice(0, 3).map((r) => r.id)).toContain('decision-tree');
    expect(search('CART', idx)[0]?.id).toBe('decision-tree');
    expect(search('cart', idx)[0]?.id).toBe('decision-tree');
  });
});
