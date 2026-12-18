import type { MethodDetail } from '../../types';
import { closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'robust-regression',
  analogy: 'In a tug of war, a few very strong people can drag the whole rope. Ordinary regression lets every point pull as hard as its distance from the line, so one wild point wins. Robust regression caps each person\'s pull, so the crowd decides, not the strongest few.',
  formula: {
    latex: '\\sym{L}{L_{\\delta}}(\\sym{r}{r}) = \\begin{cases} \\tfrac{1}{2} r^{2} & |r| \\le \\sym{d}{\\delta} \\\\ \\delta\\left(|r| - \\tfrac{1}{2}\\delta\\right) & |r| > \\delta \\end{cases}',
    symbols: {
      L: 'The cost of a miss under the Huber rule',
      r: 'The miss: the real number minus the line\'s prediction',
      d: 'The cut-off. Small misses count squared, as in ordinary regression. Misses beyond the cut-off count only in proportion to their size, so they pull less',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column of numbers to predict', 'One or more input columns', 'A rough idea of how many rows might be wrong or odd'],
    steps: [
      'Fit an ordinary line first and plot it. Note which points sit far from it.',
      'Fit a robust version (Huber for modest oddities, RANSAC when many rows are bad).',
      'Compare the two lines. If they differ a lot, the odd points were steering the ordinary one.',
      'Look at the odd points. They may be errors to fix or a real group that needs its own model.',
    ],
  },
  keyMetrics: [
    { name: 'Slope, robust vs ordinary', range: 'any', meaning: 'A big gap between the two slopes shows odd points are pulling the ordinary line.' },
    { name: 'Share of points counted as odd', range: '0 to 1', meaning: 'The share of rows that the method gave little weight.' },
    { name: 'Cut-off (delta)', range: 'above 0', meaning: 'How far a miss may be before it is counted as odd. About 1.35 spreads is the common default.' },
  ],
  benefits: [
    'Keeps the line on the main pattern when a few values are wrong or wild.',
    'Gives a way to find the odd rows, since they get low weight.',
    'Same tools and outputs as an ordinary line, so the report looks familiar.',
  ],
  interpretingResults: {
    rules: closerRules(
      'the robust line landed clearly closer to the true line than ordinary regression',
      'ordinary regression landed clearly closer: the odd points are not the problem here',
      'both land about equally close: no sign that odd points are steering the fit'),
    answerTheQuestion: 'Yes, use the robust line when it differs from the ordinary line and the odd points look like mistakes or one-off events. If they are real and common, they are part of the story.',
    nextAction: 'Check the rows with low weight. Fix the data errors. If a real second group is hiding there, model it separately.',
  },
  fitsWhen: ['A few values are wrong or wild.', 'You want to find the odd rows, which get low weight.', 'You want the same outputs as an ordinary line.'],
  assumptions: [
    { text: 'Fewer than about a third of rows are odd; more drags even robust methods off.' },
    { text: 'Odd inputs far from the rest still matter; Huber guards only against odd outcomes.' },
  ],
  alternatives: [
    { id: 'ols-regression', pickWhen: 'When the data is clean and you want the simplest per-unit effect.' },
    { id: 'quantile-regression', pickWhen: 'When you care about the median or other points in the spread.' },
  ],
  watchOutFor: [
    'If more than about a third of rows are odd, even robust methods can be dragged off.',
    'Dropping real extremes can hide the very thing you want to know, such as rare big orders.',
    'Huber guards against odd outcomes, not against odd inputs far from the rest.',
    'RANSAC is random, so set a seed or two runs can disagree.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import HuberRegressor, LinearRegression

rng = np.random.default_rng(42)
x = rng.uniform(0, 10, 50)
y = 2 + 3 * x + rng.normal(0, 1, 50)
y[:5] += 40  # five wild readings
X = x.reshape(-1, 1)

print(f"True slope 3.00")
print(f"Least squares slope {LinearRegression().fit(X, y).coef_[0]:.2f}")
print(f"Huber slope         {HuberRegressor().fit(X, y).coef_[0]:.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How do delivery times depend on distance when some GPS pings are wrong?',
      whatTheyDid: 'A logistics team fits time against distance. A few trips with broken GPS show impossible times and tilt the ordinary line. Huber regression gives the line the other 97 percent of trips follow, and the low-weight rows go to the data team to fix.',
    },
    {
      kind: 'typical',
      question: 'What is the real calibration line for this sensor?',
      whatTheyDid: 'An engineer fits readings against a reference with RANSAC. It ignores the readings taken while the sensor was being moved and recovers the clean line for the rest.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.linear_model.HuberRegressor, sklearn.linear_model.RANSACRegressor' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.robust.robust_linear_model.RLM' },
  ],
  sandbox: {
    prep: ['List rows that look wrong, but do not delete real extremes such as rare big orders.', 'Fill or flag empty cells in the input columns, and write down how you did it.', 'Set a random seed if you use a random method such as RANSAC.'],
    kind: 'robust', mode: 'illustrative', headline: 'closer',
    params: [
      { key: 'outliers', label: 'Number of wild points', min: 0, max: 20, step: 1, default: 5, meaning: 'How many rows are wrong or far off the pattern.', fromData: 'Count of rows flagged as extreme or known errors in your outcome column.' },
      { key: 'size', label: 'How far off the wild points are', min: 0, max: 10, step: 1, default: 6, meaning: 'How far the wild points sit from the pattern.', fromData: 'Gap between flagged rows and the typical value in your outcome column.' },
      noiseSlider(1, 3, 'Scatter around the line'),
      nSlider(20, 100, 40),
      { key: 'tough', label: 'Cut-off (Huber delta, in noise units)', min: 1, max: 3, step: 0.05, default: 1.35, meaning: 'How far off a row must be before it counts for less.', fromData: 'Use the result column; set the cut-off in units of its typical scatter. 1.35 is the usual default.' },
    ],
    labels: { closer: 'Error cut vs ordinary line', olsErr: 'Ordinary line error', methodErr: 'Robust line error' },
    // Illustrative: the robust line is a made-up blend toward the truth. The ordinary least-squares line and its error are real.
    compute: (p, rng) => illustrate({ ...p, bend: 0 }, rng, (q) => 0.97 - 1.2 * Math.max(0, q.outliers / q.n - 0.3) - 0.03 * Math.abs(q.tough - 1.35)),
  },
};
export default detail;
