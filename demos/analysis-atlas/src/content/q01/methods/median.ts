import { mean, median, sd } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, barsChart, column, pools, tex } from '../sim';

const detail: MethodDetail = {
  id: 'median',
  analogy: 'Line everyone up by height and look at whoever stands in the middle. It does not matter whether the tallest person is 190 cm or a giraffe: the person in the middle stays the same. That is the median.',
  formula: {
    latex: '\\sym{med}{\\text{median}} = \\begin{cases} \\sym{x}{x_{((n+1)/2)}} & n \\text{ odd} \\\\[2pt] \\tfrac{1}{2}\\left(x_{(n/2)} + x_{(n/2+1)}\\right) & n \\text{ even} \\end{cases}',
    symbols: {
      med: 'The median: the middle value once the column is sorted',
      x: 'The value at a given place in the sorted list, counting from the smallest',
    },
    substituted: (o) => `\\text{median} = ${tex(o.values.median)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'Works with giants, skewed shapes and values on a rank scale', 'No blanks'],
    steps: [
      'Sort the values from smallest to largest.',
      'With an odd count, take the middle one. With an even count, average the two middle ones.',
      'Put it next to the mean. A big gap between them says the data is lopsided or has extremes.',
    ],
  },
  keyMetrics: [
    { name: 'Median', range: 'any number, in your data\'s units', meaning: 'Half the values are below it and half above.' },
    { name: 'Mean minus median', range: 'any number; near 0 is calm', meaning: 'A quick check for lopsidedness. Shown here in spreads.' },
    { name: 'Share of values changed by one giant', range: 'about 0 for the median', meaning: 'Adding one huge value moves the median by one place at most, so it barely changes.' },
  ],
  benefits: [
    'Not pulled around by a few giant or tiny values.',
    'The right "typical" for money, waiting times and anything with a long tail.',
    'Works on ranked data, such as satisfaction scores from 1 to 5.',
    'Easy to explain: half are above, half are below.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the mean sits well away from the median', metric: 'pull', op: 'abs-gte', value: 0.2, means: 'a few extreme values are dragging the average, so the median is the safer typical value' },
      { when: 'the mean and median are close', metric: 'pull', op: 'abs-lt', value: 0.2, means: 'mean and median agree: the data is fairly even and either is a good typical value' },
    ],
    answerTheQuestion: 'The median answers "what does the middle item look like?". Half of your items are above it and half below.',
    nextAction: 'Report the median with the IQR (the width of the middle half) so the reader sees the typical value and its spread. Keep the mean alongside if totals matter.',
  },
  fitsWhen: [
    'Your data holds giant or tiny values that should not move the answer.',
    'The column is skewed, such as money or waiting times with a long tail.',
    'Your values are ranks, such as satisfaction scores from 1 to 5.',
  ],
  assumptions: [
    { text: 'No blank cells: remove or fill missing values first.', check: 'few-missing' },
    { text: 'With very few values or many ties, the middle can jump from one value to the next.' },
    { text: 'Medians of groups cannot be added up to give the median of the whole.' },
  ],
  alternatives: [
    { id: 'mean', pickWhen: 'When the data is even and you want every value to count toward the answer.' },
    { id: 'mode', pickWhen: 'When the column holds labels, not numbers.' },
  ],
  cues: { sql: 'SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY order_value) FROM orders;', tool: '=MEDIAN(A2:A500) in a spreadsheet.' },
  watchOutFor: [
    'It ignores how big the values are, so it can hide a heavy tail that matters. Report the 90th or 99th percentile too if the worst cases matter.',
    'You cannot add medians of groups to get the median of the whole.',
    'With very few values, or many ties, it can jump from one value to the next.',
    'For skewed data the mean and median answer different questions: share per head versus the middle item.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
x = rng.normal(50, 8, 30)       # 30 order values around 50
x[:2] = [120, 135]              # two giant orders
print(f"median = {np.median(x):.2f}")
print(f"mean   = {np.mean(x):.2f}")   # the giants pull this one up
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Twitter', year: 2015,
      question: 'How can a team spot odd spikes in traffic when the traffic itself has seasons and trends?',
      whatTheyDid: 'Twitter\'s open-source AnomalyDetection package decomposes a time series and uses robust statistical metrics, namely the median, together with an extreme-value test (ESD) to detect anomalies in the presence of seasonality and trend.',
      sourceTitle: 'twitter/AnomalyDetection: AnomalyDetection R package (GitHub README)',
      sourceUrl: 'https://github.com/twitter/AnomalyDetection',
    },
    {
      kind: 'typical',
      question: 'What is the typical salary at a company where a few executives are paid far more than everyone else?',
      whatTheyDid: 'An HR analyst reports the median salary, so the middle employee is described fairly, and shows the mean next to it to make the effect of the top salaries visible.',
    },
  ],
  repos: [
    { fullName: 'numpy/numpy', role: 'implements', module: 'numpy.median' },
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.DataFrame.median' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Check that every value is a number or a rank, not text.', 'Decide how to treat ties, such as many rows with the same score.'],
    kind: 'median', mode: 'real', headline: 'median', params: COLUMN_SLIDERS,
    labels: { median: 'Median', mean: 'Mean', sd: 'Spread (SD)', pull: 'Mean minus median, in spreads' },
    compute: (p, rng) => {
      const { values } = column(pools(rng, 1)[0], p), m = mean(values), md = median(values), s = sd(values);
      return { values: { median: md, mean: m, sd: s, pull: s > 1e-12 ? (m - md) / s : NaN }, chart: barsChart([['Median', md], ['Mean', m]]) };
    },
  },
};
export default detail;
