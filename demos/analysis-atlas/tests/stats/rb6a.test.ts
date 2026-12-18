import { describe, it, expect } from 'vitest';
import { heuristicCredits, markovCredits, type Journey } from '@/lib/stats/rb6a';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const inp = (inputs as any).rb6a, ref = (reference as any).rb6a;
const journeys = (d: any): Journey[] => d.paths.map((path: number[], i: number) => ({ path, conv: d.conv[i] === 1 }));
const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

describe('rb6a first-, last- and linear-touch credit', () => {
  it.each(['small', 'big'])('%s journeys match the numpy reference', (name) => {
    const h = heuristicCredits(journeys(inp[name]), inp[name].k);
    for (const rule of ['first', 'last', 'linear'] as const) h[rule].forEach((v, i) => expect(v).toBeCloseTo(ref[name][rule][i], 9));
  });
  it.each(['small', 'big'])('%s: each rule hands out exactly one conversion per converted journey', (name) => {
    const h = heuristicCredits(journeys(inp[name]), inp[name].k);
    for (const rule of ['first', 'last', 'linear'] as const) expect(sum(h[rule])).toBeCloseTo(ref[name].conversions, 9);
  });
  it('a channel touched twice in a journey gets two equal shares under linear credit', () => {
    expect(heuristicCredits([{ path: [0, 0, 1], conv: true }], 2).linear).toEqual([2 / 3, 1 / 3]);
  });
});

describe('rb6a Markov removal-effect credit', () => {
  it.each(['small', 'big'])('%s journeys match the numpy absorbing-chain reference', (name) => {
    const m = markovCredits(journeys(inp[name]), inp[name].k);
    expect(m.pAll).toBeCloseTo(ref[name].p_all, 9);
    m.effects.forEach((v, i) => expect(v).toBeCloseTo(ref[name].effects[i], 9));
    m.credits.forEach((v, i) => expect(v).toBeCloseTo(ref[name].credits[i], 8));
  });
  it.each(['small', 'big'])('%s: credits add up to the total conversions, and the chain keeps the observed conversion rate', (name) => {
    const js = journeys(inp[name]), m = markovCredits(js, inp[name].k);
    expect(sum(m.credits)).toBeCloseTo(ref[name].conversions, 9);
    expect(m.pAll).toBeCloseTo(ref[name].conversions / js.length, 9);
  });
  it('gives all-zero credit, not NaN, when nothing converts or there are no journeys', () => {
    expect(markovCredits([{ path: [0, 1], conv: false }], 2).credits).toEqual([0, 0]);
    expect(markovCredits([], 2).credits).toEqual([0, 0]);
  });
});
