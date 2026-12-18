import type { MethodDetail } from '../../types';
import { bendSlider, colsSlider, gainRules, mapRun, neighbourSlider, noiseSlider, rowsSlider, sat, tex } from '../simDr';

const detail: MethodDetail = {
  id: 't-sne',
  analogy: 'Picture a crowded party where each guest has a list of the ten people they like most. You then ask everyone to stand on a flat dance floor so that each guest is near their ten. Guests who share friends end up in clumps. t-SNE shuffles everyone around until the floor matches the lists as well as it can.',
  formula: {
    latex: '\\sym{p}{p_{ab}} \\propto \\exp\\!\\Bigl(-\\frac{\\lVert \\sym{x}{x_a}-\\sym{x}{x_b}\\rVert^2}{2\\sigma_a^2}\\Bigr), \\quad \\sym{q}{q_{ab}} \\propto \\bigl(1+\\lVert \\sym{y}{y_a}-\\sym{y}{y_b}\\rVert^2\\bigr)^{-1}, \\quad \\min \\sum_{a \\ne b} \\sym{p}{p_{ab}} \\log\\frac{\\sym{p}{p_{ab}}}{\\sym{q}{q_{ab}}}',
    symbols: {
      p: 'How alike rows a and b are in the original table. It is large only for close neighbours',
      q: 'How close rows a and b sit on the flat map',
      x: 'One row in the original table',
      y: 'The same row as a point on the flat map',
    },
    substituted: (o) => `\\text{PCA keeps } ${tex(o.values.baseline, 0)}\\%\\text{ of close neighbours; t-SNE about } ${tex(o.values.methodScore, 0)}\\%`,
  },
  howToUse: {
    inputs: ['A table of numeric columns, or a table of embeddings (for example from text or images)', 'A "perplexity", roughly how many close neighbours each row looks at: 5 to 50, with 30 as the usual start', 'A fixed random seed, so the picture can be reproduced'],
    steps: [
      'Reduce a very wide table to about 50 columns with PCA first, which speeds t-SNE up and removes noise.',
      'Run t-SNE with a fixed seed and several perplexity values, for example 5, 30 and 50.',
      'Colour the points by something you know, such as a product type, and check that clumps match it.',
      'Treat the clumps as hints and check them with a real clustering method before you act on them.',
    ],
  },
  keyMetrics: [
    { name: 'Perplexity', range: '5 to 50', meaning: 'Roughly how many neighbours each row considers. Low values break clumps into specks, and high values merge them.' },
    { name: 'Neighbours kept (trustworthiness)', range: '0 to 1', meaning: 'The share of close neighbours on the map that are also close in the original table. Close to 1 means clumps are real.' },
    { name: 'KL divergence', range: '0 or more', meaning: 'The leftover gap between the two views of closeness. It is useful to compare runs, not to judge a single run.' },
  ],
  benefits: [
    'Shows clumps in high-dimensional data that PCA flattens together.',
    'Keeps the neighbourhood of each row very well, so a local pattern shows clearly.',
    'Works on any table where closeness between rows means something.',
  ],
  interpretingResults: {
    rules: gainRules(
      'keeps more close neighbours',
      'the data bends and clumps, and t-SNE keeps clearly more of each row\'s close neighbours than PCA',
      'the data is close to flat, so PCA already keeps the neighbours and is easier to read'),
    answerTheQuestion: 'Yes, clumps that show up on the map are likely to be real groups of similar rows. But the sizes of clumps and the gaps between them do not mean anything, so you cannot read "how many" or "how far apart" from the picture.',
    nextAction: 'Confirm any clump with a clustering method on the original columns. Use the picture to explore and explain, not as proof.',
  },
  fitsWhen: [
    'You want to see whether clumps exist in data with many columns.',
    'Local neighbourhoods matter more than the wider layout.',
    'Closeness between rows means something in your table.',
  ],
  assumptions: [
    { text: 'Distances between clumps and the sizes of clumps carry no meaning. Do not read numbers off the picture.' },
    { text: 'The picture changes with the perplexity and the random seed, so test several. Use at least 100 rows.' },
    { text: 'A low perplexity can show clumps in pure noise.' },
    { text: 'It cannot place a new row on an existing map without refitting.' },
  ],
  alternatives: [
    { id: 'umap', pickWhen: 'When the table is large or you need to place new rows on an existing map.' },
    { id: 'pca', pickWhen: 'When you need an exact, explainable recipe and the patterns are straight lines.' },
  ],
  watchOutFor: [
    'Distances between clumps and the sizes of clumps are not meaningful. A big gap on the map may be small in the data.',
    'The picture changes with perplexity and with the random seed, so test several.',
    'It can show clumps in pure noise if perplexity is low.',
    'It cannot place a new row on an existing map without refitting (some libraries add this).',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE, trustworthiness

rng = np.random.default_rng(42)
centres = rng.normal(0, 4, size=(3, 10))                    # 3 hidden groups in 10 columns
X = np.vstack([c + rng.normal(0, 1.0, size=(100, 10)) for c in centres])

pca_map = PCA(n_components=2).fit_transform(X)
for perplexity in (5, 30, 50):
    tsne_map = TSNE(n_components=2, perplexity=perplexity, init="pca", random_state=42).fit_transform(X)
    print(f"perplexity {perplexity}: neighbours kept {trustworthiness(X, tsne_map, n_neighbors=10):.3f}")
print("plain PCA map: neighbours kept", round(trustworthiness(X, pca_map, n_neighbors=10), 3))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Google DeepMind', year: 2015,
      question: 'Does a game-playing neural network represent game states in a sensible way?',
      whatTheyDid: 'The DQN team took the last hidden layer representations for game states seen while playing Space Invaders and drew a two-dimensional t-SNE map of them.',
      sourceTitle: 'Human-level control through deep reinforcement learning (Nature)',
      sourceUrl: 'https://www.nature.com/articles/nature14236',
    },
    {
      kind: 'typical',
      question: 'Do the embeddings of our product photos form sensible families?',
      whatTheyDid: 'An analyst takes the 512-number embedding of each product photo, reduces them to 50 columns with PCA, and runs t-SNE with a fixed seed. Shoes, bags and shirts form separate clumps, and a small clump of mislabelled items turns up between two of them.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.manifold.TSNE' },
    { fullName: 'pavlin-policar/openTSNE', role: 'implements', module: 'openTSNE.TSNE', note: 'A faster version that can add new rows to an existing map' },
  ],
  sandbox: {
    prep: ['Fill or drop blank cells.', 'Rescale the columns.', 'Reduce a very wide table with PCA first.'],
    kind: 't-sne', mode: 'illustrative', headline: 'gain',
    params: [bendSlider(), noiseSlider(), colsSlider(), rowsSlider(), neighbourSlider('perplexity', 'Perplexity (neighbours each row looks at)', 30)],
    labels: { gain: 'Extra close neighbours kept vs plain PCA (points)', baseline: 'Plain PCA, close neighbours kept (%)', methodScore: 't-SNE, close neighbours kept (%)' },
    // Illustrative: plain PCA's neighbour share is exact. The rescue weight is made up: it grows with the bend and falls when perplexity is far from 30.
    compute: (p, rng) => mapRun(p, rng, (q) => 0.9 * sat(q.bend, 0.3) * (1 - Math.abs(q.perplexity - 30) / 60)),
  },
};
export default detail;
