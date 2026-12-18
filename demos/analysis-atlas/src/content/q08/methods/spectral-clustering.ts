import type { MethodDetail } from '../../types';
import { gainRules, gapSlider, groupsSlider, illustrate, oddSlider, perSlider, sat, spreadSlider, straysSlider } from '../sim';

const detail: MethodDetail = {
  id: 'spectral-clustering',
  analogy: 'Imagine a friendship map in which each row is a person and lines join close friends. Two circles of friends are linked inside and barely linked to each other. Spectral clustering finds the cut that snaps the fewest friendships, so it follows the connections, not the straight-line distance.',
  formula: {
    latex: '\\sym{L}{L} = \\sym{D}{D} - \\sym{W}{W},\\qquad \\sym{L}{L}\\, \\sym{v}{v} = \\lambda\\, \\sym{D}{D}\\, \\sym{v}{v}',
    symbols: {
      L: 'The Laplacian: a table that records how the rows are connected',
      D: 'A table whose diagonal holds how strongly each row is connected overall',
      W: 'A table of how strongly each pair of rows is connected (large for close neighbours)',
      v: 'An eigenvector: a list of one number per row. The first few give each row new coordinates, in which the groups become easy to separate with K-means',
    },
  },
  howToUse: {
    inputs: ['A table of numeric columns, or a table of connections between rows', 'The number of groups', 'A way to link rows: nearest neighbours (usually the safest) or a distance-based closeness'],
    steps: [
      'Rescale the columns and pick the number of groups.',
      'Build the connection table from each row\'s nearest neighbours (start with 10).',
      'Compute the new coordinates from the connection table, then run K-means on them.',
      'Check the groups on the original data. If a group looks like a random slice, try a different number of neighbours.',
    ],
  },
  keyMetrics: [
    { name: 'Eigengap', range: '0 or more', meaning: 'The jump between the sorted values from the Laplacian. A big jump after the k-th value suggests there are k natural groups.' },
    { name: 'Number of neighbours', range: '2 or more', meaning: 'How many neighbours count as connected. Too few breaks groups apart; too many glues them together.' },
    { name: 'Silhouette on the original data', range: '-1 to 1', meaning: 'A quick check that the groups also make sense in the original columns.' },
  ],
  benefits: [
    'Finds twisted or tangled shapes, such as rings and spirals, that K-means cuts up.',
    'Works on a network of connections as well as on a table of numbers.',
    'The eigengap helps you choose the number of groups.',
  ],
  interpretingResults: {
    rules: gainRules(
      'the groups are twisted or ring-shaped, and spectral clustering places clearly more rows in the right group than K-means',
      'the groups are round blobs, so K-means finds the same groups and is far cheaper'),
    answerTheQuestion: 'Yes, you get groups defined by how rows connect, so they can have any shape.',
    nextAction: 'Check the groups visually on the original data. If the table is large, use a sample, because the method needs a table of every pair.',
  },
  fitsWhen: [
    'Groups twist, curl or form rings that K-means would cut up.',
    'Your rows are linked in a network of connections.',
    'You want a built-in hint for how many groups to use.',
  ],
  assumptions: [
    { text: 'You choose the number of groups. The neighbour setting changes the result a lot.' },
    { text: 'Your table is small enough: the work grows quickly with the number of rows, so tens of thousands are slow.' },
    { text: 'Stray rows can bridge two groups and glue them together, so remove them first.' },
    { text: 'Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'dbscan', pickWhen: 'When you do not know the number of groups and want stray rows left out.' },
    { id: 'k-means', pickWhen: 'When groups are round blobs and the table is large.' },
  ],
  watchOutFor: [
    'It does not scale: the work grows quickly with the number of rows, so tens of thousands of rows are slow.',
    'You must choose the number of groups, and the neighbour setting changes the result a lot.',
    'Stray rows can bridge two groups and glue them together.',
    'It gives labels for the rows you fed in. Placing a new row means starting again or using a helper model.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.cluster import SpectralClustering

rng = np.random.default_rng(42)
t = rng.uniform(0, 2 * np.pi, 200)
inner = np.column_stack([np.cos(t), np.sin(t)]) * 1.0 + rng.normal(0, 0.06, (200, 2))
outer = np.column_stack([np.cos(t), np.sin(t)]) * 3.0 + rng.normal(0, 0.06, (200, 2))
X = np.vstack([inner, outer])                       # two rings, one inside the other

sc = SpectralClustering(n_clusters=2, affinity="nearest_neighbors", n_neighbors=10, assign_labels="kmeans", random_state=42)
labels = sc.fit_predict(X)
print("rows per group:", np.bincount(labels))
print("inner ring split correctly:", bool(len(set(labels[:200])) == 1), " outer ring split correctly:", bool(len(set(labels[200:])) == 1))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which accounts form communities, based on who transacts with whom?',
      whatTheyDid: 'An analyst builds a table of how often each pair of accounts transact. Spectral clustering with 6 groups splits the accounts into communities that trade mostly among themselves, and a small community with unusual links is passed to a fraud reviewer.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.cluster.SpectralClustering' },
  ],
  sandbox: {
    prep: ['Remove stray rows that sit between groups.', 'Rescale the columns.', 'Pick a neighbour count and test two or three values.'],
    kind: 'spectral-clustering', mode: 'illustrative', headline: 'gain',
    params: [groupsSlider(), gapSlider(4), spreadSlider(1), oddSlider('How twisted the groups are (0 = round)', 0.6), straysSlider(5)],
    labels: { gain: 'Extra rows placed right vs plain K-means (points)', kmeansPurity: 'Plain K-means, rows placed right', methodPurity: 'Spectral clustering, rows placed right' },
    // Illustrative: plain K-means is exact. The rescue weight is made up: it grows with twisted shapes and shrinks as strays bridge the groups.
    compute: (p, rng) => illustrate({ ...p, per: 50 }, rng, (q) => 0.9 * q.odd * (1 - sat(q.strays, 15))),
  },
};
export default detail;
