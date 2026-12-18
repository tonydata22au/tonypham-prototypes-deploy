import { purity } from '../../../lib/stats/cluster';
import { distanceShares, minMax, standardise } from '../../../lib/stats/rb5d';
import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { bestKmeans, tex } from '../sim';

const ROWS_MAX = 200;
const pct = (v: number) => `${v.toFixed(1)}%`;

const detail: MethodDetail = {
  id: 'feature-scaling',
  analogy: 'You judge how alike two customers are by adding up the gaps between them: a gap in age (a few years) and a gap in income (thousands of dollars). The income gap swamps everything, so "alike" comes to mean "similar income" and age counts for nothing. Scaling puts every column on a common ruler first, so each one gets a fair say.',
  formula: {
    latex: '\\sym{z}{z} = \\dfrac{\\sym{x}{x} - \\sym{xbar}{\\bar{x}}}{\\sym{s}{s}} \\qquad\\qquad \\sym{xp}{x\'} = \\dfrac{x - \\sym{xmin}{x_{\\min}}}{\\sym{xmax}{x_{\\max}} - x_{\\min}}',
    symbols: {
      z: 'The standardised value: how many standard deviations the value sits above or below the column average',
      x: 'One value in a column, in its own units such as dollars or years',
      xbar: 'The average of that column',
      s: 'The standard deviation of that column, found by dividing by the number of rows n (scikit-learn StandardScaler does the same)',
      xp: 'The min-max value: 0 for the smallest value in the column, 1 for the largest',
      xmin: 'The smallest value in the column',
      xmax: 'The largest value in the column',
    },
    substituted: (o) => `\\text{big column's share of distance: } ${tex(o.values.shareBefore, 1)}\\% \\to ${tex(o.values.shareAfter, 1)}\\% \\quad (\\text{small column: } ${tex(o.values.smallBefore, 1)}\\% \\to ${tex(o.values.smallAfter, 1)}\\%)`,
  },
  howToUse: {
    inputs: ['A table of columns you will use to group rows or to measure how alike they are', 'Number columns in different units, such as years and dollars', 'Yes/no or category columns, if you have any'],
    steps: [
      'List the columns that feed the distance. Check the typical size of each: if one is thousands of times bigger than another, it will decide the result.',
      'Standardise each number column: subtract its average and divide by its standard deviation. Use min-max instead when you need every value between 0 and 1.',
      'Turn each category column into one 0/1 column per category (one-hot), so that "red" and "blue" are not treated as 1 and 2.',
      'Fit the scaling on the rows you train on, apply the same numbers to new rows, and run the grouping or model on the scaled columns.',
    ],
  },
  keyMetrics: [
    { name: 'Share of distance from the big column', range: '0% to 100%', meaning: 'How much of the total gap between rows comes from one column. With two columns, 50% each is balanced. As a rough guide, above 75% means that column is deciding the result.' },
    { name: 'Rows placed in the right group', range: '50% to 100% for two groups', meaning: 'In the sandbox, the share of rows that land with the hidden group they came from. It shows what scaling does for the result, not only for the numbers.' },
    { name: 'Spread after scaling', range: 'standard deviation of 1 (standardise) or 0 to 1 (min-max)', meaning: 'Every number column should end on a similar footing. Standardising gives each column the same standard deviation, so each carries an equal share of the distance.' },
  ],
  benefits: [
    'Stops the column with the biggest units from deciding your groups or nearest-neighbour matches.',
    'Costs almost nothing: one subtraction and one division per value.',
    'Lets columns in years, dollars and counts sit in one distance calculation.',
    'One-hot columns let category data take part in distance-based methods without made-up order.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, one column supplies more than 75% of the distance before scaling', metric: 'shareBefore', op: 'gt', value: 75, means: 'that column is deciding the groups: scale your columns before you cluster' },
      { when: 'as a rough guide, the big column supplies 75% or less of the distance before scaling', metric: 'shareBefore', op: 'lte', value: 75, means: 'your columns already carry a comparable weight: scaling will change little, though it does no harm' },
    ],
    answerTheQuestion: 'If one column is far bigger than the rest, a distance-based method mostly listens to that column. Scaling gives every column an equal say. If your columns are already similar in size, scaling matters less.',
    nextAction: 'Scale first, then group or model. If a column should matter more than the others, scale all columns first and then multiply that one by a weight on purpose.',
  },
  watchOutFor: [
    'Scaling gives every column an equal say, including a column of pure noise. In the sandbox, the noise column weighs as much as the useful one afterwards. Drop columns that carry no signal.',
    'Min-max scaling is thrown off by one extreme value: it squeezes everything else into a thin band. If you have stray values, standardise instead, or cap them first.',
    'Fit the scaling on training rows only, then reuse those numbers on new rows. Fitting on all rows leaks information from the rows you want to predict.',
    'A one-hot column adds one column per category. A column with 50 categories adds 50 columns and can outweigh your number columns.',
  ],
  fitsWhen: [
    'You group rows with K-means, or match rows by distance, and your columns use different units.',
    'You mix number columns with category columns.',
    'You feed columns into a method that adds up gaps, such as a nearest-neighbour search.',
  ],
  assumptions: [
    { text: 'Every number column has a meaningful average and spread. Standardising a column of IDs or ZIP codes makes no sense.', check: 'interval-scale' },
    { text: 'No stray values dominate a column. They distort the average and the spread, and they squeeze min-max scaling.', check: 'no-extreme-outliers' },
    { text: 'Few blank cells: fill or drop rows with missing values before you scale.', check: 'few-missing' },
    { text: 'Each column should matter equally for the question you ask. If it should not, weight it on purpose after scaling.' },
  ],
  alternatives: [
    { id: 'z-score', pickWhen: 'When you want to spot unusual values in one column, rather than prepare many columns for a distance calculation.' },
    { id: 'k-means', pickWhen: 'When your columns are already on a common scale and you are ready to find groups.' },
    { id: 'k-prototypes', pickWhen: 'When you have a mix of number and category columns and want groups without one-hot encoding the categories.' },
  ],
  cues: { tool: 'Python: sklearn.preprocessing.StandardScaler, MinMaxScaler and OneHotEncoder. Excel: STANDARDIZE(x, AVERAGE(col), STDEV.P(col)) for standardising; STDEV.P matches scikit-learn.' },
  python: {
    snippet: `import numpy as np
from scipy.spatial.distance import pdist
from sklearn.cluster import KMeans
from sklearn.preprocessing import MinMaxScaler, OneHotEncoder, StandardScaler

rng = np.random.default_rng(42)
n = 200
group = np.arange(n) % 2                                     # two hidden customer groups
age = 35 + 4 * group + rng.normal(0, 2, n)                   # small numbers; this column separates the groups
income = rng.normal(60000, 15000, n)                         # big numbers; this column does not
X = np.column_stack([age, income])

def share_from_income(M):
    per_column = [pdist(M[:, [j]], "sqeuclidean").sum() for j in range(M.shape[1])]
    return per_column[1] / sum(per_column)

def right_share(M):
    labels = KMeans(n_clusters=2, n_init=10, random_state=42).fit_predict(M)
    hits = (labels == group).mean()
    return max(hits, 1 - hits)                               # group numbers are arbitrary

z = StandardScaler().fit_transform(X)                        # (x - mean) / SD, SD divided by n
mm = MinMaxScaler().fit_transform(X)                         # (x - min) / (max - min)
for name, M in [("raw", X), ("standardised", z), ("min-max", mm)]:
    print(f"{name:13s} income share of distance {share_from_income(M):6.1%}   rows in the right group {right_share(M):.0%}")

plans = np.array(["basic", "pro", "basic", "team"]).reshape(-1, 1)
enc = OneHotEncoder(sparse_output=False).fit(plans)
print(enc.categories_[0], enc.transform(plans).tolist())
`,
    packages: ['numpy', 'scipy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A retailer groups customers by age, orders per year and total spend in dollars. Why do all the groups look like spend bands?',
      whatTheyDid: 'Spend is thousands of times bigger than age or order count, so it decided every group. They standardised the three columns and ran K-means again. The groups now reflected age and buying habits as well as spend.',
    },
    {
      kind: 'typical',
      question: 'A marketing team wants to group customers by age, plan type (basic, pro, team) and monthly usage hours. How do they put a plan type into a distance?',
      whatTheyDid: 'They turned plan type into three 0/1 columns with one-hot encoding and standardised age and usage hours. Every column then added a similar amount to the gap between two customers.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.preprocessing.StandardScaler, sklearn.preprocessing.MinMaxScaler, sklearn.preprocessing.OneHotEncoder' },
  ],
  sandbox: {
    prep: ['List the columns that feed the distance and note the typical size of each.', 'Fill or drop blank cells, and cap stray values before min-max scaling.', 'Turn each category column into 0/1 columns with one-hot encoding.'],
    kind: 'feature-scaling', mode: 'real', headline: 'shareBefore',
    params: [
      { key: 'power', label: 'How much bigger the big column\'s numbers are (powers of ten)', min: 0, max: 4, step: 0.5, default: 3, meaning: 'At 0 both columns use similar numbers. At 3 the big column\'s numbers are 1,000 times bigger, as with dollars next to years.', fromData: 'Divide the typical value of your biggest column by the typical value of your smallest, then count the zeros.' },
      { key: 'sep', label: 'How far apart the two hidden groups sit on the small column', min: 0, max: 4, step: 0.5, default: 2, meaning: 'The gap between the two hidden groups on the small-number column, measured in that column\'s own spread. The big column carries no group signal.', fromData: 'Compare the averages of your small-number column for two segments you already know, and divide by how widely that column ranges inside one segment.' },
      { key: 'n', label: 'Rows', min: 40, max: ROWS_MAX, step: 20, default: 100, meaning: 'How many customers or items you group.', fromData: 'The number of rows in your file.' },
      { key: 'method', label: 'Scaling method (1 = standardise, 2 = min-max)', min: 1, max: 2, step: 1, default: 1, meaning: 'Standardising gives each column an average of 0 and a standard deviation of 1. Min-max squeezes each column into 0 to 1.', fromData: 'Count the stray values in your columns: if there are several, choose 1.' },
    ],
    labels: { shareBefore: 'Big column\'s share of distance before scaling (%)', smallBefore: 'Small column\'s share of distance before scaling (%)', shareAfter: 'Big column\'s share of distance after scaling (%)', smallAfter: 'Small column\'s share of distance after scaling (%)', rightBefore: 'Rows in the right group before scaling (%)', rightAfter: 'Rows in the right group after scaling (%)' },
    compute: (p, rng) => {
      const Z = Array.from({ length: 2 * ROWS_MAX }, () => rng.normal()), n = Math.round(p.n), big = 10 ** p.power;
      const truth = Array.from({ length: n }, (_, i) => i % 2);
      const raw = Array.from({ length: n }, (_, i) => [p.sep * truth[i] + Z[2 * i], big * Z[2 * i + 1]]);
      const fit = p.method >= 1.5 ? minMax : standardise;
      const cols = [0, 1].map((m) => fit(raw.map((r) => r[m])));
      const scaled = raw.map((_, i) => [cols[0][i], cols[1][i]]);
      const [s0, b0] = distanceShares(raw), [s1, b1] = distanceShares(scaled);
      const right = (X: number[][]) => 100 * purity(bestKmeans(X, 2, rng).labels, truth);
      const rb = right(raw), ra = right(scaled);
      return {
        values: { shareBefore: 100 * b0, smallBefore: 100 * s0, shareAfter: 100 * b1, smallAfter: 100 * s1, rightBefore: rb, rightAfter: ra },
        chart: tableChart(['Stage', 'Big column\'s share of distance', 'Rows in the right group'], [['Before scaling', pct(100 * b0), pct(rb)], ['After scaling', pct(100 * b1), pct(ra)]]),
      };
    },
  },
};
export default detail;
