import { croston, crostonPath } from '../../../lib/stats/rb5b';
import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { tex } from '../sim';

const POOL = 2000, WARM = 50;
const f2 = (v: number) => v.toFixed(2);
const pctS = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;

const detail: MethodDetail = {
  id: 'croston',
  analogy: 'A hardware shop sells one special bolt. Most days nobody buys it, then someone takes six. The owner keeps two notes: "a sale is about this big" and "a sale comes about every this many days". Dividing one by the other gives the sales to plan for each day.',
  formula: {
    latex: '\\hat{y} = \\dfrac{\\sym{z}{\\hat{z}}}{\\sym{p}{\\hat{p}}}, \\qquad \\hat{y}_{\\text{SBA}} = \\left(\\fixed{sba}{1 - \\alpha/2}\\right)\\dfrac{\\hat{z}}{\\hat{p}}, \\qquad \\text{smoothing weight } \\sym{a}{\\alpha}',
    symbols: {
      z: 'The smoothed size of a sale, updated only in periods that had a sale. It is a weighted average that trusts recent sales more',
      p: 'The smoothed number of periods between sales, updated at the same moments',
      a: 'The smoothing weight from 0 to 1. A higher value follows the latest sale quickly, a lower one changes slowly. It sets the SBA factor too',
    },
    substituted: (o) => `\\hat{y} = ${tex(o.values.size, 2)} / ${tex(o.values.interval, 2)} = ${tex(o.values.classic, 2)}, \\quad \\hat{y}_{\\text{SBA}} = ${tex(o.values.factor, 3)} \\times ${tex(o.values.classic, 2)} = ${tex(o.values.sba, 2)}`,
  },
  howToUse: {
    inputs: ['One number per period (day or week) in time order, with zeros kept in', 'A smoothing weight between 0 and 1 (the page lets you try several)'],
    steps: [
      'List the periods that had a sale. Note each sale size and how many periods passed since the last sale.',
      'Smooth the sale sizes and the gaps separately. Each new sale pulls the notes a little toward itself.',
      'Divide the smoothed size by the smoothed gap. This is the forecast for every future period.',
      'For the SBA variant, multiply that forecast by one minus half the smoothing weight to trim the upward bias.',
    ],
  },
  keyMetrics: [
    { name: 'Forecast per period', range: '0 or more, in your own units', meaning: 'The average units to expect in any one period. It is flat, because the method does not know which day a sale lands on.' },
    { name: 'Share of zero periods', range: '0% to 100%', meaning: 'How often nothing sells. The higher it is, the more this method helps compared with a plain average.' },
    { name: 'Bias against the true average', range: 'a percentage, plus or minus', meaning: 'How far the average forecast sits above (plus) or below (minus) what really sells. Classic Croston tends to sit above.' },
  ],
  benefits: [
    'Built for items that sell rarely, where a plain moving average swings between zero and a spike.',
    'Needs only the sale history: no season, no extra columns.',
    'Cheap to run on thousands of slow-moving items at once.',
    'The SBA variant trims the known upward bias with one extra multiplication.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rule of thumb, the classic forecast sits within 3% of the true average', metric: 'classicBias', op: 'abs-lt', value: 3, means: 'the classic forecast is close to the true average, so the SBA trim matters little here' },
      { when: 'as a rule of thumb, the classic forecast sits 3% or more above the true average', metric: 'classicBias', op: 'gte', value: 3, means: 'the classic forecast runs high, so it would lead you to stock more than you sell. Try the SBA variant' },
      { when: 'as a rule of thumb, the classic forecast sits 3% or more below the true average', metric: 'classicBias', op: 'lt', value: -3, means: 'the classic forecast runs low in this run. One simulated run can mislead, so test it on your own history before you trust it' },
    ],
    answerTheQuestion: 'The forecast is the average units to expect per period for a slow-moving item. Use it to set stock, and read it as a long-run average, not a prediction for any one day.',
    nextAction: 'Compare classic Croston and the SBA variant on the last few months you set aside. Keep the one with the smaller average miss, and refresh the forecast after each new sale.',
  },
  watchOutFor: [
    'The forecast is one flat number. It cannot say when the next sale lands, so do not read it as a daily plan.',
    'Classic Croston tends to forecast too high. The SBA factor trims that, but it is a correction on average, not exact for every item.',
    'Statsforecast sets its SBA factor to a fixed 0.95, not 1 minus half the weight. Check which one your tool uses.',
    'A trend or a season in the sales is ignored. If sales are rarely zero, a smoothing method such as Holt-Winters fits better.',
  ],
  fitsWhen: [
    'The item is slow-moving and many periods show zero sales.',
    'You forecast many items and need a quick, steady method for each.',
    'Sales do not show a strong trend or season.',
  ],
  assumptions: [
    { text: 'You have at least 24 periods in the file, one row per period (day or week), with zeros kept in.', check: 'min-rows' },
    { text: 'Sale sizes and gaps stay about the same over time. If the item is being phased out or launched, the forecast lags.' },
    { text: 'No period is missing. Fill a period with no sale with a zero, never leave it blank.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'holt-winters', pickWhen: 'When the item sells in most periods and has a trend or a season.' },
    { id: 'moving-average', pickWhen: 'When you want the simplest baseline to compare against.' },
    { id: 'prophet', pickWhen: 'When sales are frequent and tied to holidays or events.' },
  ],
  fixedConstants: [
    {
      key: 'sba',
      value: '1 − α/2',
      kind: 'math',
      promise: 'Explain what the factor in front of the SBA forecast is and why it depends on the smoothing weight.',
      whatItIs: 'Dividing by a smoothed gap tends to push the forecast up. The Syntetos-Boylan approximation (SBA) multiplies the classic forecast by 1 minus half the smoothing weight to pull it back. The factor follows from the formula, not from a choice.',
      appliesWhen: ['Do many periods show no sale?', 'Do you smooth the gap between sales with a weight α?', 'Do you want to cut the upward bias of classic Croston?'],
      example: 'With α = 0.2 the factor is 1 − 0.1 = 0.9, so a classic forecast of 2.0 units per period becomes 1.8.',
      takeaway: 'A bigger smoothing weight trims more. Some tools, such as statsforecast, use a fixed 0.95 instead, so check before you compare numbers.',
      sourceUrl: 'https://eprints.lancs.ac.uk/id/eprint/73094',
    },
  ],
  cues: { tool: 'Python: statsforecast.models.CrostonClassic and CrostonSBA (SBA there uses a fixed 0.95). R: forecast::croston. Excel has no built-in version.' },
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n, alpha = 600, 0.2
sold = rng.random(n) > 0.7                       # 70% of days have no sale
y = np.where(sold, np.maximum(1, np.round(rng.normal(8, 2.5, n))), 0.0)

z, p, last, path = None, None, None, []
for i, v in enumerate(y):
    if v > 0:
        if z is None:
            z, p = v, i + 1.0                    # start at the first sale
        else:
            z = alpha * v + (1 - alpha) * z      # smooth the size of a sale
            p = alpha * (i - last) + (1 - alpha) * p   # smooth the gap between sales
        last = i
    path.append(0.0 if z is None else z / p)

classic = np.array(path)
sba = (1 - alpha / 2) * classic                  # the SBA variant
true_mean = y[50:].mean()                        # average demand per day
print(f"zero days {np.mean(y == 0):.0%}, true average demand {true_mean:.2f} per day")
print(f"classic Croston forecast now {classic[-1]:.2f}, SBA {sba[-1]:.2f}")
print(f"average bias: classic {classic[50:].mean() / true_mean - 1:+.1%}, SBA {sba[50:].mean() / true_mean - 1:+.1%}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A spare-parts store stocks 3,000 items and most sell a few times a year. How many of each should it hold?',
      whatTheyDid: 'They ran Croston on each item\'s weekly sales, zeros included. The flat forecast per week fed the reorder level. They compared it with the SBA variant on the last 13 weeks and kept the better one.',
    },
    {
      kind: 'typical',
      question: 'A fashion shop sells a niche size once every few weeks. How much should it order each month?',
      whatTheyDid: 'They smoothed the units per sale and the weeks between sales, then divided. The result was a steady weekly number, much calmer than a 4-week average that jumped with every sale.',
    },
  ],
  repos: [
    { fullName: 'Nixtla/statsforecast', role: 'implements', module: 'statsforecast.models.CrostonClassic and CrostonSBA', note: 'Its CrostonSBA multiplies by a fixed 0.95, not 1 - alpha/2' },
  ],
  keyPaper: { title: 'Comments on the attribution of an intermittent demand estimator', authors: 'Aris A. Syntetos and John Boylan', year: 2006, url: 'https://eprints.lancs.ac.uk/id/eprint/73094' },
  sandbox: {
    kind: 'croston', mode: 'real', headline: 'classicBias',
    prep: ['Put one row per period (day or week) in time order. Keep zero-sale periods as zeros.', 'Count the share of zero periods and the average units per sale.', 'Set aside the last few periods to test the forecast on.'],
    params: [
      { key: 'n', label: 'Periods of history', min: 24, max: 200, step: 4, default: 52, meaning: 'How many periods the forecast learns from.', fromData: 'The number of rows in your file, one per day or week.' },
      { key: 'zeros', label: 'Share of periods with no sale', min: 0.3, max: 0.9, step: 0.05, default: 0.7, meaning: 'How often a period ends with zero units sold.', fromData: 'Count the rows where the sales column is 0, then divide by the number of rows.' },
      { key: 'size', label: 'Average units per sale', min: 2, max: 20, step: 1, default: 8, meaning: 'The typical number of units when a sale does happen.', fromData: 'Average the sales column over the rows that are not zero.' },
      { key: 'spread', label: 'How much sale sizes vary', min: 0, max: 0.6, step: 0.05, default: 0.3, meaning: 'How far one sale size strays from the typical size, as a share of it. 0.3 means about 30% either way.', fromData: 'Divide the spread of the non-zero sales rows by their average.' },
      { key: 'alpha', label: 'Smoothing weight', min: 0.05, max: 0.5, step: 0.05, default: 0.2, meaning: 'How strongly each new sale pulls the forecast. Higher follows recent sales, lower changes slowly.', fromData: 'Try a few values on the last periods of your file and keep the one with the smallest average miss.' },
    ],
    labels: {
      classicBias: 'Classic Croston: average forecast vs true average demand (%)', sbaBias: 'SBA: average forecast vs true average demand (%)',
      classic: 'Classic forecast per period', sba: 'SBA forecast per period', factor: 'SBA factor (1 − α/2)', size: 'Smoothed sale size', interval: 'Smoothed periods between sales',
      zeroSeen: 'Zero periods in your history (%)', demands: 'Sales in your history', trueMean: 'True average demand per period',
    },
    compute: (p, rng) => {
      const u = Array.from({ length: POOL }, () => rng.next()), g = Array.from({ length: POOL }, () => rng.normal());
      const y = u.map((v, i) => (v > p.zeros ? Math.max(1, Math.round(p.size * (1 + p.spread * g[i]))) : 0));
      const n = Math.round(p.n), seen = y.slice(0, n), c = croston(seen, p.alpha), path = crostonPath(y, p.alpha);
      const avg = (a: number[]) => a.slice(WARM).reduce((s, v) => s + v, 0) / (a.length - WARM);
      const trueMean = avg(y), classicBias = 100 * (avg(path.classic) / trueMean - 1), sbaBias = 100 * (avg(path.sba) / trueMean - 1);
      return {
        values: { classicBias, sbaBias, classic: c.classic, sba: c.sba, factor: c.factor, size: c.size, interval: c.interval, zeroSeen: 100 * (1 - c.demands / n), demands: c.demands, trueMean },
        chart: tableChart(['Method', 'Forecast per period', 'Average bias over a long run'], [
          ['Classic Croston', f2(c.classic), pctS(classicBias)],
          ['SBA', f2(c.sba), pctS(sbaBias)],
        ]),
      };
    },
  },
};
export default detail;
