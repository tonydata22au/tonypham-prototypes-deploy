import type { MethodDetail } from '../../types';
import { conformalRun, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'conformal-prediction',
  analogy: 'Hold back a few past cases and see how far off the model was on each. Line those misses up from smallest to largest, and take the miss that 90% of cases stayed inside. Now every new forecast gets a range that wide on each side, and the range covers the truth about 90% of the time.',
  formula: {
    latex: '\\big[\; \\hat{y}(x) - \\sym{q}{\\hat{q}},\;\; \\hat{y}(x) + \\hat{q}\;\\big], \\qquad \\hat{q} = \\text{the } \\lceil (\\sym{n}{n}+1)(1-\\sym{a}{\\alpha}) \\rceil\\text{-th smallest of } |y_i - \\hat{y}(x_i)|',
    symbols: {
      q: 'The half-width of the range: the miss that most held-back cases stayed inside',
      n: 'The number of held-back (calibration) cases',
      a: 'The share of cases you accept being outside the range. 0.1 gives a 90% range',
    },
    substituted: (o) => `\\text{range width} = ${tex(o.values.width)}\\text{, covers } ${tex(o.values.coverage, 0)}\\% \\text{ of new cases}`,
  },
  howToUse: {
    inputs: ['Any trained prediction model (it can be a black box)', 'A set of rows the model did not train on, with the real answers (calibration rows)', 'The coverage you want, such as 90%'],
    steps: [
      'Split your data into training rows and calibration rows. Train the model on the first set only.',
      'Score each calibration row: the absolute miss between the prediction and the real answer.',
      'Take the (n+1)(1-α) quantile of those misses. That number is the half-width of every range.',
      'Check coverage on a further set of fresh rows. If it is far from the target, the data may have shifted.',
    ],
  },
  keyMetrics: [
    { name: 'Coverage', range: '0% to 100%', meaning: 'The share of new cases whose true answer fell inside the range. It should match the level you asked for.' },
    { name: 'Range width', range: '0 and up', meaning: 'How wide the ranges are. Narrower is more useful, as long as coverage holds.' },
    { name: 'Coverage by segment', range: '0% to 100%', meaning: 'Coverage can hold on average and fail for one segment. Check the biggest segments.' },
  ],
  benefits: [
    'Works on top of any model, even a black box.',
    'The coverage promise holds for a finite number of rows, with no bell-curve assumption.',
    'Simple to compute: a single quantile.',
    'Turns one guess into a range you can plan stock, staff or budgets around.',
  ],
  interpretingResults: {
    rules: [
      { when: 'coverage is within 3 points of what was promised', metric: 'gap', op: 'abs-lt', value: 3, means: 'the ranges cover about as often as promised, so you can plan around them' },
      { when: 'coverage is more than 3 points below what was promised', metric: 'gap', op: 'lt', value: -3, means: 'the ranges miss more often than promised: too few calibration rows, or the data has changed' },
      { when: 'coverage is more than 3 points above what was promised', metric: 'gap', op: 'gt', value: 3, means: 'the ranges cover more often than needed, so they are wider than they have to be' },
    ],
    answerTheQuestion: 'Yes, you can quote a range with a coverage guarantee, as long as new cases behave like the calibration cases.',
    nextAction: 'Plan against the range ends, not the single forecast. Re-check coverage on fresh rows regularly, and recalibrate when it drifts.',
  },
  fitsWhen: ['You already have a model, even a black box, and need a range around its guesses.', 'You can plan stock, staff or budget around a worst and best case.', 'You do not want to assume a bell curve.'],
  assumptions: [
    { text: 'New cases look like the calibration cases, with no trend or sudden shift in between.' },
    { text: 'You keep enough calibration rows for the level you ask for; 99% needs many more than 90%.' },
  ],
  alternatives: [
    { id: 'quantile-regression', pickWhen: 'When you want ranges that widen where the data is noisier, built into the model.' },
    { id: 'probability-calibration', pickWhen: 'When your outcome is yes or no and you need honest chances instead of a range.' },
  ],
  cues: { sql: 'SELECT PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY ABS(actual - predicted)) AS half_width FROM calibration_rows;' },
  watchOutFor: [
    'The guarantee needs new cases to look like the calibration cases. Trends and sudden shifts break it.',
    'Plain ranges have the same width everywhere. If the noise grows with x, use a locally adaptive version.',
    'Coverage is an average. It can fail for some groups even when it holds overall.',
    'With few calibration rows, the high levels (such as 99%) are not possible: the range is infinite.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(42)
x = rng.uniform(0, 10, 1000)
y = 2 + 0.6 * x + rng.normal(0, 1 + 0.2 * x)
X = x.reshape(-1, 1)

model = LinearRegression().fit(X[:300], y[:300])
scores = np.sort(np.abs(y[300:600] - model.predict(X[300:600])))
alpha, n = 0.1, len(scores)
q = scores[int(np.ceil((n + 1) * (1 - alpha))) - 1]

fresh = np.abs(y[600:] - model.predict(X[600:])) <= q
print(f"half-width of every range = {q:.2f}")
print(f"coverage on fresh rows = {fresh.mean():.1%} (target 90%)")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Air Liquide', year: 2022,
      question: 'How much gas will each customer need next week, with a range we can plan around?',
      whatTheyDid: 'Air Liquide needed forecasts of customer gas demand paired with trustworthy prediction intervals. Its team applied conformal prediction on top of its forecasting models, tested it on about 10,000 weekly observations covering over 7 years, and released a Python library, PUNCC, for it.',
      outcome: 'In their experiments conformal methods improved the coverage of the prediction intervals.',
      sourceTitle: 'Robust Gas Demand Forecasting With Conformal Prediction (PMLR 179)',
      sourceUrl: 'https://proceedings.mlr.press/v179/mendil22a.html',
    },
  ],
  repos: [
    { fullName: 'scikit-learn-contrib/MAPIE', role: 'implements', module: 'mapie.regression.SplitConformalRegressor' },
    { fullName: 'deel-ai/puncc', role: 'implements', module: 'deel.puncc.regression.SplitCP' },
  ],
  keyPaper: { title: 'Distribution-Free Predictive Inference For Regression', authors: 'Jing Lei et al.', year: 2016, url: 'https://arxiv.org/abs/1604.04173' },
  sandbox: {
    prep: ['Split off rows the model never trained on, with their real answers: the calibration rows.', 'Decide the coverage you need, such as 90% of cases inside the range.', 'Check the calibration rows are recent enough to match the cases you will predict.'],
    kind: 'conformal', mode: 'real', headline: 'coverage',
    params: [
      { key: 'level', label: 'Coverage promised (%)', min: 50, max: 99, step: 1, default: 90, meaning: 'How often the range should contain the true answer.', fromData: 'Count the held-back rows whose true value lands inside the range, as a share of all held-back rows.' },
      { key: 'calib', label: 'Rows held back to calibrate', min: 20, max: 300, step: 1, default: 100, meaning: 'How many rows with known answers you set aside to size the range.', fromData: 'Count of rows with a real outcome that the model did not train on.' },
      noiseSlider(1, 3, 'Scatter around the prediction'),
      { key: 'fan', label: 'How much noise grows with x', min: 0, max: 2, step: 0.1, default: 0.5, meaning: 'How much the scatter widens as the input grows.', fromData: 'Compare gaps between actual and predicted values for low and high inputs.' },
    ],
    labels: { coverage: 'Share of new cases inside the range (%)', gap: 'Coverage vs promise (points)', width: 'Range width', level: 'Coverage promised (%)' },
    compute: (p, rng) => conformalRun(p, rng),
  },
};
export default detail;
