import type { MethodDetail } from '../../types';
import { gapSlider, groupsSlider, kmeansRun, perSlider, spreadSlider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'k-means',
  analogy: 'Picture dropping three pins on a map of your customers. Each customer joins the nearest pin. Then each pin slides to the middle of its crowd. Repeat until the pins stop moving. The crowds that remain are your groups.',
  formula: {
    latex: '\\sym{J}{J} = \\sum_{j=1}^{\\sym{k}{k}} \\sum_{\\sym{x}{x_i} \\in C_j} \\lVert \\sym{x}{x_i} - \\sym{mu}{\\mu_j} \\rVert^2',
    symbols: {
      J: 'The total squared distance from every row to the centre of its group. K-means makes this as small as it can',
      k: 'The number of groups, chosen by you before you start',
      x: 'One row of data, as a list of numbers',
      mu: 'The centre of group j: the average of the rows in it',
    },
    substituted: (o, p) => `k = ${p.k}:\\ J = ${tex(o.values.inertia, 1)},\\ \\text{silhouette} = ${tex(o.values.silhouette)}`,
  },
  howToUse: {
    inputs: ['A table of numeric columns, one row per customer, product or event', 'A guess for the number of groups (try several)', 'Columns on a similar scale: divide each by its spread first'],
    steps: [
      'Rescale the columns so that no single one, such as revenue in dollars, dominates the distances.',
      'Run K-means for several values of k, say 2 to 10, with several random starts each, and keep the best run for every k.',
      'Pick k where the total distance stops dropping fast (the elbow), and check the silhouette score is high there.',
      'Describe each group by its average on every column, then name it in plain words.',
    ],
  },
  keyMetrics: [
    { name: 'Silhouette', range: '-1 to 1', meaning: 'How much closer a row sits to its own group than to the next nearest group. Above 0.5 means clear groups. Between 0.25 and 0.5 is weak, because K-means scores about that even on one formless cloud. Below 0.25 means almost no structure.' },
    { name: 'Inertia (total squared distance)', range: '0 or more', meaning: 'How tight the groups are. It always falls as k grows, so look for the elbow and do not pick the smallest.' },
    { name: 'Group sizes', range: 'rows per group', meaning: 'A group of two rows is usually a stray, not a segment.' },
  ],
  benefits: [
    'Fast: it handles millions of rows on a laptop.',
    'Easy to explain: each group is described by one average row.',
    'Works with any number of numeric columns, and its output is a clean label per row.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the silhouette is 0.5 or more', metric: 'silhouette', op: 'gte', value: 0.5, means: 'the groups are clear and well apart: you can treat them as real segments' },
      { when: 'the silhouette is between 0.25 and 0.5', metric: 'silhouette', op: 'between', value: [0.25, 0.5], means: 'the groups are weak: K-means scores about this even on one formless cloud, so check them by eye before you trust them' },
      { when: 'the silhouette is below 0.25', metric: 'silhouette', op: 'lt', value: 0.25, means: 'there is almost no structure: the groups are slices of one cloud' },
    ],
    answerTheQuestion: 'If the silhouette is high, yes: your rows fall into natural groups, and the group averages describe them. If it is low or weak, the "groups" may be slices of one cloud and should not guide decisions alone.',
    nextAction: 'Check that each group makes business sense and is big enough to act on. If the groups are not round, or stray rows distort them, try DBSCAN or a Gaussian mixture.',
  },
  fitsWhen: [
    'Your table is large and you need an answer fast.',
    'You can explain each group by one average row.',
    'Your groups look like round blobs of similar size.',
  ],
  assumptions: [
    { text: 'Every column holds a number whose average means something, and the columns sit on a similar scale: divide each by its spread first.', check: 'interval-scale' },
    { text: 'No blank cells: fill or drop rows with missing values first.', check: 'few-missing' },
    { text: 'Stray values drag the centres, so remove them first or use K-medoids.', check: 'no-extreme-outliers' },
    { text: 'Groups are round and of similar size. Long, curved or very uneven groups get chopped up.' },
    { text: 'You choose the number of groups, k. Try several and check each against business sense. Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'gmm', pickWhen: 'When groups differ in size or stretch in different directions, and you want a chance of belonging.' },
    { id: 'k-medoids', pickWhen: 'When stray values sit in the data or each group centre must be a real row.' },
    { id: 'dbscan', pickWhen: 'When groups have odd shapes or you do not know how many there are.' },
  ],
  cues: { sql: 'SELECT customer_id, COUNT(*) AS orders, SUM(amount) AS spend FROM orders GROUP BY customer_id; builds one row per customer to cluster.' },
  watchOutFor: [
    'You must choose k. Different k values give different stories, so test several and check them against business sense.',
    'It looks for round groups of similar size. Long, curved or very uneven groups get chopped up.',
    'Stray values drag the centres. Remove them first or use K-medoids.',
    'Columns on different scales mislead it: a column in dollars will swamp a column in years.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

rng = np.random.default_rng(42)
centres = np.array([[0, 0], [6, 0], [3, 5]])
X = np.vstack([rng.normal(c, 1.0, size=(50, 2)) for c in centres])  # 3 hidden groups

for k in range(2, 7):
    km = KMeans(n_clusters=k, n_init=10, random_state=42).fit(X)
    print(f"k={k}  inertia={km.inertia_:8.1f}  silhouette={silhouette_score(X, km.labels_):.2f}")

best = KMeans(n_clusters=3, n_init=10, random_state=42).fit(X)
print("rows per group:", np.bincount(best.labels_))
print("group centres:\\n", best.cluster_centers_.round(2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Square', year: 2018,
      question: 'How do Square for Retail sellers group naturally by how they use the product, so the roadmap fits the core customers?',
      whatTheyDid: 'Square built a K-means model on seller information (locations, employees, devices) and product usage (transactions, inventory edits) for sellers on the platform at least 30 days. The groups gave the product team archetypal customers to plan around.',
      sourceTitle: 'K-Means for Building Better Product Experiences (Square Developer blog)',
      sourceUrl: 'https://developer.squareup.com/blog/k-means-for-building-better-product-experiences/',
    },
    {
      kind: 'typical',
      question: 'What kinds of customers do we have, so marketing can write a message for each?',
      whatTheyDid: 'An analyst gives K-means each customer\'s orders per year, average basket and months since last order, scaled to the same range. They try 2 to 8 groups, pick the one where the silhouette is highest, and describe each group by its averages, for example "frequent small baskets" and "rare big baskets".',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.cluster.KMeans' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows and blank cells.', 'Rescale each number column so a column in dollars does not swamp one in years.', 'Remove or cap stray values.'],
    kind: 'k-means', mode: 'real', headline: 'silhouette',
    params: [
      { key: 'k', label: 'Groups you ask K-means for', min: 2, max: 8, step: 1, default: 3, meaning: 'How many groups you ask K-means to find.', fromData: 'Try several values, and count the segments your team could act on.' },
      groupsSlider(), gapSlider(), spreadSlider(), perSlider(),
    ],
    labels: { silhouette: 'Silhouette (cluster clarity)', inertia: 'Inertia', purity: 'Rows in a group that is mostly one hidden group (share)', k: 'k' },
    compute: kmeansRun,
  },
};
export default detail;
