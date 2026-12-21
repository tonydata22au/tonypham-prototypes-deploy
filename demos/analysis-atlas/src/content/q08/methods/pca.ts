import type { MethodDetail } from '../../types';
import { colsSlider, noiseSlider, pcaRun, rowsSlider, tex } from '../simDr';

const detail: MethodDetail = {
  id: 'pca',
  analogy: 'Picture a long, thin cloud of points floating in a room. Look at it from the side and it seems to spread everywhere. Turn it to look along its longest direction and most of the spread shows up in a single view. PCA finds that best viewing direction, then the next best at right angles to it, and so on.',
  formula: {
    latex: '\\sym{S}{\\Sigma}\\,\\sym{w}{w_j} = \\sym{lam}{\\lambda_j}\\,\\sym{w}{w_j}, \\qquad \\text{share}_j = \\frac{\\sym{lam}{\\lambda_j}}{\\sum_{i=1}^{\\sym{p}{p}} \\lambda_i}',
    symbols: {
      S: 'The covariance table: how much each pair of columns moves together',
      w: 'Component j: a recipe that mixes the original columns into one new column',
      lam: 'How much of the variety component j holds. The components are ordered from largest to smallest',
      p: 'The number of original columns',
    },
    substituted: (o, p) => `${p.drivers}\\text{ hidden drivers}:\\ \\text{first two components hold } ${tex(o.values.top2, 1)}\\%,\\ ${tex(o.values.k90, 0)}\\text{ components reach }90\\%`,
  },
  howToUse: {
    inputs: ['A table of numeric columns, one row per customer, product or event', 'Rows without gaps: fill or drop missing values first', 'Columns on a similar scale: divide each by its spread unless they share one unit'],
    steps: [
      'Rescale each column to mean 0 and spread 1, so that a column in dollars does not swamp a column in years.',
      'Run PCA and read the share of variety each component holds, as a bar chart sorted from largest to smallest (a scree plot).',
      'Keep enough components to hold the share you need, often 80 to 90 per cent, or stop where the bars flatten out.',
      'Read the recipe of each kept component to name it, then use the new columns in a chart or a model.',
    ],
  },
  keyMetrics: [
    { name: 'Share of variety per component', range: '0 to 100%', meaning: 'How much of the spread in the table that one component holds. The shares add up to 100%.' },
    { name: 'Running total of variety', range: '0 to 100%', meaning: 'The share held by the first few components together. It tells you how many to keep.' },
    { name: 'Loadings (the recipe)', range: '-1 to 1 per column', meaning: 'How strongly each original column feeds a component. Large values, positive or negative, name what the component is about.' },
  ],
  benefits: [
    'Replaces many overlapping columns with a few that keep most of the variety.',
    'Removes the overlap between columns, which steadies later models.',
    'Fast and exact: the answer is the same every run, and it scales to large tables.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the first two components hold 80% or more of the variety', metric: 'top2', op: 'gte', value: 80, means: 'two new columns keep most of what the table says: you can drop the rest and plot the rows on a flat map' },
      { when: 'the first two components hold between 50% and 80%', metric: 'top2', op: 'between', value: [50, 80], means: 'two components keep part of the story: keep more of them, or read a flat map with care' },
      { when: 'the first two components hold under 50%', metric: 'top2', op: 'lt', value: 50, means: 'the variety is spread over many directions, so few new columns will keep it: PCA does not simplify this table much' },
    ],
    answerTheQuestion: 'If a few components hold most of the variety, yes: the table can be described with far fewer columns, and the recipes tell you what drives the differences between rows. If the bars fall slowly, the columns carry separate information and PCA cannot shrink them much.',
    nextAction: 'Name each kept component from its biggest loadings and check the names make sense. If the data bends or curls, try Kernel PCA. If you only need a picture, try UMAP.',
  },
  fitsWhen: [
    'Many columns overlap and you want a few.',
    'You need steadier inputs for a later model.',
    'You need an exact, repeatable answer on a large table.',
  ],
  assumptions: [
    { text: 'Every column holds a number whose average and spread mean something, on a similar scale.', check: 'interval-scale' },
    { text: 'No gaps: fill or drop missing values first.', check: 'few-missing' },
    { text: 'The patterns are straight-line ones. Data that curls needs many components.' },
    { text: 'Rescale each column first, or the biggest numbers dominate. Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'kernel-pca', pickWhen: 'When columns relate along curves, not straight lines.' },
    { id: 'umap', pickWhen: 'When you only need a picture of how rows group.' },
    { id: 'factor-analysis', pickWhen: 'When you want named hidden traits behind survey answers, not just compression.' },
  ],
  watchOutFor: [
    'A component holds variety, not importance. A column that matters for your outcome but varies little can be pushed into a late component.',
    'It finds straight-line patterns only. Data that curls leaves PCA needing many components.',
    'Unscaled columns mislead it: the column with the biggest numbers dominates the first component.',
    'The sign of a component is arbitrary. Two runs can flip it, so read loadings by size and by how the columns compare, not by the sign alone.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.decomposition import PCA

rng = np.random.default_rng(42)
drivers = rng.normal(size=(200, 2))                  # 2 hidden drivers
load = rng.normal(size=(2, 8))                       # each of 8 columns mixes them
X = drivers @ load + rng.normal(0, 0.5, size=(200, 8))
X = (X - X.mean(axis=0)) / X.std(axis=0)             # rescale every column

pca = PCA().fit(X)
share = 100 * pca.explained_variance_ratio_
print("share of variety per component (%):", share.round(1))
print("running total (%):", np.cumsum(share).round(1))
print("components needed for 90%:", int(np.searchsorted(np.cumsum(share), 90)) + 1)
print("recipe of component 1:", pca.components_[0].round(2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of California, Los Angeles', year: 2008,
      question: 'Does the genetic variation of Europeans line up with where they come from?',
      whatTheyDid: 'Novembre and colleagues used principal components analysis on genotypes of 1,387 individuals to make a two-dimensional summary of genetic variation. The plot closely resembled a map of Europe.',
      sourceTitle: 'Genes mirror geography within Europe (Nature, PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2735096/',
    },
    {
      kind: 'typical',
      question: 'Which of our 40 survey questions say the same thing, so we can shorten the survey?',
      whatTheyDid: 'An analyst runs PCA on the answers, sees that four components hold 85% of the variety, and reads the recipes to find that the questions fall into four themes. They keep the one or two strongest questions per theme.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.decomposition.PCA' },
  ],
  sandbox: {
    prep: ['Fill or drop blank cells.', 'Rescale each column to a mean of 0 and a spread of 1.', 'Drop ID columns and text columns.'],
    kind: 'pca', mode: 'real', headline: 'top2',
    params: [
      { key: 'drivers', label: 'Hidden drivers behind the columns', min: 1, max: 4, step: 1, default: 2, meaning: 'How many hidden drivers sit behind the columns.', fromData: 'Count the distinct themes your columns measure, such as size, price and speed.' },
      colsSlider(), noiseSlider(), rowsSlider(),
    ],
    labels: { top2: 'Variety held by the first two components (%)', pc1: 'First component (%)', k90: 'Components needed for 90%', drivers: 'Hidden drivers' },
    compute: pcaRun,
  },
};
export default detail;
