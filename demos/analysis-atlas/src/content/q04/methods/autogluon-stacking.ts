import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'autogluon-stacking',
  analogy: 'Think of a panel of specialists. A tree expert, a linear expert and a neural-net expert each give an opinion, and a chair learns how much to trust each one. AutoGluon trains the panel for you, in layers, and hands back one blended answer.',
  formula: {
    latex: '\\hat{y} = g\\big(\\sym{f1}{\\hat{y}^{(1)}},\\, \\hat{y}^{(2)},\\, \\dots,\\, \\sym{fm}{\\hat{y}^{(m)}}\\big)',
    symbols: {
      f1: 'The prediction of the first base model, such as LightGBM, CatBoost or a neural net',
      fm: 'The prediction of the last of the m base models. g is a weighted blend learned on out-of-fold predictions',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column to predict (a category or a number)', 'A table of number and category columns, with gaps allowed', 'A time budget, such as 10 minutes to a few hours'],
    steps: [
      'Read the table into a data frame and name the column to predict.',
      'Pick a preset (for example "best_quality") and a time limit, and call fit.',
      'Look at the leaderboard of models and the blended score on rows kept back.',
      'Compare the blend with a simple model you can explain. Use the blend when the gain is worth the extra weight in production.',
    ],
  },
  keyMetrics: [
    { name: 'Leaderboard score', range: 'depends on the score you chose', meaning: 'Each model\'s score on held-back rows, with the blend at the top. Shows how much stacking added.' },
    { name: 'Held-back score of the blend', range: 'depends on the score you chose', meaning: 'The number that matters. Check it on rows never used in fitting.' },
    { name: 'Fit time and model size', range: 'seconds, megabytes', meaning: 'Blends can be large and slow to serve. Check they fit your limits.' },
  ],
  benefits: [
    'Near expert-level accuracy from a few lines of code.',
    'Handles gaps, categories and text columns with little setup.',
    'Tries many model types and blends them, so you need not guess which one wins.',
    'A fast strong baseline to beat before you spend weeks on tuning.',
  ],
  interpretingResults: {
    rules: closerRules(
      'the blend landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: the blend is overfitting or was given too little time',
      'both land about equally close: stacking adds little on this pattern'),
    answerTheQuestion: 'Yes, use AutoGluon when you need a strong prediction fast and can live with a heavy, hard-to-explain model.',
    nextAction: 'Compare the blend with one well-tuned boosted model. If the blend wins by little, ship the simpler model.',
  },
  fitsWhen: ['You want a strong first model with little tuning.', 'Your table mixes numbers, categories and gaps.', 'You do not know which model type will win.'],
  assumptions: [
    { text: 'Every input column is known at the moment you predict, with none that gives the answer away.' },
    { text: 'You have enough rows for the second layer, or it learns noise from the first.' },
  ],
  alternatives: [
    { id: 'xgboost', pickWhen: 'When you need one model that is faster to run and easier to audit.' },
    { id: 'random-forest', pickWhen: 'When you want a simpler model with few settings and a built-in error score.' },
  ],
  watchOutFor: [
    'The blend is hard to explain, and hard to audit for regulated uses.',
    'Stacking can overfit on small tables: the second layer learns noise in the first.',
    'Models are large and slow to serve unless you choose a lighter preset.',
    'A leaky column (one that gives away the answer) is blended in without warning, so check inputs first.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from autogluon.tabular import TabularPredictor

rng = np.random.default_rng(42)
df = pd.DataFrame(rng.normal(size=(500, 4)), columns=list("abcd"))
df["target"] = (df["a"] + 0.5 * df["b"] ** 2 + rng.normal(0, 0.5, 500) > 0.5).astype(int)

train, test = df.iloc[:400], df.iloc[400:]
predictor = TabularPredictor(label="target").fit(train, presets="medium_quality", time_limit=60)
print(predictor.leaderboard(test, silent=True)[["model", "score_test"]].head())
`,
    packages: ['numpy', 'pandas', 'autogluon'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Amazon SageMaker', year: 2022,
      question: 'How can a team get an accurate model on a table without tuning one by hand?',
      whatTheyDid: 'Amazon SageMaker Autopilot added an ensemble training mode powered by AutoGluon. It trains several base models, including LightGBM, CatBoost, XGBoost, random forest and neural networks, and combines their predictions with model stacking.',
      outcome: 'For datasets under 100 MB it builds models up to eight times faster than its hyperparameter-search mode with 250 trials.',
      sourceTitle: 'Amazon SageMaker Autopilot is up to eight times faster with new ensemble training mode powered by AutoGluon (AWS Machine Learning Blog)',
      sourceUrl: 'https://aws.amazon.com/blogs/machine-learning/amazon-sagemaker-autopilot-is-up-to-eight-times-faster-with-new-ensemble-training-mode-powered-by-autogluon/',
    },
  ],
  repos: [
    { fullName: 'autogluon/autogluon', role: 'implements', module: 'autogluon.tabular.TabularPredictor' },
  ],
  keyPaper: { title: 'AutoGluon-Tabular: Robust and Accurate AutoML for Structured Data', authors: 'Nick Erickson et al.', year: 2020, url: 'https://arxiv.org/abs/2003.06505' },
  sandbox: {
    prep: ['Remove columns that give away the answer, such as a refund flag when predicting returns.', 'Set aside a share of rows (about one in five) that the model never sees, to score it fairly.', 'Set a time budget before you start, such as 10 minutes for a first run.'],
    kind: 'autogluon', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the pattern'),
      nSlider(30, 150, 90),
      { key: 'models', label: 'Number of models blended', min: 1, max: 12, step: 1, default: 6, meaning: 'How many different models are blended into the final answer.', fromData: 'Count the rows in your file; more rows support more models, so compare scores on rows held back.' },
      { key: 'time', label: 'Time allowed (minutes)', min: 1, max: 60, step: 1, default: 10, meaning: 'How long the tool may search for a better blend.', fromData: 'Your own budget: the minutes you can wait for a run, not a column.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'AutoGluon error' },
    // Illustrative: the blended curve is a made-up blend toward the truth. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.95 * (1 - Math.exp(-q.models / 4)) * (1 - Math.exp(-q.time / 6)) - 0.05 * q.noise - 0.3 * Math.max(0, (60 - q.n) / 60)),
  },
};
export default detail;
