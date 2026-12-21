import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'tabpfn',
  analogy: 'Think of a chess player who has studied millions of practice games. Shown a new position, they do not start from scratch: they recognise the pattern. TabPFN has "studied" millions of made-up tables in advance. Give it your small table, and it predicts straight away, with no training run of your own.',
  formula: {
    latex: 'p(\\sym{y}{y_{\\text{new}}} \\mid x_{\\text{new}}, \\sym{D}{D}) = \\text{Transformer}_{\\theta}\\big(x_{\\text{new}},\\, D\\big)',
    symbols: {
      y: 'The answer for the new row, given as a full spread of chances rather than one number',
      D: 'Your table of rows with known answers, passed in as context. The network\'s weights θ are fixed in advance, so there is nothing to tune',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column to predict (a category or a number)', 'A small to medium table of number and category columns, with gaps allowed', 'A GPU helps for bigger tables, or use the hosted API'],
    steps: [
      'Keep the table within the model\'s size limits (check the current limits on rows and columns).',
      'Call fit with your training rows. This only stores the table as context: no training happens.',
      'Call predict on the new rows, and read the chances or the predicted number.',
      'Compare the score on rows kept back with a tuned boosted-tree model. Use TabPFN when it matches or beats it with far less work.',
    ],
  },
  keyMetrics: [
    { name: 'Held-back score', range: 'depends on the score you chose', meaning: 'The number that decides everything. Compare it with a tuned XGBoost or LightGBM run.' },
    { name: 'Time to a prediction', range: 'seconds', meaning: 'Usually seconds on small tables. Large tables or CPUs slow it down.' },
    { name: 'Table size', range: 'rows × columns', meaning: 'It is built for small and medium tables. Check the current limits before using it on big ones.' },
  ],
  benefits: [
    'Strong predictions on small tables with no tuning.',
    'No training run, and it handles gaps and category columns itself.',
    'Gives a full spread of likely answers, not only one number.',
    'A fast way to set a high baseline before building anything heavier.',
  ],
  interpretingResults: {
    rules: closerRules(
      'TabPFN landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: the table is too wide or too noisy for the pre-trained model',
      'both land about equally close: TabPFN adds little on this pattern'),
    answerTheQuestion: 'Yes, try TabPFN first when you have a small table and want a strong result fast. For very large tables, boosted trees are still the safer choice.',
    nextAction: 'Run it next to a tuned boosted-tree model on the same held-back rows. Keep whichever wins, and prefer the one you can explain when they tie.',
  },
  fitsWhen: ['Your table is small or medium.', 'You want a strong baseline before building anything heavier.', 'You want a full spread of likely answers, not one number.'],
  assumptions: [
    { text: 'The table is small enough for the model; very big ones are slower or out of range.' },
    { text: 'You have checked the licence and privacy terms, since your data is passed to the model.' },
  ],
  alternatives: [
    { id: 'xgboost', pickWhen: 'When your table is too large for TabPFN or you must host the model yourself.' },
    { id: 'autogluon-stacking', pickWhen: 'When you want a blend of many models and have time to run it.' },
  ],
  watchOutFor: [
    'It is built for small and medium tables. Very big ones are slower or out of range.',
    'It is a pre-trained black box, so it is hard to explain which inputs matter.',
    'Your data is passed to the model as context. Check the licence and privacy terms for the hosted API.',
    'Newer versions change the size limits and the licence, so check the current terms before production use.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split
from tabpfn import TabPFNClassifier

rng = np.random.default_rng(42)
X = rng.normal(size=(300, 5))
y = (X[:, 0] + 0.5 * X[:, 1] ** 2 + rng.normal(0, 0.5, 300) > 0.5).astype(int)

X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=42)
clf = TabPFNClassifier()
clf.fit(X_tr, y_tr)  # stores the table as context: no training run
print(f"share right on rows kept back = {accuracy_score(y_te, clf.predict(X_te)):.2%}")
`,
    packages: ['numpy', 'scikit-learn', 'tabpfn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Freiburg and Prior Labs', year: 2025,
      question: 'Can one pre-trained model give accurate predictions on small tables of data without being tuned for each new dataset?',
      whatTheyDid: 'The team trained TabPFN on millions of synthetic datasets and tested it on real tabular datasets with up to 10,000 samples, against gradient-boosted trees and other baselines tuned for hours.',
      outcome: 'In 2.8 seconds TabPFN beat an ensemble of the strongest baselines tuned for 4 hours on classification.',
      sourceTitle: 'Accurate predictions on small data with a tabular foundation model (Nature, PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11711098/',
    },
    {
      kind: 'typical',
      question: 'How much will each customer spend on ads by the end of the month?',
      whatTheyDid: 'A marketing agency has a few years of daily spend per customer. It sends each customer\'s history to TabPFN, which returns a forecast for the rest of the month in seconds, instead of tuning a separate model for every customer.',
    },
  ],
  repos: [
    { fullName: 'PriorLabs/TabPFN', role: 'implements', module: 'tabpfn.TabPFNClassifier / TabPFNRegressor' },
  ],
  keyPaper: { title: 'Accurate predictions on small data with a tabular foundation model', authors: 'Noah Hollmann et al.', year: 2025, url: 'https://doi.org/10.1038/s41586-024-08328-6' },
  sandbox: {
    prep: ['Fill or flag empty cells in the input columns, and write down how you did it.', 'Remove columns that give away the answer, such as a refund flag when predicting returns.', 'Check the table size against the current limits for rows and columns.'],
    kind: 'tabpfn', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the pattern'),
      nSlider(10, 150, 60),
      { key: 'cols', label: 'Number of input columns', min: 1, max: 100, step: 1, default: 10, meaning: 'How many input columns the table has.', fromData: 'Count of input columns in your table.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'TabPFN error' },
    // Illustrative: the TabPFN curve is a made-up blend toward the truth, best on small tables with few columns. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.9 - 0.2 * (q.n / 150) - 0.4 * Math.max(0, (q.cols - 50) / 50) - 0.05 * q.noise),
  },
};
export default detail;
