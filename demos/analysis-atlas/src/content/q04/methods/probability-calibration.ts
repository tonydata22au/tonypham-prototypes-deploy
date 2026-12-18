import type { MethodDetail } from '../../types';
import { calibrate, calibrationRules, nSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'probability-calibration',
  analogy: 'Think of a weather forecaster. If they say "70% chance of rain" on 100 days, it should rain on about 70 of them. A calibrated model keeps that promise. Calibration does not change which cases rank first. It only rescales the numbers so they mean what they say.',
  formula: {
    latex: '\\sym{q}{\\hat{q}(s)} = \\frac{1}{1 + e^{-(\\sym{A}{A}\\, s + \\sym{B}{B})}}',
    symbols: {
      q: 'The calibrated chance for a raw model score s (Platt scaling)',
      A: 'How much to stretch or squeeze the score. Below 1 pulls over-confident scores toward the middle',
      B: 'How much to shift the score up or down, correcting a lean toward "yes" or "no"',
    },
    substituted: (o) => `\\text{calibration miss: } ${tex(o.values.before, 1)} \\to ${tex(o.values.after, 1)}\\text{ points}`,
  },
  howToUse: {
    inputs: ['A model\'s raw scores or chances for rows it was not trained on', 'The true yes/no answer for those same rows', 'At least a few hundred such rows (about 50 will do for Platt scaling, 1,000 or more for isotonic)'],
    steps: [
      'Hold back rows that neither the model nor the calibrator has seen, and score them.',
      'Draw a reliability curve: bucket the scores in tenths and plot the share of "yes" in each bucket against the average score.',
      'Fit Platt scaling (a sigmoid, for smooth distortions and small data) or isotonic regression (a free-form step curve, for larger data).',
      'Re-draw the curve on more fresh rows, and check that the buckets now sit near the diagonal.',
    ],
  },
  keyMetrics: [
    { name: 'Calibration miss (expected calibration error)', range: '0 to 100 points', meaning: 'The average gap between what the model says and how often it comes true. 0 is perfect.' },
    { name: 'Brier score', range: '0 to 1', meaning: 'The average squared miss of the chance. Lower is better, and it improves when calibration improves.' },
    { name: 'Reliability curve', range: 'a line near the diagonal', meaning: 'Predicted chance on one axis, actual share of yes on the other. Points on the diagonal mean calibrated.' },
  ],
  benefits: [
    'Turns scores into chances you can plug into expected-cost decisions.',
    'Works on top of any model, so you do not retrain it.',
    'Cheap: two numbers for Platt scaling.',
    'Makes model chances comparable across models or segments.',
  ],
  interpretingResults: {
    rules: calibrationRules(),
    answerTheQuestion: 'Calibrate when you will use the chances themselves, for pricing, risk or "act if over 30%". If you only rank cases, you can skip it.',
    nextAction: 'Re-check the reliability curve on fresh rows every few months. Calibration drifts when the data changes.',
  },
  fitsWhen: ['Your scores must be read as chances in cost decisions.', 'You do not want to retrain the model.', 'You need chances that are comparable across models or segments.'],
  assumptions: [
    { text: 'Calibration rows are separate from the rows the model trained on.' },
    { text: 'You have at least about 50 rows for Platt scaling, 1,000 or more for isotonic.' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When you can fit chances directly and do not need to repair another model.' },
    { id: 'conformal-prediction', pickWhen: 'When you want ranges around number predictions, not chances for yes or no.' },
  ],
  cues: { sql: 'SELECT FLOOR(score * 10) / 10 AS band, AVG(score) AS predicted, AVG(actual) AS real, COUNT(*) AS n FROM predictions GROUP BY 1 ORDER BY 1;' },
  watchOutFor: [
    'Calibrating on the same rows used to train the model hides the problem. Use separate rows.',
    'Isotonic regression overfits on small sets. Use Platt scaling when rows are few.',
    'A model can be well calibrated overall and badly off for one segment. Check segments.',
    'Calibration does not make a weak model good. It only makes its numbers honest.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import brier_score_loss
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(42)
X = rng.normal(size=(3000, 5))
y = (rng.uniform(size=3000) < 1 / (1 + np.exp(-(X[:, 0] + 0.5 * X[:, 1])))).astype(int)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.4, random_state=42)

raw = RandomForestClassifier(n_estimators=100, random_state=42).fit(X_tr, y_tr)
cal = CalibratedClassifierCV(RandomForestClassifier(n_estimators=100, random_state=42), method="sigmoid", cv=3).fit(X_tr, y_tr)
print(f"Brier score before = {brier_score_loss(y_te, raw.predict_proba(X_te)[:, 1]):.4f}")
print(f"Brier score after  = {brier_score_loss(y_te, cal.predict_proba(X_te)[:, 1]):.4f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Google', year: 2013,
      question: 'How likely is it that someone clicks this ad?',
      whatTheyDid: "Google's ads team lists calibration methods among the practical techniques of its deployed click-through-rate prediction system, next to methods for confidence estimates and for judging performance.",
      sourceTitle: 'Ad Click Prediction: a View from the Trenches (Google Research)',
      sourceUrl: 'https://research.google/pubs/ad-click-prediction-a-view-from-the-trenches/',
    },
    {
      kind: 'typical',
      question: 'What share of these loans will default?',
      whatTheyDid: 'A lender calibrates its default scores on a fresh set of loans so that a loan scored at 4% really defaults about 4% of the time. The calibrated chances then set prices and the size of the loss reserve.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.calibration.CalibratedClassifierCV' },
  ],
  sandbox: {
    prep: ['Collect scores and true yes/no answers for rows the model did not train on.', 'Group scores into bands and compare each band with its real yes-rate.', 'Check each segment, not only the overall rate.'],
    kind: 'calibration', mode: 'illustrative', headline: 'gain',
    params: [
      { key: 'overconf', label: 'How over-confident the scores are', min: 0.3, max: 4, step: 0.1, default: 2.5, meaning: 'How much the scores exaggerate the model\'s real chances.', fromData: 'Compare average predicted chance with the actual yes-rate in each score band.' },
      { key: 'lean', label: 'Lean toward "yes" in the scores', min: -2, max: 2, step: 0.1, default: 0.5, meaning: 'Whether scores run too high or too low overall.', fromData: 'Compare the average predicted chance with the actual share of yes in your file.' },
      nSlider(50, 500, 300, 'Number of rows'),
      { key: 'spread', label: 'How different the cases are', min: 0.5, max: 3, step: 0.1, default: 1.5, meaning: 'How widely the input values range.', fromData: 'Standard deviation of your input column.' },
    ],
    labels: { gain: 'Calibration miss cut (points)', before: 'Miss before (points)', after: 'Miss after Platt scaling (points)' },
    // Illustrative: the Platt step is a real logistic fit and the miss is a real calculation, but it is not checked against Python, so it carries the badge.
    compute: (p, rng) => calibrate(p, rng),
  },
};
export default detail;
