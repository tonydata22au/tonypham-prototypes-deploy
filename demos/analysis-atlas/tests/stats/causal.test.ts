import { describe, it, expect } from 'vitest';
import { did, its, iv, rdd } from '@/lib/stats/causal';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe('causal vs statsmodels', () => {
  it('did matches OLS y ~ treat + post + treat:post', () => {
    const r = did(inputs.did.y, inputs.did.treat, inputs.did.post);
    expect(rel(r.effect, reference.did.effect)).toBeLessThan(1e-6);
    expect(rel(r.se, reference.did.se)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - reference.did.p)).toBeLessThan(1e-4);
  });
  it('its matches OLS y ~ t + post + t_since', () => {
    const r = its(inputs.its.y, inputs.its.breakAt);
    expect(rel(r.level, reference.its.level)).toBeLessThan(1e-6);
    expect(rel(r.slope, reference.its.slope)).toBeLessThan(1e-6);
    expect(Math.abs(r.levelP - reference.its.levelP)).toBeLessThan(1e-4);
    expect(Math.abs(r.slopeP - reference.its.slopeP)).toBeLessThan(1e-4);
  });
  it('degrades to NaN, never throws, when a cell is empty or the series is too short', () => {
    expect(Number.isNaN(did([1, 2, 3, 4], [0, 0, 0, 0], [0, 0, 1, 1]).effect)).toBe(true);
    expect(Number.isNaN(its([1, 2, 3], 2).level)).toBe(true);
  });
});

describe('rdd and iv vs statsmodels', () => {
  it('rdd matches local-linear OLS inside the bandwidth', () => {
    const r = rdd(inputs.rdd.x, inputs.rdd.y, inputs.rdd.cutoff, inputs.rdd.bandwidth);
    expect(r.n).toBe(reference.rdd.n);
    expect(rel(r.jump, reference.rdd.jump)).toBeLessThan(1e-6);
    expect(rel(r.se, reference.rdd.se)).toBeLessThan(1e-6);
    expect(Math.abs(r.p - reference.rdd.p)).toBeLessThan(1e-4);
  });
  it('iv matches statsmodels IV2SLS', () => {
    const r = iv(inputs.iv.y, inputs.iv.x, inputs.iv.z);
    expect(rel(r.effect, reference.iv.effect)).toBeLessThan(1e-6);
    expect(rel(r.se, reference.iv.se)).toBeLessThan(1e-6);
  });
  it('degrade to NaN: no points on one side, or an instrument that does not move x', () => {
    expect(Number.isNaN(rdd([-1, -0.5, -0.2, -0.1], [1, 2, 3, 4], 0, 1).jump)).toBe(true);
    expect(Number.isNaN(iv([1, 2, 3, 4], [1, 2, 3, 4], [1, 1, 1, 1]).effect)).toBe(true);
  });
});
