import type { MethodDetail } from '../../types';
import { cloud, cloudRules, cloudSliders } from '../sim-c';

const detail: MethodDetail = {
  id: 'local-outlier-factor',
  analogy: 'A house that stands alone in the countryside is normal. The same house, alone in the middle of a crowded city block, is strange. Local Outlier Factor compares how crowded the space around each row is with how crowded it is around its neighbours, so "odd" always means "odd for its own neighbourhood".',
  formula: {
    latex: '\\sym{LOF}{\\text{LOF}(p)} = \\dfrac{1}{\\sym{k}{k}} \\sum_{o \\in N_k(p)} \\dfrac{\\sym{lrd}{\\text{lrd}(o)}}{\\text{lrd}(p)}',
    symbols: {
      LOF: 'The outlier factor of row p. About 1 means as crowded as its neighbours, well above 1 means much lonelier than they are',
      k: 'How many nearest neighbours define the neighbourhood',
      lrd: 'Local reachability density: how tightly packed the space around a row is',
    },
    substituted: (o) => `\\text{caught} = ${o.values.caught} \\text{ of } ${o.values.planted}`,
  },
  howToUse: {
    inputs: ['Several numeric columns, scaled to comparable ranges', 'Data where groups of rows have different densities', 'A choice of how many neighbours to compare (try 20)'],
    steps: [
      'Scale the columns so one big-number column does not dominate the distances.',
      'For each row, find its k nearest neighbours and measure how tightly packed the space around it is.',
      'Divide the neighbours\' average packing by the row\'s own packing. That ratio is the LOF score.',
      'Flag the rows with the highest scores, and check them at their source.',
    ],
  },
  keyMetrics: [
    { name: 'LOF score', range: '1 or more; about 1 is normal', meaning: 'How much lonelier a row is than its neighbours.' },
    { name: 'Neighbours (k)', range: '3 to 50 is typical', meaning: 'The size of the neighbourhood. Too small is noisy, too big blurs local detail.' },
    { name: 'Share flagged', range: '1% to 20%', meaning: 'How many of the top scores you inspect.' },
  ],
  benefits: [
    'Finds rows that are odd for their own neighbourhood, even where dense and sparse groups sit side by side.',
    'Needs no labels.',
    'Gives a score for every row, so you can rank them.',
    'Works with any number of columns, given scaling.',
  ],
  interpretingResults: {
    rules: cloudRules('some odd rows slipped through: try a different neighbourhood size or flag more rows', 'every planted odd row was ranked among the most unusual'),
    answerTheQuestion: 'LOF answers "which rows are unusually lonely compared with the rows around them?".',
    nextAction: 'Take the highest-scoring rows and look at what they have in common. Then decide whether to fix, keep or analyse them separately.',
  },
  fitsWhen: [
    'Dense and sparse groups of rows sit side by side, and each row needs judging against its own neighbours.',
    'You have no labels.',
    'You want a score for every row so you can rank them.',
  ],
  assumptions: [
    { text: 'Columns are scaled to comparable ranges, or the distances are distorted.' },
    { text: 'The result depends on the neighbourhood size, so try several and see which rows stay flagged.' },
    { text: 'A small group of odd rows that sit together can look normal to each other if k is smaller than the group.' },
  ],
  alternatives: [
    { id: 'isolation-forest', pickWhen: 'When the table is large and you do not want to scale columns.' },
    { id: 'mahalanobis-distance', pickWhen: 'When the normal rows form one bell-shaped cloud.' },
  ],
  watchOutFor: [
    'The result changes with the neighbourhood size. Try several values and see which rows stay flagged.',
    'Columns on different scales distort the distances. Scale first.',
    'It gets slow on very large tables, because it needs neighbour searches for every row.',
    'A small group of odd rows that sit together can look normal to each other if k is smaller than the group.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.neighbors import LocalOutlierFactor

rng = np.random.default_rng(42)
X = rng.normal(0, 1, (60, 2))
X[:3] = [[6, 0], [-3, 5], [-3, -5]]                   # three odd rows
lof = LocalOutlierFactor(n_neighbors=20, contamination=0.05)
labels = lof.fit_predict(X)                           # -1 marks an outlier
print(f"flagged rows = {np.flatnonzero(labels == -1).tolist()}")
print(f"biggest LOF scores = {np.round(-lof.negative_outlier_factor_[:3], 2).tolist()}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Munich and University of British Columbia', year: 2000,
      question: 'Which records in a database are outliers relative to their local neighbourhood, rather than to the whole dataset?',
      whatTheyDid: 'Breunig, Kriegel, Ng and Sander introduced LOF at ACM SIGMOD 2000. They repeated earlier experiments on historical NHL player data, and also applied LOF to a database of German soccer players.',
      outcome: 'For the soccer players, a domain expert confirmed that the outliers found were meaningful.',
      sourceTitle: 'LOF: Identifying Density-Based Local Outliers (SIGMOD 2000)',
      sourceUrl: 'https://cs.fit.edu/~pkc/ml/related/breunig00sigmod.pdf',
    },
    {
      kind: 'typical',
      question: 'How can a streaming service spot accounts that behave like fraud when it has no labelled fraud to learn from?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.neighbors.LocalOutlierFactor' },
    { fullName: 'yzhao062/pyod', role: 'implements', module: 'pyod.models.lof' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in every column.', 'Scale each column to a comparable range.', 'Pick a few neighbourhood sizes to compare, such as 10, 20 and 40.'],
    sliderHelp: {
      k: { meaning: 'How many nearby rows each row is compared with.', fromData: 'Count the rows in your file; start at 20, or a tenth of that count if you have few.' },
    },
    kind: 'local-outlier-factor', mode: 'illustrative', headline: 'caught',
    params: cloudSliders({ key: 'k', label: 'Neighbours compared (k)', min: 3, max: 50, step: 1, default: 20 }),
    labels: { caught: 'Planted odd rows caught', planted: 'Odd rows planted', missed: 'Missed', falseAlarms: 'False alarms' },
    // Illustrative: the score is a noisy distance from the centre; the noise is lowest near k = 20.
    compute: (p, rng) => cloud(rng, p, 1 - Math.min(1, Math.abs(p.k - 20) / 30), p.share),
  },
};
export default detail;
