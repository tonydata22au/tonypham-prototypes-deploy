import type { MethodDetail } from '../../types';
import { gainRules, gapSlider, illustrate, perSlider, sat, spreadSlider, straysSlider, groupsSlider } from '../sim';

const detail: MethodDetail = {
  id: 'k-medoids',
  analogy: 'K-means puts each group\'s pin on the average spot, which a few far-off rows can drag around. K-medoids makes each pin a real row, the most central one in its crowd. A far-off row cannot move a pin that has to sit on an actual member.',
  formula: {
    latex: '\\sym{J}{J} = \\sum_{j=1}^{\\sym{k}{k}} \\sum_{\\sym{x}{x_i} \\in C_j} \\sym{d}{d}(\\sym{x}{x_i}, \\sym{m}{m_j})',
    symbols: {
      J: 'The total distance from every row to the centre of its group. K-medoids makes this as small as it can',
      k: 'The number of groups, chosen by you',
      x: 'One row of data',
      d: 'Any distance you choose: straight-line, city-block, or one built for text or mixed columns',
      m: 'The medoid of group j: the actual row with the smallest total distance to the others in its group',
    },
  },
  howToUse: {
    inputs: ['A table of rows, or a table of distances between rows', 'A guess for the number of groups', 'A distance measure that fits your columns'],
    steps: [
      'Pick a distance. City-block (Manhattan) distance is a good start when stray values are likely.',
      'Run K-medoids for several values of k and compare the silhouette score for each.',
      'Look at each medoid: it is a real row, so you can read it as a typical member and show it to colleagues.',
      'Compare with K-means on the same data. If the groups agree, K-means is enough.',
    ],
  },
  keyMetrics: [
    { name: 'Total distance to medoids', range: '0 or more', meaning: 'How tight the groups are. Falls as k grows, so look for an elbow.' },
    { name: 'Silhouette', range: '-1 to 1', meaning: 'How clearly each row belongs to its group. Above 0.5 is clear; below 0.25 is weak.' },
    { name: 'Medoid rows', range: 'k real rows', meaning: 'A typical member of each group, which makes the groups easy to explain.' },
  ],
  benefits: [
    'Stray values barely move the centres, so the groups stay sensible.',
    'Each centre is a real row you can look at and describe.',
    'Works with any distance, including ones for non-numeric data.',
  ],
  interpretingResults: {
    rules: gainRules(
      'the stray rows are pulling K-means off course, and K-medoids puts clearly more rows in the right group',
      'there are few strays, so K-means and K-medoids agree: pick the faster K-means'),
    answerTheQuestion: 'Yes, you get groups that are protected from stray values, each with a real example row to describe it.',
    nextAction: 'Compare it with K-means. If they agree, use K-means for speed. If they differ, trust K-medoids and look at the rows that moved.',
  },
  fitsWhen: [
    'Stray values sit in your data and should not move the groups.',
    'Each group centre should be a real customer or product you can inspect.',
    'You need a distance that suits columns that are not numbers.',
  ],
  assumptions: [
    { text: 'Your distance measure matches how you think about similarity. Different distances give different groups.' },
    { text: 'You choose the number of groups, k, and it still prefers round groups of similar size.' },
    { text: 'Your table is small enough to compare rows in pairs. Use a sample or a faster variant on very large tables.' },
    { text: 'Use at least 30 rows.' },
  ],
  alternatives: [
    { id: 'k-means', pickWhen: 'When the table is large and clean, and speed matters more than robustness.' },
    { id: 'hierarchical-clustering', pickWhen: 'When you want to see groups within groups instead of committing to one number of groups.' },
  ],
  watchOutFor: [
    'It is slower than K-means: it compares rows with each other, so very large tables need a faster variant or a sample.',
    'You still have to choose k, and it still prefers round, similar-sized groups.',
    'Different distances give different groups. Check that yours matches how you think about similarity.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn_extra.cluster import KMedoids

rng = np.random.default_rng(42)
X = np.vstack([rng.normal(c, 1.0, size=(50, 2)) for c in [(0, 0), (6, 0), (3, 5)]])
strays = rng.uniform(-20, 25, size=(8, 2))            # a few rows far from everything
X = np.vstack([X, strays])

km = KMedoids(n_clusters=3, metric="manhattan", method="pam", random_state=42).fit(X)
print("medoid rows:\\n", km.cluster_centers_.round(2))
print("rows per group:", np.bincount(km.labels_))
print("total distance to medoids:", round(float(km.inertia_), 1))
`,
    packages: ['numpy', 'scikit-learn-extra'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which 5 typical delivery routes represent the thousands we run?',
      whatTheyDid: 'An operations analyst measures the distance between every pair of routes and runs K-medoids with k = 5. Each group is represented by its medoid, a real route that planners can open and review.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn-contrib/scikit-learn-extra', role: 'implements', module: 'sklearn_extra.cluster.KMedoids' },
    { fullName: 'kno10/python-kmedoids', role: 'implements', module: 'kmedoids.fasterpam' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows.', 'Pick a distance that fits your column types.', 'Take a sample if the table has too many rows to compare in pairs.'],
    kind: 'k-medoids', mode: 'illustrative', headline: 'gain',
    params: [groupsSlider(), gapSlider(4), spreadSlider(1.5), straysSlider(15), perSlider()],
    labels: { gain: 'Extra rows placed right vs plain K-means (points)', kmeansPurity: 'Plain K-means, rows placed right', methodPurity: 'K-medoids, rows placed right' },
    // Illustrative: plain K-means is exact. The rescue weight is made up and grows with the share of stray rows.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.9 * sat(q.strays, 8)),
  },
};
export default detail;
