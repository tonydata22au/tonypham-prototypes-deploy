import { mean, median, sd } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, barsChart, column, pools, tex } from '../sim';

const detail: MethodDetail = {
  id: 'mean',
  analogy: 'Pour everyone\'s coffee from their own cups into one big jug, then pour it back out so every cup holds the same amount. That equal share is the mean: what each person would get if the total were shared out fairly.',
  formula: {
    latex: '\\sym{xbar}{\\bar{x}} = \\dfrac{1}{\\sym{n}{n}} \\sum_{i=1}^{n} \\sym{xi}{x_i}',
    symbols: {
      xbar: 'The mean: the equal share each value would get',
      n: 'How many values you have',
      xi: 'One value in your column (the first, the second, and so on)',
    },
    substituted: (o) => `\\bar{x} = \\dfrac{${tex(o.values.sum)}}{${tex(o.values.n, 0)}} = ${tex(o.values.mean)}`,
  },
  howToUse: {
    inputs: ['One column of numbers, such as order values, wait times or scores', 'No blanks: remove or fill missing values first', 'Ideally a fairly even spread with no giant values'],
    steps: [
      'Plot or sort the values first so you know whether a few giants are in there.',
      'Add all the values and divide by how many there are.',
      'Compare with the median. If the two are close, the mean is a fair summary.',
      'If they differ a lot, report the median too, or instead.',
    ],
  },
  keyMetrics: [
    { name: 'Mean', range: 'any number, in your data\'s units', meaning: 'The equal share: the total divided by the count.' },
    { name: 'Mean minus median', range: 'any number; near 0 is calm', meaning: 'How far a few extreme values drag the mean away from the middle value. Shown here in spreads.' },
    { name: 'Total and count', range: 'sum, and a whole number', meaning: 'The two numbers behind the mean. Useful because totals can be added across groups, but means cannot.' },
  ],
  benefits: [
    'Easy to explain: "the total shared equally".',
    'Uses every value, so it moves when anything in the data moves.',
    'The base of many other methods, such as the standard deviation, t-tests and regression.',
    'Can be updated as data arrives, without keeping all the old values.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the mean and median are close (within a fifth of the spread)', metric: 'pull', op: 'abs-lt', value: 0.2, means: 'the mean is a fair typical value: no strong pull from extreme values' },
      { when: 'the mean sits well away from the median', metric: 'pull', op: 'abs-gte', value: 0.2, means: 'a few extreme values are dragging the mean away from the middle: report the median as well' },
    ],
    answerTheQuestion: 'The mean answers "what is the equal share?". It answers "what is typical?" only when the values are fairly even.',
    nextAction: 'If the mean and median disagree, say so in your report and lead with the median. If you need the spread next, use the standard deviation, or the IQR when extremes are present.',
  },
  fitsWhen: [
    'You need one number you can explain as "the total shared equally".',
    'You want every value to count, so the result moves when any value moves.',
    'You plan to feed the result into other methods, such as t-tests or regression.',
  ],
  assumptions: [
    { text: 'The column holds true numbers, not labels or ranks, so adding them up makes sense.', check: 'interval-scale' },
    { text: 'No blank cells: remove or fill missing values first.', check: 'few-missing' },
    { text: 'No giant values: a few huge rows drag the mean away from where most rows sit.', check: 'no-extreme-outliers' },
    { text: 'Average group rates with weights by group size, not as a plain mean of means.' },
  ],
  alternatives: [
    { id: 'median', pickWhen: 'When a few giant values would drag the average away from a typical row.' },
    { id: 'mode', pickWhen: 'When the column holds labels such as plan names, where adding up makes no sense.' },
  ],
  cues: { sql: 'SELECT AVG(order_value) FROM orders;', tool: '=AVERAGE(A2:A500) in a spreadsheet.' },
  watchOutFor: [
    'A few huge values can drag the mean far from where most of the data sits. Five people in a bar and one billionaire walks in: the mean wealth is not typical of anyone.',
    'Do not average averages of groups of different sizes. Add up the totals and counts instead.',
    'A mean of rates, such as conversion rates, needs weights by group size.',
    'It can give a number nobody actually has, such as 2.4 children per family. That is fine, but say what it means.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
x = rng.normal(50, 8, 30)       # 30 order values around 50
x[:2] = [120, 135]              # two giant orders
print(f"mean   = {np.mean(x):.2f}")
print(f"median = {np.median(x):.2f}")  # compare: the giants pull the mean up
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'What does a typical customer spend per visit?',
      whatTheyDid: 'A cafe adds up a week of till receipts and divides by the number of visits to get the average spend. It then checks it against the median spend to make sure a few catering orders are not inflating it.',
    },
  ],
  repos: [
    { fullName: 'numpy/numpy', role: 'implements', module: 'numpy.mean' },
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.DataFrame.mean' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Check that every value is a number, not text such as "$12".', 'Look at the largest and smallest values and fix obvious typing errors.'],
    kind: 'mean', mode: 'real', headline: 'mean', params: COLUMN_SLIDERS,
    labels: { mean: 'Mean', median: 'Median', sd: 'Spread (SD)', pull: 'Mean minus median, in spreads' },
    compute: (p, rng) => {
      const { values } = column(pools(rng, 1)[0], p), m = mean(values), md = median(values), s = sd(values);
      return {
        values: { mean: m, median: md, sd: s, sum: values.reduce((t, v) => t + v, 0), n: values.length, pull: s > 1e-12 ? (m - md) / s : NaN },
        chart: barsChart([['Mean', m], ['Median', md]]),
      };
    },
  },
};
export default detail;
