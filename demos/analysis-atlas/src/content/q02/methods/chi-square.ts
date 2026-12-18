import { chiSquare } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { pRules, tableChart, tex, yesNoTable } from '../sim';

const detail: MethodDetail = {
  id: 'chi-square',
  analogy: 'You survey three towns and ask "do you own a car?". If car ownership did not depend on the town, each town would have the same share of owners. The chi-square test lays your real counts next to those "no difference" counts and asks whether the gap is bigger than luck would leave.',
  formula: {
    latex: '\\sym{chi}{\\chi^2} = \\sum \\dfrac{(\\sym{o}{O} - \\sym{e}{E})^2}{E},\\quad E = \\dfrac{\\text{row total} \\times \\text{column total}}{N}',
    symbols: {
      chi: 'The test score: large when the real counts are far from the "no difference" counts',
      o: 'The number of people actually counted in a box of the table',
      e: 'The number you would expect in that box if the groups did not differ',
    },
    substituted: (o) => `\\chi^2 = ${tex(o.values.stat)}\\ \\text{on}\\ ${tex(o.values.df, 0)}\\ \\text{df}`,
  },
  howToUse: {
    inputs: ['A table of counts: groups down the side and categories (such as yes and no) across the top', 'Each person counted once, in one box', 'At least about 5 expected people in every box'],
    steps: [
      'Count people into the table and add up each row and column.',
      'For every box, work out the expected count from the row and column totals.',
      'Add up (real − expected)² ÷ expected over all boxes and read the p-value. If any box is small, use Fisher\'s exact test instead.',
    ],
  },
  keyMetrics: [
    { name: 'χ²', range: '0 upwards', meaning: 'How far the real counts sit from the "no difference" counts. Large values mean the groups differ.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a χ² this large. Below 0.05 is the usual bar.' },
    { name: 'Degrees of freedom', range: '(rows − 1) × (columns − 1)', meaning: 'The size of the table. It sets which table the p-value is read from.' },
  ],
  benefits: [
    'Works on counts of categories, where means and averages make no sense.',
    'Handles any size of table, not only 2 × 2.',
    'Quick to compute by hand or in any tool.',
  ],
  interpretingResults: {
    rules: pRules(
      'the groups differ in how people fall into the categories by more than luck usually explains',
      'no clear difference: the category shares in each group are within what luck often produces',
    ),
    answerTheQuestion: 'Yes, the category and the group are linked when the p-value is small. The test does not say which box or how strong the link is.',
    nextAction: 'Look at which boxes are furthest from their expected counts. Report an effect size such as Cramér\'s V, not only the p-value.',
  },
  watchOutFor: [
    'It needs about 5 expected people in every box. With fewer, use Fisher\'s exact test.',
    'Each person must appear in the table once. For the same people asked twice, use McNemar\'s test.',
    'A tiny p-value in a huge table can come from a tiny, unimportant difference. Look at the actual percentages.',
    'It says the groups differ, not why. A third factor may explain the gap; see the Mantel-Haenszel test.',
  ],
  fitsWhen: [
    "Your data is counts of categories, where averages make no sense.",
    "You have a table bigger than 2 by 2.",
    "You want a quick check you could do by hand.",
  ],
  assumptions: [
    { text: "Each person is counted once, in one box. No repeat rows for the same person.", check: 'no-duplicates' },
    { text: "About 5 or more people are expected in every box. With fewer, use Fisher's exact test." },
    { text: "The people are different in each group. For the same people asked twice, use McNemar's test." },
  ],
  alternatives: [
    { id: "fisher-exact", pickWhen: "When you have a 2 by 2 table with very small counts." },
    { id: "g-test", pickWhen: "When you work with log-linear models or your field expects the G score." },
  ],
  cues: { sql: "SELECT group_name, outcome, COUNT(*) AS people FROM responses GROUP BY group_name, outcome;", tool: "Excel or Sheets: =CHISQ.TEST(observed_range, expected_range) returns the p-value." },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
yes = rng.binomial(100, [0.30, 0.45, 0.50])  # people saying yes in each of three groups
table = np.array([yes, 100 - yes])
chi2, p, dof, expected = stats.chi2_contingency(table, correction=False)
print(f"chi2 = {chi2:.2f} on {dof} df, p = {p:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Uber', year: 2018,
      question: 'Did a change move a proportion metric such as rider retention rate?',
      whatTheyDid: 'Uber\'s experimentation platform uses the chi-squared test for proportion metrics, such as rider retention rate, when it computes the p-values for A/B tests.',
      sourceTitle: 'Under the Hood of Uber\'s Experimentation Platform (Uber Blog)',
      sourceUrl: 'https://www.uber.com/en-US/blog/xp/',
    },
    {
      kind: 'typical',
      question: 'Does the share of customers who cancel differ between three subscription plans?',
      whatTheyDid: 'An analyst builds a table of plan by cancelled or kept, with hundreds of customers per plan, and runs a chi-square test to check whether cancellation depends on the plan.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.chi2_contingency' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.chi2_independence' },
  ],
  sandbox: {
    prep: ["Count each person once and drop duplicate rows.", "Build a table with groups down the side and categories across the top.", "Merge sparse categories until every box expects about 5 people."],
    kind: 'chi-square', mode: 'real', headline: 'p',
    params: [
      { key: 'base', label: 'Share saying yes in the first group', min: 0, max: 1, step: 0.05, default: 0.3, meaning: "The share saying yes in the first group.", fromData: "Yes answers divided by all answers in the first group." },
      { key: 'gap', label: 'Extra share saying yes in each next group', min: 0, max: 0.3, step: 0.01, default: 0.1, meaning: "How much higher each next group's yes share is.", fromData: "The change in yes share from one group to the next in your table." },
      { key: 'n', label: 'People per group', min: 10, max: 300, step: 10, default: 60, meaning: "How many people each group has.", fromData: "Count the rows for each group label." },
      { key: 'groups', label: 'Number of groups', min: 2, max: 4, step: 1, default: 3, meaning: "How many groups you compare.", fromData: "Count the distinct labels in your group column." },
    ],
    labels: { p: 'p-value', stat: 'χ²', df: 'Degrees of freedom' },
    compute: (p, rng) => {
      const t = yesNoTable(rng, p), r = chiSquare(t);
      return { values: { p: r.p, stat: r.stat, df: r.df }, chart: tableChart(['Group', 'Yes', 'No'], t.map((row, j) => [`Group ${j + 1}`, ...row])) };
    },
  },
};
export default detail;
