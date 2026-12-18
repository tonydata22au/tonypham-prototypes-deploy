import type { MethodDetail } from '../../types';
import { cloud, cloudRules, cloudSliders } from '../sim-c';

const detail: MethodDetail = {
  id: 'isolation-forest',
  analogy: 'Play twenty questions with random questions ("is it above 40?", "is it left of 7?"). A typical row needs many questions before it is alone in its group. A strange row is alone after just a few. Isolation Forest asks thousands of random questions and flags the rows that are isolated fastest.',
  formula: {
    latex: '\\sym{s}{s(x)} = 2^{-\\,\\sym{Eh}{E[h(x)]} / \\sym{c}{c(n)}}',
    symbols: {
      s: 'The anomaly score of a row, between 0 and 1. Near 1 is very odd, well under 0.5 is ordinary',
      Eh: 'The average number of random questions needed to isolate the row, across all the trees',
      c: 'The typical number of questions needed for a column of n rows, used to put scores on one scale',
    },
    substituted: (o) => `\\text{caught} = ${o.values.caught} \\text{ of } ${o.values.planted}`,
  },
  howToUse: {
    inputs: ['Several numeric columns; scaling is not needed', 'A rough guess of the share of odd rows', 'Hundreds of rows or more'],
    steps: [
      'Build many small random trees. Each one splits the data again and again on a random column at a random cut.',
      'Count how many splits it takes to isolate each row in each tree, and average over the trees.',
      'Convert the average depth into a score: the fewer the splits, the higher the score.',
      'Flag the rows with the highest scores, or the share you expect to be odd.',
    ],
  },
  keyMetrics: [
    { name: 'Anomaly score', range: '0 to 1', meaning: 'How quickly a row is isolated. Near 1 means very odd, near 0.5 means unremarkable.' },
    { name: 'Number of trees', range: '100 is a common default', meaning: 'More trees make the scores steadier.' },
    { name: 'Share flagged (contamination)', range: '1% to 20%', meaning: 'How many of the top scores you inspect.' },
  ],
  benefits: [
    'Fast on large tables, and it needs no distance calculations.',
    'Needs no scaling and handles many columns.',
    'Needs no labels.',
    'Gives a score for every row, so you can rank them.',
  ],
  interpretingResults: {
    rules: cloudRules('some odd rows slipped through: try more trees or flag more rows', 'every planted odd row was among the quickest to be isolated'),
    answerTheQuestion: 'Isolation Forest answers "which rows are easiest to separate from all the others?".',
    nextAction: 'Rank rows by score and read the top ones. Look for the column that made each one easy to isolate, and decide whether to fix, keep or study them.',
  },
  fitsWhen: [
    'Your table is large and you want a fast method with no distance calculations.',
    'You do not want to scale columns, and you have many of them.',
    'You have no labels.',
  ],
  assumptions: [
    { text: 'Use hundreds of rows or more.' },
    { text: 'You choose the share of rows to flag, so a wrong guess misses odd rows or drowns you in false alarms.' },
    { text: 'Results shift a little between runs unless you fix the random seed.' },
  ],
  alternatives: [
    { id: 'local-outlier-factor', pickWhen: 'When dense and sparse groups sit side by side and each row needs judging against its neighbours.' },
    { id: 'ecod', pickWhen: 'When you want explanations column by column and no settings.' },
  ],
  watchOutFor: [
    'You choose the share to flag. A wrong guess either misses odd rows or drowns you in false alarms.',
    'Results shift a little between runs unless you fix the random seed.',
    'It can miss odd rows that sit inside a dense cluster, because they are not easy to isolate.',
    'It says which rows are odd, not why. Look at the columns yourself.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.ensemble import IsolationForest

rng = np.random.default_rng(42)
X = rng.normal(0, 1, (60, 2))
X[:3] = [[6, 0], [-3, 5], [-3, -5]]                   # three odd rows
iso = IsolationForest(n_estimators=100, contamination=0.05, random_state=42).fit(X)
labels = iso.predict(X)                               # -1 marks an outlier
print(f"flagged rows = {np.flatnonzero(labels == -1).tolist()}")
print(f"scores of the odd rows = {np.round(-iso.score_samples(X[:3]), 2).tolist()}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'LinkedIn', year: 2019,
      question: 'How can an anti-abuse team find fake accounts and profile scraping when reliable labels are hard to get and abusive traffic is a tiny share of the total?',
      whatTheyDid: 'LinkedIn\'s Anti-Abuse AI Team built a Spark/Scala implementation of the Isolation Forest unsupervised outlier detection algorithm and open-sourced it. The post describes how it suits abuse problems with fuzzy labels and few positives.',
      sourceTitle: 'Detecting and preventing abuse on LinkedIn using isolation forests (LinkedIn Engineering)',
      sourceUrl: 'https://engineering.linkedin.com/blog/2019/isolation-forest',
    },
    {
      kind: 'typical',
      question: 'How can a streaming service spot accounts that behave like fraud when it has no labelled fraud to learn from?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.ensemble.IsolationForest' },
    { fullName: 'yzhao062/pyod', role: 'implements', module: 'pyod.models.iforest' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in every column.', 'Estimate the share of rows you expect to be odd.', 'Fix the random seed so you can repeat the run.'],
    sliderHelp: {
      trees: { meaning: 'How many random trees vote. More trees give steadier scores.', fromData: 'Count the rows in your file, then start at 100 trees and raise it until flagged rows stop changing.' },
    },
    kind: 'isolation-forest', mode: 'illustrative', headline: 'caught',
    params: cloudSliders({ key: 'trees', label: 'Number of trees', min: 10, max: 300, step: 10, default: 100 }),
    labels: { caught: 'Planted odd rows caught', planted: 'Odd rows planted', missed: 'Missed', falseAlarms: 'False alarms' },
    // Illustrative: the score is a noisy distance from the centre; more trees means less noise.
    compute: (p, rng) => cloud(rng, p, Math.min(1, p.trees / 150), p.share),
  },
};
export default detail;
