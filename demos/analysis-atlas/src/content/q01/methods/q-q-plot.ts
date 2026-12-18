import { qqPlot } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { pools, shaped, shapeSliders, tex } from '../sim';

const detail: MethodDetail = {
  id: 'q-q-plot',
  analogy: 'Put your values in order and, next to each, write the value a perfect bell curve would have put in that same place in the queue. If your data is a bell curve, each pair matches and the points lie on a straight line. Any bend shows how your data differs.',
  formula: {
    latex: '\\sym{pi}{p_i} = \\dfrac{i - 0.3175}{\\sym{n}{n} + 0.365}, \\qquad \\sym{zi}{z_{(i)}} = \\Phi^{-1}\\!\\left(p_i\\right)',
    symbols: {
      pi: 'The share of a perfect bell curve that sits below the i-th smallest value',
      n: 'How many values you have',
      zi: 'The value a perfect bell curve would have at that place in the queue. Your i-th smallest value is plotted against it',
    },
    substituted: (o) => `r = ${tex(o.values.r, 3)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'At least about 20 values, since a few values always look wobbly', 'Often applied to model residuals, not only to raw data'],
    steps: [
      'Sort your values from smallest to largest.',
      'For each place in the queue, work out the value a perfect bell curve would have there.',
      'Plot your value (up) against the bell-curve value (across). Add the best-fit line.',
      'Read the bends: an S-shape means heavy tails, a curve that bows means lopsided, and a lone dot far from the line is an extreme value.',
    ],
  },
  keyMetrics: [
    { name: 'Correlation of the points (r)', range: '−1 to 1; near 1 means a straight line', meaning: 'How closely the points hug the line. About 0.98 or more suggests a bell shape for moderate samples.' },
    { name: 'Slope of the line', range: 'positive, in your data\'s units', meaning: 'Roughly the spread of your data.' },
    { name: 'Intercept of the line', range: 'in your data\'s units', meaning: 'Roughly the centre of your data.' },
  ],
  benefits: [
    'Shows how the data differs from a bell curve, not only whether it does.',
    'Spots a lone extreme value or a heavy tail straight away.',
    'Works with any number of values, unlike tests whose verdict depends on sample size.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the points correlate at 0.98 or more with the line', metric: 'r', op: 'gte', value: 0.98, means: 'the points hug the line: close to a bell curve' },
      { when: 'the points correlate below 0.98 with the line', metric: 'r', op: 'lt', value: 0.98, means: 'the points bend away from the line: the data is not bell-shaped' },
    ],
    answerTheQuestion: 'The plot answers "does my data look like a bell curve, and if not, how does it differ?".',
    nextAction: 'If the points bend, try a log or square-root transform and plot again, or use a method that does not need a bell shape. A formal test such as Shapiro-Wilk can sit next to the picture.',
  },
  fitsWhen: [
    'You want to see how the data differs from a bell curve, not only whether it does.',
    'You want to spot a lone extreme value or a heavy tail straight away.',
    'You have any number of values and want a verdict that does not depend on sample size.',
  ],
  assumptions: [
    { text: 'Use at least about 20 values. With fewer, the points wobble even for bell-shaped data.' },
    { text: '"Close enough" is a judgement, and the 0.98 cut-off is a rule of thumb, not a formal test.' },
    { text: 'Look at the middle first: the tails always wander most.' },
  ],
  alternatives: [
    { id: 'shapiro-wilk-test', pickWhen: 'When you need a single p-value to report alongside the plot.' },
    { id: 'skewness', pickWhen: 'When you only need one number for which way the data leans.' },
  ],
  watchOutFor: [
    '"Close enough" is a judgement. With few values the points wobble even for perfectly bell-shaped data.',
    'With huge samples, tiny bends that do not matter in practice can show up.',
    'The tails always wander most, so look at the middle first.',
    'The 0.98 cut-off here is a rule of thumb, not a formal test.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = rng.lognormal(0, 0.6, 50)                    # a lopsided column
(theory, sample), (slope, intercept, r) = stats.probplot(x, dist="norm")
print(f"r = {r:.3f}")                            # below about 0.98: not bell-shaped
print(f"first and last points: {sample[0]:.2f} at {theory[0]:.2f}, {sample[-1]:.2f} at {theory[-1]:.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Are the errors from our forecasting model well-behaved enough to trust its confidence ranges?',
      whatTheyDid: 'An analyst plots the model\'s errors on a Q-Q plot. A straight line supports using bell-curve ranges; a curve at the ends shows the model misses more often at the extremes than the ranges promise.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.probplot' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.graphics.gofplots.qqplot' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Use model residuals instead of raw data if you are checking a model.', 'Check you have at least about 20 values.'],
    kind: 'q-q-plot', mode: 'real', headline: 'r', params: shapeSliders(10, 100, 50),
    labels: { r: 'Correlation of the points (r)', slope: 'Slope of the line' },
    compute: (p, rng) => {
      const q = qqPlot(shaped(pools(rng, 1)[0], p));
      return {
        values: { r: q.r, slope: q.slope, intercept: q.intercept },
        chart: {
          type: 'scatter',
          points: q.theory.map((t, i) => [t, q.sample[i]] as [number, number]),
          fit: Number.isFinite(q.slope) ? [[q.theory[0], q.intercept + q.slope * q.theory[0]], [q.theory[q.theory.length - 1], q.intercept + q.slope * q.theory[q.theory.length - 1]]] : undefined,
        },
      };
    },
  },
};
export default detail;
