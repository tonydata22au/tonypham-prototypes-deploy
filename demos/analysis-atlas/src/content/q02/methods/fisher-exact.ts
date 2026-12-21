import { fisherExact } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { pRules, tableChart, tex, unifs, yesCount } from '../sim';

const detail: MethodDetail = {
  id: 'fisher-exact',
  analogy: 'Eight cups of tea, four made each way, are served in random order. A taster says which four were milk-first. Because the numbers are tiny, you can list every possible way the guesses could fall and count how many are as good as hers or better. That count, divided by all the possibilities, is the exact chance of doing this well by luck.',
  formula: {
    latex: '\\sym{p}{P} = \\dfrac{(a+b)!\\,(c+d)!\\,(a+c)!\\,(b+d)!}{n!\\,a!\\,b!\\,c!\\,d!}\\quad\\text{summed over every table as unlikely or less}',
    symbols: {
      p: 'The exact chance of one particular table, given the row and column totals',
    },
    substituted: (o) => `\\text{p-value} = ${tex(o.values.p, 3)},\\ \\text{odds ratio} = ${tex(o.values.or)}`,
  },
  howToUse: {
    inputs: ['A 2 × 2 table of counts, such as treated or not against better or not', 'Each person counted once, in one box', 'Works with any counts, and is meant for small ones'],
    steps: [
      'Fill in the four boxes and note the row and column totals.',
      'List every table that keeps the same totals and find the chance of each.',
      'Add the chances of all tables that are as unlikely as yours or less. That sum is the p-value.',
    ],
  },
  keyMetrics: [
    { name: 'p-value', range: '0 to 1', meaning: 'The exact chance of a split this lopsided or more if the groups did not differ. Below 0.05 is the usual bar.' },
    { name: 'Odds ratio', range: '0 to infinity; 1 means no difference', meaning: 'How many times higher the odds of "yes" are in the first group than in the second.' },
    { name: 'Smallest box', range: 'whole numbers', meaning: 'If any box is under about 5, this is the test to use rather than chi-square.' },
  ],
  benefits: [
    'The p-value is exact, so it stays valid with a handful of people.',
    'No "about 5 per box" rule to worry about.',
    'Shows up in clinical trials with rare events, where counts are small.',
  ],
  interpretingResults: {
    rules: pRules(
      'the two groups differ in their yes-rate by more than luck usually explains',
      'no clear difference: with these counts, a split like this is not unusual',
    ),
    answerTheQuestion: 'Yes, the groups differ when the p-value is small. With few people, even a large difference in percentages can be luck.',
    nextAction: 'Report the odds ratio with a confidence interval alongside the p-value, since a small sample gives a wide range.',
  },
  watchOutFor: [
    'It is for 2 × 2 tables with each person in one box. For the same people measured twice, use McNemar\'s test.',
    'It is conservative: its true false-alarm rate is a little under the stated 5%, so it can miss real effects in small samples.',
    'An odds ratio is not the same as how many times more likely something is, when the outcome is common.',
    'Very large tables make the exact count slow; the chi-square test is fine there.',
  ],
  fitsWhen: [
    "You have a 2 by 2 table with very small counts.",
    "You need a p-value that stays valid with a handful of people.",
    "You are comparing rare events in two groups.",
  ],
  assumptions: [
    { text: "Each person is counted once, in one box. No repeat rows for the same person.", check: 'no-duplicates' },
    { text: "You have a 2 by 2 table. For the same people measured twice, use McNemar's test." },
    { text: "It is a little cautious: its true false-alarm rate sits just under the 5% you set." },
  ],
  alternatives: [
    { id: "chi-square", pickWhen: "When every box expects about 5 people or more, or the table is larger than 2 by 2." },
    { id: "mcnemar", pickWhen: "When the same people answered yes or no twice." },
  ],
  cues: { sql: "SELECT group_name, SUM(CASE WHEN outcome = 1 THEN 1 ELSE 0 END) AS yes, SUM(CASE WHEN outcome = 0 THEN 1 ELSE 0 END) AS no FROM responses GROUP BY group_name;" },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
a = rng.binomial(12, 0.7)  # 12 people given the new treatment
b = rng.binomial(12, 0.25)  # 12 people given the old one
table = np.array([[a, 12 - a], [b, 12 - b]])
res = stats.fisher_exact(table)
print(f"table = {table.tolist()}, odds ratio = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Did a new safety checklist reduce a rare complication in a small pilot at two hospitals?',
      whatTheyDid: 'A quality team has 3 complications among 40 patients with the checklist and 9 among 38 without, and uses Fisher\'s exact test because two boxes hold fewer than 10 people.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.fisher_exact' },
  ],
  sandbox: {
    prep: ["Count each person once and drop duplicate rows.", "Turn the outcome into yes or no for every person.", "Build the 2 by 2 table of group against yes or no."],
    kind: 'fisher-exact', mode: 'real', headline: 'p',
    params: [
      { key: 'rateA', label: 'Share of group A saying yes', min: 0, max: 1, step: 0.05, default: 0.6, meaning: "The true share of group A who say yes.", fromData: "Yes answers divided by all answers in group A." },
      { key: 'rateB', label: 'Share of group B saying yes', min: 0, max: 1, step: 0.05, default: 0.2, meaning: "The true share of group B who say yes.", fromData: "Yes answers divided by all answers in group B." },
      { key: 'nA', label: 'People in group A', min: 3, max: 40, step: 1, default: 12, meaning: "How many people are in group A.", fromData: "Count the rows with group A's label." },
      { key: 'nB', label: 'People in group B', min: 3, max: 40, step: 1, default: 12, meaning: "How many people are in group B.", fromData: "Count the rows with group B's label." },
    ],
    labels: { p: 'p-value', or: 'Odds ratio' },
    compute: (p, rng) => {
      const u = unifs(rng, 2), yA = yesCount(u[0], p.nA, p.rateA), yB = yesCount(u[1], p.nB, p.rateB);
      const t = [[yA, Math.round(p.nA) - yA], [yB, Math.round(p.nB) - yB]], r = fisherExact(t);
      return { values: { p: r.p, or: r.or }, chart: tableChart(['Group', 'Yes', 'No'], [['Group A', ...t[0]], ['Group B', ...t[1]]]) };
    },
  },
};
export default detail;
