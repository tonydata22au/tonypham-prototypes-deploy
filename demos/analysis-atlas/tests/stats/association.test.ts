import { describe, it, expect } from 'vitest';
import { cramersV, mutualInformation, pointBiserial } from '@/lib/stats/association';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);
const d = inputs.association, ref = reference.association;

describe('association vs scipy / scikit-learn', () => {
  it('point-biserial matches pointbiserialr', () => {
    const r = pointBiserial(d.bin, d.val);
    expect(rel(r.r, ref.pointBiserial.r)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref.pointBiserial.p)).toBeLessThan(1e-4);
  });
  it.each(['table', 'table22'] as const)("Cramér's V matches association(method='cramer') on %s", (name) => {
    const r = cramersV(d[name]);
    expect(rel(r.v, ref[name].v)).toBeLessThan(1e-6);
    expect(rel(r.chi2, ref[name].chi2)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - ref[name].p)).toBeLessThan(1e-4);
  });
  it('mutual information matches mutual_info_score (nats) and normalized_mutual_info_score', () => {
    const r = mutualInformation(d.labA, d.labB);
    expect(rel(r.nats, ref.mi.nats)).toBeLessThan(1e-6);
    expect(rel(r.nmi, ref.mi.nmi)).toBeLessThan(1e-6);
  });
  it('edges return NaN, never throw', () => {
    expect(pointBiserial([1, 1, 1, 1], [1, 2, 3, 4]).r).toBeNaN();
    expect(cramersV([[5, 5]]).v).toBeNaN();
    expect(cramersV([[0, 0], [0, 0]]).v).toBeNaN();
    expect(mutualInformation([1, 1, 1], [1, 2, 3]).nmi).toBeNaN();
    expect(mutualInformation([], []).nats).toBeNaN();
  });
});
