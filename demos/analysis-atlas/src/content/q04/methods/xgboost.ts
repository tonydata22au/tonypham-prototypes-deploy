import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'xgboost',
  analogy: 'Picture a student who takes a practice test, looks at the questions they got wrong, and studies only those. Then they retake it, and again. Each round is a small tree that fixes the mistakes the earlier trees left behind, and a gentle step size stops the student from over-correcting.',
  formula: {
    latex: '\\hat{y}^{(t)}_i = \\hat{y}^{(t-1)}_i + \\sym{eta}{\\eta}\\, f_t(x_i), \\qquad \\min_{f_t}\; \\sum_i \\ell\\big(y_i, \\hat{y}_i\\big) + \\sym{Om}{\\Omega(f_t)}',
    symbols: {
      eta: 'The learning rate: how much of each new tree is added. Small steps are slower but safer',
      Om: 'A penalty on how complex the new tree is, which keeps the model from memorising noise',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column to predict (a number or a category)', 'Number or category columns (categories need encoding)', 'Gaps can stay empty: it handles them'],
    steps: [
      'Hold back some rows for early stopping and a final score.',
      'Start with a small learning rate (about 0.05 to 0.1), shallow trees (depth 3 to 6) and many rounds.',
      'Let early stopping pick the number of rounds: stop when the held-back score stops improving.',
      'Tune depth, row sampling and the penalty one at a time, and check the final score on rows never used for tuning.',
    ],
  },
  keyMetrics: [
    { name: 'Held-back error', range: '0 and up', meaning: 'The score that decides everything. Lower is better.' },
    { name: 'Rounds used (after early stopping)', range: '1 and up', meaning: 'Too many rounds overfit. Early stopping finds the turn.' },
    { name: 'Input importance (gain)', range: '0 to 1 (shares)', meaning: 'How much each input helped the trees reduce error. A guide, not proof of cause.' },
  ],
  benefits: [
    'Often the most accurate method on tables of numbers and categories.',
    'Handles gaps, curves and interactions with no extra work.',
    'Fast, with options for large data and graphics cards.',
    'Many knobs for control when you need it.',
  ],
  interpretingResults: {
    rules: closerRules(
      'boosting landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: the boosted model is overfitting or under-trained',
      'both land about equally close: boosting adds little on this pattern'),
    answerTheQuestion: 'Yes, use boosting when it beats a simpler model on rows kept back by a margin that matters for your decision.',
    nextAction: 'Compare it with a plain linear model and a random forest. If boosting wins by little, prefer the simpler model.',
  },
  fitsWhen: ['You need the best accuracy on a table of numbers and categories.', 'Your table has gaps, curves and interactions.', 'You want many knobs for control.'],
  assumptions: [
    { text: 'Rounds, depth and learning rate are balanced, with early stopping to avoid overfitting.' },
    { text: 'You keep a final set of rows untouched for a last check.' },
  ],
  alternatives: [
    { id: 'lightgbm', pickWhen: 'When your table is very large and speed matters most.' },
    { id: 'random-forest', pickWhen: 'When you want fewer knobs and a steadier default.' },
  ],
  watchOutFor: [
    'It overfits when rounds, depth and learning rate are not balanced. Use early stopping.',
    'It is a black box. Importance scores say what matters, not how.',
    'It cannot predict beyond the range of outcomes it has seen.',
    'Tuning many knobs on one small test set can fool you. Keep a final set untouched.',
  ],
  python: {
    snippet: `import numpy as np
from xgboost import XGBRegressor

rng = np.random.default_rng(42)
X = rng.uniform(0, 10, (400, 3))
y = np.sin(X[:, 0]) * 3 + X[:, 1] + rng.normal(0, 0.5, 400)

model = XGBRegressor(n_estimators=300, learning_rate=0.05, max_depth=3, subsample=0.8, random_state=42)
model.fit(X[:300], y[:300])
miss = np.sqrt(np.mean((y[300:] - model.predict(X[300:])) ** 2))
print(f"typical miss on rows kept back = {miss:.2f}")
`,
    packages: ['numpy', 'xgboost'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Washington', year: 2015,
      question: 'Which model do top teams pick to win prediction contests on tabular data?',
      whatTheyDid: 'The XGBoost authors counted how often it was used among top solutions. Of the 29 challenge-winning solutions published on the Kaggle blog during 2015, 17 used XGBoost, and in KDD Cup 2015 every top-10 team used it.',
      sourceTitle: 'XGBoost: A Scalable Tree Boosting System (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1603.02754',
    },
    {
      kind: 'typical',
      question: 'Which customers are likely to stop paying next month?',
      whatTheyDid: 'A subscription company trains XGBoost on usage, payment history and support contacts. The score ranks customers by risk, and the retention team contacts the top tenth each week.',
    },
  ],
  repos: [
    { fullName: 'dmlc/xgboost', role: 'implements', module: 'xgboost.XGBRegressor / XGBClassifier' },
  ],
  sandbox: {
    prep: ['Turn category columns into separate 0/1 columns, or mark them as categories if the tool allows.', 'Set aside a share of rows (about one in five) that the model never sees, to score it fairly.', 'Remove columns that give away the answer, such as a refund flag when predicting returns.'],
    kind: 'xgboost', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the pattern'),
      nSlider(20, 150, 90),
      { key: 'rounds', label: 'Rounds of trees', min: 10, max: 500, step: 10, default: 150, meaning: 'How many trees are added one after another.', fromData: 'Count the rows in your file; add rounds until the score on rows held back stops improving.' },
      { key: 'rate', label: 'Learning rate (step size)', min: 0.01, max: 0.5, step: 0.01, default: 0.1, meaning: 'How big each learning step is; small steps are safer.', fromData: 'Count the rows in your file; compare scores on rows held back, using smaller steps with more rounds.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'XGBoost error' },
    // Illustrative: the boosted curve is a made-up blend toward the truth. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => {
      const learned = 1 - Math.exp(-q.rounds * q.rate / 6); // more rounds at a bigger step get closer
      return 0.95 * learned - 0.05 * q.noise - 0.06 * Math.max(0, q.rounds * q.rate - 40) * (q.noise / 2 + 0.1) / 4;
    }),
  },
};
export default detail;
