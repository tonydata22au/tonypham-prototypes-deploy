import { describe, it, expect } from 'vitest';
import { loadDetails } from '@/content';
import { createRng } from '@/lib/rng';
import { bannerText, pickVerdict } from '@/lib/sandbox/verdict';
import { erlangC, lpMax2 } from '@/lib/stats/decisions';

const IDS = ['linear-programming', 'milp', 'convex-optimisation', 'multi-armed-bandits', 'contextual-bandits', 'reinforcement-learning', 'monte-carlo-simulation',
  'discrete-event-simulation', 'agent-based-modelling', 'queueing-erlang', 'evpi', 'bayesian-optimisation', 'off-policy-evaluation', 'policy-learning'];
const REAL = ['linear-programming', 'multi-armed-bandits', 'monte-carlo-simulation', 'queueing-erlang', 'evpi'];
const run = async (id: string, over: Record<string, number> = {}) => {
  const d = (await loadDetails('q12'))[id];
  const p = { ...Object.fromEntries(d.sandbox.params.map((s) => [s.key, s.default])), ...over };
  const o = d.sandbox.compute(p, createRng(42));
  return { d, o, p, banner: bannerText(d.sandbox, o, pickVerdict(d.interpretingResults.rules, o)) };
};

describe('q12a sandboxes', () => {
  it.each(IDS)('%s has 4-5 sliders, is deterministic and gives a verdict banner', async (id) => {
    const a = await run(id), b = await run(id);
    expect(a.d.sandbox.params.length).toBeGreaterThanOrEqual(4);
    expect(a.d.sandbox.params.length).toBeLessThanOrEqual(5);
    expect(a.o.values).toEqual(b.o.values);
    expect(a.banner).toMatch(/→/);
  });
  it('the required sandboxes are real and the rest illustrative', async () => {
    for (const id of IDS) expect((await run(id)).d.sandbox.mode, id).toBe(REAL.includes(id) ? 'real' : 'illustrative');
  });
  it('LP: the best plan is the corner the sliders imply, and beats an equal split', async () => {
    const { o, p } = await run('linear-programming');
    const r = lpMax2([p.profitA, p.profitB], [[1, 1], [2, 1], [0, 1]], [p.clay, p.oven, p.cap]);
    expect(o.values.best).toBeCloseTo(r.value, 9);
    expect(o.values.gain).toBeGreaterThan(0);
  });
  it('bandit: Thompson sampling loses fewer conversions than an even split when options differ', async () => {
    const v = (await run('multi-armed-bandits')).o.values;
    expect(v.lostThompson).toBeLessThan(v.lostEven);
    expect(v.saved).toBeGreaterThan(25);
    expect(v.shareBest).toBeGreaterThan(50);
  });
  it('bandit: with no gap between options there is nothing to save, and the banner says so', async () => {
    const r = await run('multi-armed-bandits', { lift: 0 });
    expect(r.o.values.saved).toBeNaN();
    expect(r.banner).toBe('Not enough variation to tell yet');
  });
  it('Monte Carlo: the share of losing runs matches the exact normal answer within simulation error', async () => {
    const r = await run('monte-carlo-simulation', { runs: 4000, spread: 0.25, demand: 100, price: 10, fixed: 400 });
    // loss when demand < fixed / margin = 100: chance 50% (cut at 0 is negligible at a 25% spread)
    expect(Math.abs(r.o.values.pLoss - 50)).toBeLessThan(4);
    expect(r.o.values.p05).toBeLessThan(r.o.values.p95);
  });
  it('Monte Carlo: no uncertainty gives the one-guess answer for every run', async () => {
    const v = (await run('monte-carlo-simulation', { spread: 0, demand: 150 })).o.values;
    expect(v.mean).toBeCloseTo(v.guess, 9);
    expect(v.pLoss).toBe(0);
  });
  it('Erlang C: matches the formula and adding agents never lowers the service level', async () => {
    const a = (await run('queueing-erlang', { agents: 8 })).o.values, b = (await run('queueing-erlang', { agents: 9 })).o.values;
    expect(a.pWait / 100).toBeCloseTo(erlangC(8, 6, 180, 20).pWait, 9);
    expect(b.serviceLevel).toBeGreaterThan(a.serviceLevel);
  });
  it('Erlang C: too few agents says "not enough" instead of a number', async () => {
    const r = await run('queueing-erlang', { agents: 5 });
    expect(r.banner).toBe('Not enough variation to tell yet');
  });
  it('EVPI: more uncertainty is worth more; a certain gap is worth nothing', async () => {
    const lo = (await run('evpi', { spread: 2 })).o.values.evpi, hi = (await run('evpi', { spread: 20 })).o.values.evpi;
    expect(hi).toBeGreaterThan(lo);
    expect((await run('evpi', { gap: 20, spread: 1 })).o.values.evpi).toBeLessThan(1e-6);
  });
  it('MILP: the best set is never worse than the value-per-cost rule', async () => {
    expect((await run('milp')).o.values.gain).toBeGreaterThanOrEqual(-1e-9);
  });
  it('convex: the lowest-risk split is never riskier than your own', async () => {
    const v = (await run('convex-optimisation')).o.values;
    expect(v.bestRisk).toBeLessThanOrEqual(v.naiveRisk + 1e-9);
  });
  it('DES: a busier server makes the simulated wait longer', async () => {
    const calm = (await run('discrete-event-simulation', { rate: 20 })).o.values.simWait, busy = (await run('discrete-event-simulation', { rate: 55 })).o.values.simWait;
    expect(busy).toBeGreaterThan(calm);
  });
  it.each(['contextual-bandits', 'reinforcement-learning', 'bayesian-optimisation', 'off-policy-evaluation', 'policy-learning'])('%s: the method never does worse than the plain baseline', async (id) => {
    expect((await run(id)).o.values.gain).toBeGreaterThanOrEqual(-1e-9);
  });
});
