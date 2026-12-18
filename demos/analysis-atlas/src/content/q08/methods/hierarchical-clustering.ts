import type { MethodDetail } from '../../types';
import { gainRules, gapSlider, groupsSlider, illustrate, oddSlider, perSlider, spreadSlider } from '../sim';

const detail: MethodDetail = {
  id: 'hierarchical-clustering',
  analogy: 'Think of a family tree built from the bottom up. Start with every row on its own. Join the two closest rows, then the next closest pair or group, and so on until everyone is in one family. Cut the tree at any height to get as many groups as you like.',
  formula: {
    latex: '\\sym{D}{D}(A, B) = \\frac{1}{|A|\\,|B|} \\sum_{\\sym{a}{a} \\in A} \\sum_{\\sym{b}{b} \\in B} \\sym{d}{d}(\\sym{a}{a}, \\sym{b}{b})',
    symbols: {
      D: 'The distance between two groups A and B (this version is "average linkage"; other versions use the nearest or farthest pair)',
      a: 'A row in group A',
      b: 'A row in group B',
      d: 'The distance between two rows',
    },
  },
  howToUse: {
    inputs: ['A table of numeric columns, or a table of distances between rows', 'A choice of linkage: "ward" for tight round groups, "average" as a general default, "single" to follow chains', 'No need to know the number of groups in advance'],
    steps: [
      'Rescale the columns, pick a distance and pick a linkage.',
      'Build the tree and draw it as a dendrogram: a tree whose branch heights show how far apart the joined groups were.',
      'Look for a tall jump between joins. Cutting just below the jump gives the natural number of groups.',
      'Cut the tree at that height to label each row, or cut it at several heights to see broad and fine groups.',
    ],
  },
  keyMetrics: [
    { name: 'Join height', range: '0 or more', meaning: 'How far apart two groups were when they were joined. A tall jump after a run of low joins marks a natural split.' },
    { name: 'Cophenetic correlation', range: '-1 to 1', meaning: 'How faithfully the tree keeps the original distances. Above 0.8 means the tree is a fair picture of the data.' },
    { name: 'Silhouette at the cut', range: '-1 to 1', meaning: 'How clear the groups are at the height you chose.' },
  ],
  benefits: [
    'No need to choose the number of groups in advance: you read it off the tree.',
    'Shows groups within groups, so you can zoom from broad to fine.',
    'The tree is a picture that non-experts can follow.',
  ],
  interpretingResults: {
    rules: gainRules(
      'the groups are bent or chain-like, and the tree with a chain-following linkage places clearly more rows in the right group than K-means',
      'the groups are round blobs, so the tree and K-means agree. Use the tree for the picture and K-means for speed'),
    answerTheQuestion: 'Yes, you get a tree of groups: broad ones at the top and fine ones at the bottom, with the tall jumps showing where the real splits are.',
    nextAction: 'Cut at the tall jump, then check each group against business sense. For tables over a few thousand rows, cluster a sample or switch to K-means or BIRCH.',
  },
  fitsWhen: [
    'You do not know how many groups to ask for.',
    'You want groups within groups, from broad to fine.',
    'You need a picture that non-experts can follow.',
  ],
  assumptions: [
    { text: 'Your table is small enough to compare every pair of rows. Tens of thousands of rows are slow.' },
    { text: 'A join cannot be undone, so an early mistake stays in the tree.' },
    { text: 'The linkage you choose changes the tree a lot. Single linkage chains stray rows into long groups.' },
    { text: 'Use at least 20 rows.' },
  ],
  alternatives: [
    { id: 'k-means', pickWhen: 'When the table is large and you can name the number of groups.' },
    { id: 'dbscan', pickWhen: 'When groups have odd shapes and stray rows should stay unassigned.' },
  ],
  watchOutFor: [
    'It does not scale: it needs the distance between every pair of rows, so tens of thousands of rows are slow.',
    'A join can never be undone. An early mistake stays in the tree.',
    'The choice of linkage changes the tree a lot. Single linkage chains stray rows into long groups.',
    'Stray values show up as lonely branches. That is useful, but they can also distort the other joins.',
  ],
  python: {
    snippet: `import numpy as np
from scipy.cluster.hierarchy import linkage, fcluster, cophenet
from scipy.spatial.distance import pdist

rng = np.random.default_rng(42)
X = np.vstack([rng.normal(c, 0.8, size=(30, 2)) for c in [(0, 0), (5, 0), (2.5, 4)]])

d = pdist(X)
Z = linkage(X, method="average")                 # each row of Z is one join: left, right, height, size
print("last joins (heights):", Z[-4:, 2].round(2))
print("cophenetic correlation:", round(float(cophenet(Z, d)[0]), 2))

labels = fcluster(Z, t=3, criterion="maxclust")  # cut the tree into 3 groups
print("rows per group:", np.bincount(labels)[1:])
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Stanford University', year: 1998,
      question: 'Which genes behave alike across many experiments, so their shared role can be explored?',
      whatTheyDid: 'Researchers in Stanford genetics and biochemistry applied pairwise average-linkage hierarchical clustering to gene expression data from their own laboratories, using a correlation-based similarity, and displayed the tree next to the data.',
      sourceTitle: 'Cluster analysis and display of genome-wide expression patterns (PNAS, PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC24541/',
    },
    {
      kind: 'typical',
      question: 'How do our 400 products group by who buys them, at both a broad and a fine level?',
      whatTheyDid: 'A category manager measures how often products are bought together, builds a tree with average linkage, and cuts it into 6 broad families for the shelf plan and into 25 fine groups for promotions.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.cluster.hierarchy.linkage' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.cluster.AgglomerativeClustering' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows.', 'Rescale the columns so none dominates the distance.', 'Take a sample if the table has too many rows to compare in pairs.'],
    kind: 'hierarchical-clustering', mode: 'illustrative', headline: 'gain',
    params: [groupsSlider(), gapSlider(4), spreadSlider(1), oddSlider('How chain-like the groups are (0 = round)', 0.5), perSlider()],
    labels: { gain: 'Extra rows placed right vs plain K-means (points)', kmeansPurity: 'Plain K-means, rows placed right', methodPurity: 'Hierarchical clustering, rows placed right' },
    // Illustrative: plain K-means is exact. The rescue weight is made up and grows with how chain-like the groups are.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.5 * q.odd),
  },
};
export default detail;
