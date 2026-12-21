import { elasticNet } from '../../../lib/stats/regression';
import type { MethodDetail } from '../../types';
import { coefBars, mistakeRules, picks, sparseData, tex } from '../sim';

const detail: MethodDetail = {
  id: 'elastic-net',
  analogy: 'Lasso packs one item from each set of lookalikes and leaves the rest, a bit at random. Ridge packs every lookalike at a smaller size. Elastic Net lets you turn a dial between the two: pack the whole set of lookalikes together, and still leave out the items that do nothing.',
  formula: {
    latex: '\\sym{b}{\\hat{\\beta}_{\\text{EN}}} = \\arg\\min_{\\beta}\; \\sym{rss}{\\sum_i (y_i - \\hat{y}_i)^2} + \\sym{a}{\\alpha}\\Big(\\sym{r}{\\rho}\\sum_j |\\beta_j| + \\dfrac{1-\\rho}{2}\\sum_j \\beta_j^{2}\\Big)',
    symbols: {
      b: 'The weights Elastic Net picks, one per input',
      rss: 'The total squared miss between the real numbers and the predictions',
      a: 'The overall penalty strength. 0 gives plain least squares',
      r: 'The mix between the two penalties. 1 is all lasso (drops inputs), 0 is all ridge (shrinks only)',
    },
    substituted: (o, p) => `\\alpha = ${tex(p.alpha)},\; \\rho = ${tex(p.mix)}: \;${tex(o.values.kept, 0)} \\text{ inputs kept}`,
  },
  howToUse: {
    inputs: ['One column of numbers to predict', 'Many input columns, some of which overlap and some of which do not matter', 'Inputs on a similar scale'],
    steps: [
      'Put all inputs on the same scale.',
      'Try a small grid: a few mix values from 0.1 to 1 and a range of penalty strengths.',
      'Score each pair on rows kept back (cross-validation does this).',
      'Pick the best pair and read the inputs that kept a non-zero weight. Lookalike inputs tend to be kept or dropped together.',
    ],
  },
  keyMetrics: [
    { name: 'Mix (l1 ratio)', range: '0 to 1', meaning: '1 acts like lasso, 0 acts like ridge. Values between keep groups of overlapping inputs together.' },
    { name: 'Penalty strength (alpha)', range: '0 and up', meaning: 'How hard the weights are squeezed overall.' },
    { name: 'Inputs kept', range: '0 to the number of inputs', meaning: 'How many inputs have a weight that is not exactly 0.' },
  ],
  benefits: [
    'Drops useless inputs like lasso, yet copes with overlapping inputs like ridge.',
    'Keeps whole groups of lookalike inputs instead of an arbitrary one.',
    'Works when there are more inputs than rows.',
  ],
  interpretingResults: {
    rules: mistakeRules(
      'the right inputs were kept and the useless ones dropped',
      'close: one or two inputs were kept or dropped wrongly',
      'many wrong picks: lower the penalty if real inputs were dropped, raise it or the mix if junk was kept'),
    answerTheQuestion: 'Yes, the kept inputs are the ones the model uses. Lookalike inputs are kept together, so a group is a clue to a shared driver.',
    nextAction: 'Cross-validate over both the mix and the strength. If the best mix lands near 1, plain Lasso is enough. Near 0, plain Ridge is enough.',
  },
  fitsWhen: ['You have many input columns and some overlap each other.', 'You want useless inputs dropped and lookalike inputs kept together.', 'You may have more inputs than rows.'],
  assumptions: [
    { text: 'The outcome is a number on a scale with equal steps, such as revenue or hours.', check: 'interval-scale' },
    { text: 'Inputs sit on a similar scale, or the penalty squashes the big-number columns.' },
    { text: 'The mix and strength were chosen on rows other than the ones you score on.' },
  ],
  alternatives: [
    { id: 'lasso', pickWhen: 'When your inputs do not overlap and you want the shortest list of inputs.' },
    { id: 'ridge', pickWhen: 'When you want to keep every input and only steady their weights.' },
  ],
  watchOutFor: [
    'You tune two knobs instead of one, so it takes more computing and more care.',
    'The penalty depends on scale. Put inputs on the same scale first.',
    'Kept weights are shrunk, so they are biased toward 0 on purpose.',
    'A mix and strength chosen on the same rows you score on will look better than they are.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import ElasticNet

rng = np.random.default_rng(42)
n = 80
shared = rng.normal(size=n)
X = np.column_stack([0.8 * shared + 0.6 * rng.normal(size=n) for _ in range(8)])
true = np.array([3.0, -2.0, 2.5, 1.5, 0, 0, 0, 0])  # the first four matter
y = X @ true + rng.normal(0, 1.5, n)

fit = ElasticNet(alpha=0.3, l1_ratio=0.5).fit(X, y)
print("true weights       ", true)
print("elastic net weights", fit.coef_.round(2))
print("inputs kept        ", np.flatnonzero(fit.coef_))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which of many overlapping marketing channels drive sign-ups?',
      whatTheyDid: 'A growth team has 40 channel and campaign columns, many of which rise and fall together. Lasso keeps a different one each time they re-run it. Elastic Net keeps the related ones together and gives a stable shortlist.',
    },
    {
      kind: 'typical',
      question: 'Which blood markers predict recovery time?',
      whatTheyDid: 'A hospital analyst has 200 markers for 150 patients, with many that move together. Elastic Net picks groups of related markers and drops the rest, giving a short list for a clinician to review.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.linear_model.ElasticNet' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.regression.linear_model.OLS.fit_regularized (L1_wt between 0 and 1)' },
  ],
  sandbox: {
    prep: ['Put every input column on the same scale, for example by dividing each by its spread.', 'Fill or flag empty cells in the input columns, and write down how you did it.', 'Keep rows aside to choose the mix and strength; do not score on the same rows.'],
    kind: 'elastic-net', mode: 'real', headline: 'kept',
    params: [
      { key: 'alpha', label: 'Penalty strength (alpha)', min: 0, max: 1.5, step: 0.05, default: 0.3, meaning: 'How hard the penalty pulls weights toward zero.', fromData: 'Count the columns you feed in; more columns need a stronger penalty. Compare scores on rows held back.' },
      { key: 'mix', label: 'Mix (0 = ridge, 1 = lasso)', min: 0, max: 1, step: 0.1, default: 0.5, meaning: 'The blend between ridge (0) and lasso (1) penalties.', fromData: 'Count the columns you feed in; try 0.2, 0.5 and 0.8 and compare scores on rows held back.' },
      { key: 'corr', label: 'How much the inputs overlap', min: 0, max: 0.95, step: 0.05, default: 0.7, meaning: 'How strongly the input columns move together.', fromData: 'Correlation between your input columns; check pairs above 0.7.' },
      { key: 'noise', label: 'Scatter in the outcome', min: 0, max: 4, step: 0.25, default: 1.5, meaning: 'How far outcomes scatter around the typical pattern.', fromData: 'Standard deviation of the gaps left after fitting a simple trend to your outcome.' },
      { key: 'n', label: 'Number of rows', min: 20, max: 200, step: 10, default: 80, meaning: 'How many rows are available to learn from.', fromData: 'The number of filled rows in your table (COUNT(*)).' },
    ],
    labels: { kept: 'Inputs kept', mistakes: 'Wrong picks', missed: 'Real inputs dropped', wrong: 'Useless inputs kept' },
    compute: (p, rng) => {
      const { X, y, beta } = sparseData(p, rng, 4); // the first four inputs matter
      const fit = elasticNet(X, y, p.alpha, p.mix);
      return { values: picks(fit.coef, beta), chart: coefBars(['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8'], [['true', beta], ['elastic net', fit.coef]]) };
    },
  },
};
export default detail;
