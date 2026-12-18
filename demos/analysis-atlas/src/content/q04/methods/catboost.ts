import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'catboost',
  analogy: 'Boosting is a student who learns from past mistakes. The risk is that the student sees the answer key while studying. CatBoost fixes this by "ordered" learning: each row is judged by a model that has not seen that row. It is also good with text-like columns such as city or product, which it turns into numbers without leaking the answer.',
  formula: {
    latex: '\\hat{y}^{(t)}_i = \\hat{y}^{(t-1)}_i + \\sym{eta}{\\eta}\\, f_t(x_i), \\qquad f_t \\text{ is a symmetric tree of depth } \\sym{D}{D}',
    symbols: {
      eta: 'The learning rate: how much of each new tree is added',
      D: 'The tree depth. Every level asks one question for all branches, so a tree has 2 to the power D leaves',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column to predict (a number or a category)', 'Number columns and category columns, with categories left as text', 'Works well on small and medium tables'],
    steps: [
      'List which columns are categories and pass them as they are, with no encoding.',
      'Hold back rows for early stopping and a final score.',
      'Start with the defaults. CatBoost is built to work well without much tuning, so change depth and rounds only if the held-back score asks for it.',
      'Check the final score on rows never used for tuning and read the input importance.',
    ],
  },
  keyMetrics: [
    { name: 'Held-back error', range: '0 and up', meaning: 'The score that decides everything. Lower is better.' },
    { name: 'Tree depth', range: '1 to about 10', meaning: 'The main size control. Deeper trees fit finer detail.' },
    { name: 'Input importance', range: '0 to 1 (shares)', meaning: 'How much each input helped. A guide, not proof of cause.' },
  ],
  benefits: [
    'Handles category columns directly, with no encoding step.',
    'Good results with the default settings, so little tuning.',
    'Ordered boosting reduces a hidden form of overfitting on small tables.',
  ],
  interpretingResults: {
    rules: closerRules(
      'boosting landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: the model is too deep or has too few rounds for this data',
      'both land about equally close: boosting adds little on this pattern'),
    answerTheQuestion: 'Yes, use it when it beats simpler models on rows kept back, especially when you have many category columns.',
    nextAction: 'Start with the defaults, compare against other boosting libraries on the same split, and keep the simplest model that scores about the same.',
  },
  fitsWhen: ['Your table has category columns you would rather not encode by hand.', 'You want good results from the default settings.', 'Your table is small or medium and overfitting is a worry.'],
  assumptions: [
    { text: 'Categories with thousands of distinct values need care, for example grouping rare ones.' },
    { text: 'It cannot predict outside the range of outcomes it has already seen.' },
  ],
  alternatives: [
    { id: 'lightgbm', pickWhen: 'When the table is very large and training speed matters most.' },
    { id: 'xgboost', pickWhen: 'When you want many tuning options and your categories are already encoded.' },
  ],
  watchOutFor: [
    'It trains more slowly than LightGBM on very large tables without a graphics card.',
    'It is a black box: importance scores say what matters, not how.',
    'Columns with thousands of distinct categories need care.',
    'Like other tree models, it cannot predict beyond the range of outcomes it has seen.',
  ],
  python: {
    snippet: `import numpy as np
from catboost import CatBoostRegressor

rng = np.random.default_rng(42)
X = rng.uniform(0, 10, (400, 3))
y = np.sin(X[:, 0]) * 3 + X[:, 1] + rng.normal(0, 0.5, 400)

model = CatBoostRegressor(iterations=300, depth=4, learning_rate=0.05, random_seed=42, verbose=0)
model.fit(X[:300], y[:300])
miss = np.sqrt(np.mean((y[300:] - model.predict(X[300:])) ** 2))
print(f"typical miss on rows kept back = {miss:.2f}")
`,
    packages: ['numpy', 'catboost'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Yandex',
      question: 'How do we rank search results, forecast weather and recommend items from many kinds of data?',
      whatTheyDid: 'Yandex open-sourced CatBoost as the successor to MatrixNet, the algorithm it used for ranking, weather forecasting and recommendations, and said it would roll CatBoost out across its products, including minute-to-minute weather forecasts. CERN\'s LHCb experiment also used it to improve particle identification.',
      sourceTitle: 'Yandex Announces CatBoost, a New Open-Source Machine Learning Library',
      sourceUrl: 'https://yandex.com/company/press_center/press_releases/2017/0718',
      year: 2017,
    },
  ],
  repos: [
    { fullName: 'catboost/catboost', role: 'implements', module: 'catboost.CatBoostRegressor / CatBoostClassifier' },
  ],
  sandbox: {
    prep: ['Keep category columns as text; do not encode them yourself.', 'Group rare categories with thousands of values into an "other" bucket.', 'Set aside a share of rows (about one in five) that the model never sees, to score it fairly.'],
    kind: 'catboost', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the pattern'),
      nSlider(20, 150, 60),
      { key: 'depth', label: 'Tree depth', min: 1, max: 10, step: 1, default: 6, meaning: 'How many yes/no questions each tree asks in a row.', fromData: 'Count the columns you feed in; start with a few levels and compare scores on rows held back.' },
      { key: 'rounds', label: 'Rounds of trees', min: 10, max: 500, step: 10, default: 200, meaning: 'How many trees are added one after another.', fromData: 'Count the rows in your file; add rounds until the score on rows held back stops improving.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'CatBoost error' },
    // Illustrative: the boosted curve is a made-up blend toward the truth. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.95 * (1 - Math.exp(-q.rounds / 70)) - 0.05 * q.noise - 0.08 * Math.max(0, 3 - q.depth) - 0.015 * Math.max(0, q.depth - 6) * (q.noise + 0.5)),
  },
};
export default detail;
