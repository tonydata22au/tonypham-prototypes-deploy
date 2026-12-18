import { betaInc, normalCdf } from '../distributions';
import type { Rng } from '../../content/types';

/**
 * Two-variable linear program: maximise c·x with A x ≤ b and x ≥ 0, found exactly by trying every corner (the best plan always sits on a corner).
 * shortcut: two variables only, so no simplex tableau; upgrade to a simplex or an LP solver for more variables.
 * NaN when there is no feasible plan or one variable has no limit (the plan would be unbounded).
 */
export function lpMax2(c: [number, number], A: number[][], b: number[]) {
  const bad = { x: [NaN, NaN] as number[], value: NaN, binding: [] as number[] };
  if ([0, 1].some((j) => !A.some((r) => r[j] > 0)) || c.some((v) => v < 0)) return bad;
  const lines = [...A.map((r, i) => ({ a: r[0], b: r[1], rhs: b[i], row: i })), { a: 1, b: 0, rhs: 0, row: -1 }, { a: 0, b: 1, rhs: 0, row: -1 }];
  let best = bad;
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const p = lines[i], q = lines[j], det = p.a * q.b - p.b * q.a;
    if (Math.abs(det) < 1e-12) continue;
    const x = (p.rhs * q.b - p.b * q.rhs) / det, y = (p.a * q.rhs - p.rhs * q.a) / det;
    if (x < -1e-9 || y < -1e-9 || A.some((r, k) => r[0] * x + r[1] * y > b[k] + 1e-9)) continue;
    const value = c[0] * x + c[1] * y;
    if (!(value <= best.value)) best = { x: [Math.max(0, x), Math.max(0, y)], value, binding: A.map((r, k) => k).filter((k) => Math.abs(A[k][0] * x + A[k][1] * y - b[k]) < 1e-7) };
  }
  return best;
}

const logFact = (n: number) => { let s = 0; for (let k = 2; k <= n; k++) s += Math.log(k); return s; };

/**
 * Erlang C. `load` is the work arriving in "agents' worth" (calls per second × seconds per call). Needs agents > load, else the queue grows without end (NaN).
 * Returns the chance a caller waits, the average wait of all callers (seconds), and the share answered within `target` seconds.
 */
export function erlangC(agents: number, load: number, aht: number, target: number) {
  if (!(agents > load) || !(load > 0) || !Number.isInteger(agents) || !(aht > 0)) return { pWait: NaN, avgWait: NaN, serviceLevel: NaN, occupancy: NaN };
  // Erlang B by the stable recursion, then C = B / (1 - rho (1 - B)).
  let B = 1;
  for (let k = 1; k <= agents; k++) B = (load * B) / (k + load * B);
  const rho = load / agents, pWait = B / (1 - rho * (1 - B));
  return { pWait, avgWait: (pWait * aht) / (agents - load), serviceLevel: 1 - pWait * Math.exp((-(agents - load) * target) / aht), occupancy: rho };
}

/** Value of knowing for sure which of two options is better, when the gap A − B is normal with mean mu and spread sd: E[max(gap, 0)] − max(mu, 0). */
export function evpiNormal(mu: number, sd: number) {
  if (!(sd > 0)) return NaN;
  const z = mu / sd, pdf = Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  return mu * normalCdf(z) + sd * pdf - Math.max(mu, 0);
}

const betaPdf = (a: number, b: number, x: number) => Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) - logBeta(a, b));
const logBeta = (a: number, b: number) => lg(a) + lg(b) - lg(a + b);
function lg(x: number) { // Lanczos
  const g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  x -= 1; let a = 0.99999999999980993;
  for (let i = 0; i < 8; i++) a += g[i] / (x + i + 1);
  const t = x + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Chance each option is the best one, given Beta(1 + wins, 1 + losses) posteriors: ∫ f_i(x) Π_j≠i F_j(x) dx by Simpson's rule on 4000 steps. */
export function probBest(wins: number[], tries: number[]) {
  const a = wins.map((s) => 1 + s), b = wins.map((s, i) => 1 + tries[i] - s), N = 4000, h = 1 / N;
  if (a.some((v, i) => !(v >= 1) || !(b[i] >= 1))) return a.map(() => NaN);
  const out = a.map(() => 0);
  for (let i = 0; i <= N; i++) {
    const x = Math.min(1 - 1e-12, Math.max(1e-12, i * h)), w = i === 0 || i === N ? 1 : i % 2 ? 4 : 2;
    const f = a.map((_, k) => betaPdf(a[k], b[k], x)), F = a.map((_, k) => betaInc(a[k], b[k], x));
    for (let k = 0; k < a.length; k++) out[k] += w * f[k] * F.reduce((p, v, j) => (j === k ? p : p * v), 1);
  }
  return out.map((v) => (v * h) / 3);
}

/** Thompson sampling: each step draw one number from every option's Beta posterior and use the highest. `even` splits the tries evenly instead. */
export function banditRun(rates: number[], steps: number, rng: Rng, rule: 'thompson' | 'even') {
  const wins = rates.map(() => 0), tries = rates.map(() => 0), best = Math.max(...rates);
  let regret = 0;
  for (let t = 0; t < steps; t++) {
    let arm = t % rates.length;
    if (rule === 'thompson') {
      const draws = rates.map((_, k) => rng.beta(1 + wins[k], 1 + tries[k] - wins[k]));
      arm = draws.indexOf(Math.max(...draws));
    }
    tries[arm]++; if (rng.next() < rates[arm]) wins[arm]++;
    regret += best - rates[arm];
  }
  return { wins, tries, regret };
}

/** Quantile with linear interpolation, the same rule as numpy.quantile's default. */
export function quantile(xs: number[], q: number) {
  if (!xs.length || !(q >= 0 && q <= 1)) return NaN;
  const s = [...xs].sort((a, b) => a - b), pos = q * (s.length - 1), lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}
