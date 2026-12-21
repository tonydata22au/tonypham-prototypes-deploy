import type { MethodDetail } from '../../types';
import { bendSlider, closerRules, illustrate, nSlider, noiseSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'tabnet',
  analogy: 'A team of analysts reviews a spreadsheet in a few rounds. In each round, a coordinator hands each analyst a different set of columns to look at ("pay attention to these, ignore the rest"). The final answer adds up what every round found, and the list of columns each round looked at shows you what the model relied on.',
  formula: {
    latex: '\\hat{y} = \\sum_{s=1}^{\\sym{S}{S}} \\mathrm{ReLU}\\big(h_s(\\sym{M}{M_s} \\odot x)\\big)',
    symbols: {
      S: 'The number of decision steps. Each step is one look at the table',
      M: 'The mask for step s: a set of weights, mostly zero, that picks which columns the step may use',
    },
    substituted: (o) => `\\text{error vs the truth: } ${tex(o.values.olsErr)} \\to ${tex(o.values.methodErr)}`,
  },
  howToUse: {
    inputs: ['One column to predict (a number or a category)', 'Number columns, plus category columns that the network turns into small embeddings', 'Tens of thousands of rows or more, and ideally a graphics card'],
    steps: [
      'Fill gaps and encode category columns as whole-number codes.',
      'Hold back rows for early stopping, then train with the library defaults.',
      'Tune the number of steps and the width, and score on rows kept back.',
      'Compare the result with a boosted tree model on the same split before you choose it.',
    ],
  },
  keyMetrics: [
    { name: 'Held-back error', range: '0 and up', meaning: 'The score that decides everything. Lower is better.' },
    { name: 'Number of decision steps', range: '1 to about 10', meaning: 'How many looks at the table. More steps add power and training time.' },
    { name: 'Input importance (from the masks)', range: '0 to 1 (shares)', meaning: 'Which columns the steps relied on. It comes for free with the model.' },
  ],
  benefits: [
    'Built-in explanation: the masks show which columns each step used.',
    'Can learn from very large tables and scales across graphics cards.',
    'Can pre-train on unlabelled rows, which helps when few rows have an outcome.',
  ],
  interpretingResults: {
    rules: closerRules(
      'TabNet landed clearly closer to the true pattern than a straight line',
      'a straight line landed closer: TabNet needs more rows or more tuning than this data allows',
      'both land about equally close: a neural network adds little on this pattern'),
    answerTheQuestion: 'Yes, use it only when it beats a boosted tree model on rows kept back. On many tables, boosting matches or beats it with less effort.',
    nextAction: 'Benchmark it against XGBoost or LightGBM on the same split. Choose TabNet only if it wins, or if you need its built-in explanations or pre-training.',
  },
  fitsWhen: ['You have a very large table and a graphics card.', 'You want built-in explanations of which columns each step used.', 'You can pre-train on unlabelled rows because few have an outcome.'],
  assumptions: [
    { text: 'You have tens of thousands of rows or more; tree models often win on small tables.' },
    { text: 'You repeat training with several seeds, since results vary between runs.' },
  ],
  alternatives: [
    { id: 'xgboost', pickWhen: 'When your table is small or medium and you want faster training.' },
    { id: 'lightgbm', pickWhen: 'When your table is large and you have no graphics card.' },
  ],
  watchOutFor: [
    'It needs much more data than tree models, and often loses on small tables.',
    'Training is slower and takes more tuning than boosted trees.',
    'Results can vary between runs, so repeat with several seeds.',
    'Its explanations show which columns were used, not what causes the outcome.',
  ],
  python: {
    snippet: `import numpy as np
from pytorch_tabnet.tab_model import TabNetRegressor

rng = np.random.default_rng(42)
X = rng.uniform(0, 10, (2000, 5)).astype("float32")
y = (np.sin(X[:, 0]) * 3 + X[:, 1] + rng.normal(0, 0.5, 2000)).astype("float32").reshape(-1, 1)

model = TabNetRegressor(n_steps=3, seed=42, verbose=0)
model.fit(X[:1500], y[:1500], eval_set=[(X[1500:], y[1500:])], max_epochs=50, patience=10)
print("input importance:", model.feature_importances_.round(2))
`,
    packages: ['numpy', 'pytorch-tabnet'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Google Cloud',
      question: 'Can a deep network beat the model ensembles used on large business tables?',
      whatTheyDid: 'Google Cloud added TabNet to Vertex AI and worked with large customers to replace older algorithms for recommendations, rankings, fraud detection and arrival-time prediction. In one example it beat a sophisticated model ensemble for a large customer, with nearly 10% less error on some key tasks.',
      outcome: 'Each percentage point of improvement on that model was worth multi-million savings for the customer.',
      sourceTitle: 'TabNet on Vertex AI: High-performance Tabular Deep Learning',
      sourceUrl: 'https://cloud.google.com/blog/products/ai-machine-learning/improved-tabnet-on-vertex-ai',
      year: 2022,
    },
  ],
  repos: [
    { fullName: 'dreamquark-ai/tabnet', role: 'implements', module: 'pytorch_tabnet.tab_model.TabNetRegressor / TabNetClassifier' },
  ],
  sandbox: {
    prep: ['Mark category columns so the network can turn them into small embeddings.', 'Fill or flag empty cells in the input columns, and write down how you did it.', 'Set aside a share of rows (about one in five) that the model never sees, to score it fairly.'],
    kind: 'tabnet', mode: 'illustrative', headline: 'closer',
    params: [
      bendSlider(1.5),
      noiseSlider(1, 3, 'Scatter around the pattern'),
      nSlider(20, 150, 100),
      { key: 'steps', label: 'Number of decision steps', min: 1, max: 10, step: 1, default: 3, meaning: 'How many selection rounds the network uses.', fromData: 'Count the columns you feed in; compare scores on rows held back with a few steps first.' },
    ],
    labels: { closer: 'Error cut vs a straight line', olsErr: 'Straight line error', methodErr: 'TabNet error' },
    // Illustrative: the network curve is a made-up blend toward the truth, held back when rows are few. The straight line and its error are real.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.88 - 0.06 * q.noise - 0.05 * Math.abs(q.steps - 4) - 0.5 * Math.max(0, 1 - q.n / 120)),
  },
};
export default detail;
