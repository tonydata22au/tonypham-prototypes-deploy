import { describe, it, expect } from 'vitest';
import { cohenKappa, keywordScore, scoreLexicon, lexiconAccuracy } from '@/lib/stats/rb6c';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = (inputs as any).rb6c, ref = (reference as any).rb6c;

describe('rb6c Cohen kappa', () => {
  it.each(['good', 'negative', 'skewed'])('%s case matches scikit-learn cohen_kappa_score', (k) => {
    const r = cohenKappa(d.kappa[k].a, d.kappa[k].b);
    expect(r.kappa).toBeCloseTo(ref.kappa[k].kappa, 9);
    expect(r.po).toBeCloseTo(ref.kappa[k].po, 9);
  });
  it('kappa = (po - pe) / (1 - pe), can be negative, and high agreement can still give a low kappa', () => {
    const n = cohenKappa(d.kappa.negative.a, d.kappa.negative.b), s = cohenKappa(d.kappa.skewed.a, d.kappa.skewed.b);
    expect(n.kappa).toBeCloseTo((n.po - n.pe) / (1 - n.pe), 12);
    expect(n.kappa).toBeLessThan(0);
    expect(s.po).toBeGreaterThanOrEqual(0.9);
    expect(s.kappa).toBeLessThan(0.1);
  });
  it('gives 0, not NaN, when both coders use one label only', () => {
    expect(cohenKappa([1, 1, 1], [1, 1, 1]).kappa).toBe(0);
  });
});

describe('rb6c keyword coding', () => {
  it('matches the plain-python reference counts', () => {
    const k = d.keyword, r = keywordScore(k.texts, k.list, k.truth);
    expect(r.pred).toEqual(ref.keyword.pred);
    expect([r.tp, r.fp, r.fn]).toEqual([ref.keyword.tp, ref.keyword.fp, ref.keyword.fn]);
    expect(r.precision).toBeCloseTo(ref.keyword.precision, 12);
    expect(r.recall).toBeCloseTo(ref.keyword.recall, 12);
    expect(r.share).toBeCloseTo(ref.keyword.share, 12);
  });
  it('never returns NaN with an empty list', () => {
    const r = keywordScore(['a b'], [], [1]);
    expect([r.precision, r.recall]).toEqual([0, 0]);
  });
});

describe('rb6c lexicon sentiment', () => {
  it.each([0, 1, 2])('setting %i matches the plain-python reference', (i) => {
    const L = d.lexicon, st = L.settings[i], r = ref.lexicon[i];
    const sc = L.texts.map((t: string) => scoreLexicon(t, L.lexicon, L.neg, L.boost_words, st.strength, st.boost));
    sc.forEach((v: number, j: number) => expect(v).toBeCloseTo(r.scores[j], 9));
    const a = lexiconAccuracy(sc, L.labels);
    expect(a.accuracy).toBeCloseTo(r.accuracy, 9);
    expect(a.zero).toBeCloseTo(r.zero, 9);
  });
});
