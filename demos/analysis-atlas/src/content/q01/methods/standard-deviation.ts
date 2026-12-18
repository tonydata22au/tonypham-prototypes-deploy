import { mean, sd } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, column, groupsChart, pools, stretchRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'standard-deviation',
  analogy: 'Two baristas both pour 250 ml on average. One is always within a few millilitres; the other swings from 200 to 300. The standard deviation is the typical swing around the average, and it is what tells those two baristas apart.',
  formula: {
    latex: '\\sym{s}{s} = \\sqrt{\\dfrac{\\sum_{i=1}^{n} \\left(\\sym{xi}{x_i} - \\sym{xbar}{\\bar{x}}\\right)^2}{\\sym{nm1}{n-1}}}',
    symbols: {
      s: 'The standard deviation: the typical distance of a value from the average',
      xi: 'One value in your column',
      xbar: 'The average of your column',
      nm1: 'The number of values minus one (this corrects for estimating the average from the same data)',
    },
    substituted: (o) => `s = ${tex(o.values.sd)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'Best when the values are fairly even and bell-shaped', 'At least about 10 values for a steady figure'],
    steps: [
      'Find the average, then each value\'s distance from it.',
      'Square the distances, average them (dividing by one less than the count) and take the square root.',
      'Read it as "a typical value is about this far from the average". For bell-shaped data, about two thirds of values lie within one SD of the average.',
      'Check for huge values first: one of them can double the figure.',
    ],
  },
  keyMetrics: [
    { name: 'Standard deviation', range: '0 or more, in your data\'s units', meaning: 'The typical distance from the average. 0 means every value is identical.' },
    { name: 'Share within one SD of the average', range: '0 to 100%', meaning: 'About 68% for bell-shaped data. Far from that means the shape is not a bell.' },
    { name: 'Inflation by huge values', range: '1 or more', meaning: 'The SD of all values divided by the SD without the huge ones. Near 1 is calm.' },
  ],
  benefits: [
    'Gives spread in the same units as the data, so it is easy to read.',
    'Lets you compare how consistent two groups are, such as two suppliers.',
    'The base of z-scores, t-tests, confidence intervals and control charts.',
    'Pairs naturally with the mean to describe a bell-shaped column in two numbers.',
  ],
  interpretingResults: {
    rules: stretchRules(
      'inflate',
      'the spread is steady: the SD describes the typical distance from the average well',
      'a few huge values are inflating the spread: check them, or use the IQR or MAD instead',
    ),
    answerTheQuestion: 'The SD answers "how spread out are the numbers?". Bigger means less consistent.',
    nextAction: 'Compare the SD of two groups, or divide it by the mean to compare things on different scales. If extremes are inflating it, switch to the IQR or MAD.',
  },
  fitsWhen: [
    'You want spread in the same units as the data.',
    'You need to compare how consistent two groups are, such as two suppliers.',
    'You plan to build z-scores, t-tests or control charts on top.',
  ],
  assumptions: [
    { text: 'The values are roughly bell-shaped. The "about 68% within one SD" rule only holds then.', check: 'roughly-normal' },
    { text: 'No giant values: one huge value can dominate the result.', check: 'no-extreme-outliers' },
    { text: 'The column holds true numbers, so averages and distances make sense.', check: 'interval-scale' },
    { text: 'Use the sample version (divide by n − 1) for a sample and the population version only when you have every item.' },
  ],
  alternatives: [
    { id: 'mad', pickWhen: 'When giant values would inflate the spread and you need a figure they cannot move.' },
    { id: 'iqr', pickWhen: 'When the data is skewed and you want the spread of the middle half.' },
  ],
  cues: { sql: 'SELECT STDDEV_SAMP(order_value) FROM orders;', tool: '=STDEV.S(A2:A500) in a spreadsheet.' },
  watchOutFor: [
    'It squares distances, so a single huge value can dominate it.',
    'The "about 68% within one SD" rule only holds for bell shapes.',
    'Pick the sample version (divide by n − 1) when you have a sample, and the population version (divide by n) only when you have every item.',
    'SD values from columns in different units cannot be compared. Divide by the mean first for a relative spread.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
x = rng.normal(50, 8, 30)       # 30 values; the true spread is 8
print(f"sample SD     = {np.std(x, ddof=1):.2f}")   # divide by n - 1
print(f"population SD = {np.std(x, ddof=0):.2f}")   # divide by n
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Motorola', year: 1986,
      question: 'How can a manufacturer drive its defect rate down towards zero?',
      whatTheyDid: 'Engineer Bill Smith introduced Six Sigma at Motorola in 1986. It measures how many standard deviations fit between a process\'s average and the nearest limit of what is acceptable: six of them is the 3.4-defects-per-million target, so the work is to shrink the spread.',
      sourceTitle: 'The History of Six Sigma: From Motorola to Global Adoption',
      sourceUrl: 'https://www.sixsigmaonline.org/six-sigma-history/',
    },
  ],
  repos: [
    { fullName: 'numpy/numpy', role: 'implements', module: 'numpy.std' },
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.DataFrame.std' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Check the largest and smallest values for typing errors.', 'Decide whether your rows are a sample or the full population.'],
    kind: 'standard-deviation', mode: 'real', headline: 'sd', params: COLUMN_SLIDERS,
    labels: { sd: 'Standard deviation', mean: 'Mean', sdClean: 'SD without the huge values', inflate: 'Inflation by huge values' },
    compute: (p, rng) => {
      const { values, clean } = column(pools(rng, 1)[0], p), s = sd(values), c = sd(clean);
      return {
        values: { sd: s, mean: mean(values), sdClean: c, inflate: c > 1e-12 ? s / c : NaN },
        chart: groupsChart([[`Your ${values.length} values`, values]]),
      };
    },
  },
};
export default detail;
