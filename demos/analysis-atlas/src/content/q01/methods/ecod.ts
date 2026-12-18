import type { MethodDetail } from '../../types';
import { cloud, cloudRules, cloudSliders } from '../sim-c';

const detail: MethodDetail = {
  id: 'ecod',
  analogy: 'For every column, line all the rows up from smallest to largest. A row that sits in the far tail of several columns at once is a rare find. ECOD asks, for each column, "how rare is a value this extreme?", then adds up the rarity across columns, with no settings to tune.',
  formula: {
    latex: '\\sym{O}{O(x)} = \\max\\Big\\{\\textstyle\\sum_j -\\ln \\sym{FL}{\\hat{F}^{\\text{left}}_j(x_j)},\\ \\sum_j -\\ln \\sym{FR}{\\hat{F}^{\\text{right}}_j(x_j)},\\ \\sum_j -\\ln \\sym{FS}{\\hat{F}^{\\text{skew}}_j(x_j)}\\Big\\}',
    symbols: {
      O: 'The outlier score of one row: bigger means rarer across the columns',
      FL: 'Share of rows at or below this value in column j (the left tail)',
      FR: 'Share of rows at or above this value in column j (the right tail)',
      FS: 'The tail on the side the column is skewed towards',
    },
    substituted: (o) => `\\text{caught} = ${o.values.caught} \\text{ of } ${o.values.planted}`,
  },
  howToUse: {
    inputs: ['Several numeric columns', 'No scaling and no settings needed', 'Enough rows for the tails to mean something, ideally hundreds'],
    steps: [
      'For each column, work out the share of rows at or below each value and at or above it. This is the empirical cumulative curve.',
      'Turn each tail share into a rarity: the smaller the share, the larger the number.',
      'Add the rarities across the columns, for the left tail, the right tail and the skewed side, and keep the biggest sum.',
      'Flag the rows with the highest scores.',
    ],
  },
  keyMetrics: [
    { name: 'Outlier score', range: '0 or more', meaning: 'How rare a row is across all columns at once.' },
    { name: 'Per-column contribution', range: '0 or more per column', meaning: 'Which columns made the row rare, so you can explain the flag.' },
    { name: 'Share flagged', range: '1% to 20%', meaning: 'How many of the top scores you inspect.' },
  ],
  benefits: [
    'Has no settings to tune, so a first pass takes minutes.',
    'Fast on large tables, and it needs no distance calculations.',
    'Each flag can be explained column by column.',
    'Needs no labels.',
  ],
  interpretingResults: {
    rules: cloudRules('some odd rows slipped through: ECOD needs several columns to be odd together, so add more columns or flag more rows', 'every planted odd row scored among the rarest'),
    answerTheQuestion: 'ECOD answers "which rows are in the rare tails of the most columns at once?".',
    nextAction: 'Rank rows by score and read the per-column contributions of the top ones. Then fix, keep or study them.',
  },
  fitsWhen: [
    'You want a first pass in minutes, with no settings to tune.',
    'Your table is large and you need a fast method with no distance calculations.',
    'You need each flag explained column by column.',
  ],
  assumptions: [
    { text: 'You have enough rows for the tails to mean something, ideally hundreds.' },
    { text: 'Columns are treated separately, so a row odd only through how two columns relate can be missed.' },
    { text: 'A column that merely repeats another counts twice.' },
  ],
  alternatives: [
    { id: 'isolation-forest', pickWhen: 'When you need to catch rows that are odd across several columns together.' },
    { id: 'mahalanobis-distance', pickWhen: 'When rows are odd only through how two columns relate.' },
  ],
  watchOutFor: [
    'It treats each column separately, so it can miss a row that is odd only because of how two columns relate. Use Mahalanobis distance for that.',
    'It looks at tails only. A row in the empty middle between two clusters can score low.',
    'A column that is a mere repeat of another counts twice.',
    'It is new, so ask a colleague to check a sample of flagged rows before relying on it.',
  ],
  python: {
    snippet: `import numpy as np
from pyod.models.ecod import ECOD

rng = np.random.default_rng(42)
X = rng.normal(0, 1, (200, 3))
X[:3] = [[6, -6, 6], [-5, 5, -5], [7, 6, 5]]          # three odd rows
model = ECOD(contamination=0.02).fit(X)
print(f"flagged rows = {np.flatnonzero(model.labels_).tolist()}")
print(f"scores of the odd rows = {np.round(model.decision_scores_[:3], 1).tolist()}")
`,
    packages: ['numpy', 'pyod'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which of last month\'s 2 million card transactions deserve a human look first, when nobody has time to tune a model?',
      whatTheyDid: 'A risk analyst runs ECOD over amount, hour of day, distance from home and merchant risk score. Transactions in the far tail of several columns at once rise to the top of the list, and the per-column scores tell the reviewer which columns to look at.',
    },
  ],
  repos: [
    { fullName: 'yzhao062/pyod', role: 'implements', module: 'pyod.models.ecod' },
  ],
  keyPaper: { title: 'ECOD: Unsupervised Outlier Detection Using Empirical Cumulative Distribution Functions', authors: 'Zheng Li et al.', year: 2022, url: 'https://arxiv.org/abs/2201.00382' },
  sandbox: {
    prep: ['Remove or fill blank cells in every column.', 'Drop columns that merely repeat another column.', 'Have a colleague check a sample of the flagged rows.'],
    sliderHelp: {
      columns: { meaning: 'How many columns the method checks for each row.', fromData: 'Count the numeric columns in your table that you want checked.' },
    },
    kind: 'ecod', mode: 'illustrative', headline: 'caught',
    params: cloudSliders({ key: 'columns', label: 'Columns checked', min: 2, max: 10, step: 1, default: 4 }),
    labels: { caught: 'Planted odd rows caught', planted: 'Odd rows planted', missed: 'Missed', falseAlarms: 'False alarms' },
    // Illustrative: the score is a noisy distance from the centre; more columns means less noise.
    compute: (p, rng) => cloud(rng, p, Math.min(1, p.columns / 6), p.share),
  },
};
export default detail;
