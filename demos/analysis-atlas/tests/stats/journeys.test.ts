import { describe, it, expect } from 'vitest';
import { funnelDecompose, markovRemoval, shapleyExact } from '@/lib/stats/journeys';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
const d = inputs.journeys, ref = reference.journeys;

describe('multiplicative funnel decomposition vs numpy', () => {
  const r = funnelDecompose(d.funnel.before, d.funnel.after);
  it('overall rates, log change and shares match to 1e-6', () => {
    expect(rel(r.before, ref.funnel.before)).toBeLessThan(1e-6);
    expect(rel(r.after, ref.funnel.after)).toBeLessThan(1e-6);
    expect(rel(r.logChange, ref.funnel.logChange)).toBeLessThan(1e-6);
    ref.funnel.shares.forEach((s, i) => expect(Math.abs(r.shares[i] - s)).toBeLessThan(1e-9));
  });
  it('the shares add to 1', () => expect(Math.abs(r.shares.reduce((a, b) => a + b, 0) - 1)).toBeLessThan(1e-9));
  it('gives NaN, not a crash, for a zero rate or a funnel that did not change', () => {
    expect(funnelDecompose([0.5, 0], [0.5, 0.2]).logChange).toBeNaN();
    expect(funnelDecompose([0.5, 0.4], [0.5, 0.4]).shares[0]).toBeNaN();
  });
});

describe('Markov chain removal effect vs numpy linear solve', () => {
  const r = markovRemoval(d.markov.paths, d.markov.channels);
  it('conversion probability and removal effects match to 1e-6', () => {
    expect(rel(r.base, ref.markov.base)).toBeLessThan(1e-6);
    for (const c of d.markov.channels) expect(rel(r.removal[c], ref.markov.removal[c as 'Search']), c).toBeLessThan(1e-6);
  });
  it('gives NaN when nobody converts', () => {
    expect(markovRemoval([{ path: ['Search'], conv: 0, n: 10 }], ['Search']).base).toBe(0);
    expect(markovRemoval([{ path: ['Search'], conv: 0, n: 10 }], ['Search']).removal.Search).toBeNaN();
  });
});

describe('Shapley values vs the average over every join order', () => {
  const phi = shapleyExact(d.shapley.values);
  it('match to 1e-6', () => ref.shapley.forEach((v, i) => expect(rel(phi[i], v)).toBeLessThan(1e-6)));
  it('add up to the value of the full team', () => expect(Math.abs(phi.reduce((a, b) => a + b, 0) - d.shapley.values[7])).toBeLessThan(1e-9));
});
