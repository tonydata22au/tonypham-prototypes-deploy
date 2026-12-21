import type { MethodDetail } from '../../types';
import { classSliders, classify, gainRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'knn',
  analogy: 'Ask the neighbours. To judge a new house, look at the few most similar houses nearby and copy their answer. There is no model to learn: the whole table is the model, and every new case is compared with the old ones.',
  formula: {
    latex: '\\hat{y}(x) = \\text{majority of } \\{\\, y_i : x_i \\in \\sym{N}{N_k(x)} \\,\\}, \\qquad d(x, x_i) = \\sqrt{\\textstyle\\sum_j (x_j - x_{ij})^2}',
    symbols: {
      N: 'The k rows closest to the new case, by distance d. k is the number of neighbours you ask',
    },
    substituted: (o) => `\\text{rows right: } ${tex(o.values.logistic, 0)}\\% \\to ${tex(o.values.method, 0)}\\%`,
  },
  howToUse: {
    inputs: ['One column to predict (a category, or a number for averaging)', 'Number columns, all put on the same scale', 'Enough rows to cover the space, and few input columns'],
    steps: [
      'Put every input on the same scale (for example, subtract the average and divide by the spread), or large-valued columns will dominate the distance.',
      'Try several values of k, such as 3, 7, 15 and 31, and score each on rows kept back.',
      'Pick the k with the best score on rows kept back. Small k follows noise, large k blurs the pattern.',
      'Drop input columns that do not matter: irrelevant columns hide the true neighbours.',
    ],
  },
  keyMetrics: [
    { name: 'Share called right on new rows (by k)', range: '0% to 100%', meaning: 'The curve against k shows where the model moves from jumpy to blurry.' },
    { name: 'Distance to the k-th neighbour', range: '0 and up', meaning: 'If the neighbours are far away, the case is unlike anything seen and the answer is a guess.' },
    { name: 'Vote split', range: '0 to 1', meaning: 'How many of the k neighbours agree. A 5-to-4 vote is a weak answer.' },
  ],
  benefits: [
    'Nothing to train, and it can fit very curved boundaries.',
    'Easy to explain: "these are the cases most like yours".',
    'Works for categories and for numbers.',
    'New rows can be added at any time without refitting.',
  ],
  interpretingResults: {
    rules: gainRules('KNN beats a straight-line logistic regression: the dividing line bends and there are enough rows to follow it', 'logistic regression does better: too few rows, or too much noise, for neighbours to help', 'KNN matches logistic regression: the dividing line is close to straight'),
    answerTheQuestion: 'Yes, use KNN when similar cases really do behave alike and you have plenty of rows. It struggles with few rows or many input columns.',
    nextAction: 'Tune k on rows kept back and compare with logistic regression and a tree model. For big tables, switch to an approximate neighbour search.',
  },
  fitsWhen: ['You can explain a prediction as "these are the cases most like yours".', 'The boundary between groups is very curved.', 'New rows arrive often and you cannot refit each time.'],
  assumptions: [
    { text: 'Every input column is on the same scale, or the big-number columns decide the distances.' },
    { text: 'There are few input columns, or every row looks about equally far away.' },
  ],
  alternatives: [
    { id: 'random-forest', pickWhen: 'When you have many input columns or need to know which inputs matter.' },
    { id: 'naive-bayes', pickWhen: 'When you have thousands of input columns and very few rows.' },
  ],
  watchOutFor: [
    'Inputs on different scales distort distances. Always rescale first.',
    'With many input columns, every row looks about equally far away, and neighbours stop meaning anything.',
    'Predictions get slow on big tables, because each new case is compared with all old ones.',
    'It cannot tell you which inputs matter or why.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(42)
X = rng.normal(size=(300, 2))
y = (X[:, 0] + 1.5 * (X[:, 1] ** 2 - 1) + rng.normal(0, 0.8, 300) > 0).astype(int)

X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=42)
for k in (1, 7, 31):
    model = make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=k)).fit(X_tr, y_tr)
    print(f"k = {k:>2}: share right on rows kept back = {model.score(X_te, y_te):.2%}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Universite Rennes 1 (Inserm U936)', year: 2013,
      question: 'Which patients in Brittany are likely to get access to the kidney transplant waiting list, judging by similar past cases?',
      whatTheyDid: 'The team used k-nearest neighbours on a database of past renal transplant waiting-list cases and combined it with logistic regression weights for attributes and cases. They compared plain kNN, plain logistic regression and three weighted kNN variants.',
      outcome: 'The kNN that used both weighted attributes and weighted cases coped best with irrelevant attributes; the other four approaches suffered from noisy inputs.',
      sourceTitle: 'K-Nearest Neighbour algorithm coupled with logistic regression in medical case-based reasoning systems (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1303.1700',
    },
    {
      kind: 'typical',
      question: 'What should we price this used car at?',
      whatTheyDid: 'A dealer finds the ten most similar cars sold recently, by make, age, mileage and condition, and uses their average sale price as the starting price. A human adjusts it for anything unusual.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.neighbors.KNeighborsClassifier' },
  ],
  sandbox: {
    prep: ['Put every input column on the same scale, for example by dividing each by its spread.', 'Fill or flag empty cells in the input columns, and write down how you did it.', 'Drop input columns that carry no signal, so distances reflect the ones that matter.'],
    kind: 'knn', mode: 'illustrative', headline: 'gain',
    params: [...classSliders(1.5), { key: 'k', label: 'Neighbours asked (k)', min: 1, max: 51, step: 2, default: 7, meaning: 'How many nearby cases vote on each prediction.', fromData: 'Count the rows in your file; start near its square root and compare scores on rows held back.' }],
    labels: { gain: 'Rows right vs logistic regression (points)', logistic: 'Logistic regression: rows right (%)', method: 'KNN: rows right (%)', ceiling: 'Best possible rule: rows right (%)' },
    // Illustrative: KNN's accuracy is a made-up blend toward the best rule, best near k = sqrt(n) and weak with few rows. The logistic regression it is compared with is a real fit.
    compute: (p, rng) => classify(p, rng, (q) => 0.95 * Math.min(1, q.n / 200) * (1 - Math.abs(Math.log(q.k / Math.sqrt(q.n))) / 3)),
  },
};
export default detail;
