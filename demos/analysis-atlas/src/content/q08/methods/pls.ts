import type { MethodDetail } from '../../types';
import { noiseSlider, plsRun, rowsSlider, tex } from '../simLat';

const detail: MethodDetail = {
  id: 'pls',
  analogy: 'Picture a radio with a lot of static. PCA turns the dial to the loudest sound in the room, which may well be the static. PLS turns the dial to the sound that best predicts the thing you want to know, even if it is quiet. It builds its new columns by asking one question: which blend of my columns tracks my outcome the most?',
  formula: {
    latex: '\\sym{w}{w} \\propto \\sym{X}{X}^{\\top}\\sym{y}{y}, \\qquad \\sym{t}{t} = \\sym{X}{X}\\,\\sym{w}{w}, \\qquad \\hat{\\sym{y}{y}} = \\sym{q}{q}\\,\\sym{t}{t}',
    symbols: {
      X: 'Your table of columns, centred',
      y: 'The outcome you want to predict, centred',
      w: 'The recipe: each column\'s weight is how strongly it moves with the outcome',
      t: 'The new column (the component): a blend of the original columns, built to track the outcome',
      q: 'The slope that turns the component into a prediction of the outcome',
    },
    substituted: (o) => `\\text{one PLS component explains } ${tex(o.values.pls, 0)}\\%\\text{ of the outcome; one PCA component } ${tex(o.values.pcr, 0)}\\%`,
  },
  howToUse: {
    inputs: ['An outcome column and many input columns that overlap, such as spectrum readings, survey items or sensor values', 'Possibly more columns than rows, which ordinary regression cannot handle', 'Inputs on a similar scale, or standardised first'],
    steps: [
      'Standardise the inputs, and keep a hold-out group of rows.',
      'Fit PLS with 1, 2, 3 and more components.',
      'Pick the number of components that gives the best prediction on rows left out (cross-validation), not on the rows used to fit.',
      'Read the weights of the kept components to see which inputs matter for the outcome.',
    ],
  },
  keyMetrics: [
    { name: 'R-squared on held-out rows', range: '0 to 1 (can be negative)', meaning: 'The share of the outcome the model predicts on rows it has not seen. This is the one to trust.' },
    { name: 'Number of components', range: '1 up to a handful', meaning: 'How many blends were needed. Few is good: it means a simple story.' },
    { name: 'Variable importance (VIP)', range: '0 and up', meaning: 'How much each input contributes to the prediction. A value above 1 is usually seen as important.' },
  ],
  benefits: [
    'Works when the inputs overlap heavily, or when there are more columns than rows.',
    'Keeps the parts of the inputs that matter for the outcome, which PCA may throw away.',
    'Handles several outcome columns at once.',
  ],
  interpretingResults: {
    rules: [
      { when: 'one PLS component explains more than 10 points more of the outcome than one PCA component', metric: 'gain', op: 'gt', value: 10, means: 'the biggest source of variety in the inputs is not what predicts the outcome, and PLS finds the useful part: use PLS' },
      { when: 'one PLS component is within 10 points of one PCA component', metric: 'gain', op: 'abs-lt', value: 10, means: 'the main direction of the inputs also predicts the outcome, so PCA and PLS agree' },
      { when: 'one PCA component explains more than 10 points more than one PLS component', metric: 'gain', op: 'lt', value: -10, means: 'unusual: the numbers are too noisy to say, so check with held-out rows' },
    ],
    answerTheQuestion: 'Yes, a few blended columns can predict the outcome. PLS is the better choice when the loudest pattern in the inputs is not the one that predicts the outcome.',
    nextAction: 'Choose the number of components by cross-validation, then check the prediction on rows kept aside before using the model.',
  },
  fitsWhen: [
    'Your inputs overlap heavily, such as spectrum or sensor readings.',
    'You have more columns than rows.',
    'You want the parts of the inputs that matter for the outcome, not just the biggest variety.',
  ],
  assumptions: [
    { text: 'Every column holds a number whose average means something, on a similar scale: standardise first.', check: 'interval-scale' },
    { text: 'No blank cells: fill or drop rows with missing values first.', check: 'few-missing' },
    { text: 'Too many components overfit the noise, so check the model on held-out rows. Use at least 30 rows.' },
    { text: 'It predicts but does not show cause.' },
  ],
  alternatives: [
    { id: 'pca', pickWhen: 'When you have no outcome and only want to shrink columns.' },
    { id: 'cca', pickWhen: 'When you have two sets of columns, not one outcome.' },
  ],
  watchOutFor: [
    'The sandbox shows how well the model fits the rows it was built on. On new rows it will do worse, so always check on held-out rows.',
    'Too many components overfit: the model learns the noise.',
    'It gives a prediction, not a cause. Weights show what moves with the outcome, not what drives it.',
    'Inputs on different scales can dominate. Standardise them first.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.cross_decomposition import PLSRegression
from sklearn.decomposition import PCA
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(42)
n = 300
loud = rng.normal(size=n) * 3                          # a big pattern that does not matter for the outcome
quiet = rng.normal(size=n)                             # a small pattern that drives the outcome
X = np.column_stack([loud * 1.0, loud * 0.8, quiet * 1.0, quiet * 0.9]) + rng.normal(size=(n, 4))
y = quiet + 0.3 * rng.normal(size=n)

train, test = slice(0, 150), slice(150, n)
pls = PLSRegression(n_components=1, scale=False).fit(X[train], y[train])
pc = PCA(n_components=1).fit(X[train])
pcr = LinearRegression().fit(pc.transform(X[train]), y[train])
print("PLS R2 on hold-out:", round(float(pls.score(X[test], y[test])), 2))
print("PCA regression R2 on hold-out:", round(float(pcr.score(pc.transform(X[test]), y[test])), 2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'PolySense Lab (University and Politecnico of Bari) with Shanxi University',
      question: 'Can the amount of each gas in a mixture be read from a spectrum when the gases\' absorption features overlap?',
      whatTheyDid: 'The team measured spectra of CO-N2O and C2H2-CH4-N2O mixtures diluted in nitrogen with quartz-enhanced photoacoustic spectroscopy. They fitted partial least-squares regression on single-gas reference spectra to retrieve the concentration of each gas.',
      sourceTitle: 'Partial Least-Squares Regression as a Tool to Retrieve Gas Concentrations in Mixtures Detected Using Quartz-Enhanced Photoacoustic Spectroscopy (Analytical Chemistry)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8009469/',
      year: 2020,
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.cross_decomposition.PLSRegression' },
    { fullName: 'GoogleCloudPlatform/plspm-python', role: 'implements', module: 'plspm.plspm.Plspm', note: 'PLS path modelling: a related method that links groups of columns in a path diagram' },
  ],
  sandbox: {
    prep: ['Separate the outcome column from the input columns.', 'Fill or drop blank cells.', 'Standardise the input columns.'],
    kind: 'pls', mode: 'real', headline: 'gain',
    params: [
      rowsSlider(),
      { key: 'cols', label: 'Input columns', min: 4, max: 12, step: 1, default: 8, meaning: 'How many input columns you use.', fromData: 'Count the input columns in your file, leaving out the outcome, IDs and dates.' },
      { key: 'loud', label: 'How loud the pattern is that has nothing to do with the outcome', min: 0, max: 4, step: 0.5, default: 2, meaning: 'How strong the input pattern is that has nothing to do with the outcome.', fromData: 'Check how strongly your largest input column varies, compared with its correlation to the outcome column.' },
      noiseSlider(0.6),
    ],
    labels: { gain: 'Extra outcome explained by PLS over PCA, one component each (points)', pcr: 'One PCA component: outcome explained (%)', pls: 'One PLS component: outcome explained (%)' },
    // Real: the first PLS component and the first principal component, both exact and in-sample (src/lib/stats/dimred.ts), tested against scikit-learn.
    compute: plsRun,
  },
};
export default detail;
