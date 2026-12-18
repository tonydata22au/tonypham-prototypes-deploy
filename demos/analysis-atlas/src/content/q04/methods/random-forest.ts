import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'random-forest',
  analogy: 'Ask one expert and you get one opinion, which may be a fluke. Ask a hundred experts who each saw a different random slice of the evidence, and average their answers. The flukes cancel out and the steady signal stays. Each "expert" is one decision tree.',
  formula: {
    latex: '\\hat{y}(x) = \\frac{1}{\\sym{B}{B}} \\sum_{b=1}^{B} \\sym{T}{T_b}(x)',
    symbols: {
      B: 'The number of trees in the forest',
      T: 'The prediction of tree b, grown on its own random sample of rows and inputs',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column to predict (a number or a category)', 'Any mix of number and category columns', 'A few hundred rows or more'],
    steps: [
      'Choose the number of trees. A few hundred is a safe start, and more rarely hurts.',
      'Set how deep each tree may grow and how many inputs it may try at each split.',
      'Score the forest on rows kept back, or on the out-of-bag rows that each tree did not see.',
      'Read the importance of each input to see which ones drive the prediction.',
    ],
  },
  keyMetrics: [
    { name: 'Out-of-bag error', range: '0 and up', meaning: 'A free honest score from the rows each tree left out. Lower is better.' },
    { name: 'Number of trees', range: '1 and up', meaning: 'The error falls as trees are added, then levels off.' },
    { name: 'Input importance', range: '0 to 1 (shares)', meaning: 'How much each input helps the forest predict. A guide, not proof of cause.' },
  ],
  benefits: [
    'Accurate with little tuning, and hard to overfit by adding more trees.',
    'Handles curves, interactions and mixed column types.',
    'Gives an honest error score without a separate test set.',
    'Ranks which inputs matter most.',
  ],
  interpretingResults: {
    rules: closerRules(
      'the forest landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: the forest has too few trees or the pattern is a straight line',
      'both land about equally close: a forest adds little here'),
    answerTheQuestion: 'Yes, use a forest when it beats a straight line on rows kept back, especially if inputs interact or the pattern bends.',
    nextAction: 'Check the out-of-bag score, read the input importance, and compare against boosting if you need the last bit of accuracy.',
  },
  fitsWhen: ['You want accuracy with little tuning.', 'You have curves, interactions and mixed column types.', 'You want an honest error score without a separate test set.'],
  assumptions: [
    { text: 'There are a few hundred rows or more.' },
    { text: 'You will not use it to predict outside the range of outcomes it has seen.' },
  ],
  alternatives: [
    { id: 'xgboost', pickWhen: 'When you need the last bit of accuracy and can spend time tuning.' },
    { id: 'decision-tree', pickWhen: 'When you must show a single readable set of rules.' },
  ],
  watchOutFor: [
    'It cannot predict beyond the range of outcomes it has seen.',
    'The model is a black box. Importance scores show what matters, but not how.',
    'Input importance favours columns with many distinct values.',
    'Predictions are slower and files are larger than for a single tree.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.ensemble import RandomForestRegressor

rng = np.random.default_rng(42)
X = rng.uniform(0, 10, (300, 3))
y = np.sin(X[:, 0]) * 3 + X[:, 1] + rng.normal(0, 0.5, 300)

forest = RandomForestRegressor(n_estimators=200, oob_score=True, random_state=42).fit(X, y)
print(f"out-of-bag R-squared: {forest.oob_score_:.2f}")
print("input importance:", forest.feature_importances_.round(2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Australian Bureau of Statistics', year: 2024,
      question: 'Do answers in the Business Characteristics Survey relate to how profitable a business is?',
      whatTheyDid: 'The ABS linked survey data for 1,070 businesses to a profitability score, split them into high and lower profitability groups. It used random forests to classify them and rank which features mattered, dropping correlated and weak features along the way.',
      outcome: 'The reduced 17-feature forest reached classification accuracies of about 82% (training) and 79% (test); the most influential features were changes in productivity and in income from sales of goods or services.',
      sourceTitle: 'Producing Official Statistics from Linked Data: Technical Report (ABS)',
      sourceUrl: 'https://www.abs.gov.au/articles/producing-official-statistics-linked-data-technical-report',
    },
    {
      kind: 'typical',
      question: 'Is a stream flowing all year, only part of the year, or only after rain?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.ensemble.RandomForestRegressor / RandomForestClassifier' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows so the same case is not counted twice.', 'Fill or flag empty cells in the input columns, and write down how you did it.', 'Keep a share of rows aside, or use the built-in out-of-bag score.'],
    kind: 'random-forest', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the pattern'),
      nSlider(20, 150, 80),
      { key: 'trees', label: 'Number of trees', min: 1, max: 300, step: 1, default: 100, meaning: 'How many trees vote on each prediction.', fromData: 'Count the rows in your file; add trees until the score on rows held back stops improving.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'Forest error' },
    // Illustrative: the forest curve is a made-up blend toward the truth. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.93 - 0.06 * q.noise - 0.5 / Math.sqrt(q.trees) - (q.n < 40 ? 0.1 : 0)),
  },
};
export default detail;
