import type { MethodDetail } from '../../types';
import { densitySlider, gainRules, gapSlider, illustrate, oddSlider, perSlider, sat, straysSlider, groupsSlider } from '../sim';

const detail: MethodDetail = {
  id: 'hdbscan',
  analogy: 'DBSCAN uses one rule for what counts as a crowded spot, like calling every area "a town" if it has the same house density. HDBSCAN tries every density at once. It keeps the groups that stay solid across a wide range of densities and drops those that vanish as soon as you tighten the rule.',
  formula: {
    latex: '\\sym{d}{d_{\\text{mreach}}}(a, b) = \\max\\{\\, \\text{core}_{\\sym{m}{m}}(a),\\ \\text{core}_{\\sym{m}{m}}(b),\\ \\lVert a - b \\rVert \\,\\}',
    symbols: {
      d: 'The "mutual reachability" distance: the real distance, but never smaller than how loosely either row is surrounded',
      m: 'How many neighbours decide how crowded a row\'s surroundings are (the minimum samples)',
    },
  },
  howToUse: {
    inputs: ['A table of numeric columns', 'The smallest group you care about (min cluster size)', 'No radius, and no number of groups'],
    steps: [
      'Rescale the columns. If you have many, shrink them first with PCA or UMAP.',
      'Set the minimum cluster size to the smallest group that would matter to you, for example 50 customers.',
      'Run it. Rows labelled -1 are noise. Each other row also gets a score for how firmly it sits in its group.',
      'Look at the condensed tree plot to see how the groups split as the density rule gets stricter, and check the groups against business sense.',
    ],
  },
  keyMetrics: [
    { name: 'Group membership strength', range: '0 to 1 per row', meaning: 'How firmly a row sits inside its group. Low values mark the edges.' },
    { name: 'Group stability', range: '0 or more', meaning: 'How long a group survives as the density rule tightens. Stable groups are the ones the method keeps.' },
    { name: 'Share of rows marked noise', range: '0 to 100%', meaning: 'Rows in no group. A lot of noise suggests a larger min cluster size is hiding real groups, or that there are none.' },
  ],
  benefits: [
    'Handles groups of different crowding in one run, which DBSCAN cannot.',
    'Needs one intuitive setting (the smallest group that matters) and no radius.',
    'Marks noise and gives a strength score for each row.',
  ],
  interpretingResults: {
    rules: gainRules(
      'the groups are bent, unevenly crowded or sit among strays, and HDBSCAN places clearly more rows in the right group than K-means',
      'the groups are round blobs of similar crowding, so K-means finds the same groups and is faster'),
    answerTheQuestion: 'Yes, you get the groups that hold up at different crowding levels, plus a list of rows that belong to none.',
    nextAction: 'Review the noise and the low-strength rows. If too many rows are noise, lower the min cluster size or reduce the columns first.',
  },
  fitsWhen: [
    'Groups differ in how crowded they are.',
    'You can name the smallest group that matters, but not a radius.',
    'You want a strength score for every row.',
  ],
  assumptions: [
    { text: 'Duplicate rows can make a spot look crowded, so remove them first.', check: 'no-duplicates' },
    { text: 'You choose the smallest group size that matters. Try a few values and keep the groups that persist.' },
    { text: 'You use few columns. With many, distances lose meaning, so shrink them first.' },
    { text: 'It can label many rows as noise. Decide what to do with them before you promise full coverage. Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'dbscan', pickWhen: 'When one radius fits all your groups and you want a simpler setting to explain.' },
    { id: 'optics', pickWhen: 'When you want to see the groups at every density before choosing.' },
  ],
  watchOutFor: [
    'It still struggles with many columns, because distances lose meaning there. Shrink them first.',
    'The min cluster size changes the answer. Try a few values and keep the groups that persist.',
    'It can label a large share of rows as noise. Decide what to do with them before you promise full coverage.',
    'It is slower than K-means on very large tables.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.cluster import HDBSCAN

rng = np.random.default_rng(42)
tight = rng.normal([0, 0], 0.3, size=(150, 2))     # crowded group
loose = rng.normal([5, 5], 1.5, size=(150, 2))     # loose group
strays = rng.uniform(-4, 9, size=(20, 2))
X = np.vstack([tight, loose, strays])

hdb = HDBSCAN(min_cluster_size=30).fit(X)
labels = hdb.labels_
print("groups found:", len(set(labels) - {-1}))
print("noise rows:", int((labels == -1).sum()), "of", len(X))
print("rows per group:", np.bincount(labels[labels >= 0]))
print("average strength of membership:", round(float(hdb.probabilities_[labels >= 0].mean()), 2))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Spotify', year: 2023,
      question: 'How can a data team find groups of users from their usage behaviour, and also explain why each group exists?',
      whatTheyDid: 'Spotify shrank thousands of columns with UMAP, then clustered with HDBSCAN. Their post says K-means failed their criteria (a point belongs only if a cluster exists, intuitive settings, stable groups) and HDBSCAN met them. They then zoomed into each cluster by repeating UMAP and HDBSCAN on it, and trained a model with SHAP values to explain what defines each cluster. The post illustrates the steps on handwritten-digit images.',
      outcome: 'On their demonstration data, K-means cut the visible groups into pieces that did not match them, while HDBSCAN found the groups and split them into sub-groups when zoomed in.',
      sourceTitle: 'Recursive Embedding and Clustering (Spotify Engineering)',
      sourceUrl: 'https://engineering.atspotify.com/2023/12/recursive-embedding-and-clustering',
    },
  ],
  repos: [
    { fullName: 'scikit-learn-contrib/hdbscan', role: 'implements', module: 'hdbscan.HDBSCAN' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.cluster.HDBSCAN' },
  ],
  sandbox: {
    prep: ['Remove duplicate rows.', 'Rescale the columns to the same spread.', 'Cut the columns to the few that matter.'],
    kind: 'hdbscan', mode: 'illustrative', headline: 'gain',
    params: [groupsSlider(), gapSlider(4), oddSlider(), straysSlider(), densitySlider()],
    labels: { gain: 'Extra rows placed right vs plain K-means (points)', kmeansPurity: 'Plain K-means, rows placed right', methodPurity: 'HDBSCAN, rows placed right' },
    // Illustrative: plain K-means is exact. The rescue weight is made up and grows with bent groups, strays and uneven crowding.
    compute: (p, rng) => illustrate({ ...p, per: 50 }, rng, (q) => 0.9 * Math.max(q.odd, sat(q.strays, 10), q.density)),
  },
};
export default detail;
