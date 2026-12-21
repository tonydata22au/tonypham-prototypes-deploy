import { describe, it, expect } from 'vitest';
import { banditRun, erlangC, evpiNormal, lpMax2, probBest, quantile } from '@/lib/stats/decisions';
import { createRng } from '@/lib/rng';
import inputs from '../fixtures/stats-inputs.json';
import reference from '../fixtures/stats-reference.json';

const d = inputs.decisions, ref = reference.decisions;
const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe('decision tools vs scipy / numpy', () => {
  it('two-variable LP matches scipy linprog (highs): plan and value', () => {
    d.lp.forEach((p, i) => {
      const r = lpMax2(p.c as [number, number], p.A, p.b);
      expect(rel(r.value, ref.lp[i].value), `value ${i}`).toBeLessThan(1e-6);
      r.x.forEach((v, k) => expect(Math.abs(v - ref.lp[i].x[k]), `x${k} of ${i}`).toBeLessThan(1e-6));
    });
  });
  it('LP says NaN, not a number, when a variable has no limit or nothing fits', () => {
    expect(lpMax2([1, 1], [[1, 0]], [4]).value).toBeNaN();
    expect(lpMax2([1, 1], [[1, 1], [-1, -1]], [4, -10]).value).toBeNaN();
  });
  it('Erlang C matches the scipy poisson form: chance to wait, average wait, service level', () => {
    const load = (d.erlang.calls * d.erlang.ahtSec) / d.erlang.hourSec;
    d.erlang.agents.forEach((n, i) => {
      const r = erlangC(n, load, d.erlang.ahtSec, d.erlang.target);
      expect(rel(r.pWait, ref.erlang[i].pWait), `pWait ${n}`).toBeLessThan(1e-6);
      expect(rel(r.avgWait, ref.erlang[i].avgWait), `avgWait ${n}`).toBeLessThan(1e-6);
      expect(Math.abs(r.serviceLevel - ref.erlang[i].serviceLevel), `sl ${n}`).toBeLessThan(1e-6);
    });
  });
  it('Erlang C with too few agents is NaN (the queue never clears)', () => expect(erlangC(6, 6, 180, 20).pWait).toBeNaN());
  it('EVPI for a normal gap matches numerical integration', () => {
    d.evpi.forEach((p, i) => expect(Math.abs(evpiNormal(p.mu, p.sd) - ref.evpi[i]), `case ${i}`).toBeLessThan(1e-6));
  });
  it('chance each option is best matches scipy quad', () => {
    probBest(d.bandit.wins, d.bandit.tries).forEach((v, i) => expect(rel(v, ref.bandit.probBest[i])).toBeLessThan(1e-6));
    probBest(d.bandit.wins2, d.bandit.tries2).forEach((v, i) => expect(rel(v, ref.bandit.probBest2[i])).toBeLessThan(1e-6));
    expect(probBest(d.bandit.wins, d.bandit.tries).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 6);
  });
  it('quantiles match numpy.quantile', () => {
    d.mc.qs.forEach((q, i) => expect(rel(quantile(d.mc.x, q), ref.mc.quantiles[i])).toBeLessThan(1e-9));
    expect(quantile([], 0.5)).toBeNaN();
  });
  it('Thompson sampling puts most tries on the best option and beats an even split', () => {
    const t = banditRun([0.05, 0.1, 0.15], 1500, createRng(42), 'thompson'), e = banditRun([0.05, 0.1, 0.15], 1500, createRng(42), 'even');
    expect(t.tries[2]).toBeGreaterThan(t.tries[0] + t.tries[1]);
    expect(t.regret).toBeLessThan(e.regret);
    expect(t.tries.reduce((s, v) => s + v, 0)).toBe(1500);
  });
});
