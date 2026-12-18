import type { MethodDetail } from '../../types';
import { bendSlider, colsSlider, gainRules, mapRun, neighbourSlider, noiseSlider, rowsSlider, sat, tex } from '../simDr';

const detail: MethodDetail = {
  id: 'umap',
  analogy: 'Picture a town map drawn from a list of who lives next door to whom. First you connect every house to its nearest neighbours with string. Then you lay the whole web flat on a table and tug it until the strings are as short and evenly spread as they can be. Streets and districts show up, and the layout stays roughly like the real town.',
  formula: {
    latex: '\\min \\sum_{a,b}\\Bigl[\\sym{p}{p_{ab}}\\log\\frac{\\sym{p}{p_{ab}}}{\\sym{q}{q_{ab}}} + (1-\\sym{p}{p_{ab}})\\log\\frac{1-\\sym{p}{p_{ab}}}{1-\\sym{q}{q_{ab}}}\\Bigr], \\quad \\sym{q}{q_{ab}} = \\bigl(1+\\sym{al}{\\alpha}\\lVert \\sym{y}{y_a}-\\sym{y}{y_b}\\rVert^{2\\beta}\\bigr)^{-1}',
    symbols: {
      p: 'How strongly rows a and b are linked in the original table, based on each row\'s nearest neighbours',
      q: 'How strongly the same two rows are linked on the flat map',
      y: 'The row as a point on the flat map',
      al: 'A shape setting, fixed by the minimum distance you choose between points on the map',
    },
    substituted: (o) => `\\text{PCA keeps } ${tex(o.values.baseline, 0)}\\%\\text{ of close neighbours; UMAP about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A table of numeric columns, or a table of embeddings', 'n_neighbors: how many neighbours each row looks at, 5 to 50, with 15 as the usual start', 'min_dist: how tightly points may pack on the map, 0.0 to 0.5, with 0.1 as the usual start'],
    steps: [
      'Rescale the columns. For embeddings, choose the cosine distance.',
      'Run UMAP with a fixed random seed, so the picture is the same next time.',
      'Try a small and a large n_neighbors. Small shows fine clumps, and large shows the broader layout.',
      'Colour the points by something known and check the clumps, then confirm them with a clustering method.',
    ],
  },
  keyMetrics: [
    { name: 'n_neighbors', range: '5 to 50', meaning: 'Small values stress fine local clumps. Large values stress the overall layout.' },
    { name: 'min_dist', range: '0 to 1', meaning: 'How tightly points may pack. Low values give crisp clumps, and high values spread them out.' },
    { name: 'Neighbours kept (trustworthiness)', range: '0 to 1', meaning: 'The share of close neighbours on the map that are also close in the original table.' },
  ],
  benefits: [
    'Runs fast on large tables, with hundreds of thousands of rows.',
    'Keeps small clumps and, better than t-SNE usually does, some of the wider layout.',
    'Can place a new row on an existing map, so it fits a production workflow.',
  ],
  interpretingResults: {
    rules: gainRules(
      'keeps more close neighbours',
      'the data bends and clumps, and UMAP keeps clearly more of each row\'s close neighbours than PCA',
      'the data is close to flat, so PCA already keeps the neighbours and is easier to read'),
    answerTheQuestion: 'Yes, clumps that show up on the map are likely to be real groups of similar rows, and clumps that sit near each other are somewhat more likely to be related. Distances and sizes on the map are still not exact.',
    nextAction: 'Check the clumps with a clustering method on the original columns, and test two or three n_neighbors values before you trust a pattern.',
  },
  fitsWhen: [
    'Your table is large, with hundreds of thousands of rows.',
    'You need to place new rows on an existing map.',
    'You want some of the wider layout, not only small clumps.',
  ],
  assumptions: [
    { text: 'The empty space between clumps and the clump sizes are not exact measures. Do not read them as data.' },
    { text: 'The picture depends on the neighbour count, the packing setting and the random seed. Use at least 100 rows.' },
    { text: 'It can show tidy clumps in random noise, so check them another way.' },
    { text: 'Do not feed the 2-D map to a model without checking it first.' },
  ],
  alternatives: [
    { id: 't-sne', pickWhen: 'When local neighbourhoods matter most and the table is small.' },
    { id: 'pacmap', pickWhen: 'When you want gaps between groups to stay more honest.' },
  ],
  watchOutFor: [
    'The empty space between clumps and the clump sizes are not exact measures. Do not read them as data.',
    'The picture depends on n_neighbors, min_dist and the random seed.',
    'It can show tidy clumps in random noise, which makes a weak pattern look strong.',
    'The result is for looking. Do not feed the 2-D map to a model without checking it first.',
  ],
  python: {
    snippet: `import numpy as np
import umap
from sklearn.manifold import trustworthiness

rng = np.random.default_rng(42)
centres = rng.normal(0, 4, size=(3, 10))                    # 3 hidden groups in 10 columns
X = np.vstack([c + rng.normal(0, 1.0, size=(100, 10)) for c in centres])

for n_neighbors in (5, 15, 50):
    emb = umap.UMAP(n_neighbors=n_neighbors, min_dist=0.1, random_state=42).fit_transform(X)
    print(f"n_neighbors {n_neighbors}: neighbours kept {trustworthiness(X, emb, n_neighbors=10):.3f}")
`,
    packages: ['numpy', 'scikit-learn', 'umap-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Singapore Immunology Network', year: 2018,
      question: 'Which tool best turns high-dimensional single-cell data into a readable 2-D picture?',
      whatTheyDid: 'The team compared UMAP with other dimension-reduction tools on well-characterised mass cytometry and single-cell RNA sequencing datasets, judging run time, reproducibility and how meaningfully cell groups were organised.',
      sourceTitle: 'Dimensionality reduction for visualizing single-cell data using UMAP (Nature Biotechnology)',
      sourceUrl: 'https://link.springer.com/article/10.1038/nbt.4314',
    },
    {
      kind: 'typical',
      question: 'Which of our customers behave alike, so marketing can see the segments on one map?',
      whatTheyDid: 'An analyst turns each of 200,000 customers into 30 behaviour columns and runs UMAP with 15 neighbours. The map shows six clear clumps and one thin bridge between two of them. Each clump is then checked with a clustering method and given a name.',
    },
  ],
  repos: [
    { fullName: 'lmcinnes/umap', role: 'implements', module: 'umap.UMAP' },
  ],
  sandbox: {
    prep: ['Fill or drop blank cells.', 'Rescale the columns.', 'Reduce a very wide table with PCA first.'],
    kind: 'umap', mode: 'illustrative', headline: 'gain',
    params: [bendSlider(), noiseSlider(), colsSlider(), rowsSlider(), neighbourSlider('neighbours', 'Neighbours each row looks at', 15)],
    labels: { gain: 'Extra close neighbours kept vs plain PCA (points)', baseline: 'Plain PCA, close neighbours kept (%)', methodScore: 'UMAP, close neighbours kept (%)' },
    // Illustrative: plain PCA's neighbour share is exact. The rescue weight is made up: it grows with the bend and falls when the neighbour count is far from 15.
    compute: (p, rng) => mapRun(p, rng, (q) => 0.9 * sat(q.bend, 0.3) * (1 - Math.abs(q.neighbours - 15) / 60)),
  },
};
export default detail;
