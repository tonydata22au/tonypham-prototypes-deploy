import type { MethodDetail } from '../../types';
import { birchRun, gapSlider, groupsSlider, spreadSlider } from '../sim';

const detail: MethodDetail = {
  id: 'birch',
  analogy: 'To count a stadium crowd you do not interview every person. You note the size and centre of each block of seats, then work with those summaries. BIRCH walks through the table once, keeps a small summary of each crowded patch, and clusters the summaries instead of the rows.',
  formula: {
    latex: '\\sym{CF}{CF} = (\\sym{N}{N},\\ \\sym{LS}{LS},\\ \\sym{SS}{SS}),\\qquad \\sym{c}{c} = \\frac{\\sym{LS}{LS}}{\\sym{N}{N}},\\qquad \\sym{r}{r} = \\sqrt{\\frac{\\sym{SS}{SS}}{\\sym{N}{N}} - \\lVert \\sym{c}{c} \\rVert^2}',
    symbols: {
      CF: 'The summary of one crowded patch of rows (a "clustering feature")',
      N: 'How many rows the patch holds',
      LS: 'The sum of the rows in the patch',
      SS: 'The sum of the squared rows in the patch',
      c: 'The centre of the patch, found from the summary alone',
      r: 'The radius of the patch, found from the summary alone. A new row joins a patch only if the radius stays under the threshold',
    },
  },
  howToUse: {
    inputs: ['A table of numeric columns, possibly with millions of rows', 'A threshold: the largest radius a patch may have', 'The final number of groups (or none, to keep the patches)'],
    steps: [
      'Rescale the columns, because the threshold is a distance.',
      'Read the table once, in batches if it is large. Each row joins the nearest patch or starts a new one.',
      'Cluster the patch summaries with K-means or hierarchical clustering to reach the final groups.',
      'Label every row by the group of its patch, and review the group profiles.',
    ],
  },
  keyMetrics: [
    { name: 'Number of patches', range: '1 to the number of rows', meaning: 'How many summaries were kept. Too many means the threshold is too small; too few means detail was lost.' },
    { name: 'Threshold', range: 'a distance', meaning: 'The largest radius of a patch. A smaller value keeps more detail and uses more memory.' },
    { name: 'Silhouette of the final groups', range: '-1 to 1', meaning: 'Check the final groups the same way you would after K-means.' },
  ],
  benefits: [
    'Reads the table once and needs little memory, so it copes with data that does not fit in memory.',
    'Handles a stream: new rows can be added without starting again.',
    'Removes stray rows as a by-product, when a patch has too few members.',
  ],
  interpretingResults: {
    rules: [
      { when: 'K-means would need 5 million or more extra row reads on a table this size', metric: 'saved', op: 'gte', value: 5, means: 'the table is big enough that one pass pays off: BIRCH saves a lot of work' },
      { when: 'K-means would need fewer than 5 million extra row reads', metric: 'saved', op: 'lt', value: 5, means: 'the table is small or K-means converges quickly: plain K-means is simpler and as good' },
    ],
    answerTheQuestion: 'Yes, you can cluster a table that is too big for K-means by summarising it in one pass. The price is a little accuracy.',
    nextAction: 'Run BIRCH on the whole table and K-means on a sample, and compare the group profiles. If they match, trust BIRCH on the full table.',
  },
  fitsWhen: [
    'Your table holds millions of rows and does not fit in memory.',
    'New rows arrive over time and you cannot start again.',
    'You want stray rows set aside as a by-product.',
  ],
  assumptions: [
    { text: 'Columns hold numbers on a similar scale, because the patch size depends on scale.', check: 'interval-scale' },
    { text: 'Groups are round and of similar size, as in K-means.' },
    { text: 'The row order can change the result, because patches form as rows arrive.' },
    { text: 'Use at least 1,000 rows. It pays off in the millions; below that, K-means is usually as good.' },
  ],
  alternatives: [
    { id: 'k-means', pickWhen: 'When the table fits in memory and you want the best quality.' },
    { id: 'dbscan', pickWhen: 'When groups have odd shapes and the table still fits in memory.' },
  ],
  watchOutFor: [
    'It prefers round groups of similar size, like K-means, because it uses a radius.',
    'It works on number columns only, and the threshold depends on their scale.',
    'The result can depend on the order of the rows, because patches are built as rows arrive.',
    'It is a speed tool, not a quality tool: when the table fits in memory, K-means is usually as good.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.cluster import Birch

rng = np.random.default_rng(42)
X = np.vstack([rng.normal(c, 1.0, size=(20000, 2)) for c in [(0, 0), (8, 0), (4, 7)]])
rng.shuffle(X)

birch = Birch(threshold=0.5, branching_factor=50, n_clusters=3)
for batch in np.array_split(X, 10):          # feed the table in batches: one pass in total
    birch.partial_fit(batch)

labels = birch.predict(X)
print("patches kept:", len(birch.subcluster_centers_))
print("rows per group:", np.bincount(labels))
print("group centres:\\n", np.array([X[labels == g].mean(axis=0) for g in range(3)]).round(2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How do we segment 40 million app sessions when they do not fit in memory?',
      whatTheyDid: 'An engineer streams the sessions through BIRCH once, keeping a few thousand patch summaries. They then group the summaries with K-means into 8 segments and tag every session with its patch\'s segment.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.cluster.Birch' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows.', 'Rescale the number columns.', 'Shuffle the row order and run twice to check the groups hold.'],
    kind: 'birch', mode: 'illustrative', headline: 'saved',
    params: [
      groupsSlider(), gapSlider(6), spreadSlider(1),
      { key: 'rows', label: 'Table size (millions of rows)', min: 0.1, max: 50, step: 0.1, default: 10, meaning: 'How many millions of rows the full table holds.', fromData: 'Count the rows in your full table, then divide by one million.' },
    ],
    labels: { saved: 'Row reads saved vs K-means (millions)', passes: 'K-means passes over the data', kmeansPurity: 'K-means, rows placed right', methodPurity: 'BIRCH, rows placed right' },
    // Illustrative: the number of K-means passes is exact on the simulated sample. Scaling it to a big table, and BIRCH matching K-means's grouping, are assumptions.
    compute: birchRun,
  },
};
export default detail;
