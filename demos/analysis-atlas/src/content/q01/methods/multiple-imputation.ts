import type { MethodDetail, SliderSpec } from '../../types';
import { barsChart, tex } from '../sim';

const SLIDERS: SliderSpec[] = [
  { key: 'n', label: 'How many rows', min: 50, max: 1000, step: 10, default: 200,
    meaning: 'How many rows the table holds, including the rows with a gap.', fromData: 'Count the rows in your table, not counting the header.' },
  { key: 'missing', label: 'Share of the column that is blank (%)', min: 1, max: 50, step: 1, default: 20,
    meaning: 'The share of rows where the column you want to fill is empty.', fromData: 'Divide the number of blank cells in that column by the number of rows.' },
  { key: 'link', label: 'How well other columns predict it', min: 0, max: 0.95, step: 0.05, default: 0.6,
    meaning: 'How closely the blank column follows the other columns. Zero means they tell you nothing about it.', fromData: 'Take the correlation between that column and its best predictor, using only the rows where both are filled.' },
  { key: 'copies', label: 'Number of filled-in copies', min: 2, max: 20, step: 1, default: 5,
    meaning: 'How many completed copies of the table you create and then combine.', fromData: 'Count the completed tables your imputation tool writes. Five to twenty is common. Use more when many rows have a blank in the column you fill.' },
];

const SPREAD = 10; // the sandbox column has a standard deviation of 10

const detail: MethodDetail = {
  id: 'multiple-imputation',
  analogy: 'A pollster cannot reach every household. She does not guess one answer for each missing home and pretend she knows it. She fills the gaps several different plausible ways, runs the same analysis on each version, and reports how far the answers disagree. That disagreement is the honest cost of the gaps.',
  formula: {
    latex: '\\sym{T}{T} = \\sym{U}{\\bar{U}} + B + \\dfrac{B}{\\sym{m}{m}}',
    symbols: {
      T: 'The total variance of your pooled estimate: what you report',
      U: 'The average variance inside each filled-in copy, as if it had no gaps',
      m: 'The number of filled-in copies',
    },
    substituted: (o, p) => `T = ${tex(o.values.within, 3)} + ${tex(o.values.between, 3)} + ${tex(o.values.between / p.copies, 3)} = ${tex(o.values.total, 3)}`,
  },
  howToUse: {
    inputs: ['A table where one or more columns have blank cells', 'Other filled columns that relate to the blank ones', 'At least about 100 rows'],
    steps: [
      'Fill each blank with a plausible value predicted from the other columns, adding random noise so the fill is not too neat.',
      'Repeat that fill several times to make several completed copies of the table.',
      'Run your analysis, such as an average or a regression, on every copy.',
      'Pool the results with Rubin\'s rules: average the estimates, and add the spread between copies to the uncertainty.',
    ],
  },
  keyMetrics: [
    { name: 'Pooled estimate', range: 'Any value, in your data\'s units', meaning: 'The average of the estimates from all completed copies.' },
    { name: 'Standard error (pooled)', range: '0 or more', meaning: 'The uncertainty after counting both the sample and the gaps.' },
    { name: 'Share of information lost to gaps', range: '0 to 1', meaning: 'How much the blanks cost you. Near 0 means the other columns fill them well.' },
  ],
  benefits: [
    'Keeps every row, so you do not throw away data.',
    'Shows the uncertainty the gaps cause, instead of hiding it.',
    'Works for many columns with gaps at once.',
    'Gives valid results when the gaps depend on the other columns you hold.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, filling once understates the uncertainty by 10% or more', metric: 'understated', op: 'gte', value: 1.1, means: 'the gaps matter: use several copies and report the pooled interval, not a single filled table' },
      { when: 'as a rough guide, filling once understates the uncertainty by less than 10%', metric: 'understated', op: 'lt', value: 1.1, means: 'the gaps cost little: single filling and pooling give nearly the same answer' },
    ],
    answerTheQuestion: 'Multiple imputation answers "what would my result be if the blanks were filled, and how unsure am I because they were blank?"',
    nextAction: 'Report the pooled estimate with its pooled standard error. Compare it with the complete-case result to see how much the blanks changed your answer.',
  },
  fitsWhen: [
    'Several rows have a blank in a column you need, and dropping them would lose too much data.',
    'The other filled columns help predict the blank ones.',
    'You need honest intervals, not just a filled-in table.',
  ],
  assumptions: [
    { text: 'The reason a value is blank may depend on the columns you hold, but not on the blank value itself. This is called "missing at random".' },
    { text: 'Most of each column is filled in. Heavy gaps give weak, unstable fills.', check: 'few-missing' },
    { text: 'Use at least about 100 rows so the fill model has something to learn from.', check: 'min-rows' },
  ],
  alternatives: [
    { id: 'median', pickWhen: 'When only a few cells are blank and you just need a quick fill for a skewed column.' },
    { id: 'knn', pickWhen: 'When you want each blank filled from the most similar complete rows, and a single filled table is enough.' },
  ],
  cues: {
    tool: 'In Python, sklearn.impute.IterativeImputer with sample_posterior=True gives one completed copy per run. In R, the mice package does the whole job.',
    sql: 'SELECT COUNT(*) AS total_rows, SUM(CASE WHEN income IS NULL THEN 1 ELSE 0 END) AS blanks FROM customers; -- count the gaps first',
  },
  fixedConstants: [],
  watchOutFor: [
    'If blanks depend on the blank value itself, such as high earners hiding their income, no fill method fixes it.',
    'Include in the fill model every column you later use in your analysis, or the analysis will look weaker than it is.',
    'One filled copy is not multiple imputation. You need several copies and the pooling step.',
    'Check that the filled values look sensible next to the real ones before you trust the result.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.impute import IterativeImputer

rng = np.random.default_rng(42)
n = 200
age = rng.normal(40, 10, n)
spend = 20 + 1.5 * age + rng.normal(0, 8, n)           # spend depends on age
X = np.column_stack([age, spend])
X[rng.random(n) < 0.20, 1] = np.nan                    # 20% of spend is missing

m = 5                                                  # number of filled-in copies
means, variances = [], []
for i in range(m):
    filled = IterativeImputer(sample_posterior=True, random_state=42 + i).fit_transform(X)
    means.append(filled[:, 1].mean())
    variances.append(filled[:, 1].var(ddof=1) / n)     # within-copy variance of the mean

q = np.mean(means)                                     # Rubin: pooled estimate
u = np.mean(variances)                                 # average within-copy variance
b = np.var(means, ddof=1)                              # between-copy variance
t = u + b + b / m                                      # total variance
print(f"pooled mean = {q:.2f}, SE = {np.sqrt(t):.2f}, SE if one copy were trusted = {np.sqrt(u):.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How do you compare average spend by segment when a fifth of the customers left income blank?',
      whatTheyDid: 'An analyst fills income several times from age, region and past orders, runs the segment comparison on each copy, and pools the results. The interval is wider than a single fill would give, and it is honest about the blanks.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.impute.IterativeImputer' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.imputation.mice' },
  ],
  keyPaper: { title: 'Multiple imputation by chained equations: what is it and how does it work?', authors: 'Azur, Stuart, Frangakis, Leaf', year: 2011, url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3074241/' },
  sandbox: {
    prep: ['Mark each blank as a true empty cell, not 0 or "n/a".', 'Keep every column you will use later, even if it has no gaps.', 'Check that the filled columns relate to the blank one.'],
    kind: 'multiple-imputation', mode: 'illustrative', headline: 'seMulti', params: SLIDERS,
    labels: { seMulti: 'Pooled standard error', seSingle: 'Standard error if you fill once', seComplete: 'Standard error if you drop blank rows', lost: 'Share of information lost to gaps', understated: 'Pooled error compared with single fill', within: 'Within-copy variance', between: 'Between-copy variance', total: 'Total variance' },
    // Illustrative: Rubin's rules applied to a formula, not to a real fill. A column of spread 10, estimating its mean.
    compute: (p) => {
      const g = p.missing / 100, u = SPREAD ** 2 / p.n, lost = g * (1 - p.link ** 2);
      const between = u / (1 - lost) - u, total = u + between + between / p.copies;
      const seMulti = Math.sqrt(total), seSingle = Math.sqrt(u), seComplete = SPREAD / Math.sqrt(p.n * (1 - g));
      return {
        values: { seMulti, seSingle, seComplete, lost, understated: seMulti / seSingle, within: u, between, total },
        chart: barsChart([['Fill once', seSingle], ['Pooled copies', seMulti], ['Drop blank rows', seComplete]]),
      };
    },
  },
};
export default detail;
