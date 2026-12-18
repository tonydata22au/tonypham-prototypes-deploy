import type { MethodDetail } from '../../types';
import { gainRules, gapSlider, groupsSlider, illustrate, oddSlider, perSlider, sat, straysSlider } from '../sim';

const detail: MethodDetail = {
  id: 'dbscan',
  analogy: 'Picture a map of lit windows at night. A town is a spot where lights sit close together, and it can wind along a river or curl round a hill. A lone farmhouse light belongs to no town. DBSCAN finds towns by following crowded neighbours, and it leaves the lone lights unassigned.',
  formula: {
    latex: '\\text{core row: } \\bigl|\\{\\, \\sym{y}{y} : \\lVert \\sym{x}{x} - \\sym{y}{y} \\rVert \\le \\sym{e}{\\varepsilon} \\,\\}\\bigr| \\ge \\sym{m}{m}',
    symbols: {
      x: 'The row being tested',
      y: 'Any other row',
      e: 'The neighbourhood radius: how close counts as a neighbour',
      m: 'The minimum number of neighbours (including itself) that makes a crowded spot',
    },
  },
  howToUse: {
    inputs: ['A table of numeric columns (works best with 2 to about 10)', 'A radius (eps) and a minimum number of neighbours', 'No need to know the number of groups'],
    steps: [
      'Rescale the columns, then set the minimum neighbours to about twice the number of columns, and at least 4.',
      'Plot every row\'s distance to its k-th nearest neighbour in sorted order. Set the radius at the elbow of that curve.',
      'Run it. Rows labelled -1 are noise: they belong to no group.',
      'Check how many rows are noise. If it is most of them, raise the radius; if one giant group appears, lower it.',
    ],
  },
  keyMetrics: [
    { name: 'Number of groups', range: '0 or more', meaning: 'Found from the data, not chosen by you.' },
    { name: 'Share of rows marked noise', range: '0 to 100%', meaning: 'Rows in no group. A few percent is typical; most of the table means the radius is too small.' },
    { name: 'Radius (eps)', range: 'a distance', meaning: 'How close counts as a neighbour. The single most important setting.' },
  ],
  benefits: [
    'Finds groups of any shape, such as rings and curved strips.',
    'Does not need the number of groups: it comes out of the data.',
    'Flags stray rows as noise instead of forcing them into a group.',
  ],
  interpretingResults: {
    rules: gainRules(
      'the groups are bent or sit among strays, and DBSCAN places clearly more rows in the right group than K-means',
      'the groups are round blobs without strays, so K-means finds the same groups and is easier to set up'),
    answerTheQuestion: 'Yes, you get groups of any shape and a list of rows that fit no group.',
    nextAction: 'Look at the noise rows: they may be errors or the most interesting cases. If your groups differ in crowding, move to HDBSCAN.',
  },
  fitsWhen: [
    'Groups have odd shapes, such as rings or strips.',
    'You do not know how many groups there are.',
    'You want stray rows flagged instead of forced into a group.',
  ],
  assumptions: [
    { text: 'Duplicate rows can make a spot look crowded, so remove them first.', check: 'no-duplicates' },
    { text: 'One radius suits every group. If one group is crowded and another loose, one is lost or two merge.' },
    { text: 'You use few columns, about 2 to 10. With many columns, distances lose meaning.' },
    { text: 'Columns share one scale, because the radius depends on it. Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'hdbscan', pickWhen: 'When groups differ in how crowded they are.' },
    { id: 'optics', pickWhen: 'When you want to see the groups at every density before choosing.' },
  ],
  watchOutFor: [
    'One radius suits every group. If one group is crowded and another loose, either the loose one is lost or the two crowded ones merge.',
    'It struggles with many columns, because distances lose meaning there. Reduce the columns first.',
    'Rows on the border between two groups go to whichever reaches them first, so the labels there are arbitrary.',
    'Results depend on the scale of the columns, so rescale before the radius means anything.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.cluster import DBSCAN
from sklearn.neighbors import NearestNeighbors

rng = np.random.default_rng(42)
t = rng.uniform(0, np.pi, 150)
moon_a = np.column_stack([np.cos(t), np.sin(t)]) + rng.normal(0, 0.06, (150, 2))
moon_b = np.column_stack([1 - np.cos(t), 0.4 - np.sin(t)]) + rng.normal(0, 0.06, (150, 2))
strays = rng.uniform(-1.5, 2.5, size=(15, 2))
X = np.vstack([moon_a, moon_b, strays])

# the 5th-nearest-neighbour distance helps choose the radius
d5 = np.sort(NearestNeighbors(n_neighbors=5).fit(X).kneighbors(X)[0][:, -1])
print("5th-neighbour distance, 50th / 90th / 99th percentile:", np.percentile(d5, [50, 90, 99]).round(2))

db = DBSCAN(eps=0.2, min_samples=5).fit(X)
labels = db.labels_
print("groups found:", len(set(labels) - {-1}))
print("noise rows:", int((labels == -1).sum()), "of", len(X))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Grab (Jakarta driver trips, IJACSA study)', year: 2023,
      question: 'Where are the busiest pick-up and drop-off hotspots for ride-hailing drivers?',
      whatTheyDid: 'Researchers adapted DBSCAN for GPS trajectory data and applied it to 55,988 Grab driver trips in Jakarta over two weeks to find hotspot areas.',
      sourceTitle: 'Hotspot Identification Through Pick-Up and Drop-Off Analysis of Ride-Hailing Transport Service (IJACSA)',
      sourceUrl: 'https://thesai.org/Publications/ViewPaper?Volume=14&Issue=11&Code=IJACSA&SerialNo=85',
    },
    {
      kind: 'typical',
      question: 'Where are the real hotspots for deliveries in a city, ignoring one-off addresses?',
      whatTheyDid: 'An analyst runs DBSCAN on delivery coordinates with a radius of 300 metres and a minimum of 20 deliveries. Each group is a hotspot of any shape, such as a business strip, and the lone addresses come back as noise.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.cluster.DBSCAN' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows.', 'Rescale the columns to the same spread.', 'Cut the columns to the few that matter.'],
    kind: 'dbscan', mode: 'illustrative', headline: 'gain',
    params: [groupsSlider(), gapSlider(4), oddSlider(), straysSlider(), perSlider()],
    labels: { gain: 'Extra rows placed right vs plain K-means (points)', kmeansPurity: 'Plain K-means, rows placed right', methodPurity: 'DBSCAN, rows placed right' },
    // Illustrative: plain K-means is exact. The rescue weight is made up and grows with how bent the groups are and how many strays there are.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.9 * Math.max(q.odd, sat(q.strays, 10))),
  },
};
export default detail;
