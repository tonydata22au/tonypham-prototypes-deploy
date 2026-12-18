import type { MethodDetail } from '../../types';
import { barsChart } from '../../q02/sim';
import { tex } from '../sim';

const detail: MethodDetail = {
  id: 'class-imbalance',
  analogy: 'Think of a smoke alarm in a building where fires are very rare. An alarm that never rings is right 99.9% of the time, and useless. Handling class imbalance tells the model that missing a rare fire costs more than a false alarm, so it learns to look for the rare case.',
  formula: {
    latex: '\\sym{w}{w_c} = \\frac{\\sym{n}{n}}{\\sym{k}{k}\\,\\sym{nc}{n_c}}',
    symbols: {
      w: 'The weight each row of answer c gets when the model learns (the scikit-learn "balanced" rule)',
      n: 'The total number of rows',
      k: 'The number of answers (2 for yes or no)',
      nc: 'The number of rows with answer c. The rarer the answer, the bigger its weight',
    },
    substituted: (o) => `w_{\\text{rare}} = \\frac{n}{k\\,n_c} = ${tex(o.values.weight, 1)}`,
  },
  howToUse: {
    inputs: ['A yes/no column where one answer is rare (for example, churned or fraud)', 'The input columns the model learns from', 'Separate rows kept back for scoring, left as they are with no re-sampling'],
    steps: [
      'Split off the rows you will score on, and leave them untouched. Re-sample or re-weight only the learning rows.',
      'Pick one fix: ask the model to weight rare rows more (class weights), copy rare rows (over-sampling), or drop common rows (under-sampling).',
      'Fit the model and score it on the untouched rows, looking at recall for the rare answer and precision, not at overall accuracy.',
      'Choose the cut-off chance that matches the cost of a miss against the cost of a false alarm.',
    ],
  },
  keyMetrics: [
    { name: 'Recall for the rare answer', range: '0% to 100%', meaning: 'Of all the rare cases, the share the model finds. This is the number that moves when you fix the imbalance.' },
    { name: 'Precision for the rare answer', range: '0% to 100%', meaning: 'Of the cases the model flags, the share that really are rare cases. It usually falls as recall rises.' },
    { name: 'Accuracy of always guessing the common answer', range: '0% to 100%', meaning: 'The score to beat. With 5% rare cases this is 95%, so a model must do far better than "95% right" to be useful.' },
  ],
  benefits: [
    'Stops the model from ignoring the rare case just to score a high overall accuracy.',
    'Class weights need one setting and no extra rows.',
    'Works with most models, and the fix can be switched off to compare.',
    'Lets you trade fewer misses against more false alarms on purpose.',
  ],
  interpretingResults: {
    rules: [
      { when: 'As a rough guide, the fix finds at least 10 points more of the rare cases', metric: 'gain', op: 'gte', value: 10, means: 'the fix helps a lot: the plain model was ignoring the rare answer. Check what it cost in false alarms.' },
      { when: 'As a rough guide, the fix finds between 2 and 10 points more of the rare cases', metric: 'gain', op: 'between', value: [2, 10], means: 'the fix helps a little. Compare the extra cases found with the extra false alarms.' },
      { when: 'As a rough guide, the fix finds less than 2 points more of the rare cases', metric: 'gain', op: 'lt', value: 2, means: 'the fix makes little difference. The plain model already finds the rare cases, or the inputs cannot separate them.' },
    ],
    answerTheQuestion: 'Fix the imbalance when the plain model scores high accuracy but finds few of the rare cases. Judge the fix by recall and precision on untouched rows, not by accuracy.',
    nextAction: 'Score the fixed model on untouched rows and weigh each extra case found against the extra false alarms. If the chances themselves matter, calibrate them afterwards, because weights and copies shift the chances upward.',
  },
  fitsWhen: ['One answer is rare, such as churn, fraud or a defect.', 'The plain model scores a high accuracy but finds few of the rare cases.', 'Missing a rare case costs more than a false alarm.'],
  assumptions: [
    { text: 'You have at least 200 rows as a rough guide, with enough rare cases for the model to learn a pattern.', check: 'min-rows' },
    { text: 'The rows you score on keep their real mix. Do not re-sample them.' },
    { text: 'The rare answer is real signal, not mislabelled rows.' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When you want a plain model first and need only to move the cut-off chance, not re-weight the learning rows.' },
    { id: 'classifier-evaluation', pickWhen: 'When you first need to see how many rare cases the model finds, before you change anything.' },
    { id: 'cross-validation', pickWhen: 'When you want an honest score for the fixed model, with re-sampling done inside each fold.' },
  ],
  cues: { sql: 'SELECT AVG(churned) AS rare_share, SUM(churned) AS rare_rows, COUNT(*) AS rows FROM customers;' },
  watchOutFor: [
    'Re-sample after you split, never before. Copies of one rare row in both the learning and scoring rows make the score look far better than it is.',
    'Weights and copies push the chances upward. Do not read the chances as real rates unless you calibrate them again.',
    'More recall costs precision. A model that flags everyone has perfect recall and is useless.',
    'Copying rare rows can make the model memorise them. Synthetic methods such as SMOTE need extra care and a different library.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import recall_score, precision_score
from sklearn.model_selection import train_test_split
from sklearn.utils import resample

rng = np.random.default_rng(42)
n = 4000
y = (rng.uniform(size=n) < 0.05).astype(int)          # about 5% rare answer
X = rng.normal(size=(n, 3)) + 1.2 * y[:, None]          # the rare group sits a little apart
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, stratify=y, random_state=42)

def report(name, model, X_fit, y_fit):
    pred = model.fit(X_fit, y_fit).predict(X_te)
    print(f"{name:<22} recall = {recall_score(y_te, pred):.2f}   precision = {precision_score(y_te, pred, zero_division=0):.2f}")

report("plain", LogisticRegression(), X_tr, y_tr)
report("class_weight=balanced", LogisticRegression(class_weight="balanced"), X_tr, y_tr)

# Plain re-sampling: copy rare rows (with replacement) until both answers are equally common.
rare, common = X_tr[y_tr == 1], X_tr[y_tr == 0]
rare_up = resample(rare, replace=True, n_samples=len(common), random_state=42)
X_up = np.vstack([common, rare_up])
y_up = np.r_[np.zeros(len(common)), np.ones(len(rare_up))]
report("re-sampled (copies)", LogisticRegression(), X_up, y_up)
print(f"share of rare answer in test rows = {y_te.mean():.3f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    { kind: 'typical', question: 'Which customers are about to cancel?', whatTheyDid: 'A subscription business has about 5% churners. Its first model is 95% accurate and finds almost none of them. Asking the model to weight churners more raises the share it finds, and the retention team calls the extra flagged customers.' },
    { kind: 'typical', question: 'Which card payments are fraud?', whatTheyDid: 'A payments team has under 1 fraud case in 100 payments. It copies fraud rows in the learning set only, scores on untouched rows, and sets the cut-off so reviewers can handle the number of flagged payments.' },
  ],
  repos: [
    { fullName: 'scikit-learn-contrib/imbalanced-learn', role: 'implements', module: 'imblearn.over_sampling.SMOTE' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.utils.resample' },
  ],
  keyPaper: { title: 'SMOTE: Synthetic Minority Over-sampling Technique', authors: 'N. V. Chawla, K. W. Bowyer, L. O. Hall, W. P. Kegelmeyer', year: 2002, url: 'https://www.jair.org/index.php/jair/article/view/10302' },
  sandbox: {
    prep: ['Count the rows of each answer and work out the rare share.', 'Keep back rows to score on, and leave their mix alone.', 'Decide what a missed rare case costs against a false alarm.'],
    kind: 'class-imbalance', mode: 'illustrative', headline: 'gain',
    params: [
      { key: 'share', label: 'Share of rows with the rare answer', min: 0.01, max: 0.3, step: 0.01, default: 0.05, meaning: 'How common the rare answer is among all rows.', fromData: 'The average of your 1/0 column, or the count of the rare answer divided by COUNT(*).' },
      { key: 'strength', label: 'How far apart the two groups sit', min: 0.3, max: 3, step: 0.1, default: 1.2, meaning: 'How easy it is to tell the rare group from the common group using your inputs.', fromData: 'Compare the average of your main input for rare rows and common rows, in units of the input\'s spread.' },
      { key: 'boost', label: 'Extra weight on each rare row', min: 1, max: 30, step: 1, default: 10, meaning: 'How many times more a rare row counts than a common row when the model learns. 1 means no fix.', fromData: 'The number of common rows divided by the number of rare rows gives the "balanced" weight.' },
      { key: 'n', label: 'Number of rows', min: 200, max: 5000, step: 100, default: 2000, meaning: 'How many rows the model sees.', fromData: 'The number of filled rows in your table (COUNT(*)).' },
    ],
    labels: { gain: 'Rare cases found: extra points', before: 'Rare cases found, plain (%)', after: 'Rare cases found, weighted (%)', precision: 'Flags that are real, weighted (%)', alwaysNo: 'Right by always guessing the common answer (%)', weight: 'Balanced weight per rare row' },
    // Illustrative: a simple two-group score with a fixed cut-off shifted by the weight, not a fitted model.
    compute: (p, rng) => {
      const m = Math.max(5, Math.round(p.n * p.share)), total = Math.max(p.n, m + 1), pi = m / total, s = Math.max(p.strength, 0.3);
      const rare = Array.from({ length: m }, () => rng.normal(s, 1)), common = Array.from({ length: total - m }, () => rng.normal(0, 1));
      const cut = (w: number) => s / 2 - (Math.log(pi / (1 - pi)) + Math.log(w)) / s;
      const run = (w: number) => {
        const t = cut(w), tp = rare.filter((v) => v > t).length, fp = common.filter((v) => v > t).length;
        return { recall: (100 * tp) / m, precision: tp + fp > 0 ? (100 * tp) / (tp + fp) : 0 };
      };
      const a = run(1), b = run(Math.max(p.boost, 1));
      return {
        values: { gain: b.recall - a.recall, before: a.recall, after: b.recall, precision: b.precision, alwaysNo: 100 * (1 - pi), weight: total / (2 * m) },
        chart: barsChart([['Rare found, plain', a.recall], ['Rare found, weighted', b.recall], ['Flags real, weighted', b.precision], ['Always guess common', 100 * (1 - pi)]]),
      };
    },
  },
};
export default detail;
