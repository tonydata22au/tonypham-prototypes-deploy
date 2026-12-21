import { describe, it, expect } from 'vitest';
import { driftScores, grubbs, mahalanobis2d, tQuantile } from '@/lib/stats/outliers';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
const d = inputs.outliers, ref = reference.outliers;

describe('outlier and drift statistics vs scipy', () => {
  it('t quantile matches scipy.stats.t.ppf', () => expect(rel(tQuantile(1 - 0.05 / 50, 23), ref.grubbs.tcrit)).toBeLessThan(1e-6));
  it("Grubbs' G and critical value match the closed form built on scipy.stats.t.ppf", () => {
    const r = grubbs(d.g);
    expect(rel(r.G, ref.grubbs.G)).toBeLessThan(1e-6);
    expect(rel(r.crit, ref.grubbs.crit)).toBeLessThan(1e-6);
    expect(r.outlier).toBe(true);
  });
  it('squared Mahalanobis distances match scipy.spatial.distance.mahalanobis', () => {
    const m = mahalanobis2d(d.pts as [number, number][]);
    [0, 5, 12, 29].forEach((i, j) => expect(rel(m.d2[i], ref.mahal.d2[j]), `row ${i}`).toBeLessThan(1e-6));
    expect(rel(m.cut, ref.mahal.cut)).toBeLessThan(1e-6);
    expect(m.flagged).toBe(ref.mahal.flag);
  });
  it('drift KS distance matches ks_2samp and PSI matches the numpy formula', () => {
    const s = driftScores(d.ref, d.cur);
    expect(rel(s.ks, ref.drift.ks)).toBeLessThan(1e-6);
    expect(rel(s.psi, ref.drift.psi)).toBeLessThan(1e-6);
  });
  it('degenerate inputs return NaN, not a wrong number', () => {
    expect(grubbs([1, 2]).G).toBeNaN();
    expect(grubbs([5, 5, 5, 5]).G).toBeNaN();
    expect(mahalanobis2d([[1, 1], [2, 2], [3, 3]]).d2.every(Number.isNaN)).toBe(true);
    expect(driftScores([1, 1, 1], [1, 1, 1]).psi).toBeNaN();
  });
});
