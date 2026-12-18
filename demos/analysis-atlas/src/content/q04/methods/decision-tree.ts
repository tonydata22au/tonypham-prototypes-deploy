import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'decision-tree',
  analogy: 'A flow chart of yes or no questions, like the ones a doctor asks. "Is the patient over 60? Is blood pressure above 140?" Each answer sends you down a branch, and each branch ends at a box that holds the average outcome of the past cases that landed there.',
  formula: {
    latex: '\\min_{j,\\, s}\; \\sum_{i \\in \\sym{R}{R_1,\\, R_2}} \\big(y_i - \\sym{ybar}{\\bar{y}_R}\\big)^2',
    symbols: {
      R: 'The two groups a split makes: rows with the input j below the cut point s, and rows above it',
      ybar: 'The average outcome in a group. This is also the prediction for any new row that lands there',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column to predict (a number or a category)', 'Any mix of number and category columns', 'No scaling or filling of gaps needed in most libraries'],
    steps: [
      'Pick a maximum depth, or a minimum number of rows per leaf, to stop the tree growing without limit.',
      'Fit the tree. At each step it picks the question that best separates the outcomes.',
      'Score the tree on rows kept back and try other depths. Keep the shallowest tree that scores well.',
      'Print or draw the tree and read each path as a rule.',
    ],
  },
  keyMetrics: [
    { name: 'Error on kept-back rows', range: '0 and up', meaning: 'The honest score. Lower is better, and a gap from the training error signals overfitting.' },
    { name: 'Depth', range: '1 and up', meaning: 'How many questions in a row. Deeper trees fit more detail and also more noise.' },
    { name: 'Rows per leaf', range: '1 and up', meaning: 'A leaf with only a few rows gives an unstable prediction.' },
  ],
  benefits: [
    'Easy to explain: each path is a rule anyone can read.',
    'Needs no scaling and handles mixed column types.',
    'Finds bends and interactions between inputs without being told to.',
  ],
  interpretingResults: {
    rules: closerRules(
      'the tree landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: the tree is too deep or too shallow for this pattern',
      'both land about equally close: a tree adds little here'),
    answerTheQuestion: 'Yes, use a tree when it beats a straight line on rows kept back and its rules make sense to the people who will use them.',
    nextAction: 'Prune to the shallowest tree that scores well and read its rules aloud. If accuracy matters more than readability, move to a random forest or boosting.',
  },
  fitsWhen: ['You must explain each prediction as a plain rule.', 'Your columns are a mix of numbers and categories, unscaled.', 'You expect bends and interactions between inputs.'],
  assumptions: [
    { text: 'The tree stays shallow enough that each end group holds enough rows to trust.' },
    { text: 'New cases fall inside the range of outcomes in the training rows.' },
  ],
  alternatives: [
    { id: 'random-forest', pickWhen: 'When one tree changes too much with small data changes and you want steadier answers.' },
    { id: 'ols-regression', pickWhen: 'When the link is roughly a straight line and you want a single per-unit number.' },
  ],
  watchOutFor: [
    'A deep tree memorises the training rows and does badly on new ones.',
    'Small changes in the data can give a very different tree.',
    'Predictions come in steps, so the tree cannot follow a smooth slope well.',
    'It cannot predict beyond the range of outcomes it has seen.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.tree import DecisionTreeRegressor, export_text

rng = np.random.default_rng(42)
x = rng.uniform(0, 10, (200, 1))
y = np.where(x[:, 0] < 5, 2.0, 8.0) + rng.normal(0, 1, 200)

tree = DecisionTreeRegressor(max_depth=2, min_samples_leaf=10).fit(x, y)
print(export_text(tree, feature_names=["x"]))
print(f"R-squared on the training rows: {tree.score(x, y):.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Hospital Galdakao-Usansolo and 15 other Spanish hospitals', year: 2015,
      question: 'Which easy-to-check facts at the emergency department predict whether a COPD patient will die within weeks of discharge?',
      whatTheyDid: 'The study followed 2,487 COPD patients seen in emergency departments at 16 Spanish hospitals. It built a classification and regression tree on half of them and checked it on the other half.',
      outcome: 'The tree sorted patients into five classes with 30-day mortality ranging from 0% to 55%, using baseline breathlessness, cardiac disease, breathing signs, age and Glasgow Coma Scale score.',
      sourceTitle: 'A decision tree to assess short-term mortality after an emergency department visit for an exacerbation of COPD (Respiratory Research, PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4699373/',
    },
    {
      kind: 'typical',
      question: 'Is a stream flowing all year, only part of the year, or only after rain?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.tree.DecisionTreeRegressor / DecisionTreeClassifier' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows so the same case is not counted twice.', 'Set aside a share of rows (about one in five) that the model never sees, to score it fairly.', 'Merge rare categories so no end group rests on a handful of rows.'],
    kind: 'decision-tree', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the pattern'),
      nSlider(20, 150, 70),
      { key: 'depth', label: 'Tree depth (questions in a row)', min: 1, max: 8, step: 1, default: 3, meaning: 'How many yes/no questions each tree asks in a row.', fromData: 'Count the rows in your file; compare scores on rows held back, as deeper trees need more rows per branch.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'Tree error' },
    // Illustrative: the tree's steps are a made-up blend toward the truth. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.85 - 0.12 * Math.max(0, 3 - q.depth) - 0.05 * q.noise * Math.max(0, q.depth - 3)),
  },
};
export default detail;
