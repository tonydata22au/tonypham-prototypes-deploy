import { describe, it, expect } from 'vitest';
import { createRng } from '@/lib/rng';
import { normalCdf, tCdf, chi2Sf, fSf, betaInc, gammaInc } from '@/lib/distributions';
import reference from '../fixtures/stats-reference.json';

describe('distributions', () => {
  it('normalCdf', () => expect(normalCdf(1.96)).toBeCloseTo(0.9750021048517795, 8));
  it('tCdf', () => expect(tCdf(2, 10)).toBeCloseTo(0.9633059826146299, 8));
  it('chi2Sf', () => expect(chi2Sf(3.84, 1)).toBeCloseTo(0.050043521248705085, 8));
  it('fSf', () => expect(fSf(4, 2, 10)).toBeCloseTo(0.052922149401344654, 8));
  it('betaInc', () => expect(betaInc(2, 3, 0.4)).toBeCloseTo(0.5248, 10));
  it('gammaInc', () => expect(gammaInc(2, 1.5)).toBeCloseTo(0.4421745996289252, 8));
  it('matches the generated Python reference', () => {
    const d = reference.distributions;
    expect(normalCdf(1.96)).toBeCloseTo(d.normalCdf, 10);
    expect(tCdf(2, 10)).toBeCloseTo(d.tCdf, 10);
    expect(chi2Sf(3.84, 1)).toBeCloseTo(d.chi2Sf, 10);
    expect(fSf(4, 2, 10)).toBeCloseTo(d.fSf, 10);
    expect(betaInc(2, 3, 0.4)).toBeCloseTo(d.betaInc, 10);
    expect(gammaInc(2, 1.5)).toBeCloseTo(d.gammaInc, 10);
  });
  it('edge arguments stay finite', () => {
    expect(betaInc(2, 3, 0)).toBe(0);
    expect(betaInc(2, 3, 1)).toBe(1);
    expect(gammaInc(2, 0)).toBe(0);
    expect(normalCdf(-40)).toBe(0);
  });
});

describe('createRng', () => {
  it('is reproducible for a seed', () => {
    const a = createRng(42), b = createRng(42);
    for (let i = 0; i < 5; i++) expect(a.next()).toBe(b.next());
  });
  it('differs across seeds', () => expect(createRng(42).next()).not.toBe(createRng(7).next()));
  it('normal draws average near 0', () => {
    const r = createRng(42);
    let s = 0;
    for (let i = 0; i < 20000; i++) s += r.normal();
    expect(Math.abs(s / 20000)).toBeLessThan(0.03);
  });
  it('gamma and beta have the right means', () => {
    const r = createRng(1);
    let g = 0, b = 0;
    for (let i = 0; i < 20000; i++) { g += r.gamma(3); b += r.beta(2, 6); }
    expect(g / 20000).toBeGreaterThan(2.9);
    expect(g / 20000).toBeLessThan(3.1);
    expect(b / 20000).toBeGreaterThan(0.24);
    expect(b / 20000).toBeLessThan(0.26);
  });
});
