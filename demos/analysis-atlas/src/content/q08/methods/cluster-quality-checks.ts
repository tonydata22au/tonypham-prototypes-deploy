import { kmeans, kmeansPlusPlus } from '../../../lib/stats/cluster';
import { calinskiHarabasz, daviesBouldin, pairDistances, silhouetteFast } from '../../../lib/stats/rb5d';
import type { MethodDetail, Rng } from '../../types';
import { tableChart } from '../../q02/sim';
import { cloud, gapSlider, groupsSlider, perSlider, spreadSlider, tex } from '../sim';

const K_MAX = 8;
// one start keeps the worst case (8 counts, 400 rows) well under one 16 ms frame.
const RESTARTS = 1;
const quickKmeans = (X: number[][], k: number, rng: Rng) => {
  let best = kmeans(X, kmeansPlusPlus(X, k, rng), 100);
  for (let r = 1; r < RESTARTS; r++) { const t = kmeans(X, kmeansPlusPlus(X, k, rng), 100); if (t.inertia < best.inertia) best = t; }
  return best;
};
const cell = (v: number, d = 2) => (Number.isFinite(v) ? tex(v, d) : '—');

const detail: MethodDetail = {
  id: 'cluster-quality-checks',
  analogy: 'You sorted a pile of photos into stacks. Is each stack really one kind of photo? Check two things: does every photo sit closer to its own stack than to the next stack, and are the stacks tight and well apart? Cluster quality checks turn those two questions into numbers, so you can compare 3 stacks with 4 or 5.',
  formula: {
    latex: '\\sym{s}{s_i} = \\dfrac{\\sym{b}{b_i} - \\sym{a}{a_i}}{\\max(a_i,\\, b_i)}, \\qquad \\text{silhouette} = \\dfrac{1}{\\sym{n}{n}} \\sum_{i=1}^{n} s_i',
    symbols: {
      s: 'The silhouette of one row: from -1 to 1. Near 1 means the row sits well inside its own group',
      b: 'The average distance from this row to the rows of the nearest other group',
      a: 'The average distance from this row to the other rows in its own group',
      n: 'The number of rows',
    },
    substituted: (o) => `k = ${tex(o.values.k, 0)}:\\ \\text{silhouette} = ${tex(o.values.silhouette)},\\ \\text{Calinski-Harabasz} = ${tex(o.values.calinski, 1)},\\ \\text{Davies-Bouldin} = ${tex(o.values.davies)}`,
  },
  howToUse: {
    inputs: ['The table you grouped, with the same scaled columns', 'The group label of each row, from K-means or another method', 'Several candidate group counts to compare'],
    steps: [
      'Group the rows for each candidate count, say 2 to 8 groups, using the same scaled columns each time.',
      'For each count, record the total squared distance within groups (for the elbow), the silhouette, the Calinski-Harabasz score and the Davies-Bouldin score.',
      'Look for the count where the silhouette peaks, the Calinski-Harabasz score is high and the Davies-Bouldin score is low. Look for the bend in the distance curve (the elbow).',
      'If the scores disagree or all look weak, treat the groups as a rough description, and check each group makes business sense.',
    ],
  },
  keyMetrics: [
    { name: 'Silhouette', range: '-1 to 1', meaning: 'How much closer rows sit to their own group than to the next group. Higher is better. A value near 0 means groups overlap, and a negative value means many rows sit closer to another group.' },
    { name: 'Calinski-Harabasz', range: '0 or more, no upper limit', meaning: 'How far apart the groups are compared with how tight each group is. Higher is better. Use it to compare counts on the same data, not to compare datasets.' },
    { name: 'Davies-Bouldin', range: '0 or more', meaning: 'How much the groups overlap, group by group. Lower is better, and 0 is the best possible.' },
    { name: 'Elbow (total squared distance within groups)', range: '0 or more', meaning: 'How tight the groups are overall. It usually falls as you add groups (K-means can land in a poor spot and let it rise a little), so look for the count after which the drop becomes small.' },
  ],
  benefits: [
    'Gives a number for "how many groups?", so the choice is not left to a hunch.',
    'Needs no answer key: it uses only the rows and their group labels.',
    'Four views (silhouette, elbow, Calinski-Harabasz, Davies-Bouldin) catch each other\'s blind spots.',
    'Works for any grouping method that gives each row a label.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, the silhouette is 0.5 or more', metric: 'silhouette', op: 'gte', value: 0.5, means: 'the groups are clear and well apart: this group count describes the data well' },
      { when: 'as a rough guide, the silhouette is from 0.25 up to 0.5', metric: 'silhouette', op: 'between', value: [0.25, 0.5], means: 'the groups are weak: compare other group counts and check the groups by eye before you rely on them' },
      { when: 'as a rough guide, the silhouette is from 0 up to 0.25', metric: 'silhouette', op: 'between', value: [0, 0.25], means: 'there is almost no structure: the groups are slices of one cloud' },
      { when: 'the silhouette is below 0', metric: 'silhouette', op: 'lt', value: 0, means: 'many rows sit closer to another group than to their own: this group count does not fit the data' },
    ],
    answerTheQuestion: 'The group count with the highest silhouette, the highest Calinski-Harabasz score, the lowest Davies-Bouldin score and a bend in the distance curve is your best candidate. When the four disagree, pick the count that also makes business sense.',
    nextAction: 'Take the best one or two counts, describe each group by its average on every column, and pick the version your team can act on. If every score is weak, the data may not hold natural groups.',
  },
  watchOutFor: [
    'The scores measure tidy, round groups. Long, curved or uneven groups can score badly even when they are real. Check with a picture.',
    'Elbows are often hard to see. A smooth curve has no clear bend, so do not force one.',
    'Every score depends on the columns you used and how you scaled them. Change either and the scores change.',
    'Different scores can prefer different counts. This is normal: use them as clues, and do not average them.',
  ],
  fitsWhen: [
    'You grouped rows and need to choose or justify the number of groups.',
    'You have no answer key that says which group each row truly belongs to.',
    'You want to compare two groupings of the same table.',
  ],
  assumptions: [
    { text: 'You compare group counts on the same rows and the same scaled columns. Scores from different columns cannot be compared.', check: 'interval-scale' },
    { text: 'You have enough rows to form every group: at least 40, so that even 8 groups hold a few rows each.', check: 'min-rows' },
    { text: 'Distance between rows means something, so the columns are numbers on a comparable scale.' },
    { text: 'The groups are roughly round. These scores favour round groups of similar size.' },
  ],
  alternatives: [
    { id: 'k-means', pickWhen: 'When you still need to produce the groups that you want to check.' },
    { id: 'gmm', pickWhen: 'When groups differ in size or stretch, and you want a score that compares the number of groups for that model.' },
    { id: 'dbscan', pickWhen: 'When groups have odd shapes: silhouette-style scores mislead there, so use a method that finds shapes.' },
  ],
  cues: { tool: 'Python: sklearn.metrics.silhouette_score, calinski_harabasz_score and davies_bouldin_score, plus KMeans.inertia_ for the elbow. Excel has no built-in version.' },
  python: {
    snippet: `import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics import calinski_harabasz_score, davies_bouldin_score, silhouette_score

rng = np.random.default_rng(42)
centres = np.array([[0, 0], [6, 0], [3, 5]])
X = np.vstack([rng.normal(c, 1.0, size=(50, 2)) for c in centres])     # 3 hidden groups

print(" k   inertia  silhouette  calinski-harabasz  davies-bouldin")
for k in range(2, 8):
    km = KMeans(n_clusters=k, n_init=10, random_state=42).fit(X)
    print(f"{k:2d} {km.inertia_:9.1f} {silhouette_score(X, km.labels_):10.2f} "
          f"{calinski_harabasz_score(X, km.labels_):18.1f} {davies_bouldin_score(X, km.labels_):15.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A subscription business grouped customers by usage and spend. Should it plan for 3 segments or 5?',
      whatTheyDid: 'They ran K-means for 2 to 8 groups and compared the silhouette, Calinski-Harabasz and Davies-Bouldin scores. All three favoured 3 groups, and the distance curve bent at 3, so they planned three campaigns.',
    },
    {
      kind: 'typical',
      question: 'A product team grouped support tickets by length, wait time and reopen count. The groups look blurry. Are they real?',
      whatTheyDid: 'The silhouette stayed near 0.1 for every group count. They concluded the tickets form one cloud, not natural types, and stopped building a separate process for each "group".',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.metrics.silhouette_score, sklearn.metrics.calinski_harabasz_score, sklearn.metrics.davies_bouldin_score' },
  ],
  sandbox: {
    prep: ['Scale the columns so no single column decides the distances.', 'Group the rows for each candidate count with the same method and the same columns.', 'Keep the group label of every row, so you can score each version.'],
    kind: 'cluster-quality-checks', mode: 'real', headline: 'silhouette',
    params: [
      { key: 'k', label: 'Groups you ask for', min: 2, max: K_MAX, step: 1, default: 3, meaning: 'How many groups you ask K-means to find. The table shows the scores for every count from 1 to 8.', fromData: 'Try every count from 2 up to the number of segments your team could act on.' },
      groupsSlider(), gapSlider(), spreadSlider(), perSlider(),
    ],
    labels: { silhouette: 'Silhouette (-1 to 1)', calinski: 'Calinski-Harabasz (higher is better)', davies: 'Davies-Bouldin (lower is better)', inertia: 'Total squared distance within groups', k: 'Groups asked for', bestK: 'Group count with the highest silhouette' },
    compute: (p, rng) => {
      const { X } = cloud({ ...p, odd: 0, strays: 0 }, rng), rows: (string | number)[][] = [];
      const D = pairDistances(X);
      let best = { k: 2, sil: -Infinity }, shown = { silhouette: 0, calinski: 0, davies: 0, inertia: 0 };
      for (let k = 1; k <= K_MAX; k++) {
        const fit = quickKmeans(X, k, rng), sil = silhouetteFast(X, fit.labels, D), ch = calinskiHarabasz(X, fit.labels), db = daviesBouldin(X, fit.labels);
        if (k >= 2 && sil > best.sil) best = { k, sil };
        if (k === Math.round(p.k)) shown = { silhouette: sil, calinski: ch, davies: db, inertia: fit.inertia };
        rows.push(k === 1 ? [k, tex(fit.inertia, 1), 'n/a', 'n/a', 'n/a'] : [k, tex(fit.inertia, 1), cell(sil), cell(ch, 1), cell(db)]);
      }
      return { values: { ...shown, k: Math.round(p.k), bestK: best.k }, chart: tableChart(['Groups', 'Total squared distance within groups', 'Silhouette', 'Calinski-Harabasz', 'Davies-Bouldin'], rows) };
    },
  },
};
export default detail;
