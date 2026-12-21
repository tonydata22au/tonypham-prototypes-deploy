import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'svr',
  analogy: 'Lay a flexible hose over the dots with a tube of width ε around it. Dots inside the tube cost nothing, so the hose ignores tiny wobbles. Only the dots outside the tube pull on it, and those few dots are the "support vectors" that hold the hose in place.',
  formula: {
    latex: '\\min_{w,b}\; \\tfrac{1}{2}\\lVert w \\rVert^{2} + \\sym{C}{C} \\sum_i \\max\\big(0,\; |y_i - f(x_i)| - \\sym{e}{\\varepsilon}\\big)',
    symbols: {
      C: 'How hard the model chases dots outside the tube. A big C bends to fit them, a small C keeps the curve smooth',
      e: 'The half-width of the tube. A miss smaller than this costs nothing',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column of numbers to predict', 'Input columns on a similar scale (scale them first)', 'A small to medium table, up to tens of thousands of rows'],
    steps: [
      'Scale every input so none dominates the distance calculation.',
      'Pick the flexible curve option (RBF) unless you know the link is straight.',
      'Try a range of values for C and the tube width, and score each on rows kept back.',
      'Pick the pair with the best score and plot the curve over the data to check it is not wiggly.',
    ],
  },
  keyMetrics: [
    { name: 'Error on kept-back rows', range: '0 and up', meaning: 'The score that chooses the settings. Lower is better.' },
    { name: 'Share of rows that are support vectors', range: '0 to 1', meaning: 'The rows outside the tube. A share near 1 means the tube is too narrow.' },
    { name: 'C and tube width', range: 'above 0', meaning: 'The two knobs. C sets how hard it chases misses, the width sets what counts as a miss.' },
  ],
  benefits: [
    'Fits curves with no formula to choose, and the tube ignores small noise.',
    'Does well on small and medium tables with many columns.',
    'Only the rows outside the tube affect the fit, so a clean middle does not matter.',
  ],
  interpretingResults: {
    rules: closerRules(
      'SVR landed clearly closer to the true curve than a straight line',
      'a straight line landed closer: the pattern is straight or SVR is mis-tuned',
      'both land about equally close: the pattern is nearly straight'),
    answerTheQuestion: 'Yes, SVR is worth it when it beats a straight line on rows kept back and the curve looks reasonable. Without tuned settings it can be worse than a line.',
    nextAction: 'Scale the inputs and tune C and the tube width with cross-validation. If you need to explain the effects, try a GAM instead.',
  },
  fitsWhen: ['You want a curve with no formula to choose.', 'You have many columns and a small or medium table.', 'You want small noise ignored.'],
  assumptions: [
    { text: 'Inputs are rescaled first, since results swing with the scale.' },
    { text: 'The two knobs, tube width and C, are tuned, since defaults are rarely best.' },
  ],
  alternatives: [
    { id: 'gam', pickWhen: 'When you want readable curves and an uncertainty band.' },
    { id: 'random-forest', pickWhen: 'When you have a large table and mixed column types.' },
  ],
  watchOutFor: [
    'Results swing with the scale of the inputs, so scale them first.',
    'The two knobs matter a lot. The defaults are rarely best.',
    'It gets slow on very large tables.',
    'There is no simple "per unit" effect to report, and no standard error on the curve.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.svm import SVR

rng = np.random.default_rng(42)
x = np.sort(rng.uniform(0, 10, 80))
y = np.sin(x) + rng.normal(0, 0.2, 80)
X = x.reshape(-1, 1)

model = SVR(kernel="rbf", C=10, epsilon=0.1).fit(X, y)
miss = np.sqrt(np.mean((y - model.predict(X)) ** 2))
print(f"typical miss = {miss:.2f}")
print(f"rows the curve leans on: {len(model.support_)} of {len(x)}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Abuella and Chowdhury (solar power forecasting study)', year: 2017,
      question: 'How much solar power will be generated for each of the next 24 hours, so generation and load can be balanced?',
      whatTheyDid: 'The authors built a support vector regression model on twelve weather variables from a benchmark dataset, producing 24-hour-ahead solar power forecasts on a rolling basis over a whole year. They compared it with neural networks and multiple linear regression.',
      sourceTitle: 'Solar Power Forecasting Using Support Vector Regression (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1703.09851',
    },
    {
      kind: 'typical',
      question: 'How much power will this building use tomorrow?',
      whatTheyDid: 'An energy team fits SVR to a year of daily use against temperature, day of week and occupancy. The curve follows the bend where cooling kicks in, and they tune the tube so that normal day-to-day wobble is ignored.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.svm.SVR' },
  ],
  sandbox: {
    prep: ['Put every input column on the same scale, for example by dividing each by its spread.', 'Fill or flag empty cells in the input columns, and write down how you did it.', 'Keep rows aside to choose the tube width and C.'],
    kind: 'svr', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the pattern'),
      nSlider(20, 150, 60),
      { key: 'epsilon', label: 'Tube width (epsilon)', min: 0, max: 2, step: 0.1, default: 0.3, meaning: 'How wide a miss is ignored before it counts.', fromData: 'Typical measurement error of your outcome column, in its own units.' },
      { key: 'C', label: 'How hard it chases misses (C)', min: 0.1, max: 10, step: 0.1, default: 3, meaning: 'How hard the fit chases rows outside the tube.', fromData: 'Use the column that holds the result; compare scores on rows held back as you raise it.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'SVR error' },
    // Illustrative: the SVR curve is a made-up blend toward the truth. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.95 - 0.06 * q.noise - 0.04 * Math.abs(Math.log2(q.C / 3)) - 0.05 * Math.max(0, q.epsilon - q.noise)),
  },
};
export default detail;
