import { describe, it, expect } from 'vitest';
import { fitLinear, partialDependence, permutationImportance, predictLinear, pvm, pvmBaseLater, r2Score } from '@/lib/stats/rb6b';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = (inputs as any).rb6b, ref = (reference as any).rb6b;
const X: number[][] = d.perm.X, y: number[] = d.perm.y, nt: number = d.perm.ntrain;
const model = fitLinear(X.slice(0, nt), y.slice(0, nt));
const Xt = X.slice(nt), yt = y.slice(nt);

describe('rb6b permutation importance and partial dependence', () => {
  it('the fitted line matches scikit-learn LinearRegression', () => {
    model.coefs.forEach((c, i) => expect(c).toBeCloseTo(ref.perm.coef[i], 8));
    expect(model.intercept).toBeCloseTo(ref.perm.intercept, 8);
    expect(r2Score(yt, predictLinear(model, Xt))).toBeCloseTo(ref.perm.base, 8);
  });
  it('mean score drop over the same fixed shuffles matches the reference, one input and a linked pair', () => {
    const f = (cols: number[]) => permutationImportance(model, Xt, yt, cols, d.perm.perms);
    expect(f([0])).toBeCloseTo(ref.perm.drop1, 8);
    expect(f([1])).toBeCloseTo(ref.perm.drop2, 8);
    expect(f([2])).toBeCloseTo(ref.perm.drop3, 8);
    expect(f([0, 1])).toBeCloseTo(ref.perm.dropPair, 8);
  });
  it('partial dependence matches scikit-learn on a custom grid', () => {
    partialDependence(model, Xt, 0, d.perm.grid).forEach((v, i) => expect(v).toBeCloseTo(ref.perm.pdp[i], 8));
  });
  it('the identity shuffle drops nothing', () => {
    const id = [Xt.map((_, i) => i)];
    expect(permutationImportance(model, Xt, yt, [0], id)).toBeCloseTo(0, 12);
  });
});

describe('rb6b price-volume-mix', () => {
  const rows = d.pvm.rows.map(([p0, q0, p1, q1]: number[]) => ({ p0, q0, p1, q1 }));
  it('matches the pandas reference, base period earlier', () => {
    const r = pvm(rows);
    for (const k of ['price', 'volume', 'mix', 'total'] as const) expect(r[k]).toBeCloseTo(ref.pvm[k], 8);
  });
  it('matches the pandas reference, base period later', () => {
    const r = pvmBaseLater(rows);
    for (const k of ['price', 'volume', 'mix', 'total'] as const) expect(r[k]).toBeCloseTo(ref.pvm.rev[k], 8);
  });
  it('the three effects add up to the revenue change, for either base', () => {
    for (const r of [pvm(rows), pvmBaseLater(rows)]) expect(r.price + r.volume + r.mix).toBeCloseTo(r.total, 9);
  });
  it('swapping the base period keeps the total and changes the split', () => {
    const a = pvm(rows), b = pvmBaseLater(rows);
    expect(a.total).toBeCloseTo(b.total, 9);
    expect(Math.abs(a.price - b.price)).toBeGreaterThan(1);
    expect(Math.abs(a.mix - b.mix)).toBeGreaterThan(1);
  });
  it('equal growth for every product gives no mix effect', () => {
    expect(pvm([{ p0: 10, q0: 100, p1: 10, q1: 120 }, { p0: 30, q0: 50, p1: 30, q1: 60 }]).mix).toBeCloseTo(0, 9);
  });
});
