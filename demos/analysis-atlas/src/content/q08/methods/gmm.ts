import type { MethodDetail } from '../../types';
import { gainRules, gapSlider, groupsSlider, illustrate, oddSlider, perSlider, spreadSlider } from '../sim';

const detail: MethodDetail = {
  id: 'gmm',
  analogy: 'Think of three crowds at a festival, each standing round its own stage. One crowd is tight, one is spread out and one is long and thin. A Gaussian mixture fits each crowd with its own bell-shaped cloud, then says how likely each person is to belong to each crowd.',
  formula: {
    latex: '\\sym{p}{p}(\\sym{x}{x}) = \\sum_{j=1}^{\\sym{k}{k}} \\sym{w}{w_j}\\, \\mathcal{N}(\\sym{x}{x} \\mid \\sym{mu}{\\mu_j}, \\sym{S}{\\Sigma_j})',
    symbols: {
      p: 'How likely a row with these values is, across the whole mix',
      x: 'One row of data',
      k: 'The number of bell-shaped groups',
      w: 'The share of all rows that belong to group j. The shares add up to 1',
      mu: 'The centre of group j',
      S: 'The size and shape of group j: how wide it is and in which direction it is stretched',
    },
  },
  howToUse: {
    inputs: ['A table of numeric columns', 'A guess for the number of groups', 'Enough rows per group to estimate its shape (at least dozens)'],
    steps: [
      'Rescale the columns, then fit the model for several numbers of groups, say 1 to 8.',
      'Compare the BIC score for each (lower is better) and pick the number where it stops improving.',
      'Read the membership probabilities: each row gets a chance of belonging to each group.',
      'Describe each group by its centre, its size and the direction in which it is stretched.',
    ],
  },
  keyMetrics: [
    { name: 'BIC', range: 'any number; lower is better', meaning: 'A score that rewards a good fit and penalises extra groups. Pick the number of groups with the lowest value, or where it levels off.' },
    { name: 'Membership probability', range: '0 to 1 per group', meaning: 'How likely it is that a row belongs to each group. A row with 0.95 is firm; 0.5 and 0.5 is a border case.' },
    { name: 'Group weight', range: '0 to 1', meaning: 'The share of rows in each group. A weight of 0.02 is probably a small stray cluster.' },
  ],
  benefits: [
    'Groups can differ in size and be stretched in different directions, which K-means cannot do.',
    'Gives a probability of belonging for every row and group.',
    'A score (BIC) helps choose the number of groups instead of guessing.',
  ],
  interpretingResults: {
    rules: gainRules(
      'the groups are stretched or uneven in size, and the mixture places clearly more rows in the right group than K-means',
      'the groups are round and similar in size, so a mixture and K-means give the same answer: use K-means'),
    answerTheQuestion: 'Yes, you get groups of different sizes and shapes, plus a probability of belonging for every row.',
    nextAction: 'Check the border rows (top probability under about 0.7) before acting on a hard label. If the data is not bell-shaped, try DBSCAN instead.',
  },
  fitsWhen: [
    'Groups differ in size or stretch in different directions.',
    'You want a probability of belonging for every row and group.',
    'You want a score to choose the number of groups instead of guessing.',
  ],
  assumptions: [
    { text: 'Each group is roughly bell-shaped. Skewed or heavy-tailed groups can be split in two.', check: 'roughly-normal' },
    { text: 'You have enough rows per group to estimate its shape: at least 30 in each.' },
    { text: 'Every column holds a number whose average means something.', check: 'interval-scale' },
    { text: 'You keep the number of columns small, or restrict the shapes. With many columns the shape estimates turn unstable.' },
    { text: 'The fit can settle on a poor answer from an unlucky start, so run it from several starts.' },
  ],
  alternatives: [
    { id: 'k-means', pickWhen: 'When groups are round and similar in size and you want the simplest, fastest answer.' },
    { id: 'fuzzy-c-means', pickWhen: 'When you want shares per group without assuming a bell shape.' },
  ],
  watchOutFor: [
    'It assumes each group is bell-shaped. Skewed or heavy-tailed groups can be split in two.',
    'It needs more rows than K-means, because it estimates a shape for every group.',
    'The fit can settle on a poor answer from an unlucky start. Run it with several starts.',
    'With many columns, the shape estimates become unstable. Reduce the columns first or restrict the shapes.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.mixture import GaussianMixture

rng = np.random.default_rng(42)
a = rng.normal([0, 0], [0.6, 0.6], size=(150, 2))                        # tight round group
b = rng.multivariate_normal([5, 2], [[3.0, 2.2], [2.2, 2.0]], size=150)  # stretched group
X = np.vstack([a, b])

for k in range(1, 5):
    gm = GaussianMixture(n_components=k, n_init=5, random_state=42).fit(X)
    print(f"k={k}  BIC={gm.bic(X):8.1f}")

gm = GaussianMixture(n_components=2, n_init=5, random_state=42).fit(X)
print("weights:", gm.weights_.round(2))
print("centres:\\n", gm.means_.round(2))
proba = gm.predict_proba(X)
print("border rows (top probability under 0.7):", int((proba.max(axis=1) < 0.7).sum()))
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which usage patterns do our app users show, given that heavy users vary a lot and light users do not?',
      whatTheyDid: 'An analyst fits a mixture with 1 to 8 groups on weekly sessions and minutes per session, and picks the number with the lowest BIC. The heavy-user group comes out wide and stretched, the light-user group tight, and each user gets a probability for every group.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.mixture.GaussianMixture' },
  ],
  sandbox: {
    prep: ['Fill or remove blank cells.', 'Cut the number of columns first if you have many.', 'Check that each expected group has about 30 rows or more.'],
    kind: 'gmm', mode: 'illustrative', headline: 'gain',
    params: [groupsSlider(), gapSlider(4), spreadSlider(1.25), oddSlider('How stretched the groups are (0 = round)', 0.6), perSlider()],
    labels: { gain: 'Extra rows placed right vs plain K-means (points)', kmeansPurity: 'Plain K-means, rows placed right', methodPurity: 'Gaussian mixture, rows placed right' },
    // Illustrative: plain K-means is exact. The rescue weight is made up and grows with how stretched the groups are.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.7 * q.odd),
  },
};
export default detail;
