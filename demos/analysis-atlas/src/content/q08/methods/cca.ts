import type { MethodDetail } from '../../types';
import { ccaRun, noiseSlider, rowsSlider, tex } from '../simLat';

const detail: MethodDetail = {
  id: 'cca',
  analogy: 'Picture two shelves of gauges in a factory: one shelf shows how the machines are set, the other shows how the products come out. No single dial on one shelf matches a single dial on the other. CCA finds the one blend of dials on shelf A and the one blend of dials on shelf B that move together most, then the next best pair, and so on. Each pair tells you one way the two shelves are linked.',
  formula: {
    latex: '\\sym{r}{\\rho_1} = \\max_{\\sym{a}{a},\\,\\sym{b}{b}}\\ \\mathrm{corr}\\big(\\sym{X}{X}\\sym{a}{a},\\ \\sym{Y}{Y}\\sym{b}{b}\\big)',
    symbols: {
      r: 'The first canonical correlation: the strongest link between any blend of set X and any blend of set Y (0 to 1)',
      a: 'The recipe that blends the columns of set X into one new column',
      b: 'The recipe that blends the columns of set Y into one new column',
      X: 'The first set of columns, for example what customers do',
      Y: 'The second set of columns, for example what customers say',
    },
    substituted: (o) => `\\text{strongest link found } ${tex(o.values.r1, 2)};\\ \\text{by luck alone } ${tex(o.values.chance, 2)}`,
  },
  howToUse: {
    inputs: ['Two sets of numeric columns for the same rows, such as behaviour columns and survey columns', 'Far more rows than columns: at least 10 to 20 rows for every column in both sets', 'Columns on a similar scale, or standardised first'],
    steps: [
      'Split your columns into the two sets that you want to link. Each set needs at least two columns.',
      'Run CCA and read the canonical correlations from largest to smallest.',
      'Test how many pairs are real: with a shuffle test, or a hold-out group of rows.',
      'For each real pair, read the recipe on both sides to see which columns drive the link.',
    ],
  },
  keyMetrics: [
    { name: 'Canonical correlation', range: '0 to 1', meaning: 'How strongly one pair of blends moves together. The first is always the largest.' },
    { name: 'Link beyond luck', range: '0 to 1', meaning: 'The canonical correlation minus what the same calculation finds after shuffling the rows of one set. This is the part you can believe.' },
    { name: 'Loadings', range: '-1 to 1', meaning: 'How strongly each original column moves with its blend. They name what the pair is about.' },
  ],
  benefits: [
    'Links two whole sets of columns in one step, with no need to pick one outcome.',
    'Finds more than one link, each in a different direction.',
    'Gives the recipe on both sides, so the link can be explained.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the link beyond luck is 0.4 or more', metric: 'excess', op: 'gte', value: 0.4, means: 'the two sets are clearly linked: read the recipes to see how' },
      { when: 'the link beyond luck is between 0.15 and 0.4', metric: 'excess', op: 'between', value: [0.15, 0.4], means: 'there is a modest link: confirm it on rows the analysis has not seen before acting' },
      { when: 'the link beyond luck is under 0.15', metric: 'excess', op: 'lt', value: 0.15, means: 'the link is about what luck alone gives: the two sets show no real link' },
    ],
    answerTheQuestion: 'Yes, the two sets are linked when the first canonical correlation is well above what a shuffled copy of the data gives, and still high on rows the analysis has not seen.',
    nextAction: 'Read the recipes of the first pair to name the link. Re-run on a hold-out group of rows before relying on it.',
  },
  fitsWhen: [
    'You have two sets of columns for the same people.',
    'You want more than one link, each in a different direction.',
    'You need recipes on both sides to explain a link.',
  ],
  assumptions: [
    { text: 'You have at least 10 to 20 rows for every column in both sets. For two sets of 3 columns, that means 60 rows.' },
    { text: 'Every column holds a number whose average means something, on a similar scale.', check: 'interval-scale' },
    { text: 'No blank cells: fill or drop rows with missing values first.', check: 'few-missing' },
    { text: 'Links are straight-line ones and show no cause. Only the first pair or two are usually stable.' },
  ],
  alternatives: [
    { id: 'pls', pickWhen: 'When one set is an outcome you want to predict.' },
    { id: 'pca', pickWhen: 'When you have only one set of columns.' },
  ],
  watchOutFor: [
    'With few rows and many columns, CCA finds strong links in pure noise. The "by luck" bar in the sandbox shows how large they can get.',
    'Only the first pair or two are usually stable. Later pairs are mostly noise.',
    'The recipes are hard to read when columns overlap. Use the loadings, not the raw weights.',
    'It finds straight-line links only, and says nothing about cause.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.cross_decomposition import CCA

rng = np.random.default_rng(42)
n = 300
z = rng.normal(size=(n, 2))                                    # two hidden drivers shared by both sets
X = z @ rng.normal(size=(2, 3)) + rng.normal(size=(n, 3))      # set X: 3 columns
Y = z @ rng.normal(size=(2, 3)) + rng.normal(size=(n, 3))      # set Y: 3 columns

train, test = slice(0, 150), slice(150, n)
cca = CCA(n_components=2).fit(X[train], Y[train])
for name, part in (("train", train), ("hold-out", test)):
    u, v = cca.transform(X[part], Y[part])
    print(name, [round(float(np.corrcoef(u[:, k], v[:, k])[0, 1]), 2) for k in range(2)])
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'McGill University (thesis)',
      question: 'How are 12 modifiable risk factors for Alzheimer\'s disease linked to the thickness of the brain\'s cortex in people over 40?',
      whatTheyDid: 'The thesis used canonical correlation analysis on UK Biobank data to link the 12 risk factors to cortical thickness from MRI. It compared four ways of shrinking the brain measures first: averages per region, a surface atlas, PCA and ICA.',
      outcome: 'The four ways of shrinking the data revealed different links between brain areas and risk factors. Results stayed consistent with fewer participants, but statistical significance became inflated as the sample got smaller.',
      sourceTitle: 'Canonical correlation analysis methods for examining brain structure and behaviour (thesis)',
      sourceUrl: 'https://doi.org/10.82308/48712',
      year: 2023,
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.cross_decomposition.CCA' },
    { fullName: 'jameschapman19/cca_zoo', role: 'implements', module: 'cca_zoo.linear.CCA', note: 'Also has regularised, kernel and deep versions' },
  ],
  sandbox: {
    prep: ['Split your columns into the two sets.', 'Fill or drop blank cells.', 'Rescale the columns to a similar spread.'],
    kind: 'cca', mode: 'real', headline: 'excess',
    params: [
      rowsSlider(60, 30),
      { key: 'cols', label: 'Columns in each set', min: 2, max: 4, step: 1, default: 3, meaning: 'How many columns sit in each of the two sets.', fromData: 'Count the columns you placed in each set, such as behaviour columns and survey columns.' },
      { key: 'link', label: 'How strongly both sets follow the shared drivers (0 = not at all)', min: 0, max: 2, step: 0.25, default: 1, meaning: 'How strongly both sets move together because of shared drivers.', fromData: 'Check the correlation between one behaviour column and one survey column in your file.' },
      noiseSlider(1),
    ],
    labels: { excess: 'Link beyond luck (0 to 1)', r1: 'Strongest link found, first pair (0 to 1)', r2: 'Second pair (0 to 1)', chance: 'Link found by luck alone, after shuffling (0 to 1)' },
    // Real: canonical correlations by Cholesky whitening and an eigen-decomposition (src/lib/stats/dimred.ts), tested against numpy.
    compute: ccaRun,
  },
};
export default detail;
