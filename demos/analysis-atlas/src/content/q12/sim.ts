import { banditRun, erlangC, evpiNormal, lpMax2, probBest, quantile } from '../../lib/stats/decisions';
import type { ChartData, Outputs, Params, Rng, SliderSpec } from '../types';
import { sat } from '../q09/sim';

export { gainRules, tex } from '../q09/sim';

/** A slider with its plain-language text: what it means in business terms, and where to find it in the reader's file. */
export const slider = (key: string, label: string, min: number, max: number, step: number, def: number, meaning: string, fromData: string): SliderSpec =>
  ({ key, label, min, max, step, default: def, meaning, fromData });

const draw = (n: number, f: () => number) => Array.from({ length: n }, f);
const bars = (rows: [string, number][]): ChartData => ({ type: 'bars', bars: rows.filter(([, v]) => Number.isFinite(v)).map(([label, value]) => ({ label, value })) });

/* ---------- real sandbox: linear programming (two products, exact) ---------- */

/** Two products share clay and oven time, and the second has an order cap. The best plan is exact (every corner tried); "even split" makes equal amounts of both. */
export function lpRun(p: Params): Outputs {
  const A = [[1, 1], [2, 1], [0, 1]], b = [p.clay, p.oven, p.cap], r = lpMax2([p.profitA, p.profitB], A, b);
  const t = Math.min(...A.map((row, i) => b[i] / (row[0] + row[1]))), even = t * (p.profitA + p.profitB);
  return {
    values: { gain: even > 0 ? 100 * (r.value / even - 1) : NaN, best: r.value, even, makeA: r.x[0], makeB: r.x[1] },
    chart: bars([['Equal amounts of both', even], ['Best plan (LP)', r.value]]),
  };
}

/* ---------- real sandbox: Thompson sampling run ---------- */

/** Options with a ladder of true rates; the best is the last. Lost conversions are exact for the path the run took (the best rate minus the rate of the option used). */
export function banditSandbox(p: Params, rng: Rng): Outputs {
  const k = Math.round(p.arms), steps = Math.round(p.steps);
  const rates = Array.from({ length: k }, (_, i) => p.base + (k > 1 ? (p.lift * i) / (k - 1) : 0));
  const t = banditRun(rates, steps, rng, 'thompson'), even = steps * (Math.max(...rates) - rates.reduce((s, v) => s + v, 0) / k);
  const best = probBest(t.wins, t.tries);
  return {
    values: { saved: even > 1e-12 ? 100 * (1 - t.regret / even) : NaN, lostThompson: t.regret, lostEven: even, shareBest: (100 * t.tries[k - 1]) / steps, sureBest: 100 * best[k - 1] },
    chart: bars(t.tries.map((n, i): [string, number] => [`Option ${i + 1} (true rate ${(100 * rates[i]).toFixed(1)}%)`, n])),
  };
}

/* ---------- real sandbox: Monte Carlo simulation ---------- */

const MAXRUNS = 4000;
/** Profit = demand × (price − 6) − fixed cost, with demand uncertain (normal, cut at 0). The "one guess" uses average demand. Everything is read off the simulated runs. */
export function monteRun(p: Params, rng: Rng): Outputs {
  const z = draw(MAXRUNS, () => rng.normal()), n = Math.round(p.runs), margin = p.price - 6;
  const profit = z.slice(0, n).map((v) => Math.max(0, p.demand * (1 + p.spread * v)) * margin - p.fixed);
  const lo = Math.min(...profit), hi = Math.max(...profit), w = hi > lo ? (hi - lo) / 8 : 1, counts = Array(8).fill(0);
  profit.forEach((v) => { counts[Math.min(7, Math.floor((v - lo) / w))]++; });
  return {
    values: { pLoss: (100 * profit.filter((v) => v < 0).length) / n, guess: p.demand * margin - p.fixed, mean: profit.reduce((s, v) => s + v, 0) / n, p05: quantile(profit, 0.05), p95: quantile(profit, 0.95) },
    chart: bars(counts.map((c, i): [string, number] => [`${Math.round(lo + i * w)} to ${Math.round(lo + (i + 1) * w)}`, c])),
  };
}

/* ---------- real sandbox: queueing (Erlang C) ---------- */

export function erlangRun(p: Params): Outputs {
  const load = (p.calls * p.aht) / 3600, n = Math.round(p.agents), r = erlangC(n, load, p.aht, p.target);
  let need = Math.floor(load) + 1;
  while (need < 400 && erlangC(need, load, p.aht, p.target).serviceLevel < 0.8) need++;
  const rows = [-2, -1, 0, 1, 2].map((d): [string, number] => [`${n + d} agents`, n + d > load ? 100 * erlangC(n + d, load, p.aht, p.target).serviceLevel : NaN]);
  return { values: { serviceLevel: 100 * r.serviceLevel, pWait: 100 * r.pWait, avgWait: r.avgWait, occupancy: 100 * r.occupancy, needed: need }, chart: bars(rows) };
}

/* ---------- real sandbox: EVPI (two options, normal gap) ---------- */

export function evpiRun(p: Params): Outputs {
  const per = evpiNormal(p.gap, p.spread), total = per * p.size;
  return { values: { net: total - p.cost, evpi: total, cost: p.cost, now: Math.max(p.gap, 0) * p.size }, chart: bars([['Best you can do without knowing', Math.max(p.gap, 0) * p.size], ['Value if you knew for sure', Math.max(p.gap, 0) * p.size + total]]) };
}

/* ---------- illustrative sandboxes ---------- */

/** baseline and method as % scores; the method's rescue share is a made-up weight. */
const out = (baseline: number, w: number, labels: [string, string]): Outputs => {
  const b = Math.min(100, Math.max(0, baseline)), method = b + (100 - b) * Math.min(0.9, Math.max(0, w));
  return { values: { gain: method - b, baseline: b, methodScore: method }, chart: bars([[labels[0], b], [labels[1], method]]) };
};

/** MILP. Pick projects within a budget. Plain approach: take projects in order of value per cost (exact on the simulated projects). The best choice is found by trying every set (exact, toy size). */
export function milpRun(p: Params, rng: Rng): Outputs {
  const N = 12, cu = draw(N, () => rng.next()), vu = draw(N, () => rng.next()), n = Math.round(p.projects);
  const cost = cu.map((u) => 5 + (u - 0.5) * 9 * p.costSpread), val = vu.map((u) => 5 + (u - 0.5) * 9 * p.valueSpread);
  const budget = p.budget * cost.slice(0, n).reduce((s, v) => s + v, 0), order = [...Array(n).keys()].sort((a, b) => val[b] / cost[b] - val[a] / cost[a]);
  let spent = 0, greedy = 0;
  for (const i of order) if (spent + cost[i] <= budget) { spent += cost[i]; greedy += val[i]; }
  let best = 0;
  for (let m = 0; m < 1 << n; m++) {
    let c = 0, v = 0;
    for (let i = 0; i < n; i++) if (m & (1 << i)) { c += cost[i]; v += val[i]; }
    if (c <= budget && v > best) best = v;
  }
  const g = best > 0 ? 100 * greedy / best : NaN;
  return { values: { gain: Number.isFinite(g) ? 100 - g : NaN, baseline: g, methodScore: 100 }, chart: bars([['Value-per-cost rule', g], ['Best set of projects (MILP)', 100]]) };
}

/** Convex optimisation. Two assets: risk of a naive split against the lowest-risk split (closed form). Exact on the numbers you set. */
export function convexRun(p: Params): Outputs {
  const v = (w: number) => w * w * p.sd1 * p.sd1 + (1 - w) * (1 - w) * p.sd2 * p.sd2 + 2 * w * (1 - w) * p.corr * p.sd1 * p.sd2;
  const den = p.sd1 * p.sd1 + p.sd2 * p.sd2 - 2 * p.corr * p.sd1 * p.sd2, w = den > 1e-12 ? Math.min(1, Math.max(0, (p.sd2 * p.sd2 - p.corr * p.sd1 * p.sd2) / den)) : 0.5;
  const naive = v(p.naive), best = v(w);
  return { values: { gain: naive > 0 ? 100 * (1 - best / naive) : NaN, naiveRisk: 100 * Math.sqrt(naive), bestRisk: 100 * Math.sqrt(best), bestShare: 100 * w }, chart: bars([['Your split (risk %)', 100 * Math.sqrt(naive)], ['Lowest-risk split (risk %)', 100 * Math.sqrt(best)]]) };
}

/** Contextual bandit. Two kinds of visitor each prefer a different option. Plain approach: one best option for all (exact conversion rates). Choosing per visitor's kind is the ideal, reached with a made-up learning weight. */
export function contextualRun(p: Params): Outputs {
  const hi = p.base + p.gap, a = p.share * hi + (1 - p.share) * p.base, b = p.share * p.base + (1 - p.share) * hi, plain = Math.max(a, b), ideal = hi;
  const w = 0.9 * sat(p.visitors, 400) * (1 - 0.4 * p.noise);
  const method = plain + (ideal - plain) * Math.max(0, w);
  return { values: { gain: 1000 * (method - plain), plain: 1000 * plain, method: 1000 * method }, chart: bars([['One option for everyone', 1000 * plain], ['Option picked per visitor', 1000 * method]]) };
}

/** Reinforcement learning. Each step: cash in 1 now, or pay `cost` once to earn `later` on every step after. Plain approach: always cash in. The best plan is exact (an easy case); how much of it is learned from the episodes is a made-up weight. */
export function rlRun(p: Params): Outputs {
  const T = Math.round(p.steps), plain = T, opt = Math.max(T, -p.cost + p.later * (T - 1));
  const method = plain + (opt - plain) * 0.9 * sat(p.episodes, 300) * (1 - 0.3 * p.noise);
  return { values: { gain: method - plain, plain, method, best: opt }, chart: bars([['Always take the reward now', plain], ['Learned strategy', method]]) };
}

/** Discrete-event simulation. One server, random arrivals. A spreadsheet of averages says nobody waits while the server keeps up on average; the simulated queue shows the real average wait (exact recursion on the simulated arrivals). */
export function desRun(p: Params, rng: Rng): Outputs {
  const MAX = 2000, gaps = draw(MAX, () => -Math.log(1 - rng.next())), svc = draw(MAX, () => -Math.log(1 - rng.next())), n = Math.round(p.jobs);
  const gapMean = 60 / p.rate, v = p.variability;
  let wait = 0, total = 0;
  for (let i = 0; i < n; i++) {
    const s = p.minutes * (1 - v) + p.minutes * v * svc[i];
    wait = Math.max(0, wait + s - gapMean * gaps[i]);
    total += wait;
  }
  const util = (p.rate * p.minutes) / 60;
  return { values: { gain: total / n, simWait: total / n, sheetWait: 0, busy: 100 * util }, chart: bars([['Spreadsheet of averages', 0], ['Simulated queue', total / n]]) };
}

/** Agent-based model. People on a ring copy a neighbour who has adopted. Plain approach: a well-mixed average formula. The gap is how far that formula is from the simulated people (exact on the simulated run). */
export function abmRun(p: Params, rng: Rng): Outputs {
  const N = Math.round(p.people), k = Math.round(p.neighbours), T = Math.round(p.steps);
  let on = Array.from({ length: N }, (_, i) => i < Math.round(p.seeds));
  let share = Math.round(p.seeds) / N;
  for (let t = 0; t < T; t++) {
    const next = [...on];
    for (let i = 0; i < N; i++) if (!on[i]) for (let d = 1; d <= k / 2; d++) if ((on[(i + d) % N] || on[(i - d + N) % N]) && rng.next() < p.chance) { next[i] = true; break; }
    on = next;
  }
  const sim = on.filter(Boolean).length / N;
  for (let t = 0; t < T; t++) share = share + (1 - share) * (1 - Math.pow(1 - p.chance, k * share));
  return { values: { gain: 100 * Math.abs(sim - share), sim: 100 * sim, formula: 100 * share }, chart: bars([['Average formula (%)', 100 * share], ['Simulated people (%)', 100 * sim]]) };
}

/** Bayesian optimisation. Settings in `dims` dimensions, best at 0.7 in each. Plain approach: random tries (exact best score found, out of 100). The smarter search is a made-up weight. */
export function boRun(p: Params, rng: Rng): Outputs {
  const MAXN = 30, MAXD = 6, pts = draw(MAXN * MAXD, () => rng.next()), n = Math.round(p.trials), d = Math.round(p.dims);
  let best = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < d; j++) s += (pts[i * MAXD + j] - 0.7) ** 2;
    best = Math.max(best, 100 * (1 - s / d / 0.49));
  }
  return out(best, 0.9 * sat(n, 6) * (0.5 + 0.5 * p.smooth) * (1 - 0.3 * p.noise) * (1 - 0.1 * (d - 1)), ['Random tries', 'Bayesian optimisation']);
}

/** Off-policy evaluation. Old rule shows option A to a share `old` of people, new rule to a share `old + shift`. Plain approach: the average result in the logs (exact error against the new rule's true value). Re-weighting the logs is a made-up weight. */
export function opeRun(p: Params): Outputs {
  const q0 = p.old, q1 = Math.min(1, p.old + p.shift), val = (q: number) => q * (p.base + p.gap) + (1 - q) * p.base;
  const truth = val(q1), naive = val(q0), score = 100 * (1 - Math.abs(naive - truth) / truth);
  return out(score, 0.9 * sat(p.logs, 500) * (1 - 0.5 * p.shift), ['Average of the old logs', 'Re-weighted logs (off-policy evaluation)']);
}

/** Policy learning. A share of people benefit and the rest are harmed. Plain approach: treat everyone (exact value per person, as % of the best rule). Learning who to treat is a made-up weight. */
export function policyRun(p: Params): Outputs {
  const best = p.share * p.benefit, all = p.share * p.benefit - (1 - p.share) * p.harm;
  return out(best > 0 ? 100 * all / best : NaN, 0.9 * sat(p.people, 400) * (1 - 0.3 * p.noise), ['Treat everyone', 'Learned rule: treat only some']);
}

export const gainLabels = (b: string, m: string) => ({ gain: 'Points gained over the plain approach', baseline: `${b} (% of the best)`, methodScore: `${m} (% of the best)` });
