import type { MethodDetail } from '../../types';
import { bendSlider, colsSlider, gainRules, mapRun, noiseSlider, rowsSlider, tex } from '../simDr';

const detail: MethodDetail = {
  id: 'mds',
  analogy: 'Picture a table of driving times between cities, with no map. Put pins on a blank sheet so that pins that are 2 hours apart are far apart on the sheet, and pins 20 minutes apart are close. Slide the pins until the sheet matches the table as well as it can. That sheet is a map made from distances alone.',
  formula: {
    latex: '\\text{stress} = \\sqrt{\\frac{\\sum_{a<b} \\bigl(\\sym{d}{d_{ab}} - \\lVert \\sym{y}{y_a} - \\sym{y}{y_b} \\rVert\\bigr)^2}{\\sum_{a<b} \\sym{d}{d_{ab}}^{2}}}',
    symbols: {
      d: 'The distance between item a and item b in your table',
      y: 'Where item a sits on the flat map',
    },
    substituted: (o) => `\\text{with distances taken from the columns, MDS = PCA: } ${tex(o.values.baseline, 0)}\\%\\text{ of close neighbours kept}`,
  },
  howToUse: {
    inputs: ['A table of distances or dissimilarities between items (or a table of columns to turn into distances)', 'The number of map dimensions, usually 2', 'A choice between classical MDS (exact, for real distances) and non-metric MDS (only the order of distances counts)'],
    steps: [
      'Build the distance table. For survey ratings, use one minus the similarity score between every pair of items.',
      'Run classical MDS for a quick map, or non-metric MDS if the distances are only ranks, such as "A looks more like B than C".',
      'Check the stress: a low value means the map matches the table well.',
      'Label the points and read the map: items that sit close are alike. Do not read the axes, which have no meaning.',
    ],
  },
  keyMetrics: [
    { name: 'Stress', range: '0 or more', meaning: 'How far the map distances are from the table distances. Below about 0.1 is a good fit, above 0.2 is poor.' },
    { name: 'Shepard plot', range: 'a chart', meaning: 'Table distance against map distance. Points near a line mean the map is faithful.' },
    { name: 'Neighbours kept', range: '0 to 100%', meaning: 'The share of each item\'s closest items that stay close on the map.' },
  ],
  benefits: [
    'Needs only distances, so it works when the items are not columns of numbers, such as brands rated by shoppers.',
    'Easy to explain: close on the map means alike in the table.',
    'Classical MDS is exact and repeatable, with no settings to tune.',
  ],
  interpretingResults: {
    rules: gainRules(
      'keeps more close neighbours',
      'MDS keeps clearly more of each row\'s close neighbours than PCA',
      'MDS gives the same map as PCA, because on straight-line distances between rows of numbers they are the same calculation'),
    answerTheQuestion: 'Yes, you can turn a table of distances into a flat map where close items are alike. Starting from ordinary columns of numbers, classical MDS reproduces PCA exactly. MDS earns its place when all you have is a table of distances.',
    nextAction: 'Check the stress. If it is high, try 3 dimensions or a non-metric MDS. If you have many thousands of items, use UMAP or PaCMAP.',
  },
  fitsWhen: [
    'You have distances or ratings between items, not columns of numbers.',
    'You need a map anyone can read: close means alike.',
    'You want an exact, repeatable answer, which classical MDS gives.',
  ],
  assumptions: [
    { text: 'You have a distance for every pair of items. This gets heavy beyond a few thousand items.' },
    { text: 'Two dimensions may not hold all the distances, so check the stress.' },
    { text: 'The axes have no meaning, and the map can be flipped or turned.' },
    { text: 'Non-metric MDS can end in a poor fit, so run it from several starts. Use at least 10 items.' },
  ],
  alternatives: [
    { id: 'pca', pickWhen: 'When you have a table of numeric columns and want a recipe you can explain.' },
    { id: 'umap', pickWhen: 'When the table is large and you only need a picture.' },
  ],
  watchOutFor: [
    'Two dimensions often cannot hold all the distances, so some items look closer or further than they are. Check the stress.',
    'The axes have no meaning, and the map can be flipped or turned freely.',
    'Non-metric MDS can end in a poor fit. Run it from several starts and keep the best.',
    'It needs a table of every pair of items, which gets heavy beyond a few thousand items.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.manifold import MDS
from sklearn.metrics import pairwise_distances

rng = np.random.default_rng(42)
coords = rng.uniform(0, 10, size=(30, 2))               # true positions of 30 "cities"
D = pairwise_distances(coords)                          # all we are given is the distance table

mds = MDS(n_components=2, metric="precomputed", init="random", n_init=4, random_state=42)
Y = mds.fit_transform(D)

D_map = pairwise_distances(Y)
print("stress (lower is better):", round(float(mds.stress_), 1))
print("correlation of map distances with table distances:", round(float(np.corrcoef(D.ravel(), D_map.ravel())[0, 1]), 4))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Groningen, University of Maryland and Pennsylvania State University', year: 2020,
      question: 'How do consumers see 20 midsize car brands relative to each other?',
      whatTheyDid: 'The authors extended multidimensional scaling to build a brand positioning map, using dissimilarity judgments from 212 members of an online consumer panel.',
      sourceTitle: 'Adaptive Multidimensional Scaling: Brand Positioning Based on Decision Sets and Dissimilarity Judgments (Springer)',
      sourceUrl: 'https://link.springer.com/article/10.1007/s40547-020-00112-7',
    },
    {
      kind: 'typical',
      question: 'How do shoppers see our five brands compared with our rivals\'?',
      whatTheyDid: 'A researcher asks 300 shoppers how alike each pair of brands feels, turns the answers into a distance table, and runs MDS. The map shows two brands sitting in the same spot, which tells marketing they compete for the same shoppers.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.manifold.MDS' },
  ],
  sandbox: {
    prep: ['Build a complete table of distances between every pair of items.', 'Remove duplicate items.', 'Rescale the columns before you compute distances.'],
    kind: 'mds', mode: 'illustrative', headline: 'gain',
    params: [bendSlider(), noiseSlider(), colsSlider(), rowsSlider()],
    labels: { gain: 'Extra close neighbours kept vs plain PCA (points)', baseline: 'Plain PCA, close neighbours kept (%)', methodScore: 'Classical MDS, close neighbours kept (%)' },
    // Illustrative: classical MDS on straight-line distances is the same calculation as PCA, so the gain is exactly 0 by design.
    compute: (p, rng) => mapRun(p, rng, () => 0),
  },
};
export default detail;
