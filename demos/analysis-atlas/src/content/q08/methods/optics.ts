import type { MethodDetail } from '../../types';
import { densitySlider, gainRules, gapSlider, groupsSlider, illustrate, oddSlider, perSlider } from '../sim';

const detail: MethodDetail = {
  id: 'optics',
  analogy: 'Walk through the data starting at a crowded spot, always stepping to the nearest unvisited row, and write down how far each step was. Long flat stretches of short steps are groups. Tall spikes are the gaps between groups. The plot of step lengths is a landscape you can read at any density.',
  formula: {
    latex: '\\sym{R}{R}(p) = \\max\\{\\, \\sym{c}{\\text{core-dist}}(o),\\ \\lVert o - p \\rVert \\,\\}',
    symbols: {
      R: 'The reachability of row p: how far you must step to reach it from the row o you came from',
      c: 'The distance from o to its m-th nearest neighbour, which says how crowded o\'s surroundings are',
    },
  },
  howToUse: {
    inputs: ['A table of numeric columns', 'The minimum number of neighbours that makes a spot crowded', 'No single radius is needed to run it'],
    steps: [
      'Rescale the columns and set the minimum neighbours (start with 5 to 20).',
      'Run it and draw the reachability plot: rows in visit order along the bottom, step length up the side.',
      'Read the valleys as groups and the peaks as gaps. Valleys of different depth are groups of different crowding.',
      'Choose a cut height (or let the method pick groups from the steepness of the walls) and label the rows.',
    ],
  },
  keyMetrics: [
    { name: 'Reachability plot', range: 'a chart of step lengths', meaning: 'The main output. Valleys are groups, peaks are the gaps that separate them.' },
    { name: 'Valley depth', range: 'a distance', meaning: 'How crowded a group is. A deep valley is a tight group, a shallow one is a loose group.' },
    { name: 'Share of rows marked noise', range: '0 to 100%', meaning: 'Rows left outside any valley.' },
  ],
  benefits: [
    'One run shows the groups at every density, so you do not commit to a radius first.',
    'The plot is a picture you can discuss with colleagues.',
    'Finds groups of any shape and flags noise, as DBSCAN does.',
  ],
  interpretingResults: {
    rules: gainRules(
      'the groups are bent or unevenly crowded, and the OPTICS valleys place clearly more rows in the right group than K-means',
      'the groups are round and evenly crowded, so K-means finds the same groups and is quicker'),
    answerTheQuestion: 'Yes, you get a picture of the groups at every crowding level, and you can cut it wherever the valleys make business sense.',
    nextAction: 'Pick a cut from the plot, then compare the labels with DBSCAN at the same radius. If you want the cut chosen for you, use HDBSCAN.',
  },
  fitsWhen: [
    'You want to explore groups at many densities before committing.',
    'You want a plot to discuss with colleagues.',
    'You want DBSCAN-style groups and noise without one fixed radius.',
  ],
  assumptions: [
    { text: 'Duplicate rows can make a spot look crowded, so remove them first.', check: 'no-duplicates' },
    { text: 'You decide where to cut the plot: it is a tool for a person, not an automatic answer.' },
    { text: 'You use few columns. Like DBSCAN, it struggles with many.' },
    { text: 'You can afford a slower run and more memory than DBSCAN needs. Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'hdbscan', pickWhen: 'When you want groups chosen automatically across densities.' },
    { id: 'dbscan', pickWhen: 'When one radius fits all your groups and you want a faster run.' },
  ],
  watchOutFor: [
    'The plot is a tool for a person. You still have to decide where to cut.',
    'It is slower than DBSCAN and needs more memory on large tables.',
    'Like DBSCAN, it struggles when there are many columns.',
    'The row order along the plot is arbitrary inside a valley. Only the heights matter.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.cluster import OPTICS

rng = np.random.default_rng(42)
tight = rng.normal([0, 0], 0.3, size=(120, 2))
loose = rng.normal([4, 4], 1.2, size=(120, 2))
X = np.vstack([tight, loose, rng.uniform(-3, 8, size=(15, 2))])

opt = OPTICS(min_samples=10, xi=0.05).fit(X)
reach = opt.reachability_[opt.ordering_]
finite = reach[np.isfinite(reach)]
print("reachability, 10th / 50th / 90th percentile:", np.percentile(finite, [10, 50, 90]).round(2))
labels = opt.labels_
print("groups found:", len(set(labels) - {-1}))
print("noise rows:", int((labels == -1).sum()), "of", len(X))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How are the sensor readings from a plant grouped, when some machines run steadily and others vary a lot?',
      whatTheyDid: 'An engineer draws the OPTICS reachability plot of the readings. Deep, narrow valleys match the steadily running machines and wide, shallow ones match the variable machines, and the engineer cuts the plot at the valleys that make operational sense.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.cluster.OPTICS' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows.', 'Rescale the columns to the same spread.', 'Cut the columns to the few that matter.'],
    kind: 'optics', mode: 'illustrative', headline: 'gain',
    params: [groupsSlider(), gapSlider(4), oddSlider(), densitySlider(), perSlider()],
    labels: { gain: 'Extra rows placed right vs plain K-means (points)', kmeansPurity: 'Plain K-means, rows placed right', methodPurity: 'OPTICS, rows placed right' },
    // Illustrative: plain K-means is exact. The rescue weight is made up and grows with bent groups and uneven crowding.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.85 * Math.max(q.odd, q.density)),
  },
};
export default detail;
