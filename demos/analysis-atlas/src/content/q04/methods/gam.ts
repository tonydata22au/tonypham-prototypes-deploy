import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'gam',
  analogy: 'A straight-line model gives each input one number: "each extra unit adds this much". A GAM gives each input its own bendy curve instead. You still add the curves up to get the answer, so you can look at each input\'s curve on its own and say what it does.',
  formula: {
    latex: '\\sym{g}{g}\\big(\\mathrm{E}[y]\\big) = \\sym{a}{\\alpha} + \\sym{f1}{f_1(x_1)} + \\sym{f2}{f_2(x_2)} + \\dots + f_p(x_p)',
    symbols: {
      g: 'The link: how the average of the outcome is tied to the sum. For a plain number it is just the number itself',
      a: 'The starting level',
      f1: 'The smooth curve for the first input. It can bend, level off or turn',
      f2: 'The smooth curve for the second input, learned at the same time',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column of numbers to predict (or a yes-or-no or count column)', 'Several input columns, mostly numbers', 'A few hundred rows or more, so each curve has room to bend'],
    steps: [
      'Plot each input against the outcome to see which ones bend.',
      'Fit a smooth curve for each number input. Keep plain inputs (such as yes or no) as single weights.',
      'Let the model choose how smooth each curve is, and check the penalty for wiggle is not too small.',
      'Plot each curve with its band of uncertainty and read the shape: rising, flat, humped.',
    ],
  },
  keyMetrics: [
    { name: 'Curve for each input', range: 'a shape', meaning: 'The main output. It shows how the outcome moves as that input rises, with other inputs held fixed.' },
    { name: 'Effective degrees of freedom', range: '1 and up', meaning: '1 means a straight line. Higher numbers mean more bends.' },
    { name: 'p-value for each curve', range: '0 to 1', meaning: 'Whether the curve differs from a flat line, beyond what chance explains.' },
  ],
  benefits: [
    'Finds the bends for you, so you need not guess the shape in advance.',
    'Stays readable: one curve per input that you can show and describe.',
    'Draws a band of uncertainty around each curve.',
    'Handles counts and yes-or-no outcomes too.',
  ],
  interpretingResults: {
    rules: closerRules(
      'the GAM landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: the GAM is over-flexible for this data',
      'both land about equally close: the effects look nearly straight'),
    answerTheQuestion: 'Yes, the effect bends when a curve differs from a straight line and the band excludes a flat line over a long stretch. Read the shape, not a single number.',
    nextAction: 'Plot each curve. If a curve is nearly straight, use a plain weight for it. If curves for two inputs seem to depend on each other, add an interaction term.',
  },
  fitsWhen: ['You do not know the shape of the link in advance.', 'You want one curve per input that you can show and describe.', 'You want an uncertainty band around each curve.'],
  assumptions: [
    { text: 'There are a few hundred rows or more, so each curve has room to bend.' },
    { text: 'Inputs do not move together too closely, or their curves trade effects.' },
    { text: 'Each input acts alone unless you add terms for teaming effects.' },
  ],
  alternatives: [
    { id: 'mars', pickWhen: 'When you want a handful of straight pieces with clear break points.' },
    { id: 'ols-regression', pickWhen: 'When a straight line is good enough and you want one number per input.' },
  ],
  watchOutFor: [
    'Curves are only reliable where there is data. The ends are wiggly and uncertain.',
    'Inputs that move together can trade effects between their curves.',
    'By default each input acts alone. Teaming effects need extra terms.',
    'Too little smoothing fits noise. Check the curve is not chasing single points.',
  ],
  python: {
    snippet: `import numpy as np
from pygam import LinearGAM, s

rng = np.random.default_rng(42)
X = rng.uniform(0, 10, (200, 2))
y = np.sin(X[:, 0]) + 0.3 * X[:, 1] + rng.normal(0, 0.3, 200)

gam = LinearGAM(s(0) + s(1)).fit(X, y)
pred = gam.predict(X)
r2 = 1 - ((y - pred) ** 2).sum() / ((y - y.mean()) ** 2).sum()
print(f"R-squared = {r2:.2f}")
print("effective degrees of freedom:", round(gam.statistics_["edof"], 1))
`,
    packages: ['numpy', 'pygam'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Bailey, Lauria, Lindquist, Mittnik and Rachev (study using Redfin sales data)', year: 2022,
      question: 'How much of the variation in home sale prices in big US cities can a flexible, curved-line model explain, and do environmental factors add anything?',
      whatTheyDid: 'The authors fitted P-spline generalized additive models to 2021 home sales in large US cities, using property and location factors from Redfin, and compared them with linear and polynomial models. They then added environmental factors for two cities on the northwest coast.',
      outcome: 'The GAM models described 84% to 92% of the variance in the log sale price; adding environmental factors raised adjusted R-squared by less than one percent.',
      sourceTitle: 'Hedonic Models of Real Estate Prices: GAM and Environmental Factors (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2210.14266',
    },
    {
      kind: 'typical',
      question: 'How does daily power demand change with temperature and hour of day?',
      whatTheyDid: 'A utility fits a GAM with one curve for temperature and one for the hour. The temperature curve is a U-shape (heating in the cold, cooling in the heat), and the team shows it to planners as is.',
    },
  ],
  repos: [
    { fullName: 'dswah/pyGAM', role: 'implements', module: 'pygam.LinearGAM' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.gam.generalized_additive_model.GLMGam' },
  ],
  sandbox: {
    prep: ['Fill or flag empty cells in the input columns, and write down how you did it.', 'Plot each input against the outcome to see where the data is thin.', 'Remove or cap extreme input values, since the curve ends are unreliable.'],
    kind: 'gam', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the curves'),
      nSlider(20, 150, 60),
      { key: 'smooth', label: 'Smoothness penalty (1 = wiggly, 10 = stiff)', min: 1, max: 10, step: 0.5, default: 5, meaning: 'How stiff the curves are: low wiggles, high runs smooth.', fromData: 'Use the column you want a curve for; compare curves and scores on held-back rows at a few values.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'GAM error' },
    // Illustrative: the GAM curve is a made-up blend toward the truth. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.95 - 0.06 * q.noise - 0.02 * Math.abs(q.smooth - 5) - (q.n < 30 ? 0.1 : 0)),
  },
};
export default detail;
