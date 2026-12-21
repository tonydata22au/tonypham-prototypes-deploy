import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { tex } from '../sim';

const detail: MethodDetail = {
  id: 'classifier-evaluation',
  analogy: 'Think of a security guard checking bags. "Right 90% of the time" means little if nearly every bag is fine. You need to know how many dangerous bags the guard caught, how many alarms were false, and how that changes if the guard becomes stricter or more relaxed.',
  formula: {
    latex: '\\sym{prec}{\\text{precision}} = \\frac{\\sym{tp}{TP}}{TP + \\sym{fp}{FP}}, \\qquad \\sym{rec}{\\text{recall}} = \\frac{TP}{TP + \\sym{fn}{FN}}',
    symbols: {
      prec: 'Of the cases the model flagged, the share that really were "yes"',
      tp: 'True positives: flagged and really "yes"',
      fp: 'False positives: flagged but really "no" (false alarms)',
      rec: 'Of all the real "yes" cases, the share the model flagged',
      fn: 'False negatives: real "yes" cases the model missed',
    },
    substituted: (o) => `\\text{precision} = ${tex(o.values.precision, 0)}\\%, \\; \\text{recall} = ${tex(o.values.recall, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A yes/no column of what really happened, for rows the model has not seen', 'The chance or score the model gave each of those rows', 'A cut-off score above which you flag a row'],
    steps: [
      'Score rows kept back from learning, and pick a cut-off to turn scores into flags.',
      'Count the four outcomes in a confusion matrix: caught, missed, false alarms and correct passes.',
      'Read precision and recall, and compare accuracy with the score of always guessing the common answer.',
      'Draw the ROC curve or the precision-recall curve to see every cut-off at once, then pick the cut-off that fits your costs.',
    ],
  },
  keyMetrics: [
    { name: 'Precision', range: '0% to 100%', meaning: 'Of the rows flagged, the share that are real. Low precision means many false alarms.' },
    { name: 'Recall', range: '0% to 100%', meaning: 'Of all real "yes" rows, the share found. Low recall means many misses.' },
    { name: 'ROC AUC', range: '0 to 1', meaning: 'The chance a random "yes" row scores higher than a random "no" row. 0.5 is a coin flip, 1 is a perfect ranking and 0 is a perfectly backwards one.' },
  ],
  benefits: [
    'Shows both kinds of mistake, not one blended score.',
    'Exposes models that look accurate by always guessing the common answer.',
    'The ROC curve judges the ranking of rows before you choose a cut-off.',
    'Turns the cut-off into a business choice: more catches against more false alarms.',
  ],
  interpretingResults: {
    rules: [
      { when: 'As a rough guide, the ROC AUC is 0.8 or higher', metric: 'auc', op: 'gte', value: 0.8, means: 'the model ranks "yes" rows well above "no" rows. Now pick a cut-off using precision and recall.' },
      { when: 'As a rough guide, the ROC AUC is between 0.6 and 0.8', metric: 'auc', op: 'between', value: [0.6, 0.8], means: 'the model ranks rows better than chance, but many mistakes remain. Compare with a simple baseline before you use it.' },
      { when: 'As a rough guide, the ROC AUC is between 0.5 and 0.6', metric: 'auc', op: 'between', value: [0.5, 0.6], means: 'the model barely beats a coin flip at ranking. Its flags will not help much.' },
      { when: 'the ROC AUC is below 0.5', metric: 'auc', op: 'lt', value: 0.5, means: 'the model ranks worse than guessing. Check that the yes and no labels or the scores are not flipped.' },
    ],
    answerTheQuestion: 'A classifier works when, on rows it never saw, it finds enough real cases at a false-alarm rate you can afford. Accuracy alone cannot tell you that when one answer is rare.',
    nextAction: 'Pick the cut-off by cost: set what a miss and a false alarm each cost, then choose the cut-off with the lowest total. If you will use the chances themselves, check calibration too.',
  },
  fitsWhen: ['You have a model that says yes or no, or gives a chance of yes.', 'One answer is much rarer than the other.', 'A miss and a false alarm cost different amounts.'],
  assumptions: [
    { text: 'You score on rows the model never saw while learning.' },
    { text: 'You have at least 200 rows as a rough guide, with enough "yes" rows to count.', check: 'min-rows' },
    { text: 'The scoring rows have the same mix of yes and no as the rows you will meet later.' },
  ],
  alternatives: [
    { id: 'probability-calibration', pickWhen: 'When you will use the chances themselves, and they must match how often "yes" really happens.' },
    { id: 'cross-validation', pickWhen: 'When you want these scores averaged over several splits, not from one split of the rows.' },
  ],
  cues: { sql: 'SELECT SUM(flag * actual) AS caught, SUM((1 - flag) * actual) AS missed, SUM(flag * (1 - actual)) AS false_alarms, SUM((1 - flag) * (1 - actual)) AS correct_passes FROM scored_rows;' },
  watchOutFor: [
    'Accuracy misleads when one answer is rare. Always compare it with the score of always guessing the common answer.',
    'Precision and recall pull against each other. Moving the cut-off raises one and lowers the other.',
    'ROC AUC can look good on rare-case problems while precision is poor. Check the precision-recall view too.',
    'Scoring on the learning rows makes every number look better than it will be on new rows.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, confusion_matrix, precision_score,
                             recall_score, roc_auc_score)
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(42)
n = 4000
y = (rng.uniform(size=n) < 0.10).astype(int)
X = rng.normal(size=(n, 3)) + 0.9 * y[:, None]
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, stratify=y, random_state=42)

score = LogisticRegression().fit(X_tr, y_tr).predict_proba(X_te)[:, 1]
flag = (score >= 0.30).astype(int)                     # the cut-off is your choice

tn, fp, fn, tp = confusion_matrix(y_te, flag).ravel()
print(f"caught {tp}, missed {fn}, false alarms {fp}, correct passes {tn}")
print(f"precision = {precision_score(y_te, flag):.2f}  (= {tp}/{tp + fp})")
print(f"recall    = {recall_score(y_te, flag):.2f}  (= {tp}/{tp + fn})")
print(f"accuracy  = {accuracy_score(y_te, flag):.2f}   always guessing no = {1 - y_te.mean():.2f}")
print(f"ROC AUC   = {roc_auc_score(y_te, score):.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    { kind: 'typical', question: 'Does our churn model really work?', whatTheyDid: 'A team scores its churn model on customers it never saw. It reports how many churners were caught and how many calls went to people who would have stayed, and compares accuracy with always guessing "stays".' },
    { kind: 'typical', question: 'How many suspect payments can reviewers check each day?', whatTheyDid: 'A fraud team sets the cut-off so the number of flagged payments matches reviewer capacity, then reads the precision and recall that cut-off gives.' },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.metrics.confusion_matrix, precision_score, recall_score, roc_auc_score' },
  ],
  sandbox: {
    prep: ['Collect the true answer and the model score for rows it did not learn from.', 'Pick a first cut-off and flag the rows above it.', 'Work out the accuracy of always guessing the common answer.'],
    kind: 'classifier-evaluation', mode: 'illustrative', headline: 'auc',
    params: [
      { key: 'share', label: 'Share of rows that are "yes"', min: 0.01, max: 0.5, step: 0.01, default: 0.1, meaning: 'How common the "yes" answer is among all rows.', fromData: 'The average of your 1/0 column, or the count of "yes" divided by COUNT(*).' },
      { key: 'strength', label: 'How well the model separates yes from no', min: 0.3, max: 3, step: 0.1, default: 1.5, meaning: 'How far apart the typical scores of "yes" rows and "no" rows sit.', fromData: 'Compare the average model score of your "yes" rows and your "no" rows.' },
      { key: 'cut', label: 'Cut-off score for flagging a row', min: -1, max: 4, step: 0.1, default: 1, meaning: 'Rows scoring above this are flagged. A higher cut-off flags fewer rows.', fromData: 'The score cut-off you plan to use, or the score of the row at your flag quota.' },
      { key: 'n', label: 'Number of rows', min: 200, max: 5000, step: 100, default: 1000, meaning: 'How many rows you score on.', fromData: 'The number of filled rows in your scoring table (COUNT(*)).' },
    ],
    labels: { auc: 'ROC AUC', precision: 'Precision (%)', recall: 'Recall (%)', accuracy: 'Accuracy (%)', alwaysNo: 'Accuracy of always guessing no (%)' },
    // Illustrative: scores are drawn from two bell curves. The counts and AUC are calculated from them, not from a fitted model.
    compute: (p, rng) => {
      const m = Math.max(5, Math.round(p.n * p.share)), total = Math.max(p.n, m + 1), s = p.strength;
      const yes = Array.from({ length: m }, () => rng.normal(s, 1)), no = Array.from({ length: total - m }, () => rng.normal(0, 1)).sort((a, b) => a - b);
      const tp = yes.filter((v) => v > p.cut).length, fn = m - tp, fp = no.filter((v) => v > p.cut).length, tn = no.length - fp;
      let wins = 0, lo = 0;
      for (const v of [...yes].sort((a, b) => a - b)) { while (lo < no.length && no[lo] < v) lo++; wins += lo; }
      return {
        values: {
          auc: wins / (m * no.length), precision: tp + fp > 0 ? (100 * tp) / (tp + fp) : 0, recall: (100 * tp) / m,
          accuracy: (100 * (tp + tn)) / total, alwaysNo: (100 * no.length) / total,
        },
        chart: tableChart(['', 'Flagged', 'Not flagged'], [['Really yes', tp, fn], ['Really no', fp, tn]]),
      };
    },
  },
};
export default detail;
