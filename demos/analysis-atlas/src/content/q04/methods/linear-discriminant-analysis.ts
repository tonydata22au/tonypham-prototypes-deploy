import type { MethodDetail } from '../../types';
import { classSliders, classify, gainRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'linear-discriminant-analysis',
  analogy: 'Picture the average person in each group as a pin on a map. Draw the line that sits exactly halfway between the pins, tilted to allow for how spread out the groups are. A new case is assigned to whichever side of the line it lands on.',
  formula: {
    latex: '\\delta_k(x) = x^{\\top}\\sym{S}{\\Sigma}^{-1}\\sym{m}{\\mu_k} - \\tfrac{1}{2}\\mu_k^{\\top}\\Sigma^{-1}\\mu_k + \\ln \\sym{pi}{\\pi_k}',
    symbols: {
      S: 'The spread of the inputs inside each group, pooled across groups (assumed the same for every group)',
      m: 'The average input values of group k',
      pi: 'How common group k is. A case goes to the group with the highest score δ',
    },
    substituted: (o) => `\\text{rows right: } ${tex(o.values.logistic, 0)}\\% \\to ${tex(o.values.method, 0)}\\%`,
  },
  howToUse: {
    inputs: ['One column with the group each row belongs to (two or more groups)', 'Number columns, each roughly bell-shaped within a group', 'More rows than input columns, and similar spread in each group'],
    steps: [
      'Check that each input looks roughly bell-shaped within each group, and that the groups spread out about equally.',
      'Fit the model: it estimates each group\'s average and one pooled spread.',
      'Score it on rows kept back, and read the confusion table to see which groups get mixed up.',
      'If the groups clearly spread differently, compare with QDA. If the inputs are not bell-shaped, compare with logistic regression.',
    ],
  },
  keyMetrics: [
    { name: 'Share called right on new rows', range: '0% to 100%', meaning: 'Compare it with always guessing the commonest group.' },
    { name: 'Confusion table', range: 'counts', meaning: 'Rows by true group and predicted group. Shows which groups it mixes up.' },
    { name: 'Group separation (Mahalanobis distance)', range: '0 and up', meaning: 'How far apart the group averages sit, measured in units of spread. Bigger is easier to classify.' },
  ],
  benefits: [
    'Very fast, and stable even with few rows.',
    'Handles more than two groups naturally.',
    'Can also squash many inputs down to a few useful ones.',
    'Few moving parts, so it is hard to overfit.',
  ],
  interpretingResults: {
    rules: gainRules('it beats a straight-line logistic regression here, which is rare: the groups are well-behaved bells and rows are scarce', 'logistic regression does better: the groups may not be bell-shaped or equally spread', 'it matches logistic regression, as expected for a straight dividing line'),
    answerTheQuestion: 'It is a good choice when the groups look like similar bell shapes with different centres. It is a weak choice when the dividing line needs to bend.',
    nextAction: 'Check accuracy on rows kept back. If it trails logistic regression or QDA, the bell-shape or equal-spread assumption is probably wrong.',
  },
  fitsWhen: ['You need a fast, stable classifier that works with few rows.', 'You have more than two groups.', 'You also want to squash many inputs into a few useful ones.'],
  assumptions: [
    { text: 'Each input is roughly bell-shaped within every group.', check: 'roughly-normal' },
    { text: 'Every group has enough rows, and more rows than input columns overall.', check: 'min-rows-per-group' },
    { text: 'No extreme values drag the group averages and spread.', check: 'no-extreme-outliers' },
    { text: 'Every group has about the same spread.' },
  ],
  alternatives: [
    { id: 'qda', pickWhen: 'When the groups differ in spread and the boundary should curve.' },
    { id: 'logistic-regression', pickWhen: 'When you do not want to assume bell shapes and have two groups.' },
  ],
  watchOutFor: [
    'It assumes every group has the same spread. If not, the line sits in the wrong place.',
    'Outliers drag the group averages and spread, so check for them first.',
    'The dividing line is straight. A curved boundary needs QDA or another method.',
    'With more input columns than rows it cannot be fitted without extra care.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(42)
a = rng.normal([0, 0], 1, (150, 2))
b = rng.normal([1.5, 1.0], 1, (150, 2))
X, y = np.vstack([a, b]), np.array([0] * 150 + [1] * 150)

X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=42)
model = LinearDiscriminantAnalysis().fit(X_tr, y_tr)
print(f"share right on rows kept back = {model.score(X_te, y_te):.2%}")
print("group averages:", model.means_.round(2).tolist())
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which of three customer segments does this new customer belong to?',
      whatTheyDid: 'A retailer uses discriminant analysis on spend, visit count and basket size from customers whose segment is already known. New customers are assigned to a segment on their first month of data, so marketing can tailor the welcome offer.',
    },
    {
      kind: 'typical',
      question: 'Is this company at risk of failing?',
      whatTheyDid: 'A credit team fits discriminant analysis on a handful of financial ratios from failed and healthy firms, and turns the score into a watch list of firms near the dividing line.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.discriminant_analysis.LinearDiscriminantAnalysis' },
  ],
  sandbox: {
    prep: ['Fill or flag empty cells in the input columns, and write down how you did it.', 'Check for extreme values in each input and decide whether to cap them.', 'Count rows in each group; merge or drop groups with very few.'],
    kind: 'lda', mode: 'illustrative', headline: 'gain',
    params: classSliders(0.3),
    labels: { gain: 'Rows right vs logistic regression (points)', logistic: 'Logistic regression: rows right (%)', method: 'LDA: rows right (%)', ceiling: 'Best possible rule: rows right (%)' },
    // Illustrative: LDA's accuracy is a made-up blend toward the best rule. The logistic regression it is compared with is a real fit.
    compute: (p, rng) => classify(p, rng, (q) => 0.15 * (1 - q.n / 300)),
  },
};
export default detail;
