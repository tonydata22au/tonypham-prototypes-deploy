import type { MethodDetail } from '../../types';
import { conformalSurvRun, tex } from '../sim';

const detail: MethodDetail = {
  id: 'conformal-survival',
  analogy: 'Think of a weather forecaster who says "at least 20 degrees tomorrow, and I promise to be right 9 days in 10". To keep that promise, they do not trust their own model. They look back at past forecasts, check how much they overshot, and lower today\'s bound by that amount. Conformalized survival analysis does the same for how long someone will last.',
  formula: {
    latex: '\\sym{L}{\\hat L(x)} = \\sym{m}{\\hat m(x)} - \\sym{q}{\\hat q}',
    symbols: {
      L: 'The "will last at least this long" bound for a person with inputs x. With probability 1 − α, the real wait is no shorter than this',
      m: 'The prediction of a model you already have, such as a Cox, AFT or boosted-tree model',
      q: 'The overshoot to subtract, taken as the ⌈(n+1)(1−α)⌉-th smallest miss among n held-back calibration people',
    },
    substituted: (o, p) => `\\text{promised } ${p.level}\\% \\to \\text{kept } ${tex(o.values.coverage, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A model that predicts waits, trained on part of the data', 'A separate calibration set of people with known outcomes (and watching times)', 'The promise you want: for example 90% of people last at least the bound'],
    steps: [
      'Split people into a training set and a calibration set.',
      'Train any survival model on the training set. It can be as complex as you like.',
      'On the calibration set, measure how far each person\'s real wait falls below the prediction, using only what you could observe (the time they were watched).',
      'Subtract the right quantile of those misses from each new person\'s prediction to get the lower bound.',
    ],
  },
  keyMetrics: [
    { name: 'Coverage on new people', range: '0% to 100%', meaning: 'The share whose real wait is at least the bound. It should be close to the promise, such as 90%.' },
    { name: 'Bound value', range: 'months or days', meaning: 'A higher bound is more useful, as long as coverage still holds. A bound near zero is safe but useless.' },
    { name: 'Calibration set size', range: 'number of people', meaning: 'Too few and high promises become impossible: with 20 people you cannot promise 99%.' },
  ],
  benefits: [
    'A bound that holds its promise for any model, however complex.',
    'The guarantee does not depend on a believed shape for the wait.',
    'Built for people still here when you stop watching.',
    'Lets you quote a service window or a renewal plan with a stated reliability.',
  ],
  interpretingResults: {
    rules: [
      { when: 'coverage is within 3 points of the promise', metric: 'gap', op: 'abs-lt', value: 3, means: 'the bound keeps its promise: about the promised share of people last at least that long' },
      { when: 'coverage is more than 3 points below the promise', metric: 'gap', op: 'lt', value: -3, means: 'the bound misses more people than promised, so new people no longer look like the calibration people' },
      { when: 'coverage is more than 3 points above the promise', metric: 'gap', op: 'gt', value: 3, means: 'the bound is safer than needed, so it is lower than it has to be' },
    ],
    answerTheQuestion: 'Yes, you can state "this customer will last at least this long, with 90% reliability", whatever model produced the prediction.',
    nextAction: 'Use the bound for promises and planning, and the plain prediction for ranking. Re-check coverage on fresh people regularly, and recalibrate if customers change.',
  },
  watchOutFor: [
    'The guarantee needs new people to look like the calibration people. A new product or a market shock breaks it.',
    'It is an average promise. Some groups can be covered less often than the overall number.',
    'With censoring that depends on people\'s details, the calibration step needs extra weights. The simple version here assumes a fixed cut-off time.',
    'A very high promise with few calibration people gives no bound at all.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(42)
n, c0, alpha = 1500, 30.0, 0.1                        # c0: everyone is watched for at most 30 months
x = rng.normal(size=(n, 1))
true_wait = np.exp(3 + 0.5 * x[:, 0] + 0.6 * rng.normal(size=n))
seen = np.minimum(true_wait, c0)                      # what we could actually observe
train, cal, test = slice(0, 500), slice(500, 1000), slice(1000, n)

model = LinearRegression().fit(x[train], np.log(seen[train]))
pred = model.predict(x)
miss = np.sort(pred[cal] - np.log(seen[cal]))         # how far the prediction overshoots what was seen
k = int(np.ceil((len(miss) + 1) * (1 - alpha)))
q = miss[k - 1]

lower = np.exp(pred[test] - q)                        # "will last at least this long"
print(f"share of new people who last at least their bound = {np.mean(true_wait[test] >= lower):.1%} (promised {1 - alpha:.0%})")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Pennsylvania and Weill Cornell Medicine', year: 2025,
      question: 'How long will a critically ill heart-failure patient survive, with a bound we can trust?',
      whatTheyDid: 'Researchers applied conformalized survival analysis to intensive-care records from the MIMIC-IV database to give each heart-failure patient a lower bound on survival time, and compared it with Cox and accelerated-failure-time models.',
      outcome: 'They report that the conformal bounds gave more reliable uncertainty than the traditional parametric models.',
      sourceTitle: 'Predicting survival time for critically ill patients with heart failure using conformalized survival analysis (AMIA Summits on Translational Science)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12150701/',
    },
  ],
  repos: [
    { fullName: 'zhimeir/cfsurvival', role: 'implements', module: 'cfsurv (in R)' },
  ],
  keyPaper: { title: 'Conformalized Survival Analysis', authors: 'Emmanuel J. Candès et al.', year: 2021, url: 'https://arxiv.org/abs/2103.09763' },
  fitsWhen: [
    'You need a bound with a stated reliability, such as 90%.',
    'You can use any prediction model, however complex.',
    'Some people have not left yet when you stop watching.',
  ],
  assumptions: [
      { text: 'New people look like the calibration people.' },
      { text: 'You hold back enough calibration people, in the hundreds, for a high promise.' },
      { text: 'Cut-off times do not depend on people\'s details, or you add extra weights.' },
  ],
  alternatives: [
      { id: 'xgboost-aft', pickWhen: 'When you only need a single predicted wait and no guarantee.' },
      { id: 'cox-ph', pickWhen: 'When you want the effect of each factor, not a bound for one person.' },
      { id: 'kaplan-meier-estimator', pickWhen: 'When you want the share still here for the whole group, not for one person.' },
  ],
  sandbox: {
    kind: 'conformal-survival', mode: 'illustrative', headline: 'coverage',
    prep: [
      'Split people into a training set and a calibration set before fitting.',
      'Record each person\'s watching time so cut-off times are known.',
      'Fix the promise level before you look at results.',
    ],
    sliderHelp: {
      level: { meaning: 'The share of people who should last at least the bound you quote.', fromData: 'Use the column that holds time until the event; pick the share of rows to cover, such as 90 percent.' },
      calib: { meaning: 'How many people you hold back to set the bound.', fromData: 'Count the people with known outcomes that the model did not train on.' },
      overconf: { meaning: 'How over-confident the model is. 1 means honest, below 1 means too sure.', fromData: 'Compare how often the model\'s bounds miss on held-back people.' },
      noise: { meaning: 'How spread out the waits are between similar people.', fromData: 'Look at how widely waits vary among customers on the same plan.' },
    },
    params: [
      { key: 'level', label: 'Reliability promised (%)', min: 50, max: 99, step: 1, default: 90 },
      { key: 'calib', label: 'People held back to calibrate', min: 20, max: 300, step: 1, default: 150 },
      { key: 'overconf', label: 'How over-confident the model is (1 = honest)', min: 0.3, max: 1.5, step: 0.1, default: 0.6 },
      { key: 'noise', label: 'How spread out the waits are', min: 0.2, max: 1.5, step: 0.1, default: 0.6 },
    ],
    labels: { coverage: 'Share who last at least the bound (%)', plainCoverage: 'Share with the plain model bound (%)', gap: 'Coverage vs promise (points)', level: 'Reliability promised (%)' },
    // Illustrative: waits are simulated with no one lost to censoring, so the censoring-weight step of the method is not run. The exact split-conformal quantile is used otherwise.
    compute: (p, rng) => conformalSurvRun(p, rng),
  },
};
export default detail;
