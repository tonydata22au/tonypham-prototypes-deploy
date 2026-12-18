import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'mars',
  analogy: 'Lay a flexible ruler along your data and let it bend only where it has to. Each bend (a "knot") is a point where the slope changes, so the result is a chain of short straight pieces. The method picks the knots for you, adds them while they help, then trims the ones that do not.',
  formula: {
    latex: '\\hat{y} = \\sym{b0}{\\beta_0} + \\sum_{m} \\sym{bm}{\\beta_m}\\, \\max\\!\\big(0,\; x - \\sym{t}{t_m}\\big)',
    symbols: {
      b0: 'The starting level, before any bend',
      bm: 'How much the slope changes at bend m',
      t: 'The value of x where bend m sits (a knot)',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column of numbers to predict', 'One or more input columns', 'A table of at least a few hundred rows works best'],
    steps: [
      'Let the method grow a model with many bends, then prune it back.',
      'Cap how many pieces it may use, and whether pieces may combine two inputs.',
      'Score the pruned model on rows kept back, not on the rows it learned from.',
      'Plot each input against its effect to see where the slope changes, and check the bends make sense.',
    ],
  },
  keyMetrics: [
    { name: 'Error on kept-back rows', range: '0 and up', meaning: 'The score that decides the number of pieces. Lower is better.' },
    { name: 'Number of pieces kept', range: '1 and up', meaning: 'More pieces fit more bends but risk chasing noise.' },
    { name: 'Knot positions', range: 'inside the range of x', meaning: 'Where the slope changes. These are often the findings you report.' },
  ],
  benefits: [
    'Finds the bends in a pattern without you choosing a curve shape.',
    'Picks which inputs matter and drops the rest.',
    'Gives a readable set of straight pieces with their break points.',
  ],
  interpretingResults: {
    rules: closerRules(
      'MARS landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: MARS is chasing noise, so cut the number of pieces',
      'both land about equally close: the pattern is close to straight'),
    answerTheQuestion: 'Yes, the pattern bends when MARS beats a straight line on rows kept back, and the knots show where it bends.',
    nextAction: 'Report the knot positions in plain units, and test them on a fresh sample. If the pieces look unstable, use a smoother option such as a GAM.',
  },
  fitsWhen: ['You do not want to choose the curve shape yourself.', 'You want the tool to pick which inputs matter.', 'You want a readable set of pieces with their break points.'],
  assumptions: [
    { text: 'There are a few hundred rows, since break points shift a lot with little data.' },
    { text: 'The number of pieces is limited, or the model fits noise.' },
  ],
  alternatives: [
    { id: 'gam', pickWhen: 'When you want smooth curves with no sharp corners.' },
    { id: 'decision-tree', pickWhen: 'When you want rules instead of straight pieces.' },
  ],
  watchOutFor: [
    'Knots can shift a lot with a small change in the data.',
    'Too many pieces make a model that fits the noise.',
    'The name "MARS" is a trademark, so open-source versions call themselves "earth".',
    'Pieces are straight, so the fitted curve has sharp corners at the knots.',
  ],
  python: {
    snippet: `import numpy as np
from pyearth import Earth

rng = np.random.default_rng(42)
x = rng.uniform(0, 10, 200)
y = np.where(x < 5, 1.0 * x, 5 + 3.0 * (x - 5)) + rng.normal(0, 0.5, 200)

model = Earth(max_degree=1).fit(x.reshape(-1, 1), y)
print(model.summary())
`,
    packages: ['numpy', 'sklearn-contrib-py-earth'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'At what level of ad spend does extra spend stop paying back?',
      whatTheyDid: 'A marketing team fits MARS to weekly sales against spend. The fit has one knot near the spend level where the slope flattens, which becomes the cap in the budget plan.',
    },
    {
      kind: 'typical',
      question: 'How does patient age change the dose a drug needs?',
      whatTheyDid: 'A pharmacology group fits MARS to dose against age and weight. The fitted pieces show the slope changes around the age where metabolism shifts, and the group checks that point on a second study.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn-contrib/py-earth', role: 'implements', module: 'pyearth.Earth', note: 'The repository is archived and no longer maintained.' },
  ],
  sandbox: {
    prep: ['Fill or flag empty cells in the input columns, and write down how you did it.', 'Plot the outcome against each input to spot likely bends.', 'Set aside a share of rows (about one in five) that the model never sees, to score it fairly.'],
    kind: 'mars', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the pattern'),
      nSlider(20, 150, 70),
      { key: 'knots', label: 'Number of bends allowed', min: 1, max: 10, step: 1, default: 4, meaning: 'How many bends the fitted line may have.', fromData: 'Count the rows in your file; allow only a few bends per column and compare scores on rows held back.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'MARS error' },
    // Illustrative: the MARS curve is a made-up blend toward the truth. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.9 - 0.05 * q.noise - 0.04 * Math.abs(q.knots - 4) - 0.04 * Math.max(0, q.knots - 5) * q.noise),
  },
};
export default detail;
