import type { MethodDetail } from '../../types';
import { classSliders, classify, gainRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'qda',
  analogy: 'LDA draws a straight line halfway between two groups. QDA lets each group have its own shape: one tight cluster, one wide cloud. The dividing line then curves around the tighter group, like a fence bent around a small flock.',
  formula: {
    latex: '\\delta_k(x) = -\\tfrac{1}{2}\\ln|\\sym{S}{\\Sigma_k}| - \\tfrac{1}{2}(x-\\sym{m}{\\mu_k})^{\\top}\\Sigma_k^{-1}(x-\\mu_k) + \\ln \\sym{pi}{\\pi_k}',
    symbols: {
      S: 'The spread of the inputs inside group k. Unlike LDA, each group has its own',
      m: 'The average input values of group k',
      pi: 'How common group k is. A case goes to the group with the highest score δ',
    },
    substituted: (o) => `\\text{rows right: } ${tex(o.values.logistic, 0)}\\% \\to ${tex(o.values.method, 0)}\\%`,
  },
  howToUse: {
    inputs: ['One column with the group each row belongs to', 'Number columns, roughly bell-shaped within each group', 'Enough rows in every group to estimate its own spread, at least several times the number of input columns'],
    steps: [
      'Check that each group has a clearly different spread. If the spreads match, use LDA.',
      'Fit QDA: it estimates an average and a full spread for every group.',
      'Score it on rows kept back, and compare with LDA and logistic regression.',
      'If it overfits, add a little regularisation (shrink each group\'s spread toward the pooled one).',
    ],
  },
  keyMetrics: [
    { name: 'Share called right on new rows', range: '0% to 100%', meaning: 'The honest test. Compare it with LDA to see whether the extra flexibility paid off.' },
    { name: 'Rows per group', range: '1 and up', meaning: 'QDA needs enough rows in every group to estimate that group\'s spread. Tiny groups give wild boundaries.' },
    { name: 'Ratio of group spreads', range: '1 and up', meaning: 'Near 1 means the groups spread alike and LDA will do. Far above 1 favours QDA.' },
  ],
  benefits: [
    'Curved boundaries with no manual feature work.',
    'Captures groups that differ in spread, not only in centre.',
    'Still fast, with a closed-form fit.',
    'A natural next step when LDA is close but not quite right.',
  ],
  interpretingResults: {
    rules: gainRules('QDA beats a straight-line logistic regression: the dividing line really does bend', 'logistic regression does better: QDA is overfitting, usually from too few rows', 'QDA matches logistic regression: the dividing line is close to straight'),
    answerTheQuestion: 'Yes, use QDA when groups clearly differ in spread and you have plenty of rows in each. Otherwise a simpler model is safer.',
    nextAction: 'Compare QDA with LDA on rows kept back. If the gain is small, prefer LDA: fewer numbers to estimate and less risk.',
  },
  fitsWhen: ['Groups differ in spread, not only in centre.', 'You want a curved boundary with no manual feature work.', 'Linear discriminant analysis is close but not quite right.'],
  assumptions: [
    { text: 'Each input is roughly bell-shaped within every group.', check: 'roughly-normal' },
    { text: 'Every group has several times more rows than input columns.', check: 'min-rows-per-group' },
    { text: 'No two input columns are near copies of each other.' },
  ],
  alternatives: [
    { id: 'linear-discriminant-analysis', pickWhen: 'When groups have similar spread or you have few rows per group.' },
    { id: 'svm', pickWhen: 'When the boundary is curved but the bell-shape assumption fails.' },
  ],
  watchOutFor: [
    'It needs many more numbers than LDA (a full spread per group), so small groups cause overfitting.',
    'It is sensitive to inputs that are not bell-shaped.',
    'It breaks when two input columns are near copies of each other.',
    'A flexible boundary can look good on training rows and fail on new ones.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.discriminant_analysis import QuadraticDiscriminantAnalysis
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(42)
tight = rng.normal([0, 0], 0.6, (150, 2))
wide = rng.normal([0, 0], 2.0, (150, 2))
X, y = np.vstack([tight, wide]), np.array([0] * 150 + [1] * 150)

X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=42)
model = QuadraticDiscriminantAnalysis().fit(X_tr, y_tr)
print(f"share right on rows kept back = {model.score(X_te, y_te):.2%}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Is this sensor reading from a healthy or a faulty machine?',
      whatTheyDid: 'A plant team has many readings from healthy machines, tightly clustered, and a few from faulty ones, spread widely. QDA gives a curved boundary around the healthy cluster that LDA cannot, and flags readings outside it.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.discriminant_analysis.QuadraticDiscriminantAnalysis' },
  ],
  sandbox: {
    prep: ['Fill or flag empty cells in the input columns, and write down how you did it.', 'Count rows in each group; merge or drop groups with very few.', 'Remove input columns that nearly duplicate another.'],
    kind: 'qda', mode: 'illustrative', headline: 'gain',
    params: classSliders(1.5),
    labels: { gain: 'Rows right vs logistic regression (points)', logistic: 'Logistic regression: rows right (%)', method: 'QDA: rows right (%)', ceiling: 'Best possible rule: rows right (%)' },
    // Illustrative: QDA's accuracy is a made-up blend toward the best rule, weaker with few rows. The logistic regression it is compared with is a real fit.
    compute: (p, rng) => classify(p, rng, (q) => 0.9 * Math.min(1, q.n / 150)),
  },
};
export default detail;
