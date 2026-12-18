import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'loess',
  analogy: 'Walk along the scatter with a short ruler. At each step, lay it over the nearest dots, weighing close dots more than far ones, and mark where it lands. Join the marks and you get a smooth curve, with no single formula behind it.',
  formula: {
    latex: '\\hat{y}(\\sym{x0}{x_0}) = \\hat{\\beta}_0, \\quad \\min_{\\beta_0,\\beta_1} \\sum_i \\sym{w}{w_i(x_0)}\\big(y_i - \\beta_0 - \\beta_1 (x_i - x_0)\\big)^2, \\quad w_i = \\Big(1 - \\big(\\tfrac{|x_i - x_0|}{\\sym{h}{h}}\\big)^3\\Big)^3',
    symbols: {
      x0: 'The spot where you want the curve value',
      w: 'The weight on dot i. It is 1 for a dot at the spot and falls to 0 at the edge of the window',
      h: 'The window half-width. It is set by the span: the share of dots the window covers',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One input column and one number column to predict (usually one pair)', 'At least 30 rows, so each window holds enough dots', 'A span: the share of dots in each window'],
    steps: [
      'Plot the dots first. LOESS is best for showing the pattern, not for exact predictions.',
      'Choose a span. 0.75 is a common default. Smaller values follow wiggles, larger ones smooth them away.',
      'Fit the curve and lay it over the dots.',
      'Try a few spans. Keep the smoothest curve that still follows the pattern you can see in the dots.',
    ],
  },
  keyMetrics: [
    { name: 'Span', range: '0 to 1', meaning: 'The share of dots in each window. Small spans wiggle, large spans stay close to a line.' },
    { name: 'Residual spread', range: '0 and up', meaning: 'How far the dots fall from the curve. If the span is too small it falls, but the curve chases noise.' },
    { name: 'Curve at the edges', range: 'a shape', meaning: 'Edges have fewer dots on one side, so the curve is less reliable there.' },
  ],
  benefits: [
    'Needs no formula and no guess about the shape.',
    'Shows the pattern in noisy dots, which is often all you need for a first look.',
    'One knob, the span, that is easy to explain.',
  ],
  interpretingResults: {
    rules: closerRules(
      'LOESS landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: the span is too small and the curve chases noise',
      'both land about equally close: the pattern is nearly straight'),
    answerTheQuestion: 'Yes, the pattern bends when the LOESS curve departs from a straight line across the whole range and keeps its shape for different spans.',
    nextAction: 'Use the curve to choose a model: a line if it is straight, polynomial or GAM if it bends. Show it as a trend line, not as a forecast.',
  },
  fitsWhen: ['You want a first look at the pattern in noisy dots.', 'You cannot guess the shape of the link in advance.', 'You prefer one simple setting, the span.'],
  assumptions: [
    { text: 'There are at least 30 rows, so each window holds enough dots.' },
    { text: 'You use one or two inputs; many inputs do not work well.' },
    { text: 'You will not use the curve far outside the data.' },
  ],
  alternatives: [
    { id: 'gam', pickWhen: 'When you have several inputs and want one curve for each.' },
    { id: 'polynomial-regression', pickWhen: 'When you want a short formula you can write down.' },
  ],
  watchOutFor: [
    'There is no formula to hand over, and the curve cannot be used far outside the data.',
    'The span changes the story. A tiny span fits noise, a huge one hides real bends.',
    'It gets slow with many thousand rows.',
    'It handles one or two inputs well, but not many.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.nonparametric.smoothers_lowess import lowess

rng = np.random.default_rng(42)
x = np.sort(rng.uniform(0, 10, 100))
y = np.sin(x) + rng.normal(0, 0.3, 100)

smooth = lowess(y, x, frac=0.3)  # columns: x, smoothed y
print("first three smoothed points:")
print(smooth[:3].round(2))
print(f"typical gap from the curve = {np.std(y - smooth[:, 1]):.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Is the trend in these readings going up, and where does it turn?',
      whatTheyDid: 'An analyst plots 400 noisy daily readings and lays a LOESS curve over them. The curve shows a rise then a levelling off, and they use that shape to pick which model to fit next.',
    },
    {
      kind: 'typical',
      question: 'How does a test score change with age?',
      whatTheyDid: 'A researcher with thousands of scattered points draws a LOESS curve. It shows scores rising until the mid-twenties and then drifting down, a shape no straight line could show.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.nonparametric.smoothers_lowess.lowess' },
  ],
  sandbox: {
    prep: ['Remove rows with an empty input or outcome.', 'Sort or plot the dots first to see their range and gaps.', 'Pick a first span of about half your rows, then vary it.'],
    kind: 'loess', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the trend'),
      nSlider(20, 150, 60),
      { key: 'span', label: 'Span (share of dots in each window)', min: 0.1, max: 1, step: 0.05, default: 0.5, meaning: 'The share of dots used to fit each stretch of the curve.', fromData: 'Count the rows in your file; 0.5 means the closest half of all rows go into each fit.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'LOESS error' },
    // Illustrative: the LOESS curve is a made-up blend toward the truth. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.95 - 0.06 * q.noise - 0.6 * Math.abs(q.span - 0.4) - (q.n < 30 ? 0.08 : 0)),
  },
};
export default detail;
