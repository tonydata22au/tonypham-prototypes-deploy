import { dijkstra, pagerank } from '../../lib/stats/network';
import { fftAmplitude } from '../../lib/stats/signal';
import { moransI } from '../../lib/stats/spatial';
import type { ChartData, Outputs, Params, Rng, SliderSpec } from '../types';

export { gainRules, sat } from '../q09/sim';
export { tex } from '../q06/sim';
import { sat, slider as baseSlider } from '../q09/sim';

/** Plain-language text for each slider key. A technique whose slider means something else overrides it through sandbox.sliderHelp. */
const SLIDER_TEXT: Record<string, { meaning: string; fromData: string }> = {
  nodes: { meaning: 'How many people, accounts or items sit in the network.', fromData: 'Count the distinct members across the source and target columns of your link list.' },
  within: { meaning: 'How likely two members of the same group are to be linked.', fromData: 'Divide the links inside each group by the possible pairs in it, using your group column.' },
  between: { meaning: 'How likely two members of different groups are to be linked.', fromData: 'Divide the links between groups by the possible cross-group pairs, using your group column.' },
  noise: { meaning: 'How much missing links and wrong labels blur the real pattern.', fromData: 'Check 20 random rows by hand and count how many are wrong or missing.' },
  routes: { meaning: 'How many separate paths run side by side from source to sink.', fromData: 'Count the links that leave the source in your capacity table.' },
  wide: { meaning: 'How much each path can carry on its roomy first link.', fromData: 'Read the capacity column for the first link of each path.' },
  narrow: { meaning: 'How much each path can carry on its tight second link.', fromData: 'Read the capacity column for the second link of each path.' },
  exit: { meaning: 'How much the final link into the sink can carry.', fromData: 'Read the capacity column for the link that enters the sink.' },
  pages: { meaning: 'How many pages, papers or accounts the network holds.', fromData: 'Count the distinct items in the from and to columns of your link list.' },
  links: { meaning: 'How many links each page sends out to other pages.', fromData: 'Count the rows for each source item in your link list, then take the typical count.' },
  damping: { meaning: 'How often a visitor follows a link instead of jumping to a random page.', fromData: 'Start at 0.85, then count how many of the top 10 rows in your ranking column change at 0.7 and 0.95.' },
  boost: { meaning: 'How many extra pages also link to the first page.', fromData: 'Count the distinct sources in your link list that point at the item you study.' },
  towns: { meaning: 'How many places the map holds.', fromData: 'Count the distinct places in the from and to columns of your road list.' },
  roads: { meaning: 'How many nearest neighbours each town is joined to by a road.', fromData: 'Count the rows for each town in your road list, then take the typical count.' },
  price: { meaning: 'What one unit of road length costs to travel.', fromData: 'Divide the cost column by the distance column for each road, then take the average.' },
  closed: { meaning: 'The share of roads that are blocked and cannot be used.', fromData: 'Divide the roads marked closed in your status column by all roads, then multiply by 100.' },
  signal: { meaning: 'How strongly a member\'s own traits reveal its type.', fromData: 'Compare the trait column across the labelled types and see how far apart their averages sit.' },
  homophily: { meaning: 'How much linked members tend to share the same type.', fromData: 'Count linked pairs with the same label in your member table, then divide by all linked pairs.' },
  places: { meaning: 'How many places, such as regions or stores, are on the map.', fromData: 'Count the rows in your table of places, one row per place.' },
  hotShare: { meaning: 'What share of the places sit inside the hot block.', fromData: 'Count the places your map shows as high, then divide by all places.' },
  heat: { meaning: 'How much higher values are inside the hot block than outside it.', fromData: 'Subtract the average of the value column outside the hot area from the average inside.' },
  local: { meaning: 'How much the link between an input and the outcome changes across the map.', fromData: 'Fit the same line in three regions using the value column, then compare the three slopes.' },
  bandwidth: { meaning: 'How far each local fit reaches, as a share of the whole map.', fromData: 'Count the places within reach of a typical place, then divide by all places.' },
  scaleGap: { meaning: 'How different the reach of each input is, from local to regional.', fromData: 'Compare how many nearby places each input needs in a separate local fit.' },
  grid: { meaning: 'How many places sit along one side of the square map.', fromData: 'Count the places in your table, then take the square root.' },
  trend: { meaning: 'How strongly values rise from one corner of the map to the opposite corner.', fromData: 'Compare the average of the value column in the lowest and highest corner regions.' },
  nbrs: { meaning: 'How many neighbouring places each place is compared with.', fromData: 'Count the neighbours your weights table lists for a typical place.' },
  cycle1: { meaning: 'How many times the main rhythm repeats across the whole signal.', fromData: 'Count the peaks of the main rhythm in your readings column across the full window.' },
  second: { meaning: 'How strong a second, weaker rhythm is compared with the main one.', fromData: 'Divide the second-highest peak of your readings column by the highest peak.' },
  cycle2: { meaning: 'How many times the second rhythm repeats across the whole signal.', fromData: 'Count the peaks of the weaker rhythm in your readings column across the full window.' },
  length: { meaning: 'How many readings the signal or curve holds.', fromData: 'Count the filled rows in the readings column for one signal.' },
  speed: { meaning: 'How slowly the curve rises and falls: larger means longer, lazier waves.', fromData: 'Count the readings between two neighbouring peaks in your curve, then divide by 6.' },
  shift: { meaning: 'How many readings one curve lags behind the other.', fromData: 'Count the readings between matching peaks in the two curves.' },
  burst: { meaning: 'How many readings the short burst lasts.', fromData: 'Count the rows from where the signal jumps up to where it settles back.' },
  power: { meaning: 'How strong the burst is compared with the background signal.', fromData: 'Divide the height of the burst by the standard deviation of the readings column outside it.' },
  walks: { meaning: 'How many random trips start from each member to learn its surroundings.', fromData: 'Choose a count per member, then raise it until lookalikes stop changing between runs.' },
  series: { meaning: 'How many labelled recordings are available for training.', fromData: 'Count the rows in your labelled table, one row per recording.' },
  share: { meaning: 'What share of the recordings belong to the first type.', fromData: 'Divide the recordings with the first label in your label column by all recordings.' },
  kernels: { meaning: 'How many random filters scan each recording for patterns.', fromData: 'Start at 10000, then lower it until the share of correct rows in your held-out column drops.' },
};
/** Noise text for techniques that work on a column of values, not on links. */
export const NOISE_VALUES = { meaning: 'How much random wobble in the values hides the pattern.', fromData: 'Take the standard deviation of your value column, then compare it with the effect you expect.' };

export const slider = (key: string, label: string, min: number, max: number, step: number, def: number): SliderSpec => ({ ...baseSlider(key, label, min, max, step, def), ...SLIDER_TEXT[key] });
export const noiseSlider = (def = 0.5, label = 'Missing links and wrong labels'): SliderSpec => slider('noise', label, 0, 2, 0.25, def);

const draw = (n: number, f: () => number) => Array.from({ length: n }, f);
const bars = (rows: [string, number][]): ChartData => ({ type: 'bars', bars: rows.filter(([, v]) => Number.isFinite(v)).map(([label, value]) => ({ label, value })) });
const circle = (n: number, i: number) => ({ x: Math.cos((2 * Math.PI * i) / n), y: Math.sin((2 * Math.PI * i) / n) });

/** Plain-approach score (exact on the simulated data) and a method score made by a made-up weight in 0..0.9. */
const out = (baseline: number, w: number, labels: [string, string]): Outputs => {
  const b = Math.min(100, Math.max(0, baseline)), method = b + (100 - b) * Math.min(0.9, Math.max(0, w));
  return { values: { gain: method - b, baseline: b, methodScore: method }, chart: bars([[labels[0], b], [labels[1], method]]) };
};

/* ---------- real: PageRank ---------- */

const MAXP = 20, MAXL = 4;
/** Random web of pages. The first `boost` other pages also link to page 0. Ranks are exact power-iteration results. */
export function pagerankRun(p: Params, rng: Rng): Outputs {
  const u = draw(MAXP * MAXL, () => rng.next()), n = Math.round(p.pages), links = Math.round(p.links), edges: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < links; j++) { const t = Math.floor(u[i * MAXL + j] * n); if (t !== i) edges.push([i, t]); }
    if (i >= 1 && i <= p.boost) edges.push([i, 0]);
  }
  const r = pagerank(n, edges, p.damping), fair = 100 / n;
  const order = r.map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  const values = { lift: (100 * r[0]) / fair / 100, page0: 100 * r[0], top: 100 * r[order[0]], position: order.indexOf(0) + 1, fair };
  const chart: ChartData = { type: 'graph', nodes: r.map((v, i) => ({ id: `P${i}`, ...circle(n, i), size: 3 + 30 * v })), edges: edges.map(([a, b]) => [`P${a}`, `P${b}`]) };
  return { values, chart };
}

/* ---------- real: Dijkstra ---------- */

const MAXT = 14;
/** Towns at random spots joined to their nearest neighbours. A road costs its length times the price per unit. Cheapest cost from town 0 to the last town is exact. */
export function dijkstraRun(p: Params, rng: Rng): Outputs {
  const xs = draw(MAXT, () => rng.next()), ys = draw(MAXT, () => rng.next()), shut = draw(MAXT * MAXT, () => rng.next());
  const n = Math.round(p.towns), k = Math.round(p.roads), d = (a: number, b: number) => Math.hypot(xs[a] - xs[b], ys[a] - ys[b]);
  const seen = new Set<string>(), roads: [number, number][] = [];
  for (let a = 0; a < n; a++) {
    const near = Array.from({ length: n }, (_, i) => i).filter((b) => b !== a).sort((b, c) => d(a, b) - d(a, c)).slice(0, k);
    for (const b of near) { const key = `${Math.min(a, b)}-${Math.max(a, b)}`; if (!seen.has(key) && shut[a * MAXT + b] >= p.closed / 100) { seen.add(key); roads.push([a, b]); } }
  }
  const edges = roads.flatMap(([a, b]): [number, number, number][] => [[a, b, d(a, b) * p.price], [b, a, d(a, b) * p.price]]);
  const dist = dijkstra(n, edges, 0), cost = dist[n - 1], direct = d(0, n - 1) * p.price;
  const values = { cost: Number.isFinite(cost) ? cost : NaN, direct, detour: Number.isFinite(cost) && direct > 1e-9 ? cost / direct : NaN, reachable: Number.isFinite(cost) ? 1 : 0, roads: roads.length };
  const chart: ChartData = { type: 'graph', nodes: xs.slice(0, n).map((x, i) => ({ id: i === 0 ? 'Start' : i === n - 1 ? 'End' : `T${i}`, x, y: ys[i], size: i === 0 || i === n - 1 ? 9 : 5 })), edges: roads.map(([a, b]) => [a === 0 ? 'Start' : a === n - 1 ? 'End' : `T${a}`, b === 0 ? 'Start' : b === n - 1 ? 'End' : `T${b}`]) };
  return { values, chart };
}

/* ---------- real: FFT ---------- */

const N = 64;
/** A strong cycle, a weaker second cycle and noise. Amplitudes are the exact FFT. */
export function fftRun(p: Params, rng: Rng): Outputs {
  const e = draw(N, () => rng.normal()), w = (k: number) => (2 * Math.PI * k) / N;
  const x = e.map((v, t) => Math.sin(w(p.cycle1) * t) + p.second * Math.sin(w(p.cycle2) * t) + p.noise * v);
  const a = fftAmplitude(x), half = a.slice(1, N / 2), power = half.map((v) => v * v), total = power.reduce((s, v) => s + v, 0);
  const peak = power.indexOf(Math.max(...power)) + 1;
  const values = { peak, period: N / peak, share: total > 0 ? (100 * power[peak - 1]) / total : NaN, height: (2 * a[peak]) / N };
  return { values, chart: { type: 'line', series: [{ label: 'Strength at each cycle count', points: half.slice(0, 24).map((v, i): [number, number] => [i + 1, (2 * v) / N]) }] } };
}

/* ---------- real: Moran's I ---------- */

const MAXG = 8;
/** A square grid of places. Values rise toward one corner by `trend`, plus noise. Neighbours are touching places (4) or touching places and corners (8). I, z and p are exact. */
export function moranRun(p: Params, rng: Rng): Outputs {
  const e = draw(MAXG * MAXG, () => rng.normal()), k = Math.round(p.grid), n = k * k, diag = p.nbrs >= 8;
  const z = Array.from({ length: n }, (_, i) => { const r = Math.floor(i / k), c = i % k; return p.trend * (r + c) + p.noise * e[r * MAXG + c]; });
  const w = Array.from({ length: n }, (_, i) => {
    const row = new Array(n).fill(0), r = Math.floor(i / k), c = i % k, nb: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if ((dr || dc) && (diag || !dr || !dc) && r + dr >= 0 && r + dr < k && c + dc >= 0 && c + dc < k) nb.push((r + dr) * k + c + dc);
    }
    nb.forEach((j) => { row[j] = 1 / nb.length; });
    return row;
  });
  const m = moransI(z, w), mean = z.reduce((s, v) => s + v, 0) / n;
  const pts = z.map((v, i): [number, number] => [v - mean, w[i].reduce((s, wij, j) => s + wij * (z[j] - mean), 0)]);
  const xs = pts.map((q) => q[0]), lo = Math.min(...xs), hi = Math.max(...xs);
  return { values: { I: m.I, z: m.z, p: m.p, expected: m.expected }, chart: { type: 'scatter', points: pts, fit: [[lo, m.I * lo], [hi, m.I * hi]] } };
}

/* ---------- illustrative ---------- */

/** Two groups of members. A pair links with chance `within` inside a group and `between` across. Every draw is fixed up front. */
function groups(p: Params, rng: Rng) {
  const M = 30, u = draw(M * M, () => rng.next()), n = Math.round(p.nodes), g = (i: number) => (i < n / 2 ? 0 : 1);
  const adj = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (u[i * M + j] < (g(i) === g(j) ? p.within : p.between)) adj[i][j] = adj[j][i] = 1;
  return { n, adj, g, deg: adj.map((r) => r.reduce((s, v) => s + v, 0)) };
}

/** Centrality. Plain approach: of the 5 busiest members by link count, the share that are brokers, meaning they hold a link across groups (exact). The richer scores' rescue is a made-up weight. */
export function centralityRun(p: Params, rng: Rng) {
  const { n, adj, g, deg } = groups(p, rng), broker = adj.map((r, i) => r.some((v, j) => v && g(i) !== g(j)));
  const top = deg.map((d, i) => [d, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([, i]) => i), k = Math.min(5, n);
  return out(100 * top.filter((i) => broker[i]).length / k, 0.9 * sat(100 * p.between, 3) * (1 - 0.25 * p.noise), ['Count of links only', 'Betweenness and friends']);
}

/** Community detection. Plain approach: label each member with the group most of its direct neighbours belong to, and report how many are right (exact). The method's rescue is a made-up weight. */
export function communityRun(p: Params, rng: Rng) {
  const { n, adj, g, deg } = groups(p, rng);
  let right = 0;
  for (let i = 0; i < n; i++) {
    const ones = adj[i].reduce((s, v, j) => s + (v && g(j) === 1 ? 1 : 0), 0), guess = deg[i] === 0 ? 0 : ones * 2 > deg[i] ? 1 : 0;
    if (guess === g(i)) right++;
  }
  return out(100 * right / n, 0.9 * sat(p.within - p.between, 0.1) * (1 - 0.25 * p.noise), ['Vote of direct neighbours', 'Louvain or Leiden']);
}

/** Link prediction. Plain approach: guess a random pair will link. Its hit rate is the share of pairs that link (exact). The score-based method's rescue is a made-up weight. */
export function linkRun(p: Params, rng: Rng) {
  const { n, deg } = groups(p, rng), pairs = (n * (n - 1)) / 2;
  return out(100 * (deg.reduce((s, d) => s + d, 0) / 2) / pairs, 0.9 * sat(p.within, 0.2) * (1 - 0.25 * p.noise) * sat(n, 8), ['Random pair', 'Shared-neighbour score']);
}

/** Max-flow. `routes` parallel routes, each with a wide first link and a narrow second link, all feeding one exit link. Plain approach: add up the first links and call that the flow. The true flow is exact: min(exit, routes × narrow). The solver's rescue is a made-up weight. */
export function flowRun(p: Params) {
  const naive = p.routes * p.wide, real = Math.min(p.exit, p.routes * Math.min(p.wide, p.narrow));
  return out(naive > 0 ? 100 * real / naive : NaN, 0.9, ['Sum of first links', 'Max-flow answer']);
}

/** GNN. Plain approach: classify each member from its own trait alone (exact accuracy on the simulated members). The GNN's rescue is a made-up weight that grows with how much linked members share a type. */
export function gnnRun(p: Params, rng: Rng) {
  const M = 40, e = draw(M, () => rng.normal()), lab = draw(M, () => rng.next()), n = Math.round(p.nodes);
  let right = 0;
  for (let i = 0; i < n; i++) { const y = lab[i] < 0.5 ? 1 : 0, trait = (y ? 1 : -1) * p.signal + e[i]; if ((trait > 0 ? 1 : 0) === y) right++; }
  return out(100 * right / n, 0.9 * sat(p.homophily * 2, 0.6) * sat(n, 10) * (1 - 0.25 * p.noise), ['Own traits only', 'GNN']);
}

/** node2vec. Plain approach: pick a random other member as a lookalike. It is in the same group about half the time (exact on the simulated network). The embedding's rescue is a made-up weight. */
export function node2vecRun(p: Params, rng: Rng) {
  const { n, g } = groups({ ...p, within: p.within, between: p.between }, rng);
  let same = 0, pairs = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { pairs++; if (g(i) === g(j)) same++; }
  return out(100 * same / pairs, 0.9 * sat(p.walks, 20) * sat(p.within - p.between, 0.1) * (1 - 0.25 * p.noise), ['Random lookalike', 'node2vec lookalike']);
}

const cell = (p: Params, rng: Rng) => {
  const M = 100, e = draw(M, () => rng.normal()), n = Math.round(p.places), x = Array.from({ length: n }, (_, i) => i / Math.max(1, n - 1));
  return { n, x, y: x.map((v, i) => (1 + p.local * (v - 0.5) * 2) * v + p.noise * e[i % M]) };
};
const cov = (a: number[], b: number[]) => { const ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length; return a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0) / (a.length - 1); };
const r2 = (a: number[], b: number[]) => { const c = cov(a, b) ** 2 / (cov(a, a) * cov(b, b)); return Number.isFinite(c) ? c : 0; };

/** Getis-Ord. Plain approach: flag the top 10% of places by value and report what share of them sit in the planted hot block (exact). The statistic's rescue is a made-up weight. */
export function hotspotRun(p: Params, rng: Rng) {
  const M = 100, e = draw(M, () => rng.normal()), n = Math.round(p.places);
  const val = Array.from({ length: n }, (_, i) => (i < n * p.hotShare ? p.heat : 0) + p.noise * e[i % M]);
  const hot = Math.max(1, Math.round(n * 0.1)), top = val.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).slice(0, hot);
  return out(100 * top.filter(([, i]) => i < n * p.hotShare).length / hot, 0.9 * sat(p.heat, 1.5) * sat(n * p.hotShare, 4) * (1 - 0.25 * p.noise), ['Top 10% by value', 'Gi* hotspots']);
}

/** GWR. Plain approach: how much of the swing in the answer one slope for the whole map explains (exact on the simulated places). The local fits' rescue is a made-up weight that grows with how much the slope changes across the map and is best at a middling window. */
export function gwrRun(p: Params, rng: Rng) {
  const { x, y } = cell(p, rng);
  return out(100 * r2(x, y), 0.9 * sat(Math.abs(p.local), 0.5) * (1 - 0.25 * p.noise) * (1 - Math.abs(p.bandwidth - 0.3)), ['One slope for the whole map', 'GWR']);
}

/** MGWR. Same plain baseline. MGWR's rescue is a made-up weight that rises when the inputs act at different scales. */
export function mgwrRun(p: Params, rng: Rng) {
  const { x, y } = cell(p, rng);
  return out(100 * r2(x, y), 0.9 * sat(Math.abs(p.local) + p.scaleGap, 0.6) * (1 - 0.25 * p.noise), ['One slope for the whole map', 'MGWR']);
}

/** Wavelets. Plain approach: the chance of naming the right moment for a short burst by luck, equal to the burst's share of the signal (exact). The wavelet's rescue is a made-up weight. */
export function waveletRun(p: Params, rng: Rng) {
  rng.next();
  return out(100 * p.burst / p.length, 0.9 * sat(p.power, 1) * (1 - 0.25 * p.noise), ['Guess the moment', 'Wavelet map']);
}

/** DTW. Plain approach: match point by point. Its score is how close the two curves stay when one is shifted by `shift` steps (exact on the simulated curves). DTW's rescue is a made-up weight. */
export function dtwRun(p: Params, rng: Rng) {
  const e = draw(60, () => rng.normal()), e2 = draw(60, () => rng.normal()), f = (t: number) => Math.sin(t / p.speed), n = Math.round(p.length);
  let err = 0, scale = 0;
  for (let t = 0; t < n; t++) { const a = f(t) + 0.1 * p.noise * e[t], b = f(t - p.shift) + 0.1 * p.noise * e2[t]; err += (a - b) ** 2; scale += a * a + b * b; }
  return out(100 * Math.max(0, 1 - err / Math.max(scale, 1e-9)), 0.9 * sat(Math.abs(p.shift), 2) * (1 - 0.25 * p.noise), ['Point-by-point match', 'DTW match']);
}

/** ROCKET. Plain approach: always guess the most common type (exact on the simulated series). ROCKET's rescue is a made-up weight. */
export function rocketRun(p: Params, rng: Rng) {
  const lab = draw(300, () => rng.next()), n = Math.round(p.series), ones = lab.slice(0, n).filter((v) => v < p.share).length;
  return out(100 * Math.max(ones, n - ones) / n, 0.9 * sat(n, 60) * sat(p.kernels, 300) * (1 - 0.3 * p.noise), ['Most common type', 'ROCKET']);
}
