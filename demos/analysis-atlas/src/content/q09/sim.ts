import { funnelDecompose, markovRemoval, shapleyExact, type JourneyRow } from '../../lib/stats/journeys';
import type { ChartData, Outputs, Params, Rng, SliderSpec, VerdictRule } from '../types';

export { tex } from '../q06/sim';

const draw = (n: number, f: () => number) => Array.from({ length: n }, f);
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
/** A made-up saturating share: x / (x + half), 0 at 0. */
export const sat = (x: number, half: number) => x / (x + half);
const pct = (v: number) => Number.isFinite(v) ? v : NaN;
const bars = (rows: [string, number][]): ChartData => ({ type: 'bars', bars: rows.filter(([, v]) => Number.isFinite(v)).map(([label, value]) => ({ label, value })) });

export const slider = (key: string, label: string, min: number, max: number, step: number, def: number): SliderSpec => ({ key, label, min, max, step, default: def });
export const noiseSlider = (def = 0.5): SliderSpec => ({
  ...slider('noise', 'How much results vary at random', 0, 2, 0.25, def),
  meaning: 'How much random variation blurs the pattern in the data.',
  fromData: 'Check how widely the outcome column varies among rows that should look alike.',
});
export const rowsSlider = (def = 150): SliderSpec => ({
  ...slider('rows', 'Rows in the table', 50, 300, 50, def),
  meaning: 'How many records the table holds.',
  fromData: 'Count the rows in your table after removing duplicates.',
});

/* ---------- verdict rules ---------- */

/** On a "points better than the plain approach" metric. */
export const gainRules = (better: string, same: string, cut = 10): VerdictRule[] => [
  { when: `the method beats the plain approach by ${cut} points or more`, metric: 'gain', op: 'gte', value: cut, means: better },
  { when: `the method is within ${cut} points of the plain approach`, metric: 'gain', op: 'lt', value: cut, means: same },
];

/* ---------- real sandbox: multiplicative funnel decomposition ---------- */

const FUNNEL = [0.62, 0.41, 0.33, 0.74];
export const FUNNEL_STEPS = ['Visit to sign-up page', 'Sign-up page to form sent', 'Form sent to account made', 'Account made to first order'];

/** Four step rates before, each moved by a slider (percent). Overall rates and each step's share of the log change are exact. */
export function funnelRun(p: Params): Outputs {
  const after = FUNNEL.map((r, i) => Math.min(1, r * (1 + p[`d${i + 1}`] / 100))), r = funnelDecompose(FUNNEL, after);
  const values: Record<string, number> = { before: 100 * r.before, after: 100 * r.after, change: 100 * (r.after / r.before - 1) };
  r.shares.forEach((s, i) => { values[`share${i + 1}`] = 100 * s; });
  return { values, chart: bars(FUNNEL_STEPS.map((l, i) => [l, values[`share${i + 1}`]])) };
}

/* ---------- real sandbox: Markov chain attribution ---------- */

const CHANNELS = ['Search', 'Email', 'Social'], MAXN = 1500, MAXLEN = 5;

/** Journeys with a planted lift on the first channel. The removal effect and last-touch shares are exact for these journeys. */
export function markovRun(p: Params, rng: Rng): Outputs {
  const lens = draw(MAXN, () => rng.next()), touches = draw(MAXN * MAXLEN, () => rng.next()), roll = draw(MAXN, () => rng.next());
  const n = Math.round(p.n), maxLen = Math.round(p.len), rows: JourneyRow[] = [], last = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const path = Array.from({ length: 1 + Math.floor(lens[i] * maxLen) }, (_, j) => CHANNELS[Math.floor(touches[i * MAXLEN + j] * 3)]);
    const conv = roll[i] < Math.min(0.95, p.base + (path.includes('Search') ? p.lift : 0)) ? 1 : 0;
    rows.push({ path, conv, n: 1 });
    if (conv) last[CHANNELS.indexOf(path[path.length - 1])]++;
  }
  const r = markovRemoval(rows, CHANNELS), eff = CHANNELS.map((c) => r.removal[c]), tot = eff.reduce((s, v) => s + v, 0), conv = last.reduce((s, v) => s + v, 0);
  const values: Record<string, number> = { conversions: conv, rate: 100 * r.base };
  CHANNELS.forEach((_, i) => { values[`share${i + 1}`] = pct(100 * eff[i] / tot); values[`last${i + 1}`] = conv ? 100 * last[i] / conv : NaN; });
  const chart: ChartData = bars([...CHANNELS.map((c, i): [string, number] => [`${c}: Markov`, values[`share${i + 1}`]]), ...CHANNELS.map((c, i): [string, number] => [`${c}: last touch`, values[`last${i + 1}`]])]);
  return { values, chart };
}

/* ---------- real sandbox: Shapley attribution ---------- */

/** Three channels with a standalone value each. Teams that include overlapping channels lose `overlap` of the smaller value per pair. Shapley credit is exact. */
export function shapleyRun(p: Params): Outputs {
  const w = [p.a, p.b, p.c], v = Array.from({ length: 8 }, (_, mask) => {
    const on = [0, 1, 2].filter((i) => mask & (1 << i));
    let total = on.reduce((s, i) => s + w[i], 0);
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) total -= p.overlap * Math.min(w[on[i]], w[on[j]]);
    return total;
  });
  const phi = shapleyExact(v), total = v[7], wsum = w.reduce((s, x) => s + x, 0);
  const values: Record<string, number> = { total };
  phi.forEach((c, i) => { values[`credit${i + 1}`] = c; values[`share${i + 1}`] = total > 1e-9 ? 100 * c / total : NaN; values[`solo${i + 1}`] = wsum > 0 ? 100 * w[i] / wsum : NaN; });
  values.topShare = Math.max(values.share1, values.share2, values.share3);
  return { values, chart: bars(['A', 'B', 'C'].map((l, i): [string, number] => [`Channel ${l}`, values[`share${i + 1}`]])) };
}

/* ---------- illustrative sandboxes ---------- */

const out = (baseline: number, w: number, labels: [string, string]): Outputs => {
  const b = Math.min(100, Math.max(0, baseline)), method = b + (100 - b) * Math.min(0.9, Math.max(0, w));
  return { values: { gain: method - b, baseline: b, methodScore: method }, chart: bars([[labels[0], b], [labels[1], method]]) };
};

/** Two inputs that are linked by `corr`, and an answer that depends on both plus their interaction. Every random draw is fixed up front. */
function toy(p: Params, rng: Rng, a1 = 1, a2 = 1) {
  const N = 300, z1 = draw(N, () => rng.normal()), z2 = draw(N, () => rng.normal()), e = draw(N, () => rng.normal());
  const n = Math.round(p.rows ?? 150), corr = p.corr ?? 0, x1 = z1.slice(0, n), x2 = z2.slice(0, n).map((z, i) => corr * x1[i] + Math.sqrt(1 - corr * corr) * z);
  const y = x1.map((v, i) => a1 * v + a2 * x2[i] + (p.inter ?? 0) * v * x2[i] + (p.noise ?? 0) * e[i]);
  return { x1, x2, y };
}
const cov = (a: number[], b: number[]) => { const ma = mean(a), mb = mean(b); return a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0) / (a.length - 1); };
const r2 = (a: number[], b: number[]) => { const c = cov(a, b) ** 2 / (cov(a, a) * cov(b, b)); return Number.isFinite(c) ? c : 0; };

/** SHAP. Plain approach: how much of the model's answers one global slope on the first input explains (exact on the sample). SHAP's rescue is a made-up weight. */
export const shapRun = (p: Params, rng: Rng) => { const { x1, y } = toy(p, rng); return out(100 * r2(x1, y), 0.9 * sat(p.inter + 0.3, 0.3) * (1 - 0.25 * p.noise), ['One global slope', 'SHAP']); };

/** LIME. Same plain baseline. LIME's rescue is a made-up weight that falls as the neighbourhood it fits gets wider. */
export const limeRun = (p: Params, rng: Rng) => { const { x1, y } = toy(p, rng); return out(100 * r2(x1, y), 0.9 * (1 - p.width) * sat(p.inter + 0.3, 0.3) * (1 - 0.25 * p.noise), ['One global slope', 'LIME']); };

/** ALE. Plain approach: the naive slope of the answer on the first input, which picks up the linked second input. How close it is to the true effect 1 is exact. ALE's rescue is a made-up weight. */
export function aleRun(p: Params, rng: Rng) {
  const { x1, y } = toy({ ...p, inter: 0 }, rng, 1, p.effect2), s = cov(x1, y) / cov(x1, x1);
  return out(100 * Math.max(0, 1 - Math.abs(s - 1)), 0.9 * (1 - 0.2 * p.noise), ['Naive slope', 'ALE']);
}

/** Counterfactuals. Plain approach: the share of refused rows that one best single change, within the allowed range, would flip (exact). The multi-change search's rescue is a made-up weight. */
export function counterfactualRun(p: Params, rng: Rng) {
  const N = 400, W = [1, 0.7, 0.4], z = draw(N * 3, () => rng.normal()), n = Math.round(p.rows);
  let refused = 0, flipped = 0;
  for (let i = 0; i < n; i++) {
    const s = W.reduce((t, w, j) => t + w * z[i * 3 + j], 0) + p.noise * 0.1;
    if (s >= p.strict) continue;
    refused++;
    if (Math.max(...W) * p.range >= p.strict - s) flipped++;
  }
  return out(refused ? 100 * flipped / refused : 0, 0.9 * sat(p.range, 1) * (1 - 0.3 * p.noise), ['One change only', 'Counterfactual search']);
}

/** Predictive process monitoring. Plain approach: always guess the most common next step (exact accuracy on the simulated cases). The LSTM's rescue is a made-up weight. */
export function monitorRun(p: Params, rng: Rng) {
  const N = 400, L = 10, u = draw(N * L, () => rng.next()), v = draw(N * L, () => rng.next()), n = Math.round(p.cases), len = Math.round(p.steps), counts = [0, 0, 0, 0];
  let total = 0;
  for (let i = 0; i < n; i++) {
    let prev = 0;
    for (let j = 0; j < len; j++) {
      const next = u[i * L + j] < p.memory ? (prev + 1) % 4 : Math.floor(v[i * L + j] * 4);
      counts[next]++; total++; prev = next;
    }
  }
  return out(100 * Math.max(...counts) / total, 0.9 * sat(p.memory + 0.1, 0.3) * sat(n, 60) * (1 - 0.4 * p.noise), ['Most common step', 'LSTM next-step model']);
}

/** MMM. Plain approach: how much of the swing in sales the tracked channel's spend alone explains (exact on the simulated weeks). The model's rescue is a made-up weight. */
export function mmmRun(p: Params, rng: Rng) {
  const N = 156, s1 = draw(N, () => rng.normal()), s2 = draw(N, () => rng.normal()), off = draw(N, () => rng.normal()), e = draw(N, () => rng.normal()), n = Math.round(p.weeks);
  const ad: number[] = []; // the tracked channel's effect carries into later weeks
  s1.slice(0, n).forEach((v, i) => ad.push(v + p.carry * (ad[i - 1] ?? 0)));
  const sales = ad.map((v, i) => 0.5 * v + 0.5 * s2[i] + 2 * p.offline * off[i] + p.noise * e[i]);
  return out(100 * r2(s1.slice(0, n), sales), 0.9 * sat(n, 40) * (1 - 0.3 * p.noise) * (1 - 0.3 * p.offline), ['Tracked channel only', 'Marketing mix model']);
}

/** Process mining. Plain approach: the share of cases that follow the planned path, read from the simulated event log (exact). How much of the real flow the mining shows is a made-up weight. */
export function miningRun(p: Params, rng: Rng) {
  const N = 500, a = draw(N, () => rng.next()), b = draw(N, () => rng.next()), n = Math.round(p.cases);
  let planned = 0;
  for (let i = 0; i < n; i++) if (a[i] >= p.rework && b[i] >= p.skip) planned++;
  return out(100 * planned / n, 0.9 * sat(n, 60) * (1 - 0.4 * p.noise), ['What the plan shows', 'Process mining map']);
}

/** PrefixSpan. The support of the planted pattern (share of sessions that do A and later B) is exact for the simulated sessions. Whether the miner reports it is a cut-off rule. */
export function prefixRun(p: Params, rng: Rng): Outputs {
  const N = 600, K = 12, plant = draw(N, () => rng.next()), acts = draw(N * K, () => Math.floor(rng.next() * 6)), n = Math.round(p.sessions), len = Math.round(p.len);
  let hit = 0;
  for (let i = 0; i < n; i++) {
    const s = acts.slice(i * K, i * K + len);
    if (plant[i] < p.share) { s[0] = 0; s[len - 1] = 1; }
    const a = s.indexOf(0);
    if (a >= 0 && s.indexOf(1, a + 1) >= 0) hit++;
  }
  const support = 100 * hit / n, margin = support - p.minSupport;
  return { values: { support, margin, gain: Math.max(0, margin), baseline: p.minSupport, methodScore: support }, chart: bars([['Planted pattern support', support], ['Minimum support', p.minSupport]]) };
}
