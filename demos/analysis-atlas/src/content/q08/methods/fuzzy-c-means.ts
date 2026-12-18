import type { MethodDetail } from '../../types';
import { gainRules, gapSlider, groupsSlider, illustrate, perSlider, sat, spreadSlider, unitSlider } from '../sim';

const detail: MethodDetail = {
  id: 'fuzzy-c-means',
  analogy: 'A city has neighbourhoods, but houses on a border street belong a little to each. Instead of forcing a house into one neighbourhood, fuzzy c-means says "60% here, 40% there". The shares show you which rows sit firmly in a group and which sit on a border.',
  formula: {
    latex: '\\sym{J}{J_m} = \\sum_{i=1}^{n} \\sum_{j=1}^{c} \\sym{u}{u_{ij}}^{\\sym{m}{m}} \\lVert \\sym{x}{x_i} - \\sym{v}{v_j} \\rVert^2',
    symbols: {
      J: 'The total of every row\'s squared distance to every centre, weighted by its membership share',
      u: 'How much of row i belongs to group j, between 0 and 1. Each row\'s shares add up to 1',
      m: 'The fuzziness setting. Near 1 behaves like K-means; 2 is the usual choice; higher blurs the groups more',
      x: 'One row of data',
      v: 'The centre of group j: the average of all rows, each weighted by its share',
    },
  },
  howToUse: {
    inputs: ['A table of numeric columns', 'The number of groups, c', 'The fuzziness m (start with 2)'],
    steps: [
      'Rescale the columns so that none dominates the distances.',
      'Run it for several values of c and compare a score such as the partition coefficient (how crisp the shares are).',
      'Read the shares: a row with 0.9 for one group is firm; a row with 0.5 and 0.5 is a border case.',
      'Use the shares in the next step, for example to send border customers a message that blends two segments.',
    ],
  },
  keyMetrics: [
    { name: 'Membership share', range: '0 to 1 per group', meaning: 'How much of a row belongs to a group. The shares of one row add up to 1.' },
    { name: 'Partition coefficient', range: '1/c to 1', meaning: 'How crisp the grouping is. Near 1 means most rows belong firmly to one group; near 1/c means almost everything is borderline.' },
    { name: 'Fuzziness m', range: 'above 1', meaning: 'Higher values blur the shares; values near 1 make it act like K-means.' },
  ],
  benefits: [
    'Shows which rows are borderline instead of hiding them.',
    'Gives a share per group that other models can use as an input.',
    'Keeps the speed and simplicity of K-means.',
  ],
  interpretingResults: {
    rules: gainRules(
      'the groups overlap heavily, and the soft shares place clearly more rows in the right group than a hard cut',
      'for hard labels, it lands about where K-means does; the gain is the shares themselves, which tell you who sits on a border'),
    answerTheQuestion: 'Yes, you get groups where each row has a share in every group, so you can see who is firmly in and who is on the border.',
    nextAction: 'List the rows whose top share is below, say, 60%. They are your border cases, and a decision about them should look at both groups.',
  },
  fitsWhen: [
    'Some rows sit between two segments and you want to see that.',
    'You want a share per group to feed into another model.',
    'You want the speed and simplicity of K-means.',
  ],
  assumptions: [
    { text: 'Every column holds a number whose average means something, on a similar scale.', check: 'interval-scale' },
    { text: 'Stray rows pull on every centre, so remove them first.', check: 'no-extreme-outliers' },
    { text: 'You choose the number of groups and the fuzziness. Both change the result.' },
    { text: 'Groups are round, as in K-means. Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'gmm', pickWhen: 'When you want true chances of belonging and groups of different shapes.' },
    { id: 'k-means', pickWhen: 'When every row must end up with exactly one label.' },
  ],
  watchOutFor: [
    'You must choose c and m. Both change the result.',
    'Shares are not probabilities. They describe closeness, not chance.',
    'It still assumes round groups, and stray rows pull on every centre.',
    'To get one label per row you must pick the top share, which discards what made the method useful.',
  ],
  python: {
    snippet: `import numpy as np
import skfuzzy as fuzz

rng = np.random.default_rng(42)
X = np.vstack([rng.normal(c, 1.4, size=(60, 2)) for c in [(0, 0), (4, 0), (2, 3.5)]])  # overlapping groups

# skfuzzy wants features in rows and samples in columns
cntr, u, _, _, _, _, fpc = fuzz.cluster.cmeans(X.T, c=3, m=2.0, error=1e-5, maxiter=300, seed=42)
print("centres:\\n", cntr.round(2))
print("partition coefficient:", round(float(fpc), 2))
top = u.max(axis=0)
print("rows with top share under 0.6 (border rows):", int((top < 0.6).sum()), "of", X.shape[0])
`,
    packages: ['numpy', 'scikit-fuzzy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which customers sit between two segments, so we do not send them a message meant for only one?',
      whatTheyDid: 'An analyst runs fuzzy c-means with 4 groups on spend and visit data. Customers with a top share under 60% are tagged "border" and receive the blended message, while the rest receive their own segment\'s.',
    },
  ],
  repos: [
    { fullName: 'scikit-fuzzy/scikit-fuzzy', role: 'implements', module: 'skfuzzy.cluster.cmeans' },
  ],
  sandbox: {
    prep: ['Fill or remove blank cells.', 'Rescale the number columns to a similar spread.', 'Remove stray rows or flag them.'],
    sliderHelp: {
      fuzz: { meaning: 'How much groups blur into each other; higher shares membership more evenly.', fromData: 'Count the rows whose nearest and second-nearest segment centres are almost equally close.' },
    },
    kind: 'fuzzy-c-means', mode: 'illustrative', headline: 'gain',
    params: [groupsSlider(), gapSlider(3), spreadSlider(1.5), unitSlider('fuzz', 'Fuzziness setting (0 = crisp, 1 = very blurred)', 0.5), perSlider()],
    labels: { gain: 'Extra rows placed right vs plain K-means (points)', kmeansPurity: 'Plain K-means, rows placed right', methodPurity: 'Fuzzy c-means (top share), rows placed right' },
    // Illustrative: plain K-means is exact. The rescue weight is small and made up: it grows with how much the groups overlap, and peaks at middling fuzziness.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.25 * sat(q.spread, q.gap / 2 + 0.5) * (1 - Math.abs(q.fuzz - 0.5) * 1.2)),
  },
};
export default detail;
