import { ridge } from '../../../lib/stats/regression';
import { ols } from '../../../lib/stats/ols';
import type { MethodDetail, VerdictRule } from '../../types';
import { coefBars, picks, sparseData, tex } from '../sim';

const rules: VerdictRule[] = [
  { when: 'ridge cuts the error in the weights by more than a tenth', metric: 'better', op: 'gt', value: 0.1, means: 'ridge landed clearly closer to the true weights than plain least squares' },
  { when: 'ridge makes the weights more than a tenth worse', metric: 'better', op: 'lt', value: -0.1, means: 'the penalty is too strong: plain least squares landed closer' },
  { when: 'the two are within a tenth of each other', metric: 'better', op: 'abs-lt', value: 0.1, means: 'both land about equally close: the penalty is not doing much here' },
];

const detail: MethodDetail = {
  id: 'ridge',
  analogy: 'Ten friends split a restaurant bill and each guesses what the others ordered. Without a rule, two friends who always order together can end up with wild guesses: one is billed far too much, the other far too little. Ridge adds a rule "keep every guess modest", so the pair share the cost evenly.',
  formula: {
    latex: '\\sym{b}{\\hat{\\beta}_{\\text{ridge}}} = \\arg\\min_{\\beta}\; \\sym{rss}{\\sum_i (y_i - \\hat{y}_i)^2} \;+\; \\sym{a}{\\alpha} \\sum_j \\sym{bj}{\\beta_j^{2}}',
    symbols: {
      b: 'The weights ridge picks, one per input',
      rss: 'The total squared miss between the real numbers and the predictions',
      a: 'The penalty strength. 0 gives plain least squares; bigger values shrink the weights harder',
      bj: 'The weight on input j. Ridge shrinks it toward 0 but never to exactly 0',
    },
    substituted: (o, p) => `\\alpha = ${tex(p.alpha, 1)}: \;\\text{weight error } ${tex(o.values.olsErr)} \\to ${tex(o.values.ridgeErr)}`,
  },
  howToUse: {
    inputs: ['One column of numbers to predict', 'Several input columns, especially ones that overlap', 'Inputs on a similar scale (divide each by its spread first)'],
    steps: [
      'Put all inputs on the same scale, so the penalty treats them fairly.',
      'Try a range of penalty strengths from small to large.',
      'For each strength, fit ridge and score it on rows kept back (cross-validation does this for you).',
      'Pick the strength with the best score on the kept-back rows and read the shrunken weights.',
    ],
  },
  keyMetrics: [
    { name: 'Penalty strength (alpha)', range: '0 and up', meaning: '0 is plain least squares. Larger values pull every weight closer to 0.' },
    { name: 'Error on kept-back rows', range: '0 and up', meaning: 'The score that chooses alpha. It falls, then rises again if alpha is too big.' },
    { name: 'Weight error vs the truth', range: '0 and up', meaning: 'Only known on simulated data. It shows ridge pulling weights nearer the truth.' },
  ],
  benefits: [
    'Keeps weights steady when inputs overlap, where plain least squares jumps around.',
    'Works when there are more inputs than rows.',
    'One clear knob, and a closed-form answer, so it is fast.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Yes, ridge helps when it scores better than plain least squares on rows kept back. The gain is biggest with overlapping inputs, few rows and plenty of noise.',
    nextAction: 'Choose alpha by cross-validation. If you also want to drop useless inputs, try Lasso or Elastic Net.',
  },
  fitsWhen: ['Your input columns overlap, and plain least squares jumps around.', 'You may have more inputs than rows.', 'You want one clear setting and a fast fit.'],
  assumptions: [
    { text: 'The outcome is a number on a scale with equal steps, such as revenue or hours.', check: 'interval-scale' },
    { text: 'Inputs sit on a similar scale, or the big-number columns get squashed.' },
    { text: 'The strength was chosen on rows other than the ones you score on.' },
  ],
  alternatives: [
    { id: 'lasso', pickWhen: 'When you want a short list of inputs, with the useless ones dropped.' },
    { id: 'ols-regression', pickWhen: 'When your inputs do not overlap and you want plain per-unit effects.' },
  ],
  watchOutFor: [
    'Ridge never sets a weight to exactly 0, so it does not pick inputs for you.',
    'The penalty depends on scale. Put inputs on the same scale first, or the big-number inputs get squashed unfairly.',
    'Shrunken weights are biased on purpose. They are not the plain "per unit" effects.',
    'A strength picked on the same rows you fit on will be too small.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LinearRegression, Ridge

rng = np.random.default_rng(42)
n = 30
shared = rng.normal(size=n)
X = np.column_stack([0.8 * shared + 0.6 * rng.normal(size=n) for _ in range(5)])
true = np.array([3.0, -2.0, 1.5, 1.0, -1.0])
y = X @ true + rng.normal(0, 3, n)

plain = LinearRegression().fit(X, y)
shrunk = Ridge(alpha=5.0).fit(X, y)
print("true      ", true)
print("plain OLS ", plain.coef_.round(2))
print("ridge     ", shrunk.coef_.round(2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which of many overlapping signals drive house prices?',
      whatTheyDid: 'A valuation team has floor area, rooms, bedrooms and bathrooms, which all rise together. Plain regression gives odd signs on some of them, so they switch to ridge and pick the penalty on kept-back sales. The weights become stable and the predictions improve.',
    },
    {
      kind: 'typical',
      question: 'Can we predict a score from hundreds of survey answers with only a few hundred people?',
      whatTheyDid: 'A research team fits ridge to answers that overlap heavily and have nearly as many columns as people. Least squares cannot even run here; ridge gives a stable model they can test on a held-out group.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.linear_model.Ridge' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.regression.linear_model.OLS.fit_regularized (L1_wt=0)' },
  ],
  sandbox: {
    prep: ['Put every input column on the same scale, for example by dividing each by its spread.', 'Fill or flag empty cells in the input columns, and write down how you did it.', 'Keep rows aside to choose the penalty strength.'],
    kind: 'ridge', mode: 'real', headline: 'better',
    params: [
      { key: 'alpha', label: 'Penalty strength (alpha)', min: 0, max: 30, step: 0.5, default: 5, meaning: 'How hard the penalty pulls weights toward zero.', fromData: 'Count the columns you feed in; more columns need a stronger penalty. Compare scores on rows held back.' },
      { key: 'corr', label: 'How much the inputs overlap', min: 0, max: 0.95, step: 0.05, default: 0.8, meaning: 'How strongly the input columns move together.', fromData: 'Correlation between your input columns; check pairs above 0.7.' },
      { key: 'noise', label: 'Scatter in the outcome', min: 0, max: 6, step: 0.5, default: 3, meaning: 'How far outcomes scatter around the typical pattern.', fromData: 'Standard deviation of the gaps left after fitting a simple trend to your outcome.' },
      { key: 'n', label: 'Number of rows', min: 12, max: 100, step: 2, default: 20, meaning: 'How many rows are available to learn from.', fromData: 'The number of filled rows in your table (COUNT(*)).' },
      { key: 'p', label: 'Number of inputs', min: 2, max: 8, step: 1, default: 6, meaning: 'How many input columns the model sees.', fromData: 'Count of input columns in your table.' },
    ],
    labels: { better: 'Share of weight error cut by ridge', olsErr: 'Plain least squares error', ridgeErr: 'Ridge error' },
    compute: (p, rng) => {
      const { X, y, beta, cols } = sparseData(p, rng, 8);
      const names = ['b0', ...beta.map((_, j) => `b${j + 1}`)];
      let plain: number[];
      try { const r = ols(X.map((row) => [1, ...row]), y, names); plain = names.slice(1).map((k) => r.coef[k]); } catch { plain = beta.map(() => NaN); }
      const rr = ridge(X, y, p.alpha), olsErr = picks(plain, beta).coefErr, ridgeErr = picks(rr.coef, beta).coefErr;
      return { values: { better: (olsErr - ridgeErr) / olsErr, olsErr, ridgeErr }, chart: coefBars(['x1', 'x2', 'x3', 'x4'].slice(0, cols), [['true', beta], ['plain', plain], ['ridge', rr.coef]]) };
    },
  },
};
export default detail;
