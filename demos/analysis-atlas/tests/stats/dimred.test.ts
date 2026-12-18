import { describe, it, expect } from 'vitest';
import { pca } from '@/lib/stats/dimred';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
const d = inputs.dimred, ref = reference.dimred, r = pca(d.X, d.k);

describe('PCA vs scikit-learn PCA(svd_solver="full")', () => {
  it('variances and variance ratios match to 1e-6', () => {
    ref.variance.forEach((v, i) => expect(rel(r.variance[i], v), `variance ${i}`).toBeLessThan(1e-6));
    ref.ratio.forEach((v, i) => expect(rel(r.ratio[i], v), `ratio ${i}`).toBeLessThan(1e-6));
  });
  it('components match up to sign (each component may point either way)', () => {
    ref.components.forEach((c, i) => c.forEach((v, j) => expect(rel(Math.abs(r.components[i][j]), Math.abs(v)), `component ${i},${j}`).toBeLessThan(1e-6)));
  });
  it('scores match up to the same sign flip as the component', () => {
    ref.scores[0].forEach((_, i) => {
      const s = Math.sign(r.components[i].reduce((a, v, j) => a + v * ref.components[i][j], 0));
      ref.scores.forEach((row, n) => expect(Math.abs(s * r.scores[n][i] - row[i]), `score ${n},${i}`).toBeLessThan(1e-6));
    });
  });
  it('components are unit length and at right angles', () => {
    r.components.forEach((a, i) => r.components.forEach((b, j) => expect(Math.abs(a.reduce((s, v, m) => s + v * b[m], 0) - (i === j ? 1 : 0))).toBeLessThan(1e-9)));
  });
});

describe('PCA edge cases', () => {
  it('gives NaN, not a crash, with fewer than 2 rows or no variation', () => {
    expect(pca([[1, 2]], 1).ratio[0]).toBeNaN();
    expect(pca([[1, 2], [1, 2], [1, 2]], 1).ratio[0]).toBeNaN();
  });
});

import { cca, correspondence } from '@/lib/stats/dimred';
const lat = inputs.latent, lref = reference.latent;

describe('CCA and correspondence analysis vs numpy / scipy', () => {
  it('canonical correlations match numpy (Cholesky whitening + SVD) to 1e-6', () => {
    const r = cca(lat.X, lat.Y);
    lref.canon.forEach((v, i) => expect(rel(r.corr[i], v), `canonical ${i}`).toBeLessThan(1e-6));
  });
  it('principal inertias match the SVD of the standardised residuals, total inertia = chi-square / n', () => {
    const r = correspondence(lat.table);
    lref.inertias.slice(0, 2).forEach((v, i) => expect(rel(r.inertias[i], v), `axis ${i}`).toBeLessThan(1e-6));
    expect(rel(r.total, lref.totalInertia)).toBeLessThan(1e-6);
    expect(rel(r.chi2, lref.chi2)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - lref.p)).toBeLessThan(1e-4);
  });
  it('gives NaN, not a crash, for too few rows, no variation, or an empty row or column', () => {
    expect(cca([[1, 2]], [[1]]).corr[0]).toBeNaN();
    expect(cca([[1], [1], [1]], [[1], [2], [3]]).corr[0]).toBeNaN();
    expect(correspondence([[0, 0], [3, 4]]).total).toBeNaN();
    expect(correspondence([[5]]).total).toBeNaN();
  });
});

import { pls1 } from '@/lib/stats/dimred';
describe('one-component PLS vs scikit-learn PLSRegression(n_components=1, scale=False)', () => {
  it('in-sample R-squared matches to 1e-6, and beats one principal component on the same columns', () => {
    const r = pls1(lat.X, lat.y), pcScore = pca(lat.X, 1).scores.map((s) => s[0]);
    expect(rel(r.r2, lref.plsR2)).toBeLessThan(1e-6);
    const m = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length, mp = m(pcScore), my = m(lat.y);
    const c = pcScore.reduce((s, v, i) => s + (v - mp) * (lat.y[i] - my), 0) ** 2 / (pcScore.reduce((s, v) => s + (v - mp) ** 2, 0) * lat.y.reduce((s, v) => s + (v - my) ** 2, 0));
    expect(rel(c, lref.pcrR2)).toBeLessThan(1e-6);
    expect(r.r2).toBeGreaterThanOrEqual(c - 1e-12);
  });
  it('gives NaN for too few rows or a flat outcome', () => {
    expect(pls1([[1, 2]], [1]).r2).toBeNaN();
    expect(pls1([[1], [2], [3]], [5, 5, 5]).r2).toBeNaN();
  });
});
