import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'lightgbm',
  analogy: 'Like XGBoost, it keeps adding small trees that fix the earlier mistakes. The difference is how each tree grows. Instead of growing every branch level by level, it keeps splitting the single leaf that would cut the most error, like a gardener who prunes where the plant needs it most. That is quicker on big tables.',
  formula: {
    latex: '\\hat{y}^{(t)}_i = \\hat{y}^{(t-1)}_i + \\sym{eta}{\\eta}\\, f_t(x_i), \\qquad f_t \\text{ has at most } \\sym{L}{L} \\text{ leaves}',
    symbols: {
      eta: 'The learning rate: how much of each new tree is added',
      L: 'The most leaves one tree may have. More leaves fit finer detail and overfit more easily',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column to predict (a number or a category)', 'Number columns, plus category columns marked as categories', 'Works well from thousands to millions of rows'],
    steps: [
      'Hold back rows for early stopping and a final score.',
      'Start with a small learning rate, a moderate number of leaves (15 to 63) and many rounds.',
      'Set a minimum number of rows per leaf, which matters more than depth for stopping overfitting.',
      'Use early stopping to pick the number of rounds and score the result on rows never used for tuning.',
    ],
  },
  keyMetrics: [
    { name: 'Held-back error', range: '0 and up', meaning: 'The score that decides everything. Lower is better.' },
    { name: 'Leaves per tree', range: '2 and up', meaning: 'The main size control. Too many leaves overfit small tables.' },
    { name: 'Training time', range: 'seconds to hours', meaning: 'A reason to choose it: it is usually faster than other boosting libraries on large tables.' },
  ],
  benefits: [
    'Very fast training and low memory use on large tables.',
    'Handles category columns directly, without turning them into many columns.',
    'Accuracy on par with other top boosting libraries.',
  ],
  interpretingResults: {
    rules: closerRules(
      'boosting landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: the model has too many leaves or too few rounds for this data',
      'both land about equally close: boosting adds little on this pattern'),
    answerTheQuestion: 'Yes, use it when it beats simpler models on rows kept back and training speed or table size matters to you.',
    nextAction: 'Tune leaves and minimum rows per leaf first, then the learning rate and rounds. Compare against XGBoost and CatBoost before settling.',
  },
  fitsWhen: ['Your table has thousands to millions of rows.', 'You need fast training and low memory use.', 'You have category columns you want handled directly.'],
  assumptions: [
    { text: 'Each tree is kept modest, since growing leaf by leaf overfits small tables.' },
    { text: 'It cannot predict outside the range of outcomes it has already seen.' },
  ],
  alternatives: [
    { id: 'xgboost', pickWhen: 'When your table is small or medium and you want a steadier default.' },
    { id: 'catboost', pickWhen: 'When you have many category columns and want little tuning.' },
  ],
  watchOutFor: [
    'Leaf-wise growth overfits more easily than level-wise on small tables. Keep leaves modest and set a minimum rows per leaf.',
    'It is a black box: importance scores say what matters, not how.',
    'Results shift with the random seed and the settings, so repeat with several seeds.',
    'Like other tree models, it cannot predict beyond the range of outcomes it has seen.',
  ],
  python: {
    snippet: `import numpy as np
from lightgbm import LGBMRegressor

rng = np.random.default_rng(42)
X = rng.uniform(0, 10, (600, 3))
y = np.sin(X[:, 0]) * 3 + X[:, 1] + rng.normal(0, 0.5, 600)

model = LGBMRegressor(n_estimators=300, learning_rate=0.05, num_leaves=15, min_child_samples=20, random_state=42, verbose=-1)
model.fit(X[:450], y[:450])
miss = np.sqrt(np.mean((y[450:] - model.predict(X[450:])) ** 2))
print(f"typical miss on rows kept back = {miss:.2f}")
`,
    packages: ['numpy', 'lightgbm'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'ACM RecSys Challenge 2023 (organised by ShareChat)', year: 2023,
      question: 'How likely is a user to install an app after seeing an ad, based on thousands of noisy user and ad features?',
      whatTheyDid: 'Hyeonwoo Kim and Wonsung Lee entered the challenge with a light solution. They removed uninformative features using adversarial validation, engineered the noisy and high-cardinality features, and trained a single LightGBM model without ensembling.',
      outcome: 'Their team finished ninth on the final leaderboard.',
      sourceTitle: 'Lightweight Boosting Models for User Response Prediction Using Adversarial Validation (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2310.03778',
    },
    {
      kind: 'typical',
      question: 'How much will each customer spend in the next 90 days?',
      whatTheyDid: 'An online shop with millions of order rows trains LightGBM on past orders, visits and product mix. The fast training lets the team retrain every night and score all customers by morning.',
    },
  ],
  repos: [
    { fullName: 'microsoft/LightGBM', role: 'implements', module: 'lightgbm.LGBMRegressor / LGBMClassifier' },
  ],
  sandbox: {
    prep: ['Mark category columns as categories instead of encoding them.', 'Set aside a share of rows (about one in five) that the model never sees, to score it fairly.', 'Set a minimum number of rows per leaf and a stopping rule before tuning.'],
    kind: 'lightgbm', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the pattern'),
      nSlider(20, 150, 90),
      { key: 'leaves', label: 'Leaves per tree', min: 2, max: 64, step: 1, default: 15, meaning: 'How many end groups each tree may have.', fromData: 'Count the rows in your file; more rows allow more leaves. Compare scores on rows held back.' },
      { key: 'rounds', label: 'Rounds of trees', min: 10, max: 500, step: 10, default: 150, meaning: 'How many trees are added one after another.', fromData: 'Count the rows in your file; add rounds until the score on rows held back stops improving.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'LightGBM error' },
    // Illustrative: the boosted curve is a made-up blend toward the truth. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.95 * (1 - Math.exp(-q.rounds / 60)) - 0.05 * q.noise - 0.1 * Math.max(0, 6 - q.leaves) / 4 - 0.002 * Math.max(0, q.leaves - 20) * (q.noise + 0.5) * (150 / q.n)),
  },
};
export default detail;
