import { elasticNet } from '../../../lib/stats/regression';
import type { MethodDetail } from '../../types';
import { coefBars, mistakeRules, picks, sparseData, tex } from '../sim';

const detail: MethodDetail = {
  id: 'lasso',
  analogy: 'You are packing a small bag for a long trip and have 50 things you might need. Lasso charges a fee for every item you pack, and the fee grows with the size of what you pack. Items that earn their keep stay. The rest are left at home, with a weight of exactly zero.',
  formula: {
    latex: '\\sym{b}{\\hat{\\beta}_{\\text{lasso}}} = \\arg\\min_{\\beta}\; \\sym{rss}{\\sum_i (y_i - \\hat{y}_i)^2} \;+\; \\sym{a}{\\alpha} \\sum_j |\\sym{bj}{\\beta_j}|',
    symbols: {
      b: 'The weights lasso picks, one per input',
      rss: 'The total squared miss between the real numbers and the predictions',
      a: 'The penalty strength. 0 gives plain least squares; bigger values drop more inputs',
      bj: 'The weight on input j. Lasso can shrink it to exactly 0, which drops the input',
    },
    substituted: (o, p) => `\\alpha = ${tex(p.alpha)}: \;${tex(o.values.kept, 0)} \\text{ of } 8 \\text{ inputs kept}`,
  },
  howToUse: {
    inputs: ['One column of numbers to predict', 'Many input columns, some of which probably do not matter', 'Inputs on a similar scale (divide each by its spread first)'],
    steps: [
      'Put all inputs on the same scale, so the penalty treats them fairly.',
      'Fit lasso over a range of penalty strengths. As the strength rises, more weights hit exactly 0.',
      'Pick the strength with the best score on rows kept back (cross-validation does this).',
      'Read off the inputs that kept a non-zero weight. Those are the ones the model uses.',
    ],
  },
  keyMetrics: [
    { name: 'Inputs kept', range: '0 to the number of inputs', meaning: 'How many inputs have a weight that is not exactly 0.' },
    { name: 'Penalty strength (alpha)', range: '0 and up', meaning: '0 is plain least squares. Bigger values drop more inputs.' },
    { name: 'Error on kept-back rows', range: '0 and up', meaning: 'The score that chooses alpha. Too much penalty drops real inputs and the score worsens.' },
  ],
  benefits: [
    'Picks inputs and fits the model in one step, and gives a short list.',
    'Works with more inputs than rows.',
    'Simple models are easy to explain and to check.',
  ],
  interpretingResults: {
    rules: mistakeRules(
      'the right inputs were kept and the useless ones dropped',
      'close: one or two inputs were kept or dropped wrongly',
      'many wrong picks: the penalty is too weak (junk kept) or too strong (real inputs dropped)'),
    answerTheQuestion: 'Yes, the kept inputs are the ones lasso thinks matter. Trust the list more when it stays the same on a fresh sample of rows, and less when inputs overlap.',
    nextAction: 'Re-run lasso on a few random samples of your rows. Keep the inputs that survive every time. If inputs overlap a lot, try Elastic Net.',
  },
  fitsWhen: ['You have many input columns and suspect most do not matter.', 'You want a short list that is easy to explain and check.', 'You may have more inputs than rows.'],
  assumptions: [
    { text: 'The outcome is a number on a scale with equal steps, such as revenue or hours.', check: 'interval-scale' },
    { text: 'Inputs sit on a similar scale, since the penalty depends on scale.' },
    { text: 'Inputs do not overlap heavily, or lasso keeps one at random and drops the rest.' },
  ],
  alternatives: [
    { id: 'elastic-net', pickWhen: 'When several inputs overlap and you want lookalike inputs kept together.' },
    { id: 'ridge', pickWhen: 'When you want to keep every input and only steady their weights.' },
  ],
  watchOutFor: [
    'When inputs overlap, lasso keeps one at random and drops the rest. Which one it keeps can change with the data.',
    'The kept weights are shrunk, so they are biased toward 0.',
    'The penalty depends on scale. Put inputs on the same scale first.',
    'A list chosen and scored on the same rows looks better than it is.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import Lasso

rng = np.random.default_rng(42)
X = rng.normal(size=(80, 8))
true = np.array([3.0, -2.0, 2.5, 0, 0, 0, 0, 0])  # only three inputs matter
y = X @ true + rng.normal(0, 1.5, 80)

fit = Lasso(alpha=0.3).fit(X, y)
print("true weights ", true)
print("lasso weights", fit.coef_.round(2))
print("inputs kept  ", np.flatnonzero(fit.coef_))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University Hospital Basel and ETH Zurich', year: 2020,
      question: 'Can one general model predict which patients will be readmitted unplanned after discharge, or do we need a separate model for each disease?',
      whatTheyDid: 'Researchers trained a random forest, an L1-regularised logistic regression (lasso) and a neural network on electronic health records from one tertiary care centre, to predict unplanned readmission within 18 days of discharge.',
      outcome: 'They report that accurate prediction of readmissions can be obtained by general, disease-independent models.',
      sourceTitle: 'A comparison of general and disease-specific machine learning models for the prediction of unplanned hospital readmissions (JAMIA, PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7973448',
    },
    {
      kind: 'typical',
      question: 'Which of 300 customer attributes predict who will cancel?',
      whatTheyDid: 'A subscription team fits lasso to 300 columns for 2,000 customers. About 20 columns keep a non-zero weight, and that short list becomes the dashboard the retention team watches.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.linear_model.Lasso' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.regression.linear_model.OLS.fit_regularized (L1_wt=1)' },
  ],
  sandbox: {
    prep: ['Put every input column on the same scale, for example by dividing each by its spread.', 'Fill or flag empty cells in the input columns, and write down how you did it.', 'Keep rows aside to choose the penalty; do not score on the same rows.'],
    kind: 'lasso', mode: 'real', headline: 'kept',
    params: [
      { key: 'alpha', label: 'Penalty strength (alpha)', min: 0, max: 1.5, step: 0.05, default: 0.3, meaning: 'How hard the penalty pulls weights toward zero.', fromData: 'Count the columns you feed in; more columns need a stronger penalty. Compare scores on rows held back.' },
      { key: 'k', label: 'How many of the 8 inputs truly matter', min: 1, max: 6, step: 1, default: 3, meaning: 'How many of the 8 inputs truly drive the outcome.', fromData: 'Count of input columns you or a domain expert believe really move the outcome.' },
      { key: 'noise', label: 'Scatter in the outcome', min: 0, max: 4, step: 0.25, default: 1.5, meaning: 'How far outcomes scatter around the typical pattern.', fromData: 'Standard deviation of the gaps left after fitting a simple trend to your outcome.' },
      { key: 'n', label: 'Number of rows', min: 20, max: 200, step: 10, default: 80, meaning: 'How many rows are available to learn from.', fromData: 'The number of filled rows in your table (COUNT(*)).' },
      { key: 'corr', label: 'How much the inputs overlap', min: 0, max: 0.9, step: 0.05, default: 0.2, meaning: 'How strongly the input columns move together.', fromData: 'Correlation between your input columns; check pairs above 0.7.' },
    ],
    labels: { kept: 'Inputs kept', mistakes: 'Wrong picks', missed: 'Real inputs dropped', wrong: 'Useless inputs kept' },
    compute: (p, rng) => {
      const { X, y, beta } = sparseData(p, rng, Math.round(p.k));
      const fit = elasticNet(X, y, p.alpha, 1);
      return { values: picks(fit.coef, beta), chart: coefBars(['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8'], [['true', beta], ['lasso', fit.coef]]) };
    },
  },
};
export default detail;
