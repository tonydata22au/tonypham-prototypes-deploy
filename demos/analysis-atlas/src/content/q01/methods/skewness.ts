import { mean, median, skewness } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { histBars, pools, shaped, shapeSliders, tex } from '../sim';

const detail: MethodDetail = {
  id: 'skewness',
  analogy: 'Balance a long plank on your finger. If the weight sits on the left and a long thin end trails off to the right, the plank is lopsided. Skewness is one number for how lopsided your data is, and which way the long thin end points.',
  formula: {
    latex: '\\sym{g1}{g_1} = \\dfrac{\\tfrac{1}{\\sym{n}{n}} \\sum_{i=1}^{n} (\\sym{xi}{x_i} - \\sym{mu}{\\bar{x}})^3}{\\left( \\tfrac{1}{n} \\sum_{i=1}^{n} (x_i - \\bar{x})^2 \\right)^{3/2}}',
    symbols: {
      g1: 'The skewness. 0 is perfectly symmetric, positive means a long tail to the right, negative a long tail to the left',
      n: 'How many values you have',
      xi: 'One value in your column',
      mu: 'The mean of your column',
    },
    substituted: (o) => `g_1 = ${tex(o.values.skew)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'At least 30 values, so the sign of the lean can be trusted', 'Works best when you want to know whether to use the mean or the median'],
    steps: [
      'Find the mean and the spread of the column.',
      'Cube each value\'s distance from the mean, so the long tail counts for far more than the bulk.',
      'Average those cubes and divide by the spread cubed, so the answer has no units.',
      'Read the sign for the direction and the size for how strong. Plot a histogram to confirm.',
    ],
  },
  keyMetrics: [
    { name: 'Skewness', range: 'about −3 to +3 in practice; 0 is symmetric', meaning: 'Positive: the long tail is on the right. Negative: on the left.' },
    { name: 'Bias-corrected skewness', range: 'close to the plain one', meaning: 'A small-sample adjustment. It matters below about 30 values.' },
    { name: 'Mean minus median', range: 'any sign', meaning: 'A quick cross-check: the mean is pulled toward the long tail.' },
  ],
  benefits: [
    'One number tells you which way the data leans and how strongly.',
    'Tells you whether the mean is a fair "typical value" or the median is safer.',
    'Flags when a log or square-root transform could make the data easier to model.',
    'Cheap to compute and available in every tool.',
  ],
  interpretingResults: {
    rules: [
      { when: 'skewness is 0.5 or more', metric: 'skew', op: 'gte', value: 0.5, means: 'a long right tail: a few large values pull the mean above the median, so report the median' },
      { when: 'skewness is −0.5 or less', metric: 'skew', op: 'lte', value: -0.5, means: 'a long left tail: a few small values pull the mean below the median, so report the median' },
      { when: 'skewness is between −0.5 and 0.5', metric: 'skew', op: 'abs-lt', value: 0.5, means: 'roughly symmetric: the mean and median tell much the same story' },
    ],
    answerTheQuestion: 'Skewness answers "does my data lean to one side, and which way?".',
    nextAction: 'If it leans strongly, report the median, or take logs of the values before using a method that assumes a bell shape.',
  },
  fitsWhen: [
    'You need to decide whether the mean or the median is the fairer typical value.',
    'You want to know which way the data leans and how strongly.',
    'You are checking whether a log or square-root transform would make the data easier to model.',
  ],
  assumptions: [
    { text: 'No single extreme value: one huge row can swing the number a long way, so look at the histogram first.', check: 'no-extreme-outliers' },
    { text: 'With few values the number is noisy: 20 values from a symmetric source can easily show 0.5.' },
    { text: 'Tools differ on the small-sample correction, so check which version you compare.' },
  ],
  alternatives: [
    { id: 'q-q-plot', pickWhen: 'When you want to see how the data differs from a bell curve, not only which way it leans.' },
    { id: 'kurtosis', pickWhen: 'When your worry is how often extremes appear, not which way the data leans.' },
  ],
  cues: { tool: '=SKEW(A2:A500) in a spreadsheet.' },
  watchOutFor: [
    'A single extreme value can swing it a long way. Look at the histogram before trusting the number.',
    'With few values the number is noisy: 20 values from a symmetric source can easily show 0.5.',
    'Zero skewness does not prove symmetry: two tails can cancel out.',
    'Tools differ on the small-sample correction. Check which version you are comparing.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
bell = rng.normal(50, 8, 200)
lopsided = np.exp(rng.normal(3, 0.8, 200))        # a few large values
for name, x in [("bell", bell), ("lopsided", lopsided)]:
    print(f"{name:9s} skew = {stats.skew(x):.2f}, mean - median = {np.mean(x) - np.median(x):.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Is the average order value a fair "typical order" for this shop?',
      whatTheyDid: 'An analyst computes the skewness of order values. A strongly positive number, with a mean well above the median, shows that a few very large orders pull the average up. The team reports the median and tracks large orders on their own.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.skew' },
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.Series.skew' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Draw a histogram and look for single extreme values.', 'Collect at least 30 values if you want to trust the sign.'],
    kind: 'skewness', mode: 'real', headline: 'skew', params: shapeSliders(10, 200, 60),
    labels: { skew: 'Skewness', skewAdj: 'Skewness (bias-corrected)', mean: 'Mean', median: 'Median' },
    compute: (p, rng) => {
      const v = shaped(pools(rng, 1)[0], p);
      return {
        values: { skew: skewness(v), skewAdj: skewness(v, false), mean: mean(v), median: median(v) },
        chart: histBars(v),
      };
    },
  },
};
export default detail;
