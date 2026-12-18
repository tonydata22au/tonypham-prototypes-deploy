import type { MethodDetail } from '../../types';
import { gainRules, gapSlider, groupsSlider, illustrate, perSlider, spreadSlider, unitSlider } from '../sim';

const detail: MethodDetail = {
  id: 'k-prototypes',
  analogy: 'Grouping people by both height and favourite colour needs two kinds of closeness. For height, nearer numbers mean more alike. For colour, you either match or you do not. K-prototypes measures each kind its own way and adds the two scores, so neither is lost.',
  formula: {
    latex: '\\sym{d}{d}(x, \\sym{p}{p}) = \\sum_{r \\in \\text{num}} (x_r - p_r)^2 + \\sym{g}{\\gamma} \\sum_{r \\in \\text{cat}} \\mathbb{1}[x_r \\ne p_r]',
    symbols: {
      d: 'The distance between a row and a group\'s prototype',
      p: 'The prototype: the average of the number columns and the most common value of each category column',
      g: 'A weight that sets how much a category mismatch counts against the number columns',
    },
  },
  howToUse: {
    inputs: ['A table with some number columns and some category columns', 'A guess for the number of groups', 'A weight for the category columns (the default is half the average spread of the numbers)'],
    steps: [
      'Rescale the number columns so that none dominates.',
      'Tell the method which columns are categories. Do not turn them into 0 and 1 columns first.',
      'Run it for several values of k and compare the total cost.',
      'Describe each group by the average of its numbers and the most common value of each category.',
    ],
  },
  keyMetrics: [
    { name: 'Total cost', range: '0 or more', meaning: 'How tight the groups are, number and category parts added. Falls as k grows, so look for an elbow.' },
    { name: 'Category weight', range: 'more than 0', meaning: 'Higher means categories drive the groups; lower means the number columns do.' },
    { name: 'Group profile', range: 'one row per group', meaning: 'The prototype shows the average numbers and the most common categories, which makes each group easy to describe.' },
  ],
  benefits: [
    'Uses numbers and categories together, with no need to convert categories to 0 and 1.',
    'Keeps the speed and simplicity of K-means.',
    'Gives each group a profile in the language of the original columns.',
  ],
  interpretingResults: {
    rules: gainRules(
      'many columns are categories, and K-prototypes places clearly more rows in the right group than K-means on the numbers alone',
      'there are few category columns, so K-means on the numbers gives much the same groups'),
    answerTheQuestion: 'Yes, you get groups that use both number and category columns, each with a readable profile.',
    nextAction: 'Test the category weight: raise and lower it and see whether the groups stay put. If they flip, the result depends on a setting you chose, so treat it with care.',
  },
  fitsWhen: [
    'Your table mixes number columns and category columns.',
    'You want the speed and simplicity of K-means.',
    'You want each group profiled in your original columns.',
  ],
  assumptions: [
    { text: 'No blank cells: fill or drop rows with missing values first.', check: 'few-missing' },
    { text: 'You choose the number of groups and the weight on category columns. A different weight can give different groups.' },
    { text: 'Categories with very many values, such as a postcode, weigh as much as a yes/no column. Group them first.' },
    { text: 'Use at least 50 rows.' },
  ],
  alternatives: [
    { id: 'k-means', pickWhen: 'When all your columns are numbers.' },
    { id: 'hierarchical-clustering', pickWhen: 'When you can score the distance between mixed rows and want a tree of groups.' },
  ],
  watchOutFor: [
    'The category weight is a judgment call. A different weight can give different groups.',
    'It still needs k and still prefers round groups of similar size.',
    'Categories with very many values, such as a postcode, weigh as much as a yes/no column. Group them first.',
    'Its starting point is random, so run it several times and keep the best result.',
  ],
  python: {
    snippet: `import numpy as np
from kmodes.kprototypes import KPrototypes

rng = np.random.default_rng(42)
age = np.concatenate([rng.normal(25, 3, 60), rng.normal(50, 4, 60)])
spend = np.concatenate([rng.normal(30, 5, 60), rng.normal(80, 8, 60)])
plan = np.array(["basic"] * 50 + ["pro"] * 10 + ["pro"] * 50 + ["basic"] * 10, dtype=object)
X = np.column_stack([age, spend, plan]).astype(object)

kp = KPrototypes(n_clusters=2, init="Cao", n_init=5, random_state=42)
labels = kp.fit_predict(X, categorical=[2])        # column 2 holds categories
print("rows per group:", np.bincount(labels))
print("prototypes (age, spend, plan):", kp.cluster_centroids_)
print("total cost:", round(float(kp.cost_), 1))
`,
    packages: ['numpy', 'kmodes'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Yin, Gan, Valdez and Vadiveloo (life insurance study)', year: 2021,
      question: 'Where do actual death claims differ from expected across a life insurance portfolio?',
      whatTheyDid: 'The authors extended k-prototypes to cluster about 1.14 million policies using categorical, numerical and spatial attributes, chose the number of clusters with gap statistics, then compared actual to expected claims by cluster.',
      sourceTitle: 'Applications of Clustering with Mixed Type Data in Life Insurance (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2101.10896',
    },
    {
      kind: 'typical',
      question: 'What kinds of subscribers do we have, given age and spend plus plan type and device?',
      whatTheyDid: 'An analyst feeds the table straight into K-prototypes with plan type and device marked as categories. The resulting groups, such as "young, low spend, basic plan, phone", are described in the original words.',
    },
  ],
  repos: [
    { fullName: 'nicodv/kmodes', role: 'implements', module: 'kmodes.kprototypes.KPrototypes' },
  ],
  sandbox: {
    prep: ['Fill or remove blank cells.', 'Group categories with very many values into broader ones.', 'Rescale the number columns so none dominates.'],
    sliderHelp: {
      mixed: { meaning: 'How much of the group difference sits in category columns, not number columns.', fromData: 'Count the category columns against the number columns, and compare which separate the segments best.' },
    },
    kind: 'k-prototypes', mode: 'illustrative', headline: 'gain',
    params: [groupsSlider(), gapSlider(4), spreadSlider(1.5), unitSlider('mixed', 'Share of the signal that sits in category columns', 0.6), perSlider()],
    labels: { gain: 'Extra rows placed right vs numbers-only K-means (points)', kmeansPurity: 'K-means on the numbers alone, rows placed right', methodPurity: 'K-prototypes, rows placed right' },
    // Illustrative: K-means on the number columns is exact. The rescue weight is made up and grows with the share of the signal held by categories.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.85 * q.mixed),
  },
};
export default detail;
