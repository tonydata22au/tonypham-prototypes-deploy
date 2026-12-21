import type { MethodDetail, Outputs, Params, VerdictRule } from '../../types';
import { pvm, pvmBaseLater, type PvmRow } from '../../../lib/stats/rb6b';
import { tex } from '../sim';

// Two products, one row each per period. Period 0 prices and units are fixed; the sliders set how each product moved by period 1.
const A0 = { p: 10, q: 1000 }, B0 = { p: 40, q: 300 };
const R0 = A0.p * A0.q + B0.p * B0.q;

function pvmRun(p: Params): Outputs {
  const rows: PvmRow[] = [
    { p0: A0.p, q0: A0.q, p1: A0.p * (1 + p.priceA / 100), q1: A0.q * (1 + p.volA / 100) },
    { p0: B0.p, q0: B0.q, p1: B0.p * (1 + p.priceB / 100), q1: B0.q * (1 + p.volB / 100) },
  ];
  const r = Math.round(p.base) === 1 ? pvmBaseLater(rows) : pvm(rows);
  return {
    values: { mixPct: (100 * r.mix) / R0, totalPct: (100 * r.total) / R0, price: r.price, volume: r.volume, mix: r.mix, total: r.total },
    chart: { type: 'bars', bars: [{ label: 'Price', value: r.price }, { label: 'Volume', value: r.volume }, { label: 'Mix', value: r.mix }, { label: 'Total change', value: r.total }] },
  };
}

const rules: VerdictRule[] = [
  { when: 'as a rule of thumb, mix is at least 2% of the starting revenue, up or down', metric: 'mixPct', op: 'abs-gte', value: 2,
    means: 'A shift towards cheaper or dearer products moves revenue by a visible amount. Look at which products gained or lost share before you blame price or volume.' },
  { when: 'as a rule of thumb, mix is under 2% of the starting revenue, up or down', metric: 'mixPct', op: 'abs-lt', value: 2,
    means: 'The product mix barely moved. The change is almost all price and total volume.' },
];

const detail: MethodDetail = {
  id: 'price-volume-mix',
  analogy: 'A cafe takes more money this month. Was it because the owner raised prices, because more people came in, or because customers switched from tea to the dearer coffee? Price-volume-mix splits the extra takings into those three parts, so you know which lever moved.',
  formula: {
    latex: '\\Delta R = \\underbrace{\\sum_i (p_{i}^{1} - p_{i}^{0})\\, q_{i}^{0}}_{\\text{price}} + \\underbrace{\\sym{g}{(Q^1 - Q^0)}\\, \\frac{\\sum_i p_{i}^{1} q_{i}^{0}}{\\sym{q0}{Q^0}}}_{\\text{volume}} + \\underbrace{\\sum_i p_{i}^{1}\\Bigl(q_{i}^{1} - q_{i}^{0}\\,\\frac{Q^1}{Q^0}\\Bigr)}_{\\text{mix}}',
    symbols: {
      g: 'The change in total units sold, all products added together, between the base period (0) and the later period (1)',
      q0: 'Total units sold in the base period. Each product keeps its base-period share when only total volume changes',
    },
    substituted: (o) => `\\text{price } ${tex(o.values.price, 0)} + \\text{volume } ${tex(o.values.volume, 0)} + \\text{mix } ${tex(o.values.mix, 0)} = ${tex(o.values.total, 0)}`,
  },
  howToUse: {
    inputs: ['One row per product per period, with price per unit and units sold (two products over two periods is 4 rows)', 'The choice of base period: the earlier one for "what changed since last year", or the budget for "why did we miss"', 'The same unit for every product, such as pieces or kilograms'],
    steps: [
      'Pick the base period and write it down. The split depends on that choice, and there is no single right split.',
      'Price effect: for each product, the price change times the base-period units. Add them up.',
      'Volume effect: how total units grew, at base-period mix and new prices. Mix effect: what is left of the volume change once you remove that, so units that shifted between products.',
      'Check that price, volume and mix add up exactly to the change in revenue. If they do not, a row is missing or a unit differs.',
    ],
  },
  keyMetrics: [
    { name: 'Price effect', range: 'any amount, in your currency', meaning: 'Revenue gained or lost because each product sold at a different price, on the units sold in the base period.' },
    { name: 'Volume effect', range: 'any amount, in your currency', meaning: 'Revenue gained or lost because total units grew or shrank, holding the product mix and using new prices.' },
    { name: 'Mix effect', range: 'any amount; 0 when every product grows by the same share', meaning: 'Revenue gained or lost because units moved between cheaper and dearer products.' },
  ],
  benefits: [
    'It splits one revenue number into three causes a manager can act on.',
    'The parts add up exactly to the total change, so nothing is left unexplained.',
    'It needs only price and units per product per period, which most sales tables hold.',
    'It shows when growth hides a shift to cheaper products, because mix goes negative.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Revenue changed by the total shown. The price, volume and mix amounts say how much came from each. Different base periods give different splits of the same total.',
    nextAction: 'Run it by product, not by group, so group-level mix does not hide inside price. Then ask why the largest effect moved: a price change, a campaign, a lost customer.',
  },
  fitsWhen: [
    'Revenue changed between two periods and you need to know why.',
    'You sell several products at different prices and the shares of each moved.',
    'You have price and units for each product in both periods: 4 rows for two products, one per product per period.',
  ],
  assumptions: [
    { text: 'Every product is sold in both periods. New or discontinued products need their own line in the bridge.' },
    { text: 'Units are comparable across products. Mixing pieces and kilograms makes the mix effect meaningless.' },
    { text: 'You chose a base period and kept to it for the whole analysis. The three effects add up to the total revenue change exactly, but a different base gives a different split.' },
  ],
  alternatives: [
    { id: 'funnel-decomposition', pickWhen: 'When you want to split a drop in conversions across the steps of a journey, not revenue across price and volume.' },
    { id: 'marketing-mix-model', pickWhen: 'When you want to know how much of sales each marketing channel drove over time.' },
  ],
  cues: {
    sql: 'SELECT SUM((p1.price - p0.price) * p0.units) AS price_effect FROM sales_prior p0 JOIN sales_now p1 USING (product_id);',
    tool: 'In a spreadsheet, put the two periods side by side per product, add a price-effect column =(price_now - price_before) * units_before, and sum it. Then build volume and mix the same way.',
  },
  watchOutFor: [
    'There is no single right split. Using the later period as the base moves amounts between price, volume and mix. Only the total is fixed.',
    'Run it by product (SKU level). At group level, a shift between cheap and dear products inside the group shows up as a price change.',
    'Units must be the same across products. Otherwise the mix effect is distorted, as FTI Consulting notes.',
    'Products that appear or disappear between periods break the sums. List them as their own lines in the bridge.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd

rng = np.random.default_rng(42)
df = pd.DataFrame({"product": ["A", "B", "C"], "p0": [10.0, 40.0, 25.0], "q0": [1000.0, 300.0, 500.0]})
df["p1"] = df.p0 * (1 + rng.normal(0.02, 0.03, 3))          # new price per unit
df["q1"] = (df.q0 * (1 + rng.normal(0.05, 0.10, 3))).round()  # new units sold

def pvm(d):                                                   # base period = the earlier one
    Q0, Q1 = d.q0.sum(), d.q1.sum()
    price = ((d.p1 - d.p0) * d.q0).sum()
    volume = (Q1 - Q0) * (d.p1 * d.q0).sum() / Q0
    mix = (d.p1 * (d.q1 - d.q0 * Q1 / Q0)).sum()
    return price, volume, mix

price, volume, mix = pvm(df)
total = (df.p1 * df.q1 - df.p0 * df.q0).sum()
print(f"price {price:.0f}, volume {volume:.0f}, mix {mix:.0f}, sum {price + volume + mix:.0f}, total change {total:.0f}")

swap = df.rename(columns={"p0": "p1", "p1": "p0", "q0": "q1", "q1": "q0"})   # base period = the later one
price2, volume2, mix2 = (-v for v in pvm(swap))
print(f"later base: price {price2:.0f}, volume {volume2:.0f}, mix {mix2:.0f}, sum {price2 + volume2 + mix2:.0f}")
`,
    packages: ['numpy', 'pandas'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Revenue is up 20%, yet our best-selling product is down. How?',
      whatTheyDid: 'A finance team splits the change by product. A small price rise explains part of it, more total units explain most, and a shift of units towards a dearer product adds the rest. The best-seller\'s fall is covered by the others.',
    },
    {
      kind: 'typical',
      question: 'Did the price rise pay off, or did we lose too many units?',
      whatTheyDid: 'A retailer raises one product\'s price 5%. The price effect is positive, but units fell, so the volume and mix effects are negative and larger. The bridge shows the rise cost revenue overall.',
    },
  ],
  repos: [
    { fullName: 'asonthalia/autoPVM', role: 'business-example', note: 'Small project that runs price-variance-mix analysis automatically on a dataset.' },
    { fullName: 'critias-ai/critias-pricing-plugin', role: 'business-example', note: 'Open-source pricing skills for AI agents that include price-volume-mix analysis.' },
  ],
  keyPaper: { title: 'A Quantifiable Approach To Price Volume Mix Analysis', authors: 'FTI Consulting', year: 2024, url: 'https://www.fticonsulting.com/insights/white-papers/quantifiable-approach-price-volume-mix-analysis' },
  sandbox: {
    prep: ['Put price and units for each product in each period side by side, one row per product per period.', 'Check every product appears in both periods and uses the same unit.', 'Decide the base period before you compute anything.'],
    kind: 'price-volume-mix', mode: 'real', headline: 'mixPct',
    params: [
      { key: 'priceA', label: 'Price change, product A (%)', min: -20, max: 20, step: 1, default: 5,
        meaning: 'How much product A\'s price per unit moved between the two periods, as a percentage.',
        fromData: 'Divide product A\'s later price by its earlier price, minus 1.' },
      { key: 'priceB', label: 'Price change, product B (%)', min: -20, max: 20, step: 1, default: 0,
        meaning: 'How much product B\'s price per unit moved between the two periods, as a percentage.',
        fromData: 'Divide product B\'s later price by its earlier price, minus 1.' },
      { key: 'volA', label: 'Units change, product A (%)', min: -30, max: 30, step: 1, default: 20,
        meaning: 'How much the units sold of product A moved, as a percentage. Product A is the cheap one (10 per unit in the sandbox).',
        fromData: 'Divide product A\'s later units sold by its earlier units sold, minus 1.' },
      { key: 'volB', label: 'Units change, product B (%)', min: -30, max: 30, step: 1, default: -10,
        meaning: 'How much the units sold of product B moved, as a percentage. Product B is the dear one (40 per unit in the sandbox).',
        fromData: 'Divide product B\'s later units sold by its earlier units sold, minus 1.' },
      { key: 'base', label: 'Base period (0 = earlier, 1 = later)', min: 0, max: 1, step: 1, default: 0,
        meaning: 'Which period the price, volume and mix rules treat as the starting point. It changes the split, not the total.',
        fromData: 'Choose the earlier period to explain change since last year, or the budget period to explain a miss against plan.' },
    ],
    labels: { mixPct: 'Mix effect (% of starting revenue)', totalPct: 'Total revenue change (% of starting revenue)', price: 'Price effect', volume: 'Volume effect', mix: 'Mix effect', total: 'Total revenue change' },
    compute: pvmRun,
  },
};
export default detail;
