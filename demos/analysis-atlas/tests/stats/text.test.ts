import { describe, it, expect } from 'vitest';
import { tfidf } from '@/lib/stats/text';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = inputs.text, ref = reference.text;

describe('TF-IDF vs sklearn TfidfVectorizer (smooth idf, l2 norm)', () => {
  const r = tfidf(d.docs);
  it('finds the same vocabulary, in the same order', () => expect(r.vocab).toEqual(ref.vocab));
  it('every weight matches to 1e-9', () => {
    r.matrix.forEach((row, i) => row.forEach((v, j) => expect(Math.abs(v - ref.matrix[i][j]), `${i},${j}`).toBeLessThan(1e-9)));
  });
  it('each non-empty document has unit length', () => r.matrix.forEach((row) => expect(Math.hypot(...row)).toBeCloseTo(1, 9)));
  it('gives all zeros, not NaN, for empty text', () => {
    const e = tfidf(['', 'the cat']);
    expect(e.matrix[0].every((v) => v === 0)).toBe(true);
  });
});
