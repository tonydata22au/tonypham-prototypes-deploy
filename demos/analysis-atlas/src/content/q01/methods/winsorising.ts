import { mean, median } from '../../../lib/stats/summary';
import { trimMean, winsorise } from '../../../lib/stats/prep';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, barsChart, column, pools, tex } from '../sim';

const pick = (...keys: string[]) => COLUMN_SLIDERS.filter((s) => keys.includes(s.key));

const detail: MethodDetail = {
  id: 'winsorising',
  analogy: 'A race has one runner who takes a taxi and finishes first by an hour. If you average the finish times, that runner ruins the average. Winsorising keeps the runner in the race but moves them to the time of the next fastest person. The trimmed mean instead leaves the taxi runner out.',
  formula: {
    latex: '\\sym{xw}{x_i^{w}} = \\min\\left(\\max\\left(\\sym{xi}{x_i},\\ \\sym{lo}{q_{\\text{low}}}\\right),\\ \\sym{hi}{q_{\\text{high}}}\\right)',
    symbols: {
      xw: 'The value after capping: it never goes below the low cut-off or above the high one',
      xi: 'One value in your column',
      lo: 'The low cut-off: the value at the percentile you chose for the bottom end',
      hi: 'The high cut-off: the value at the percentile you chose for the top end',
    },
    substituted: (o) => `\\text{mean} = ${tex(o.values.plain)} \\rightarrow ${tex(o.values.winsor)}\\ \\text{(capped)},\\ ${tex(o.values.trimmed)}\\ \\text{(trimmed)}`,
  },
  howToUse: {
    inputs: ['One column of numbers, such as order values or revenue per user', 'A few extreme values that you want to limit, not delete', 'At least about 20 values'],
    steps: [
      'Choose how much to cut at each end, such as the top 1% or the top and bottom 5%.',
      'Find the values at those percentiles. These are your cut-offs.',
      'Replace every value beyond a cut-off with the cut-off itself (winsorising), or drop those values (trimmed mean).',
      'Take the average of the result and compare it with the plain average.',
    ],
  },
  keyMetrics: [
    { name: 'Winsorised mean', range: 'Between the cut-offs', meaning: 'The average after extreme values are pulled in to the cut-offs. It keeps every row.' },
    { name: 'Trimmed mean', range: 'Between the cut-offs', meaning: 'The average after the extreme values at each end are dropped.' },
    { name: 'Pull of the extremes', range: '0 or more, in spreads', meaning: 'How far the plain mean sits from the winsorised mean, in units of the natural spread.' },
  ],
  benefits: [
    'Stops a few giant orders from dominating an average or a test.',
    'Keeps the row count, so group sizes stay the same.',
    'Makes revenue metrics less noisy, so experiments can reach a clear answer sooner.',
    'Takes one setting, the share to cut, and nothing else.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rule of thumb, the extremes pull the plain mean away by a quarter of a spread or more, in either direction', metric: 'pull', op: 'abs-gte', value: 0.25, means: 'a few extreme values are driving the average: report the winsorised or trimmed mean next to it' },
      { when: 'as a rule of thumb, the extremes pull the plain mean by less than a quarter of a spread', metric: 'pull', op: 'abs-lt', value: 0.25, means: 'the extremes barely move the average: the plain mean is fine' },
    ],
    answerTheQuestion: 'Winsorising answers "what is the typical value if I limit how much a few extreme rows can count?"',
    nextAction: 'Choose the cut-off before you look at the result, write it down, and report both the plain and the winsorised average.',
  },
  fitsWhen: [
    'A few huge values, such as bulk orders, swing the average of a revenue metric.',
    'You want to keep every row and limit how much extremes count, not delete them.',
    'You are comparing groups in an A/B test and the metric has a long tail.',
  ],
  assumptions: [
    { text: 'The cut-off share is your choice. Decide it before you see the result, and keep it the same for every group you compare.' },
    { text: 'The extreme values are noise or a nuisance. If they are your best customers, capping hides real effects.' },
    { text: 'Use at least about 20 values, so each end holds more than one row.', check: 'min-rows' },
  ],
  alternatives: [
    { id: 'tukey-fences', pickWhen: 'When you want to find the odd values first and decide row by row, rather than cap a fixed share.' },
    { id: 'median', pickWhen: 'When you want one typical value that ignores every extreme, and you do not need a mean.' },
  ],
  cues: {
    tool: 'In Python, scipy.stats.mstats.winsorize(x, limits=(0, 0.01)) caps the top 1%, and scipy.stats.trim_mean(x, 0.01) trims 1% from each end. In a spreadsheet, use PERCENTILE.INC to find the cut-off and MIN to cap each value.',
    sql: 'SELECT AVG(LEAST(revenue, cap)) AS winsorised_mean FROM orders CROSS JOIN (SELECT PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY revenue) AS cap FROM orders) c;',
  },
  fixedConstants: [],
  watchOutFor: [
    'Capping changes what you measure. The average now ignores how much extra your biggest buyers add.',
    'If a treatment mainly helps your biggest buyers, a cap hides that effect.',
    'Pick the cut-off before you look at the test result. Trying several and keeping the best one is cherry-picking.',
    'Winsorising and trimming give different answers on the same data. Say which one you used.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats
from scipy.stats import mstats

rng = np.random.default_rng(42)
orders = rng.lognormal(mean=3.5, sigma=0.6, size=200)  # typical order values
orders[:3] = [2500, 3200, 4100]                        # three giant orders
wins = mstats.winsorize(orders, limits=(0, 0.02))      # cap the top 2%
print(f"plain mean   = {orders.mean():.1f}")
print(f"winsorised   = {np.asarray(wins).mean():.1f}")
print(f"trimmed mean = {stats.trim_mean(orders, 0.02):.1f} (drops 2% each end)")
print(f"median       = {np.median(orders):.1f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Should an experiment cap the biggest customers in a revenue metric?',
      whatTheyDid: 'A team runs an A/B test on revenue per visitor, where a few huge buyers swing the average. It caps values above a high percentile, such as the top 1%, then compares the noise and the gap with and without the cap. It keeps the cap only if the huge buyers are not the point of the test.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.mstats.winsorize' },
    { fullName: 'growthbook/growthbook', role: 'business-example' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Check that every value is a number, not text.', 'Decide the cut-off share before you look at the averages.'],
    kind: 'winsorising', mode: 'real', headline: 'winsor',
    params: [
      ...pick('n', 'spread', 'outliers', 'outlierSize'),
      { key: 'cut', label: 'Share cut at each end (%)', min: 0, max: 25, step: 1, default: 10,
        meaning: 'The share of rows capped or dropped at the bottom and at the top.', fromData: 'Count the rows you would call extreme and divide by the row count. A common cap is the top 1%. Check how much the average moves.' },
    ],
    labels: { plain: 'Plain mean', winsor: 'Winsorised mean', trimmed: 'Trimmed mean', median: 'Median', pull: 'Pull of the extremes (in spreads)' },
    compute: (p, rng) => {
      const { values } = column(pools(rng, 1)[0], { ...p, center: 50 }), c = p.cut / 100;
      const plain = mean(values), winsor = mean(winsorise(values, c, c)), trimmed = trimMean(values, c);
      return {
        values: { plain, winsor, trimmed, median: median(values), pull: (plain - winsor) / p.spread },
        chart: barsChart([['Plain mean', plain], ['Trimmed mean', trimmed], ['Winsorised mean', winsor], ['Median', median(values)]]),
      };
    },
  },
};
export default detail;
