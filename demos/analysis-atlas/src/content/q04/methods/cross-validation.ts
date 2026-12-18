import type { MethodDetail } from '../../types';
import { barsChart } from '../../q02/sim';
import { tex } from '../sim';

const detail: MethodDetail = {
  id: 'cross-validation',
  analogy: 'Think of testing a student. One exam can go well or badly by luck of the questions. Giving five different exams, each covering different material, and averaging the marks tells you more about what the student really knows. Cross-validation does this for a model: it takes turns holding out each slice of the rows.',
  formula: {
    latex: '\\sym{cv}{\\text{CV score}} = \\frac{1}{\\sym{k}{k}} \\sum_{j=1}^{k} \\sym{sj}{s_j}',
    symbols: {
      cv: 'The average score over all folds, your estimate of how the model does on new rows',
      k: 'The number of folds, meaning the slices the rows are split into',
      sj: 'The score on fold j, from a model learned on the other folds',
    },
    substituted: (o) => `\\text{one hold-out: } ${tex(o.values.holdout, 1)}\\% \\quad \\text{all folds: } ${tex(o.values.kfold, 1)}\\%`,
  },
  howToUse: {
    inputs: ['A table with the answer you want to predict and the input columns', 'The model you want to judge, with its settings fixed', 'A score that fits the question, such as accuracy or recall'],
    steps: [
      'Split the rows into k slices, called folds. For a rare yes/no answer, keep the same share of "yes" in each fold (stratified).',
      'For each fold, learn from the other folds and score on the fold held out.',
      'Average the k scores and look at how much they differ from fold to fold.',
      'Compare models or settings by their averages. Keep a last set of rows untouched for one final check.',
    ],
  },
  keyMetrics: [
    { name: 'Mean fold score', range: 'depends on the score', meaning: 'The average of the scores on the held-out folds. This is your estimate for new rows.' },
    { name: 'Spread between folds', range: '0 and up, in score units', meaning: 'How much the fold scores differ. A large spread means the estimate is shaky.' },
    { name: 'Gap to the learning score', range: '0 and up', meaning: 'The learning score minus the fold score. A big gap means the model memorises its learning rows.' },
  ],
  benefits: [
    'Uses every row for both learning and scoring, which matters when rows are few.',
    'Gives a spread, not just one number, so you see how steady the score is.',
    'Less dependent on the luck of one split than a single hold-out.',
    'Works for any model, so you can compare models fairly.',
  ],
  interpretingResults: {
    rules: [
      { when: 'As a rough guide, one hold-out swings at least 3 points more than the average over folds', metric: 'swingCut', op: 'gte', value: 3, means: 'a single split is too unsteady for these rows. Use folds.' },
      { when: 'As a rough guide, one hold-out swings between 1 and 3 points more than the folds', metric: 'swingCut', op: 'between', value: [1, 3], means: 'folds are steadier. A single split is acceptable for a first look.' },
      { when: 'As a rough guide, one hold-out swings less than 1 point more than the folds', metric: 'swingCut', op: 'lt', value: 1, means: 'you have plenty of rows. A single hold-out is steady enough.' },
    ],
    answerTheQuestion: 'Use cross-validation to learn how well a model will do on new rows, and to choose between models, without wasting rows. The average of the fold scores is the estimate, and the spread shows how far to trust it.',
    nextAction: 'Choose the model or settings with the best fold average, refit it on all learning rows, and check it once on a final set of rows you never used for choosing. More folds use more rows to learn from each time, but they take longer to run.',
  },
  fitsWhen: ['You have a modest number of rows and cannot spare a big test set.', 'You want to compare models or settings fairly.', 'You need to know how steady the score is.'],
  assumptions: [
    { text: 'You have at least 100 rows as a rough guide, so each fold holds enough rows to score.', check: 'min-rows' },
    { text: 'Rows are independent. Rows from one customer must stay in the same fold.' },
    { text: 'Future rows look like the rows you have. Time-ordered data needs a split that respects order.' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When you only need one simple model and its standard error ranges, not a prediction score on new rows.' },
    { id: 'classifier-evaluation', pickWhen: 'When you already have held-out scores and need to read them in detail: misses, false alarms and the cut-off.' },
    { id: 'class-imbalance', pickWhen: 'When the fold scores are high only because the rare answer is ignored.' },
  ],
  cues: { tool: 'In Excel, add a column of random numbers, sort by it, and mark rows 1-20% as fold 1, 21-40% as fold 2, and so on. Fit and score each fold in Python or R.' },
  watchOutFor: [
    'Choosing settings on the fold scores and then quoting the same score is optimistic. Keep a final set of rows you touch only once.',
    'Any step that learns from the data (scaling, filling gaps, picking inputs) must run inside each fold, not before the split.',
    'Fold scores share most of their learning rows, so the spread between folds understates the true uncertainty.',
    'Time-ordered rows and repeat customers need splits that respect order and keep each customer in one fold.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split

rng = np.random.default_rng(42)
n = 600
y = (rng.uniform(size=n) < 0.3).astype(int)
X = rng.normal(size=(n, 3)) + 0.7 * y[:, None]
model = LogisticRegression()

# One hold-out split: the score depends on which rows landed in the test set.
for seed in (1, 2, 3):
    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, stratify=y, random_state=seed)
    print(f"hold-out, split {seed}: accuracy = {model.fit(X_tr, y_tr).score(X_te, y_te):.3f}")

folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
scores = cross_val_score(model, X, y, cv=folds, scoring="accuracy")
print("fold scores:", scores.round(3))
print(f"mean = {scores.mean():.3f}, spread between folds (sd) = {scores.std(ddof=1):.3f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    { kind: 'typical', question: 'Which of two churn models should we ship?', whatTheyDid: 'A team scores both models on the same five folds and picks the one with the better average. It then checks the winner once on a set of rows kept back from the start.' },
    { kind: 'typical', question: 'How accurate will our price model be on new listings?', whatTheyDid: 'An analyst has only a few hundred listings. Cross-validation uses all of them for learning and scoring in turn, and reports the average error with its spread.' },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.model_selection.cross_val_score, StratifiedKFold' },
  ],
  sandbox: {
    prep: ['Decide the score you care about, such as accuracy or recall.', 'Count your rows and the share of the rare answer.', 'Decide the share of rows to hold out, or the number of folds.'],
    kind: 'cross-validation', mode: 'illustrative', headline: 'swingCut',
    params: [
      { key: 'skill', label: 'True share the model gets right', min: 0.5, max: 0.95, step: 0.01, default: 0.8, meaning: 'How often the model would be right on endless new rows. You never know this, which is why you estimate it.', fromData: 'Not in your file. Your best guess is the average fold score.' },
      { key: 'n', label: 'Number of rows', min: 100, max: 5000, step: 100, default: 600, meaning: 'How many rows you have in total.', fromData: 'The number of filled rows in your table (COUNT(*)).' },
      { key: 'held', label: 'Share held back in one hold-out', min: 0.1, max: 0.5, step: 0.05, default: 0.2, meaning: 'The share of rows set aside as the test set in a single split.', fromData: 'The share you plan to hold back, such as 20% of your rows.' },
      { key: 'k', label: 'Number of folds', min: 3, max: 10, step: 1, default: 5, meaning: 'How many slices the rows are cut into. More folds use more rows to learn from each time.', fromData: 'Your choice. More folds mean more model fits.' },
    ],
    labels: { swingCut: 'Extra swing of one hold-out (points)', holdout: 'One hold-out score (%)', kfold: 'Average over folds (%)', holdSwing: 'Typical swing, one hold-out (points)', foldSwing: 'Typical swing, all folds (points)' },
    // Illustrative: each row is right with a fixed chance. The swing uses the plain binomial formula and ignores overlap between folds.
    compute: (p, rng) => {
      const n = Math.round(p.n), k = Math.max(2, Math.round(p.k)), te = Math.max(10, Math.round(n * p.held)), a = Math.min(0.99, Math.max(0.01, p.skill));
      const right = Array.from({ length: n }, () => (rng.next() < a ? 1 : 0)), size = Math.max(1, Math.floor(n / k));
      const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0);
      const folds = Array.from({ length: k }, (_, j) => 100 * mean(right.slice(j * size, (j + 1) * size)));
      const holdout = 100 * mean(right.slice(0, te)), kfold = mean(folds);
      const swing = (rows: number) => 100 * Math.sqrt((a * (1 - a)) / Math.max(rows, 1));
      return {
        values: { swingCut: swing(te) - swing(n), holdout, kfold, holdSwing: swing(te), foldSwing: swing(n) },
        chart: barsChart([['One hold-out', holdout], ...folds.map((v, j): [string, number] => [`Fold ${j + 1}`, v])]),
      };
    },
  },
};
export default detail;
