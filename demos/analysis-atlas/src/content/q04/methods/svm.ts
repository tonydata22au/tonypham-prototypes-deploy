import type { MethodDetail } from '../../types';
import { classSliders, classify, gainRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'svm',
  analogy: 'Picture two crowds on a field and a rope laid between them. The best rope sits as far as possible from the nearest person on each side, so it has the widest safe gap. The few people at the edge of each crowd hold the rope in place, and those are the support vectors.',
  formula: {
    latex: '\\min_{w,b}\; \\tfrac{1}{2}\\lVert w \\rVert^{2} + \\sym{C}{C}\\sum_i \\max\\big(0,\; 1 - y_i (w^{\\top}\\phi(x_i) + b)\\big)',
    symbols: {
      C: 'The cost of a row on the wrong side. A big C bends the rope to catch every row, a small C keeps it smooth and tolerates some mistakes',
    },
    substituted: (o) => `\\text{rows right: } ${tex(o.values.logistic, 0)}\\% \\to ${tex(o.values.method, 0)}\\%`,
  },
  howToUse: {
    inputs: ['One column with the group (two or more)', 'Number columns, all put on the same scale', 'A few hundred to a few thousand rows works best'],
    steps: [
      'Put every input on the same scale first, or large-valued columns will dominate.',
      'Start with a smooth curved kernel (RBF) and a cost C of about 1. Use a plain straight kernel if you have many columns and few rows.',
      'Try a grid of C values, and of the curve setting gamma for RBF, scoring each on rows kept back.',
      'Check the final model on rows never used for tuning. If you need chances, add calibration.',
    ],
  },
  keyMetrics: [
    { name: 'Share called right on new rows', range: '0% to 100%', meaning: 'The honest test. Compare it with logistic regression.' },
    { name: 'Number of support vectors', range: '1 and up', meaning: 'Rows that hold the boundary in place. A high share of all rows suggests the model is too complex or the groups overlap heavily.' },
    { name: 'Best cost C and gamma', range: 'positive numbers', meaning: 'Found by trying a grid on rows kept back. Large values overfit, small values underfit.' },
  ],
  benefits: [
    'Can draw very flexible boundaries through a kernel.',
    'Works well on many input columns and modest numbers of rows.',
    'Keeps only the edge rows, so the final model can be small.',
    'A solid default for smaller classification problems, such as text and images.',
  ],
  interpretingResults: {
    rules: gainRules('the SVM beats a straight-line logistic regression: the boundary needs to bend and the settings are about right', 'logistic regression does better: the settings (C and gamma) are off, or there are too few rows', 'the SVM matches logistic regression: the dividing line is close to straight'),
    answerTheQuestion: 'Yes, use an SVM when a flexible boundary helps and you have the time to tune it. Otherwise logistic regression is simpler.',
    nextAction: 'Tune C and gamma with cross-validation, then compare with logistic regression and a tree model. Calibrate the scores if you need real chances.',
  },
  fitsWhen: ['You have many input columns and a modest number of rows.', 'You want a flexible boundary through a kernel.', 'You want a solid default for smaller problems such as text and images.'],
  assumptions: [
    { text: 'There are a few hundred to a few thousand rows; training time grows fast beyond that.' },
    { text: 'Inputs are rescaled, and C and gamma are tuned, not left at defaults.' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When you need chances and a model you can explain.' },
    { id: 'random-forest', pickWhen: 'When you have thousands of rows and mixed column types.' },
  ],
  watchOutFor: [
    'It does not give chances directly. A sigmoid on top (Platt scaling) adds them, at extra cost.',
    'Training time grows fast with the number of rows. Very big tables need another method.',
    'Results depend heavily on rescaling the inputs and on C and gamma.',
    'It is hard to explain which inputs matter, except with a straight kernel.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

rng = np.random.default_rng(42)
X = rng.normal(size=(300, 2))
y = (X[:, 0] + 1.5 * (X[:, 1] ** 2 - 1) + rng.normal(0, 0.8, 300) > 0).astype(int)

X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=42)
model = make_pipeline(StandardScaler(), SVC(kernel="rbf", C=1.0)).fit(X_tr, y_tr)
print(f"share right on rows kept back = {model.score(X_te, y_te):.2%}")
print("support vectors per group:", model[-1].n_support_.tolist())
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which category does this document belong to?',
      whatTheyDid: 'A news team turns each article into word counts and trains an SVM with a straight kernel on past, labelled articles. It handles tens of thousands of word columns, and new articles get a category suggestion for an editor to confirm.',
    },
    {
      kind: 'typical',
      question: 'Which of these customer messages are complaints?',
      whatTheyDid: 'A support team trains an SVM on a few thousand hand-labelled messages. The complaint flag sends messages to a priority queue, and the team retunes C when the share of mislabelled messages creeps up.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.svm.SVC' },
  ],
  sandbox: {
    prep: ['Put every input column on the same scale, for example by dividing each by its spread.', 'Fill or flag empty cells in the input columns, and write down how you did it.', 'Keep rows aside to choose C and gamma.'],
    kind: 'svm', mode: 'illustrative', headline: 'gain',
    params: [...classSliders(1.5), { key: 'cost', label: 'Cost of a wrong-side row (C)', min: 0.1, max: 10, step: 0.1, default: 1, meaning: 'How heavily a row on the wrong side is penalised.', fromData: 'Count the rows in your file; compare scores on rows held back, as noisier data needs a lower cost.' }],
    labels: { gain: 'Rows right vs logistic regression (points)', logistic: 'Logistic regression: rows right (%)', method: 'SVM: rows right (%)', ceiling: 'Best possible rule: rows right (%)' },
    // Illustrative: the SVM's accuracy is a made-up blend toward the best rule, best near C = 1. The logistic regression it is compared with is a real fit.
    compute: (p, rng) => classify(p, rng, (q) => 0.9 * Math.min(1, q.n / 100) * Math.max(0, 1 - Math.abs(Math.log10(q.cost)) / 2.5)),
  },
};
export default detail;
