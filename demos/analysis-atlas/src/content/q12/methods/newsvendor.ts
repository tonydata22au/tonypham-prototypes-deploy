import type { ChartData, MethodDetail, Outputs, Params, VerdictRule } from '../../types';
import { newsvendorBest, newsvendorProfit } from '../../../lib/stats/rb6e';
import { slider, tex } from '../sim';

/** Normal demand with the sliders' mean and spread; the best quantity is the demand quantile at cu / (cu + co). Exact expected profit, no random draws. Sliders keep salvage < cost < price. */
function newsRun(p: Params): Outputs {
  const { mean, spread, price, cost, salvage } = p, cu = price - cost, co = cost - salvage;
  const best = newsvendorBest(mean, spread, price, cost, salvage);
  const bestProfit = newsvendorProfit(best.q, mean, spread, price, cost, salvage), meanProfit = newsvendorProfit(mean, mean, spread, price, cost, salvage);
  const gain = bestProfit - meanProfit;
  const lo = Math.max(0, mean - 3 * spread), hi = mean + 3 * spread;
  const pts: [number, number][] = Array.from({ length: 41 }, (_, i) => { const q = lo + ((hi - lo) * i) / 40; return [q, newsvendorProfit(q, mean, spread, price, cost, salvage)]; });
  const chart: ChartData = { type: 'line', marker: best.q, series: [{ label: 'Expected profit by order quantity', points: pts }] };
  return { values: { ratio: best.ratio, cu, co, z: best.z, mean, spread, bestQty: best.q, safety: best.z * spread, bestProfit, meanProfit, gain, gainShare: bestProfit > 1e-9 ? (100 * gain) / bestProfit : 0 }, chart };
}

const rules: VerdictRule[] = [
  { when: 'as a rough guide, ordering the best quantity adds 5% or more to expected profit', metric: 'gainShare', op: 'gte', value: 5,
    means: 'Ordering the average is costly here. Order the quantity at the critical ratio, which sits well away from the mean.' },
  { when: 'as a rough guide, ordering the best quantity adds 1% to 5% to expected profit', metric: 'gainShare', op: 'between', value: [1, 5],
    means: 'The best quantity beats ordering the average by a modest amount. It is worth using if the order is large or repeated.' },
  { when: 'as a rough guide, ordering the best quantity adds less than 1% to expected profit', metric: 'gainShare', op: 'lt', value: 1,
    means: 'Ordering the average is almost as good. Costs of too much and too little are close, or demand is steady.' },
];

const detail: MethodDetail = {
  id: 'newsvendor',
  analogy: 'A newspaper seller must buy copies before she knows how many people will ask. Each unsold copy costs her the buying price minus the scrap value. Each missed sale costs her the profit. She buys until the chance of having enough copies matches the share set by those two costs.',
  formula: {
    latex: '\\sym{R}{R} = \\fixed{ratio}{\\dfrac{c_u}{c_u + c_o}},\\quad \\sym{cu}{c_u} = p - c,\\quad \\sym{co}{c_o} = c - s,\\quad \\sym{q}{q^*} = \\sym{mu}{\\mu} + \\sym{z}{z}\\,\\sym{sd}{\\sigma},\\quad z = \\Phi^{-1}(R)',
    symbols: {
      R: 'The critical ratio: the chance, from 0 to 1, that demand falls at or below the quantity you order. The best order covers this share of the possible demand',
      cu: 'The cost of one missed sale: price p minus unit cost c. It is the profit you lose',
      co: 'The cost of one unsold unit: unit cost c minus salvage value s. It is what you lose on leftovers',
      q: 'The best quantity to order',
      mu: 'The average demand in one period',
      z: 'How many spreads above (or below) the average to order. It is the normal curve point where a share R of demand lies below it',
      sd: 'The spread of demand: the typical size of the miss around the average',
    },
    substituted: (o) => `R = \\dfrac{${tex(o.values.cu, 1)}}{${tex(o.values.cu, 1)} + ${tex(o.values.co, 1)}} = ${tex(o.values.ratio, 3)},\\ q^* = ${tex(o.values.mean, 0)} + ${tex(o.values.z, 2)} \\times ${tex(o.values.spread, 0)} = ${tex(o.values.bestQty, 1)}`,
  },
  howToUse: {
    inputs: ['One number per row: the demand in one past period (one row = one period, for example one week)', 'As a rough guide, at least 30 past periods, so the average and spread are not mostly luck (this atlas\'s own working floor)', 'The selling price, the unit cost and the salvage value per unit, with salvage below cost below price'],
    steps: [
      'Take the average and the spread of demand from your past periods.',
      'Work out the cost of a missed sale (price minus cost) and the cost of an unsold unit (cost minus salvage), then divide the first by their sum to get the critical ratio.',
      'Find the point on the normal curve where that share of demand lies below it (z), and order the average plus z times the spread.',
      'Compare expected profit at that quantity with ordering the average, and track the real leftovers and stock-outs to check the demand numbers.',
    ],
  },
  keyMetrics: [
    { name: 'Critical ratio R', range: 'Between 0 and 1', meaning: 'The share of possible demand you plan to cover. High margins and cheap leftovers push it up; thin margins and costly leftovers push it down.' },
    { name: 'Safety stock (z times the spread)', range: 'Negative, zero or positive', meaning: 'How far the best order sits above the average. It is negative when leftovers cost more than a missed sale. A service-level target, such as covering 95% of demand, works the same way but picks R yourself instead of from costs.' },
    { name: 'Gain over ordering the average (%)', range: 'Zero or more', meaning: 'The extra expected profit from the best quantity, as a share of the best expected profit. It can exceed 100 when ordering the average loses money.' },
  ],
  benefits: [
    'Turns a forecast and its spread into one order quantity, with no simulation needed.',
    'Shows why the best order can sit below the average when leftovers cost a lot.',
    'Needs only price, cost, salvage, and the average and spread of demand.',
    'The same idea sets safety stock when you choose a service level.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Order the quantity where the chance of not selling out (demand at or below your order) equals the critical ratio. The chance of selling out is 1 minus the ratio. Order above the average when a missed sale costs more than an unsold unit, and below it when it costs less.',
    nextAction: 'Use the quantity as a starting order, then compare it with the leftovers and stock-outs you actually saw. If demand is far from a bell shape, simulate profit or use the quantile of your own history.',
  },
  fitsWhen: ['You order a fixed amount once, before you know how many will be asked for.', 'Leftovers lose value (perishable, seasonal or fashion goods) and a missed sale loses profit.', 'You can estimate the average and spread of demand from past periods.'],
  assumptions: [
    { text: 'Demand in one period follows a bell shape (a normal curve) with a known average and spread. A bell shape can dip below zero in theory; this page ignores that tail.' },
    { text: 'Each period is a single order: unsold units do not carry over, and a missed sale is lost, not delayed.' },
    { text: 'Price, cost and salvage are the same for every unit, with salvage below cost below price.' },
  ],
  alternatives: [
    { id: 'monte-carlo-simulation', pickWhen: 'When demand is far from a bell shape, or you want to test the order against many demand draws.' },
    { id: 'evpi', pickWhen: 'When you want the most a perfect demand forecast could add to profit.' },
    { id: 'linear-programming', pickWhen: 'When many products share one budget or one shelf and you must split a limit between them.' },
  ],
  fixedConstants: [
    {
      key: 'ratio',
      value: 'cu / (cu + co)',
      kind: 'math',
      promise: 'See why the best order depends on two costs, not on the average alone.',
      whatItIs: 'The best order covers a share of demand equal to the cost of a missed sale divided by the cost of a missed sale plus the cost of an unsold unit. The formula fixes this share, and it needs no tuning.',
      appliesWhen: ['Do you buy once before demand is known?', 'Are leftovers worth less than you paid?', 'Can you put a price on a missed sale and on an unsold unit?'],
      example: 'With price 12, cost 6 and salvage 2, a missed sale costs 6 and a leftover costs 4, so the ratio is 6 / 10 = 0.6. The best order covers 60% of the possible demand, which is a little above the average.',
      takeaway: 'Set the order from the two costs. When the costs match, order the average. Otherwise move away from the average, up or down.',
      sourceUrl: 'https://mghnasiri.github.io/MathematicalModeling/applications/newsvendor-problem.html',
    },
  ],
  cues: { tool: 'In Excel, =NORM.INV(ratio, average, spread) gives the best order for normal demand once you have worked out the ratio from price, cost and salvage.' },
  watchOutFor: [
    'Sales records hide the demand you missed: a sold-out day shows demand equal to stock. Use data that includes stock-outs where you can.',
    'It assumes a bell shape and one period at a time. Lumpy or skewed demand needs the quantile of your own history or a simulation.',
    'The average and spread come from your past periods, so a shaky estimate with few periods shifts the best order.',
    'Missed sales may cost more than lost profit (unhappy customers), and leftovers may cost more than the buying price (storage). Put the real figures in cu and co.',
  ],
  python: {
    snippet: `import numpy as np
from scipy.stats import norm

rng = np.random.default_rng(42)
history = rng.normal(100, 20, 52)            # 52 past weeks of demand
mu, sd = history.mean(), history.std(ddof=1)
price, cost, salvage = 12.0, 6.0, 2.0

cu, co = price - cost, cost - salvage        # missed sale, unsold unit
ratio = cu / (cu + co)
z = norm.ppf(ratio)
q_best = mu + z * sd                         # safety stock = z * sd

def profit(q):
    zz = (q - mu) / sd
    loss = norm.pdf(zz) - zz * (1 - norm.cdf(zz))   # standard normal loss function
    sold = mu - sd * loss
    return price * sold + salvage * (q - sold) - cost * q

print(f"critical ratio = {ratio:.2f}, z = {z:.2f}, best order = {q_best:.1f}")
print(f"expected profit: best order {profit(q_best):.1f}, order the mean {profit(mu):.1f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How many sandwiches should a cafe make each morning?',
      whatTheyDid: 'The cafe reads 40 past mornings of sales, finds the average and spread, and works out that a missed sale costs more than a leftover sandwich. It makes a few more than the average and checks the leftovers each week.',
    },
    {
      kind: 'typical',
      question: 'How many winter coats should a shop buy for the season?',
      whatTheyDid: 'A buyer takes last years\' demand per store, the buying price and the clearance price. Leftovers sell at a deep discount, so the ratio is below one half and the order sits below the forecast average.',
    },
  ],
  repos: [
    { fullName: 'LarrySnyder/stockpyl', role: 'implements', module: 'stockpyl.newsvendor' },
  ],
  sandbox: {
    prep: ['Put one past period per row with its demand.', 'Work out the average and the spread (standard deviation) of the demand column.', 'Write down price, unit cost and salvage value per unit.'],
    kind: 'newsvendor', mode: 'real', headline: 'bestQty',
    params: [
      slider('mean', 'Average demand per period', 80, 300, 10, 100, 'How many units people ask for in a typical period.', 'Take the average of your demand column.'),
      slider('spread', 'Spread of demand (typical miss)', 5, 40, 5, 20, 'How far demand typically lands from the average. More spread means more risk of running out or of leftovers.', 'Take the standard deviation of your demand column.'),
      slider('price', 'Selling price per unit', 8, 30, 1, 12, 'What you earn for each unit sold.', 'Take the usual selling price in your price column.'),
      slider('cost', 'Buying cost per unit', 3, 7, 0.5, 6, 'What you pay for each unit ordered.', 'Take the unit cost on your purchase invoices.'),
      slider('salvage', 'Salvage value per unsold unit', 0, 2, 0.5, 2, 'What you get back for each leftover unit, through clearance or scrap.', 'Take the average clearance price in your stock-clearing records.'),
    ],
    labels: { bestQty: 'Best order quantity', ratio: 'Critical ratio', cu: 'Cost of a missed sale', co: 'Cost of an unsold unit', z: 'z (spreads above the average)', mean: 'Average demand', spread: 'Spread of demand', safety: 'Safety stock (z × spread)', bestProfit: 'Expected profit at the best order', meanProfit: 'Expected profit ordering the average', gain: 'Extra expected profit', gainShare: 'Gain over ordering the average (%)' },
    compute: (p) => newsRun(p),
  },
};
export default detail;
