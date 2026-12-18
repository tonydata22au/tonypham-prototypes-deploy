import type { ChartData, MethodDetail, Outputs, Params, Rng, VerdictRule } from '../../types';
import { psmPoints } from '../../../lib/stats/rb6d';
import { slider, tex } from '../sim';

const OFFSETS = [-1.5, -0.5, 0.5, 1.5]; // log steps of the four answers around a person's middle price, in units of the gap slider
const MIN_KEPT = 10; // fewer kept rows than this and the sandbox does not try to read the curves
const fin = (v: number) => (Number.isFinite(v) ? v : 0);

/** Respondents with a log-normal middle price around the hidden typical price; four answers around it, each with its own wobble. Rows out of order are dropped, as the R package does. */
function psmRun(p: Params, rng: Rng): Outputs {
  const rows: number[][] = [];
  for (let i = 0; i < Math.round(p.n); i++) {
    const base = p.typical * Math.exp(p.spread * rng.normal());
    rows.push(OFFSETS.map((o) => Math.round(base * Math.exp(o * p.gap + p.noise * rng.normal()) * 100) / 100));
  }
  const step = p.typical / 1000, hi = Math.ceil(Math.max(...rows.map((r) => r[3])) / step) * step;
  const r = psmPoints(rows, step, hi);
  const ok = r.nValid >= MIN_KEPT;
  const pts = { pmc: ok ? r.pmc : NaN, pme: ok ? r.pme : NaN, opp: ok ? r.opp : NaN, idp: ok ? r.idp : NaN };
  const crossings = Object.values(pts).filter(Number.isFinite).length;
  const widthPct = Number.isFinite(pts.pmc) && Number.isFinite(pts.pme) && Number.isFinite(pts.opp) && pts.opp > 0 ? (100 * (pts.pme - pts.pmc)) / pts.opp : 0;
  const oppVsTypical = Number.isFinite(pts.opp) ? (100 * (pts.opp - p.typical)) / p.typical : 0;
  const every = Math.max(1, Math.floor(r.curves.price.length / 60)), c = r.curves;
  const line = (label: string, f: (v: number) => number, ys: number[]) => ({ label, points: c.price.map((x, i) => [x, f(ys[i])] as [number, number]).filter((_, i) => i % every === 0) });
  const chart: ChartData = { type: 'line', marker: Number.isFinite(pts.opp) ? pts.opp : undefined, series: [
    line('Too cheap (%)', (v) => 100 * v, c.tooCheap),
    line('Not a bargain (%)', (v) => 100 * (1 - v), c.cheap),
    line('Not getting expensive (%)', (v) => 100 * (1 - v), c.expensive),
    line('Too expensive (%)', (v) => 100 * v, c.tooExp),
  ] };
  return { values: { widthPct, pmc: fin(pts.pmc), pme: fin(pts.pme), opp: fin(pts.opp), idp: fin(pts.idp), crossings, nValid: r.nValid, oppVsTypical }, chart };
}

const rules: VerdictRule[] = [
  { when: 'fewer than all four pairs of curves cross (or fewer than 10 respondents keep their answers in order)', metric: 'crossings', op: 'lt', value: 4,
    means: 'No crossing for at least one pair, so no price range can be read. Check how many respondents were dropped for answers out of order, and collect more answers.' },
  { when: 'as a rough guide, the acceptable range is narrower than 20% of the optimal price', metric: 'widthPct', op: 'lt', value: 20,
    means: 'Respondents agree closely on what a fair price is. The range is tight, so a price outside it is likely to meet resistance.' },
  { when: 'as a rough guide, the acceptable range is 20% to 50% of the optimal price', metric: 'widthPct', op: 'between', value: [20, 50],
    means: 'A moderate range: respondents differ somewhat, and you have room to choose a price inside it.' },
  { when: 'as a rough guide, the acceptable range is wider than 50% of the optimal price', metric: 'widthPct', op: 'gt', value: 50,
    means: 'Respondents disagree widely on a fair price. The range is loose, so look at separate groups of buyers before you pick one price.' },
];

const detail: MethodDetail = {
  id: 'van-westendorp',
  analogy: 'Ask every shopper at a market stall four questions: at what price would this feel too cheap to trust, a bargain, getting expensive, and too expensive to buy? Stack up the answers, and the prices where the "too cheap" and "too expensive" crowds balance show where resistance is lowest.',
  formula: {
    latex: '\\text{OPP: } \\sym{tc}{F_{\\text{too cheap}}}(x) = \\sym{te}{F_{\\text{too exp.}}}(x),\\quad \\text{PMC: } \\sym{nc}{F_{\\text{not cheap}}}(x) = F_{\\text{too cheap}}(x),\\quad \\text{IDP: } F_{\\text{expensive}}(x) = F_{\\text{cheap}}(x),\\quad \\text{PME: } F_{\\text{too exp.}}(x) = \\sym{ne}{F_{\\text{not exp.}}}(x)',
    symbols: {
      tc: 'The share of respondents whose "too cheap" price is at least x. It falls as the price x rises',
      te: 'The share of respondents whose "too expensive" price is at most x. It rises as the price x rises',
      nc: 'The share of respondents who would not call price x a bargain: 100% minus the share whose bargain price is at least x',
      ne: 'The share of respondents who would not call price x getting expensive: 100% minus the share whose "getting expensive" price is at most x',
    },
    substituted: (o) => (o.values.crossings < 4
      ? '\\text{no crossing for at least one pair of curves}'
      : `\\text{range} = ${tex(o.values.pmc)} \\text{ to } ${tex(o.values.pme)},\\ \\text{optimal} = ${tex(o.values.opp)},\\ \\text{indifference} = ${tex(o.values.idp)}`),
  },
  howToUse: {
    inputs: [
      'One row per respondent with four price columns: too cheap, a bargain, getting expensive, too expensive',
      'At least 100 respondents (this atlas asks for 100 rows as a working floor, not a published rule)',
      'Respondents who answered for the same product, shown the same description',
    ],
    steps: [
      'Keep only respondents whose four answers rise in strict order: too cheap, then bargain, then getting expensive, then too expensive.',
      'For each price x on a fine grid, work out the four shares: too cheap, not a bargain, not getting expensive, and too expensive.',
      'Find where each pair of curves crosses. If a pair crosses more than once, use the lowest crossing.',
      'Read the range between the first two crossings (the acceptable range), then the optimal and indifference points.',
    ],
  },
  keyMetrics: [
    { name: 'Acceptable price range (PMC to PME)', range: 'In the units of your price answers', meaning: 'Below the low end, more people call the price too cheap than not a bargain. Above the high end, more call it too expensive than not getting expensive.' },
    { name: 'Optimal price point (OPP)', range: 'In the units of your price answers', meaning: 'The price where as many respondents call it too cheap as call it too expensive. Van Westendorp argues resistance to the price is lowest here. It is not a profit-maximising price.' },
    { name: 'Indifference price point (IDP)', range: 'In the units of your price answers', meaning: 'The price where as many respondents call it a bargain as call it getting expensive. In van Westendorp\'s reading, it matches the median price paid in the market or the price of an important market leader.' },
  ],
  benefits: [
    'Four short questions in any survey tool give a price range, with no model to fit.',
    'It shows both ends of the range, so you see where a price starts to look suspiciously cheap as well as too dear.',
    'The result is a chart a manager reads at a glance, with the crossing points marked.',
    'An extension (Newton, Miller and Smith) adds a purchase-intent question to estimate prices that maximise reach and revenue.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Prices between the first two crossing points are acceptable to most respondents. The optimal and indifference points sit inside or near that range and give two anchors for a launch price.',
    nextAction: 'Check how many respondents were dropped for answers out of order. Compare the range for each buyer group. Then test two or three prices inside the range in a live or choice-based test, because stated prices are not purchases.',
  },
  watchOutFor: [
    'People state prices; they do not pay them. The range describes what respondents say, not what they will buy, and it says nothing about cost or profit.',
    'Rows with answers out of order are dropped. Dropping many rows changes who the curves describe: report how many you dropped.',
    'Other tools use a narrower definition of the range (the expensive curve against too cheap, and too expensive against the bargain curve). Say which definition you used.',
    'When a pair of curves crosses more than once, the choice of crossing matters. This page, like the R package default, takes the lowest.',
  ],
  fitsWhen: [
    'You need a price range for a new product or service and have no sales history at different prices.',
    'You can ask four plain price questions to a sample of likely buyers.',
    'You want a quick, readable chart rather than a model of trade-offs between price and features.',
  ],
  assumptions: [
    { text: 'There are at least 100 respondents, one row each, from the group you want to price for.' },
    { text: 'Each respondent\'s four answers rise in strict order; rows that do not are removed.' },
    { text: 'Stated prices stand in for what buyers would accept, which is a judgement the survey cannot check.' },
  ],
  alternatives: [
    { id: 'choice-based-conjoint', pickWhen: 'When price must be weighed against features, or you want to estimate demand at each price.' },
    { id: 'price-elasticity', pickWhen: 'When you already have sales at different prices and want how demand actually moved.' },
  ],
  cues: { tool: 'In Excel, rank each of the four columns, build the four cumulative percentages for a grid of prices, and read where the lines cross on a line chart. Several survey tools, and the R package pricesensitivitymeter, build the chart for you.' },
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 250
base = 10 * np.exp(0.15 * rng.standard_normal(n))              # each person's middle price
steps = np.array([-1.5, -0.5, 0.5, 1.5]) * 0.15
rows = np.round(base[:, None] * np.exp(steps + 0.05 * rng.standard_normal((n, 4))), 2)
kept = rows[(np.diff(rows, axis=1) > 0).all(axis=1)]            # answers must rise in strict order
too_cheap, cheap, expensive, too_exp = kept.T

grid = np.arange(0, too_exp.max() + 0.01, 0.01)
at_least = lambda col: (col[:, None] >= grid).mean(axis=0)
at_most = lambda col: (col[:, None] <= grid).mean(axis=0)
f_too_cheap, f_cheap = at_least(too_cheap), at_least(cheap)
f_expensive, f_too_exp = at_most(expensive), at_most(too_exp)

def cross(a, b):                                                # lowest sign change, linear interpolation
    s = np.sign(a - b)
    idx = np.flatnonzero(s[1:] != s[:-1])
    if idx.size == 0:
        return float("nan")                                     # curves never cross
    i = idx[0]
    y1, y2 = a[i] - b[i], a[i + 1] - b[i + 1]
    return grid[i] - y1 * (grid[i + 1] - grid[i]) / (y2 - y1)

print("respondents kept:", len(kept), "of", n)
print(f"acceptable range: {cross(1 - f_cheap, f_too_cheap):.2f} to {cross(f_too_exp, 1 - f_expensive):.2f}")
print(f"optimal price point: {cross(f_too_cheap, f_too_exp):.2f}")
print(f"indifference price point: {cross(f_expensive, f_cheap):.2f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'OpenAI (ChatGPT)', year: 2023,
      question: 'What should the first ChatGPT subscription cost?',
      whatTheyDid: 'Lenny\'s Newsletter says OpenAI ran a willingness-to-pay Van Westendorp survey in its Discord to decide the $20 a month price. OpenAI announced ChatGPT Plus at $20 a month on 1 February 2023.',
      outcome: 'The subscription launched at $20 a month. The newsletter adds that many others copied that price point.',
      sourceTitle: 'Inside ChatGPT: The fastest growing product in history | Nick Turley (Lenny\'s Newsletter); price date from OpenAI, Introducing ChatGPT Plus',
      sourceUrl: 'https://www.lennysnewsletter.com/p/inside-chatgpt-nick-turley',
    },
    {
      kind: 'typical',
      question: 'What range of prices will small shops accept for a new stock-count app?',
      whatTheyDid: 'A product team asks 300 shop owners the four price questions, drops owners whose answers are out of order, and reads the range and the optimal point. It then tests two prices inside the range in a pilot.',
    },
  ],
  repos: [
    { fullName: 'max-alletsee/pricesensitivitymeter', role: 'implements', module: 'psm_analysis (intersection_method = "min", acceptable_range = "original")' },
  ],
  sandbox: {
    prep: ['Put one respondent per row, with four price columns.', 'Remove rows where the four answers do not rise in order.', 'Count the rows left: they are the respondents the curves describe.'],
    kind: 'van-westendorp', mode: 'real', headline: 'widthPct',
    params: [
      slider('n', 'Respondents', 30, 1000, 10, 250, 'How many people answered the four questions.', 'Count the rows in your table, one per respondent.'),
      slider('typical', 'Typical fair price', 5, 50, 1, 10, 'The price the average respondent sees as fair. It is hidden in the data; the method has to find it.', 'The middle value (median) of your "getting expensive" column is a rough stand-in.'),
      slider('spread', 'How much people differ', 0.05, 0.5, 0.05, 0.15, 'How far apart respondents\' middle prices sit. 0.15 means a typical person is about 15% above or below the middle.', 'Take the gap between the 25th and the 75th percentile of the "a bargain" column, divide by its median, then divide by 1.35 for a rough value.'),
      slider('gap', 'How far apart one person\'s four answers sit', 0.05, 0.4, 0.05, 0.15, 'The step between a person\'s four answers. At 0.15, "too expensive" is about 1.6 times "too cheap". At 0.3 it is about 2.5 times.', 'Find the typical (median) "too expensive" divided by "too cheap" across rows. About 1.6 matches 0.15 and about 2.5 matches 0.3.'),
      slider('noise', 'How much single answers wobble', 0, 0.2, 0.05, 0.05, 'How much each answer wanders on its own, so some people give four answers out of order and are dropped.', 'Count the rows whose four answers do not rise in order and divide by all rows. A high share means a high setting.'),
    ],
    labels: { widthPct: 'Acceptable range width (% of the optimal price)', pmc: 'Low end of range (PMC)', pme: 'High end of range (PME)', opp: 'Optimal price point (OPP)', idp: 'Indifference price point (IDP)', crossings: 'Crossings found (of 4)', nValid: 'Respondents kept (answers in order)', oppVsTypical: 'Optimal point vs hidden typical price (%)' },
    compute: psmRun,
  },
};
export default detail;
