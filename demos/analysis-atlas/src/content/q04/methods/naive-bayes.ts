import type { MethodDetail } from '../../types';
import { classSliders, classify, gainRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'naive-bayes',
  analogy: 'Think of a spam filter that asks each word, "How often does this word show up in spam compared with real mail?" It then multiplies the answers together as if the words were unrelated. The assumption is naive, but it often works well anyway.',
  formula: {
    latex: '\\sym{P}{P(y \\mid x_1,\\dots,x_n)} \;\\propto\; \\sym{pr}{P(y)} \\prod_{j=1}^{n} \\sym{lik}{P(x_j \\mid y)}',
    symbols: {
      P: 'The chance of each group once you have seen the inputs',
      pr: 'How common the group is before looking at the inputs',
      lik: 'How typical this input value is for the group. Multiplying them assumes the inputs are unrelated within a group',
    },
    substituted: (o) => `\\text{rows right: } ${tex(o.values.logistic, 0)}\\% \\to ${tex(o.values.method, 0)}\\%`,
  },
  howToUse: {
    inputs: ['One column with the group (spam or not, topic, status)', 'Input columns: word counts for text, numbers or categories otherwise', 'A smoothing value so a word never seen in a group does not zero out the answer'],
    steps: [
      'Pick the flavour that fits the inputs: counts of words, yes/no flags, or bell-shaped numbers.',
      'Set a small smoothing value (often 1) so unseen values do not give zero.',
      'Fit it. This only needs counting, so it is fast even on huge tables.',
      'Score it on rows kept back. Use the ranking of cases, not the raw chances, which tend to be too extreme.',
    ],
  },
  keyMetrics: [
    { name: 'Share called right on new rows', range: '0% to 100%', meaning: 'Compare it with always guessing the commonest group.' },
    { name: 'Precision and recall', range: '0 to 1', meaning: 'For something like spam: of the mail flagged, how much is spam (precision), and of all spam, how much was caught (recall).' },
    { name: 'Calibration of its chances', range: 'reliability curve', meaning: 'Naive Bayes chances are usually pushed to 0 or 1. Check them before reading them as real chances.' },
  ],
  benefits: [
    'Very fast, even with thousands of input columns.',
    'Works with very little data.',
    'Easy to build, explain and update as new rows arrive.',
    'A strong first baseline for text.',
  ],
  interpretingResults: {
    rules: gainRules('it beats a straight-line logistic regression here, which usually means the inputs are close to unrelated and rows are few', 'logistic regression does better: related inputs are being double-counted', 'it matches logistic regression on how many rows it gets right'),
    answerTheQuestion: 'It is a good fast baseline when inputs are many and mostly unrelated, as in text. Do not trust its raw chances.',
    nextAction: 'Use it to rank or filter. If you need real chances, calibrate them. If accuracy matters most, compare with logistic regression.',
  },
  fitsWhen: ['You need a fast first baseline, especially for text.', 'You have very little data.', 'You want to update the model as new rows arrive.'],
  assumptions: [
    { text: 'Inputs are not copies of each other, or related inputs get counted twice.' },
    { text: 'A smoothing value is set so a value never seen in a group does not zero the answer.' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When you need honest chances and each input\'s effect.' },
    { id: 'linear-discriminant-analysis', pickWhen: 'When your inputs are numbers and roughly bell-shaped in each group.' },
  ],
  watchOutFor: [
    'Related inputs get counted twice, which pushes its chances toward 0 or 1.',
    'A value never seen in a group needs smoothing, or it zeroes the whole answer.',
    'Its chances are usually miscalibrated. Use them to rank, not as real probabilities.',
    'It cannot learn how inputs combine, such as "high income only when also young".',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.naive_bayes import GaussianNB
from sklearn.model_selection import train_test_split

rng = np.random.default_rng(42)
a = rng.normal([0, 0], 1, (150, 2))
b = rng.normal([1.5, 1.0], 1, (150, 2))
X, y = np.vstack([a, b]), np.array([0] * 150 + [1] * 150)

X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.3, random_state=42)
model = GaussianNB().fit(X_tr, y_tr)
print(f"share right on rows kept back = {model.score(X_te, y_te):.2%}")
print("chance of group 1 for the first new row:", model.predict_proba(X_te[:1])[0, 1].round(3))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Ion Androutsopoulos and colleagues (anti-spam filtering study)', year: 2000,
      question: 'Can a filter that learns from examples catch spam better than hand-written keyword rules?',
      whatTheyDid: 'The authors trained a naive Bayesian classifier to detect spam on a large collection of personal e-mail messages. They tested the effect of attribute-set size, training-set size, lemmatization and stop lists. They also compared it with the keyword-pattern filter of a widely used e-mail reader.',
      sourceTitle: 'An Experimental Comparison of Naive Bayesian and Keyword-Based Anti-Spam Filtering with Personal E-mail Messages (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/cs/0008019',
    },
    {
      kind: 'typical',
      question: 'Is this email spam?',
      whatTheyDid: 'A mail system counts how often each word appears in mail users marked as spam and in mail they kept. For a new message it multiplies those word frequencies and compares the two scores, and the filter learns more every time a user marks a message.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.naive_bayes.GaussianNB / MultinomialNB' },
  ],
  sandbox: {
    prep: ['Turn text into word counts, and drop very rare words.', 'Remove near-copy columns, which get counted twice.', 'Set a smoothing value, such as 1, so unseen words do not zero out a group.'],
    kind: 'naive-bayes', mode: 'illustrative', headline: 'gain',
    params: [...classSliders(1.0), { key: 'corr', label: 'How much the inputs overlap in meaning', min: 0, max: 0.9, step: 0.1, default: 0.3, meaning: 'How much the input columns repeat the same signal.', fromData: 'Correlation between your input columns; pairs above 0.7 count twice.' }],
    labels: { gain: 'Rows right vs logistic regression (points)', logistic: 'Logistic regression: rows right (%)', method: 'Naive Bayes: rows right (%)', ceiling: 'Best possible rule: rows right (%)' },
    // Illustrative: naive Bayes' accuracy is a made-up blend toward the best rule, hurt by overlapping inputs. The logistic regression it is compared with is a real fit.
    compute: (p, rng) => classify(p, rng, (q) => 0.3 * (q.bend / 3) - 0.25 * q.corr),
  },
};
export default detail;
