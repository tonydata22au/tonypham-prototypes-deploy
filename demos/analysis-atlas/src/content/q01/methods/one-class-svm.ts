import type { MethodDetail } from '../../types';
import { cloud, cloudRules, cloudSliders } from '../sim-c';

const detail: MethodDetail = {
  id: 'one-class-svm',
  analogy: 'Imagine stretching a rubber sheet around a crowd so that it hugs the crowd\'s edge. Anyone standing outside the sheet is flagged. A One-Class SVM learns that boundary from rows that are mostly normal, and treats anything outside it as odd.',
  formula: {
    latex: '\\min_{\\sym{w}{w},\\,\\sym{rho}{\\rho},\\,\\xi}\\ \\tfrac{1}{2}\\lVert w\\rVert^2 + \\dfrac{1}{\\sym{nu}{\\nu}\\, n}\\sum_i \\xi_i - \\rho',
    symbols: {
      w: 'The shape of the boundary drawn around the normal rows',
      rho: 'How far from the origin of the feature space the boundary sits',
      nu: 'The most rows you allow to fall outside, as a share, and the least that become support points. Between 0 and 1',
    },
    substituted: (o) => `\\text{caught} = ${o.values.caught} \\text{ of } ${o.values.planted}`,
  },
  howToUse: {
    inputs: ['Several numeric columns, scaled to comparable ranges', 'Mostly normal rows to learn from', 'A choice of how tight the boundary is (the kernel width and ν)'],
    steps: [
      'Scale the columns so no one column dominates.',
      'Fit a boundary that encloses most of the rows. ν sets the share you let fall outside.',
      'Score each row by which side of the boundary it falls on, and how far.',
      'Flag the rows outside, and check them at their source.',
    ],
  },
  keyMetrics: [
    { name: 'ν (nu)', range: '0 to 1; 0.05 to 0.2 is typical', meaning: 'The upper bound on the share of rows flagged as odd.' },
    { name: 'Kernel width (gamma)', range: 'depends on scaling', meaning: 'How tightly the boundary hugs the data. Too tight flags honest rows, too loose misses odd ones.' },
    { name: 'Decision score', range: 'negative means outside', meaning: 'Distance from the boundary: the more negative, the odder.' },
  ],
  benefits: [
    'Can draw curved boundaries around complex shapes of normal data.',
    'Works with few odd examples, or none, because it learns only what normal looks like.',
    'Gives a score for every row, so you can rank them.',
    'Works with many columns.',
  ],
  interpretingResults: {
    rules: cloudRules('some odd rows slipped through: loosen ν or tune the kernel width', 'every planted odd row fell outside the boundary'),
    answerTheQuestion: 'A One-Class SVM answers "which rows fall outside the region where normal rows live?".',
    nextAction: 'Look at the rows outside the boundary. Then try a few kernel widths and keep the rows that stay flagged.',
  },
  fitsWhen: [
    'Normal data forms a curved or complex shape.',
    'You have few odd examples, or none, and can only describe what normal looks like.',
    'You want a score for every row so you can rank them.',
  ],
  assumptions: [
    { text: 'Columns are scaled to comparable ranges.' },
    { text: 'Most of the rows you train on are normal. Odd rows bend the boundary toward them, so clean the obvious ones first.' },
    { text: 'The kernel width and ν change the result, so always try a few settings.' },
  ],
  alternatives: [
    { id: 'isolation-forest', pickWhen: 'When you want speed, no scaling and fewer settings.' },
    { id: 'local-outlier-factor', pickWhen: 'When dense and sparse groups sit side by side.' },
  ],
  watchOutFor: [
    'It is sensitive to the kernel width and ν. Always try a few settings.',
    'Odd rows in the training data bend the boundary toward them. Clean the obvious ones first.',
    'It needs scaled columns and can be slow on tens of thousands of rows or more.',
    'It says which rows are outside, not why.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.svm import OneClassSVM
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(42)
X = rng.normal(0, 1, (60, 2))
X[:3] = [[6, 0], [-3, 5], [-3, -5]]                   # three odd rows
Xs = StandardScaler().fit_transform(X)
svm = OneClassSVM(kernel="rbf", gamma=0.5, nu=0.05).fit(Xs)
labels = svm.predict(Xs)                              # -1 marks an outlier
print(f"flagged rows = {np.flatnonzero(labels == -1).tolist()}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How can a streaming service spot accounts that behave like fraud when it has no labelled fraud to learn from?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.svm.OneClassSVM' },
    { fullName: 'yzhao062/pyod', role: 'implements', module: 'pyod.models.ocsvm' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in every column.', 'Scale each column to a comparable range.', 'Remove the obvious odd rows from the training data.'],
    sliderHelp: {
      width: { meaning: 'How tightly the boundary hugs the normal rows. Smaller is tighter.', fromData: 'Use your scaled columns; try a few widths and keep the one where flagged rows stay stable.' },
      nu: { meaning: 'The most rows you allow to fall outside the normal region, in percent.', fromData: 'Estimate the share of rows you expect to be odd, from past reviews.' },
    },
    kind: 'one-class-svm', mode: 'illustrative', headline: 'caught',
    params: cloudSliders(
      { key: 'width', label: 'Kernel width (how tight the boundary is)', min: 0.1, max: 5, step: 0.1, default: 1 },
      { key: 'nu', label: 'ν: most rows you allow outside (%)', min: 1, max: 20, step: 1, default: 8 },
    ),
    labels: { caught: 'Planted odd rows caught', planted: 'Odd rows planted', missed: 'Missed', falseAlarms: 'False alarms' },
    // Illustrative: the score is a noisy distance from the centre; the noise is lowest near a kernel width of 1, and ν sets how many rows are flagged.
    compute: (p, rng) => cloud(rng, p, 1 - Math.min(1, Math.abs(Math.log(p.width)) / 2), p.nu),
  },
};
export default detail;
