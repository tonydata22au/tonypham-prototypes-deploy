import { describe, it, expect } from 'vitest';
import { crossing, maxdiffScores, pearsonR, psmPoints, spearman } from '@/lib/stats/rb6d';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = (inputs as any).rb6d, ref = (reference as any).rb6d;

describe('rb6d Van Westendorp crossings', () => {
  it('matches the numpy reference for the four crossing points and the kept respondents', () => {
    const r = psmPoints(d.psm.rows, d.psm.step, d.psm.hi);
    expect(r.nValid).toBe(ref.psm.nValid);
    for (const k of ['pmc', 'pme', 'idp', 'opp'] as const) expect(r[k], k).toBeCloseTo(ref.psm[k], 8);
    expect(r.curves.tooCheap[1000]).toBeCloseTo(ref.psm.tooCheapAt10, 12); // grid index 1000 is price 10.00 at step 0.01
  });
  it('returns NaN for every point when the grid covers prices no respondent named (no crossing)', () => {
    const r = psmPoints(d.psmNone.rows, d.psmNone.step, d.psmNone.hi, d.psmNone.lo);
    expect(ref.psmNone.opp).toBeNull();
    for (const k of ['pmc', 'pme', 'idp', 'opp'] as const) expect(Number.isNaN(r[k]), k).toBe(true);
  });
  it('drops respondents whose four answers are not strictly rising, and is NaN when none are left', () => {
    const r = psmPoints([[5, 4, 6, 7], [1, 2, 2, 3]], 0.1, 10);
    expect(r.nValid).toBe(0);
    expect(Number.isNaN(r.opp)).toBe(true);
  });
  it('crossing interpolates linearly between grid points and uses the lowest crossing', () => {
    expect(crossing([0, 1, 2], [0, 1, 2], [1, 1, 1])).toBeCloseTo(1, 12);
    expect(crossing([0, 1, 2, 3], [1, 3, 1, 3], [2, 2, 2, 2])).toBeCloseTo(0.5, 12);
    expect(Number.isNaN(crossing([0, 1], [1, 2], [0, 0]))).toBe(true);
  });
});

describe('rb6d MaxDiff count scores', () => {
  it('matches numpy for times shown, count scores, Pearson and Spearman against the true utilities', () => {
    const m = d.maxdiff, s = maxdiffScores(m.tasks, m.items);
    s.shown.forEach((v, i) => expect(v).toBe(ref.maxdiff.shown[i]));
    s.score.forEach((v, i) => expect(v).toBeCloseTo(ref.maxdiff.score[i], 12));
    expect(pearsonR(s.score, m.truth)).toBeCloseTo(ref.maxdiff.pearson, 10);
    expect(spearman(s.score, m.truth)).toBeCloseTo(ref.maxdiff.spearman, 10);
  });
  it('an item never shown scores 0 (not NaN), and best minus worst adds to zero over items', () => {
    const s = maxdiffScores([{ shown: [0, 1, 2], best: 0, worst: 2 }], 4);
    expect(s.score[3]).toBe(0);
    expect(s.best.reduce((a, b) => a + b, 0) - s.worst.reduce((a, b) => a + b, 0)).toBe(0);
  });
  it('spearman gives average ranks to ties', () => {
    expect(spearman([1, 1, 2], [1, 2, 3])).toBeCloseTo(0.8660254037844387, 10);
  });
});
