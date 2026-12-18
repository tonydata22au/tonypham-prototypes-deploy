import type { MethodDetail } from '../../types';
import { bendSlider, colsSlider, gainRules, mapRun, noiseSlider, rowsSlider, sat, tex } from '../simDr';

const detail: MethodDetail = {
  id: 'pacmap',
  analogy: 'Picture arranging cards from a big box on a table so that you can read it like a map. Rule one: cards that go together must sit next to each other. Rule two: cards from the same shelf should still sit in the same part of the table. Rule three: cards from distant shelves must be pushed apart. PaCMAP tugs on all three kinds of pairs, so both the clumps and their layout stay trustworthy.',
  formula: {
    latex: '\\text{loss} = \\sum_{\\text{near}} \\frac{\\sym{d}{d_{ab}}}{\\sym{cn}{c_n}+\\sym{d}{d_{ab}}} + \\sum_{\\text{mid}} \\frac{\\sym{d}{d_{ab}}}{\\sym{cm}{c_m}+\\sym{d}{d_{ab}}} + \\sum_{\\text{far}} \\frac{1}{1+\\sym{d}{d_{ab}}}, \\qquad \\sym{d}{d_{ab}} = 1+\\lVert \\sym{y}{y_a}-\\sym{y}{y_b}\\rVert^2',
    symbols: {
      d: 'A shifted squared distance between rows a and b on the flat map. Near pairs are pulled together, mid-range pairs are pulled gently, and far pairs are pushed apart',
      y: 'The row as a point on the flat map',
      cn: 'A fixed constant that sets how hard near pairs are pulled together',
      cm: 'A fixed constant that sets how gently mid-range pairs are pulled, much larger than the one for near pairs',
    },
    substituted: (o) => `\\text{PCA keeps } ${tex(o.values.baseline, 0)}\\%\\text{ of close neighbours; PaCMAP about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A table of numeric columns, or a table of embeddings', 'The number of dimensions on the map, usually 2', 'The usual defaults work: you rarely need to tune it'],
    steps: [
      'Rescale the columns. For a very wide table, let the library reduce it with PCA first, which it does for you.',
      'Run PaCMAP with a fixed random seed, so the picture can be reproduced.',
      'Colour the points by something known, and check that both the clumps and the order of the clumps make sense.',
      'Confirm any pattern with a clustering method on the original columns before you act on it.',
    ],
  },
  keyMetrics: [
    { name: 'Neighbours kept (local structure)', range: '0 to 1', meaning: 'The share of each row\'s close rows that stay close on the map. It checks the clumps.' },
    { name: 'Distant pairs kept (global structure)', range: '0 to 1', meaning: 'Whether rows that are far apart in the table are far apart on the map. It checks the layout.' },
    { name: 'Stability across seeds', range: '0 to 1', meaning: 'Whether the layout looks the same for different random starts. A stable layout is more trustworthy.' },
  ],
  benefits: [
    'Keeps both the tight clumps and the wider layout, so gaps between groups are more honest than on a t-SNE or UMAP map.',
    'Needs little tuning: the defaults work for most tables.',
    'Fast, and it gives similar layouts across random starts.',
  ],
  interpretingResults: {
    rules: gainRules(
      'keeps more close neighbours',
      'the data bends and clumps, and PaCMAP keeps clearly more of each row\'s close neighbours than PCA',
      'the data is close to flat, so PCA already keeps the neighbours and is easier to read'),
    answerTheQuestion: 'Yes, clumps on the map are likely real groups, and the way the clumps sit relative to each other is more trustworthy than on a t-SNE or UMAP map. Even so, treat the map as a guide and not as measured distance.',
    nextAction: 'Run it with two or three seeds and check the layout agrees. Confirm the groups with a clustering method on the original columns.',
  },
  fitsWhen: [
    'You want gaps between groups to mean something.',
    'You want good results from default settings.',
    'You want similar maps across random starts.',
  ],
  assumptions: [
    { text: 'It is newer and less used in production, so fewer people can review your map.' },
    { text: 'Distances on the map are still not exact. Do not read a number off the picture. Use at least 100 rows.' },
    { text: 'It can show clumps in noisy data, so confirm them with another method.' },
    { text: 'The picture depends on the random seed, though less than t-SNE does.' },
  ],
  alternatives: [
    { id: 'umap', pickWhen: 'When you need the most widely used tool that other people can review.' },
    { id: 't-sne', pickWhen: 'When local neighbourhoods matter most and the table is small.' },
  ],
  watchOutFor: [
    'It is much newer than PCA, t-SNE or UMAP and less used in production, so fewer people can review your map.',
    'Map distances are still not exact. Do not read a number off the picture.',
    'It can show clear clumps in noisy data, so check them with another method.',
    'The picture depends on the random seed, though less than t-SNE does.',
  ],
  python: {
    snippet: `import numpy as np
import pacmap
from sklearn.manifold import trustworthiness

rng = np.random.default_rng(42)
centres = rng.normal(0, 4, size=(3, 10))                    # 3 hidden groups in 10 columns
X = np.vstack([c + rng.normal(0, 1.0, size=(100, 10)) for c in centres])

emb = pacmap.PaCMAP(n_components=2, n_neighbors=10, MN_ratio=0.5, FP_ratio=2.0, random_state=42).fit_transform(X)
print("neighbours kept:", round(trustworthiness(X, emb, n_neighbors=10), 3))
print("map shape:", emb.shape)
`,
    packages: ['numpy', 'scikit-learn', 'pacmap'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Duke University', year: 2022,
      question: 'Which dimension-reduction method can be trusted to show single-cell data faithfully?',
      whatTheyDid: 'Duke computer scientists evaluated t-SNE, art-SNE, UMAP, PaCMAP, TriMap and ForceAtlas2 on single-cell transcriptomic data, checking local and global structure and sensitivity to parameter and preprocessing choices.',
      sourceTitle: 'Towards a comprehensive evaluation of dimension reduction methods for transcriptomic data visualization (Communications Biology, PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9296444/',
    },
    {
      kind: 'typical',
      question: 'Is the gap between our two biggest customer groups real, or an effect of the picture?',
      whatTheyDid: 'An analyst maps the same 50,000 customers with t-SNE, UMAP and PaCMAP. The groups appear in all three, but the large gap between them shrinks on the PaCMAP map, so the team treats the groups as neighbours and not as strangers.',
    },
  ],
  repos: [
    { fullName: 'YingfanWang/PaCMAP', role: 'implements', module: 'pacmap.PaCMAP' },
  ],
  keyPaper: {
    title: 'Understanding How Dimension Reduction Tools Work: An Empirical Approach to Deciphering t-SNE, UMAP, TriMap, and PaCMAP for Data Visualization',
    authors: 'Yingfan Wang et al.',
    year: 2020,
    url: 'https://arxiv.org/abs/2012.04456',
  },
  sandbox: {
    prep: ['Fill or drop blank cells.', 'Rescale the columns.', 'Reduce a very wide table with PCA first.'],
    kind: 'pacmap', mode: 'illustrative', headline: 'gain',
    params: [bendSlider(), noiseSlider(), colsSlider(), rowsSlider()],
    labels: { gain: 'Extra close neighbours kept vs plain PCA (points)', baseline: 'Plain PCA, close neighbours kept (%)', methodScore: 'PaCMAP, close neighbours kept (%)' },
    // Illustrative: plain PCA's neighbour share is exact. The rescue weight is made up and grows with how bent the data is.
    compute: (p, rng) => mapRun(p, rng, (q) => 0.9 * sat(q.bend, 0.3)),
  },
};
export default detail;
