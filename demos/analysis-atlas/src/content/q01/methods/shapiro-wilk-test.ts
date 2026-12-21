import { normalCdf } from '../../../lib/distributions';
import { qqPlot } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { pRules, pools, shaped, shapeSliders, tex } from '../sim';

const detail: MethodDetail = {
  id: 'shapiro-wilk-test',
  analogy: 'You hold a ruler up to a drawing and ask: is this line straight? The Shapiro-Wilk test lays your sorted values against what a bell curve would give and scores how well they line up. A score of 1 means a perfect match, and lower scores mean your data bends away from a bell.',
  formula: {
    latex: '\\sym{W}{W} = \\dfrac{\\left( \\sum_{i=1}^{n} \\sym{ai}{a_i}\\, x_{(i)} \\right)^2}{\\sum_{i=1}^{n} \\left( \\sym{xi}{x_i} - \\bar{x} \\right)^2}',
    symbols: {
      W: 'The W score, from 0 to 1. Close to 1 means bell-shaped',
      ai: 'A fixed weight for the i-th place in the sorted list, taken from bell-curve tables',
      xi: 'One value in your column',
    },
    substituted: (o) => `W \\approx ${tex(o.values.w, 3)},\\ p \\approx ${tex(o.values.p, 3)}`,
  },
  howToUse: {
    inputs: ['One column of numbers, between about 5 and 5,000 values', 'Often applied to model residuals as well as raw data', 'Best for small to medium samples'],
    steps: [
      'Sort the values and compute W, which compares the data with a bell curve of the same centre and spread.',
      'Read the p-value. A small p-value (below 0.05) says the data is unlikely to come from a bell curve.',
      'Look at a Q-Q plot too, to see how the data differs and whether it matters.',
      'If the data is not bell-shaped, use a method that does not need a bell shape, or transform the data.',
    ],
  },
  keyMetrics: [
    { name: 'W', range: '0 to 1; 1 is a perfect bell shape', meaning: 'How well the sorted values line up with a bell curve.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would produce a data set this far from a bell curve if the data really were bell-shaped. Below 0.05 is the usual bar.' },
    { name: 'Number of values', range: 'whole number', meaning: 'With very few values the test cannot detect anything. With thousands it flags trivial differences.' },
  ],
  benefits: [
    'A single yes-or-no style answer, which is easy to report.',
    'Among the most powerful normality tests for small and medium samples.',
    'Quick, and built into every statistics package.',
  ],
  interpretingResults: {
    rules: pRules(
      'the data is unlikely to be bell-shaped: do not lean on methods that assume it',
      'no clear sign of a non-bell shape: the data is consistent with a bell curve',
    ),
    answerTheQuestion: 'A small p-value says "this does not look like a bell curve". A large one says "no clear evidence against a bell shape", which is weaker than "it is a bell".',
    nextAction: 'Check a Q-Q plot to see how it departs. For many methods, a mild departure in a large sample does not matter. Pick a non-parametric method if it does.',
  },
  fitsWhen: [
    'You need a single yes-or-no style answer on bell shape to report.',
    'You have a small or medium sample.',
    'You want one of the most powerful normality tests.',
  ],
  assumptions: [
    { text: 'Use between about 5 and 5,000 values.' },
    { text: 'A large p-value does not prove a bell shape: with few values the test has little power.' },
    { text: 'Many tied or rounded values can distort the result.' },
  ],
  alternatives: [
    { id: 'anderson-darling-test', pickWhen: 'When the tails matter most and you want extra weight on them.' },
    { id: 'q-q-plot', pickWhen: 'When you want to see where the data departs, not only a p-value.' },
  ],
  watchOutFor: [
    'A large p-value does not prove a bell shape. With few values the test has little power.',
    'With thousands of values it rejects tiny, harmless departures. Combine it with a plot.',
    'Many tied or rounded values can distort it.',
    'The numbers in the sandbox are an approximation from the Q-Q plot, so only treat them as a guide.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
bell = rng.normal(50, 8, 60)
skewed = rng.lognormal(0, 0.8, 60)
for name, x in [("bell", bell), ("skewed", skewed)]:
    res = stats.shapiro(x)
    print(f"{name:7s} W = {res.statistic:.3f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Can we use a t-test on the before-and-after scores of 25 patients?',
      whatTheyDid: 'An analyst runs Shapiro-Wilk on the 25 differences. A large p-value and a straight Q-Q plot back the t-test. A small p-value sends the team to a rank-based test such as the Wilcoxon signed-rank.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.shapiro' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Use model residuals instead of raw data if you are checking a model.', 'Pair the test with a Q-Q plot.'],
    kind: 'shapiro-wilk', mode: 'illustrative', headline: 'p', params: shapeSliders(12, 100, 50),
    labels: { p: 'p-value', w: 'W (approximate)' },
    // Illustrative: W is approximated by the squared Q-Q correlation and the p-value by Royston's (1992) normal transform, not the exact Shapiro-Wilk weights.
    compute: (p, rng) => {
      const q = qqPlot(shaped(pools(rng, 1)[0], p)), w = q.r * q.r, l = Math.log(q.sample.length);
      const mu = -1.5861 - 0.31082 * l - 0.083751 * l * l + 0.0038915 * l ** 3, sg = Math.exp(-0.4803 - 0.082676 * l + 0.0030302 * l * l);
      const pv = w < 1 ? 1 - normalCdf((Math.log(1 - w) - mu) / sg) : NaN;
      return {
        values: { p: pv, w },
        chart: { type: 'scatter', points: q.theory.map((t, i) => [t, q.sample[i]] as [number, number]) },
      };
    },
  },
};
export default detail;
