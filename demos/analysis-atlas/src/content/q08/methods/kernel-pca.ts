import type { MethodDetail } from '../../types';
import { bendSlider, colsSlider, gainRules, mapRun, noiseSlider, rowsSlider, sat, tex } from '../simDr';

const detail: MethodDetail = {
  id: 'kernel-pca',
  analogy: 'Picture a flat sheet of paper rolled into a scroll. Seen from the side, points that are far apart along the paper look close together. PCA can only look at the scroll as it is. Kernel PCA first unrolls it, using a measure of how alike each pair of rows is, and then looks.',
  formula: {
    latex: '\\sym{K}{K}_{ab} = \\exp\\!\\bigl(-\\sym{g}{\\gamma}\\,\\lVert \\sym{x}{x_a} - \\sym{x}{x_b} \\rVert^2\\bigr), \\qquad \\sym{K}{K}\\,\\sym{al}{\\alpha_j} = \\sym{lam}{\\lambda_j}\\,\\sym{al}{\\alpha_j}',
    symbols: {
      K: 'The similarity table: one number for every pair of rows, large when the rows are close',
      g: 'How quickly similarity fades with distance. A large value means only very close rows count as alike',
      x: 'One row of data, as a list of numbers',
      al: 'The recipe for new column j, written as a weight for every row',
      lam: 'How much of the variety new column j holds',
    },
    substituted: (o) => `\\text{PCA keeps } ${tex(o.values.baseline, 0)}\\%\\text{ of close neighbours; kernel PCA keeps } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A table of numeric columns, one row per customer, sensor reading or event', 'A choice of similarity (the kernel): the round "RBF" kernel is the usual start', 'Fewer than about 10,000 rows, since it builds a table of every pair of rows'],
    steps: [
      'Rescale the columns, as for PCA.',
      'Pick the RBF kernel and try several values of gamma, from small to large, on a grid.',
      'For each value, plot the first two new columns and check whether the pattern you expect, such as two rings, comes apart.',
      'Keep the setting that separates the pattern best, then use the new columns in a chart or a model.',
    ],
  },
  keyMetrics: [
    { name: 'Share of variety per new column', range: '0 to 100%', meaning: 'As in PCA: how much of the spread each new column holds.' },
    { name: 'Gamma (kernel width)', range: 'above 0', meaning: 'Too small and the map looks like plain PCA. Too large and every row looks alone.' },
    { name: 'Neighbours kept', range: '0 to 100%', meaning: 'The share of each row\'s closest rows that stay close on the map. A good check that the map is faithful.' },
  ],
  benefits: [
    'Untangles patterns that bend or curl, such as rings and spirals.',
    'Keeps PCA\'s exact, repeatable answer for a fixed setting.',
    'Works with any similarity measure you can write down, not only distance.',
  ],
  interpretingResults: {
    rules: gainRules(
      'keeps more close neighbours',
      'the data bends, and Kernel PCA keeps clearly more of each row\'s close neighbours than PCA',
      'the data is close to a flat sheet, so plain PCA does as well and is simpler to read'),
    answerTheQuestion: 'Yes, if the rows lie on a bent shape, you get a flat map in which that shape is unrolled. If the data is already flat, you get the same picture as PCA.',
    nextAction: 'Compare the first two columns of Kernel PCA with those of PCA. If they look the same, use PCA. If Kernel PCA shows structure that PCA hides, check it again with another gamma.',
  },
  fitsWhen: [
    'Your columns relate along curves, rings or spirals.',
    'You want the exact, repeatable answer PCA gives for a fixed setting.',
    'You can write down a similarity measure that suits your rows.',
  ],
  assumptions: [
    { text: 'Your table has fewer than about 10,000 rows, because it builds a table of every pair of rows.' },
    { text: 'You choose the kernel and its setting. A poor choice gives a poor map, and nothing in the result warns you.' },
    { text: 'The new columns have no simple recipe in your original columns, so they are hard to explain.' },
    { text: 'A new row cannot be mapped without the whole table. Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'pca', pickWhen: 'When straight-line patterns are enough and you need an explainable recipe.' },
    { id: 'umap', pickWhen: 'When you only need a picture and the table is large.' },
  ],
  watchOutFor: [
    'You must choose the kernel and gamma. A poor choice gives a poor map, and nothing in the result says so.',
    'It builds a table of every pair of rows, so memory and time grow fast with the number of rows.',
    'The new columns have no simple recipe in terms of the original columns, so they are hard to explain.',
    'It cannot map a new row without the whole table, which makes it awkward in production.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.decomposition import PCA, KernelPCA

rng = np.random.default_rng(42)
t = rng.uniform(0, 2 * np.pi, 150)
inner = np.column_stack([np.cos(t), np.sin(t)]) + rng.normal(0, 0.05, (150, 2))
outer = 3 * np.column_stack([np.cos(t), np.sin(t)]) + rng.normal(0, 0.05, (150, 2))
X = np.vstack([inner, outer])                         # two rings, one inside the other
ring = np.r_[np.zeros(150), np.ones(150)]

lin = PCA(n_components=2).fit_transform(X)
rbf = KernelPCA(n_components=2, kernel="rbf", gamma=0.5).fit_transform(X)

def gap(z):  # how far apart the two rings sit on the first new column, in spreads
    a, b = z[ring == 0, 0], z[ring == 1, 0]
    return abs(a.mean() - b.mean()) / np.sqrt((a.var() + b.var()) / 2)

print("ring separation on column 1, plain PCA:", round(gap(lin), 2))
print("ring separation on column 1, kernel PCA:", round(gap(rbf), 2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Gdansk University of Technology', year: 2011,
      question: 'Can leaks in a town drinking water network be detected from a few measuring points?',
      whatTheyDid: 'Researchers used kernel PCA to model the water distribution system of Chojnice, Poland, and tested it in simulation for detecting and localising leaks.',
      sourceTitle: 'Kernel PCA in Application to Leakage Detection in Drinking Water Distribution System (Springer)',
      sourceUrl: 'https://link.springer.com/chapter/10.1007/978-3-642-23935-9_49',
    },
    {
      kind: 'typical',
      question: 'Are the machine readings on this line drifting away from normal, even though no single reading is out of range?',
      whatTheyDid: 'An analyst fits Kernel PCA to a month of normal sensor readings, so the bent shape of normal operation is unrolled. New readings that land far from that shape on the map are flagged for a technician.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.decomposition.KernelPCA' },
  ],
  sandbox: {
    prep: ['Fill or drop blank cells.', 'Rescale each column.', 'Sample down if the table has more than about 10,000 rows.'],
    kind: 'kernel-pca', mode: 'illustrative', headline: 'gain',
    params: [bendSlider(), noiseSlider(), colsSlider(), rowsSlider()],
    labels: { gain: 'Extra close neighbours kept vs plain PCA (points)', baseline: 'Plain PCA, close neighbours kept (%)', methodScore: 'Kernel PCA, close neighbours kept (%)' },
    // Illustrative: plain PCA's neighbour share is exact. The rescue weight is made up and grows with how bent the data is.
    compute: (p, rng) => mapRun(p, rng, (q) => 0.85 * sat(q.bend, 0.2)),
  },
};
export default detail;
