import { andersonDarling, qqPlot } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { pRules, pools, shaped, shapeSliders, tex } from '../sim';

const detail: MethodDetail = {
  id: 'anderson-darling-test',
  analogy: 'A tailor checks whether a suit fits by looking hardest at the shoulders and cuffs, where a bad fit shows first. The Anderson-Darling test does the same with your data: it compares it to a bell curve, and counts a mismatch in the extreme values more than one in the middle.',
  formula: {
    latex: '\\sym{A2}{A^2} = -\\sym{n}{n} - \\dfrac{1}{n} \\sum_{i=1}^{n} (2i - 1) \\left[ \\ln \\sym{F}{F}(x_{(i)}) + \\ln\\!\\left(1 - F(x_{(n+1-i)})\\right) \\right]',
    symbols: {
      A2: 'The A² score. Larger means the data is further from a bell curve, with extra weight on the tails',
      n: 'How many values you have',
      F: 'The share of a bell curve (with your data\'s average and spread) that sits below a value',
    },
    substituted: (o) => `A^2 = ${tex(o.values.a2, 3)},\\ p = ${tex(o.values.p, 3)}`,
  },
  howToUse: {
    inputs: ['One column of numbers, at least 8 values', 'Suited to checking the tails, where odd values show first', 'Often applied to model residuals as well as raw data'],
    steps: [
      'Sort the values and score how far each sits from the bell curve built from your data\'s average and spread.',
      'Add up the scores, weighting the extremes more, to get A².',
      'Convert to a p-value. A small one (below 0.05) says the data is unlikely to come from a bell curve.',
      'Check a Q-Q plot for how it differs.',
    ],
  },
  keyMetrics: [
    { name: 'A²', range: '0 or more; large means far from a bell', meaning: 'The distance of the data from a bell curve, with extra weight on the tails.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a mismatch this big if the data really were bell-shaped. Below 0.05 is the usual bar.' },
    { name: 'Number of values', range: '8 or more', meaning: 'Controls the test\'s power: it cannot detect much with few values and flags trivial differences with many.' },
  ],
  benefits: [
    'More sensitive to odd values in the tails than most other normality tests.',
    'Can be used for other curves too, not only the bell curve.',
    'The standard normality check in many quality-control and Six Sigma workflows.',
  ],
  interpretingResults: {
    rules: pRules(
      'the data is unlikely to be bell-shaped, especially in the tails: do not lean on methods that assume it',
      'no clear sign of a non-bell shape: the data is consistent with a bell curve',
    ),
    answerTheQuestion: 'A small p-value says "this does not look like a bell curve, and the tails are probably the reason".',
    nextAction: 'Look at the Q-Q plot to see where it departs. Then transform the data, or choose a method that does not need a bell shape.',
  },
  fitsWhen: [
    'You need to check the tails, where odd values show first.',
    'You work in a quality-control or Six Sigma workflow that already uses this test.',
    'You may need to test for curves other than the bell curve.',
  ],
  assumptions: [
    { text: 'Use at least 8 values.' },
    { text: 'A large p-value does not prove a bell shape: with few values the test has little power.' },
    { text: 'The p-value assumes the average and spread were estimated from the same data.' },
  ],
  alternatives: [
    { id: 'shapiro-wilk-test', pickWhen: 'When you want the most powerful single test for small and medium samples.' },
    { id: 'q-q-plot', pickWhen: 'When you want to see where the data departs from a bell curve.' },
  ],
  watchOutFor: [
    'A large p-value does not prove a bell shape: with few values the test has little power.',
    'With thousands of values it flags harmless departures. Pair it with a plot.',
    'The p-value here assumes the average and spread were estimated from the same data. A table that assumes known values gives a different answer.',
    'Rounded or tied values can distort it.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.stats.diagnostic import normal_ad

rng = np.random.default_rng(42)
bell = rng.normal(50, 8, 60)
skewed = rng.lognormal(0, 0.8, 60)
for name, x in [("bell", bell), ("skewed", skewed)]:
    a2, p = normal_ad(x)
    print(f"{name:7s} A2 = {a2:.3f}, p = {p:.4g}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Are the thickness readings from a production line bell-shaped enough to quote a capability figure?',
      whatTheyDid: 'A quality engineer runs the Anderson-Darling test on 100 thickness measurements. A small p-value means the usual capability calculation, which assumes a bell shape, is not trustworthy, so the team transforms the data or uses a method without that assumption.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.anderson' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.diagnostic.normal_ad' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Use model residuals instead of raw data if you are checking a model.', 'Pair the test with a Q-Q plot.'],
    kind: 'anderson-darling', mode: 'real', headline: 'p', params: shapeSliders(8, 100, 50),
    labels: { p: 'p-value', a2: 'A²' },
    compute: (p, rng) => {
      const v = shaped(pools(rng, 1)[0], p), r = andersonDarling(v), q = qqPlot(v);
      return {
        values: { p: r.p, a2: r.a2 },
        chart: { type: 'scatter', points: q.theory.map((t, i) => [t, q.sample[i]] as [number, number]) },
      };
    },
  },
};
export default detail;
