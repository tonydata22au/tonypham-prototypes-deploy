import { describe, it, expect } from 'vitest';
import { eValue } from '@/lib/stats/causal';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe('e-value vs the Python closed form', () => {
  it.each(inputs.evalue.map((c, i) => [i, c] as const))('case %i', (i, c) => {
    const r = eValue(c.rr, c.lo, c.hi);
    expect(rel(r.e, reference.evalue[i].e)).toBeLessThan(1e-6);
    expect(rel(r.eCi, reference.evalue[i].eCi)).toBeLessThan(1e-6);
  });
  it('degrades to NaN, never throws, for a non-positive risk ratio', () => {
    expect(Number.isNaN(eValue(0, 0, 1).e)).toBe(true);
  });
});
