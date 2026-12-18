import { kurtosis, mean, sd } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { histBars, pools, shaped, shapeSliders, tex } from '../sim';

const detail: MethodDetail = {
  id: 'kurtosis',
  analogy: 'Two roads have the same average speed. On one, every car drives close to the limit. On the other, most do, but now and then a car crawls or races past. Kurtosis measures the second kind of road: how often the data produces wild extremes compared with a bell curve.',
  formula: {
    latex: '\\sym{g2}{g_2} = \\dfrac{\\tfrac{1}{\\sym{n}{n}} \\sum_{i=1}^{n} (\\sym{xi}{x_i} - \\sym{mu}{\\bar{x}})^4}{\\left( \\tfrac{1}{n} \\sum_{i=1}^{n} (x_i - \\bar{x})^2 \\right)^{2}} - 3',
    symbols: {
      g2: 'The excess kurtosis. 0 matches a bell curve, positive means heavier tails (more extremes), negative means lighter tails',
      n: 'How many values you have',
      xi: 'One value in your column',
      mu: 'The mean of your column',
    },
    substituted: (o) => `g_2 = ${tex(o.values.excess)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'At least 100 values, because the fourth power is very noisy', 'Used to judge how often extremes appear'],
    steps: [
      'Find the mean and the spread of the column.',
      'Raise each value\'s distance from the mean to the fourth power, so only the far-out values matter.',
      'Divide by the spread to the fourth power and subtract 3, so a bell curve scores 0.',
      'Read a positive number as "extremes are more common than a bell curve predicts".',
    ],
  },
  keyMetrics: [
    { name: 'Excess kurtosis', range: 'at least −2; 0 for a bell curve', meaning: 'Positive: heavy tails and extra outliers. Negative: light tails, with few extremes.' },
    { name: 'Bias-corrected excess kurtosis', range: 'close to the plain one', meaning: 'A small-sample adjustment. It matters below about 100 values.' },
    { name: 'SD', range: '0 or more', meaning: 'Kurtosis tells you how often extremes occur; the SD tells you how big a typical step is.' },
  ],
  benefits: [
    'Measures tail risk that the mean and SD cannot show.',
    'Warns you before a method that assumes a bell curve underestimates how often extremes occur.',
    'One number, available in every statistics tool.',
  ],
  interpretingResults: {
    rules: [
      { when: 'excess kurtosis is above 1', metric: 'excess', op: 'gt', value: 1, means: 'heavy tails: extreme values are more likely than a bell curve predicts, so plan for outliers' },
      { when: 'excess kurtosis is below −1', metric: 'excess', op: 'lt', value: -1, means: 'light tails: fewer extremes than a bell curve, with values packed in a narrow band' },
      { when: 'excess kurtosis is between −1 and 1', metric: 'excess', op: 'between', value: [-1, 1], means: 'tails close to a bell curve\'s: extremes occur about as often as expected' },
    ],
    answerTheQuestion: 'Kurtosis answers "how often does this data throw up extreme values?".',
    nextAction: 'If the tails are heavy, use robust summaries (median, MAD), check the extremes one by one, and avoid methods that assume a bell curve.',
  },
  fitsWhen: [
    'You need to know whether extremes happen more often than a bell curve predicts.',
    'You want a view of tail risk that the mean and SD cannot show.',
    'You are about to use a method that assumes a bell curve.',
  ],
  assumptions: [
    { text: 'Check for data-entry errors first: one wrong value can change the number a lot.', check: 'no-extreme-outliers' },
    { text: 'Tools differ: "excess" kurtosis subtracts 3, while the plain version scores a bell curve at 3.' },
    { text: 'Use at least 100 values if you can. With 30 values the number is very rough.' },
  ],
  alternatives: [
    { id: 'skewness', pickWhen: 'When you want to know which way the data leans, not how heavy the tails are.' },
    { id: 'q-q-plot', pickWhen: 'When you want to see where the tails depart from a bell curve.' },
  ],
  cues: { tool: '=KURT(A2:A500) in a spreadsheet. It reports excess kurtosis.' },
  watchOutFor: [
    'It is dominated by a few extreme values, so one data-entry error can change it a lot.',
    '"Excess" kurtosis subtracts 3. Some tools report the plain version, where a bell curve scores 3.',
    'It is not about "peakedness", despite the old textbook description. It is about tail weight.',
    'It needs many values to be stable: 30 values give a very rough number.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
bell = rng.normal(0, 1, 500)
heavy = rng.standard_t(3, 500)                     # a heavy-tailed shape
for name, x in [("bell", bell), ("heavy", heavy)]:
    print(f"{name:6s} excess kurtosis = {stats.kurtosis(x):.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do daily returns on this fund have more extreme days than a bell curve predicts?',
      whatTheyDid: 'A risk analyst computes the excess kurtosis of daily returns. A clearly positive value means big gains and losses occur more often than a bell-curve risk model assumes, so the model\'s loss limits are set wider.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.kurtosis' },
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.Series.kurt' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Fix obvious data-entry errors in the extreme values.', 'Collect 100 or more values if you can.'],
    kind: 'kurtosis', mode: 'real', headline: 'excess', params: shapeSliders(10, 200, 100),
    labels: { excess: 'Excess kurtosis', excessAdj: 'Excess kurtosis (bias-corrected)', mean: 'Mean', sd: 'SD' },
    compute: (p, rng) => {
      const v = shaped(pools(rng, 1)[0], p);
      return {
        values: { excess: kurtosis(v), excessAdj: kurtosis(v, false), mean: mean(v), sd: sd(v) },
        chart: histBars(v),
      };
    },
  },
};
export default detail;
