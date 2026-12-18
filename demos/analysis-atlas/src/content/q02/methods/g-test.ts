import { gTest } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { pRules, tableChart, tex, yesNoTable } from '../sim';

const detail: MethodDetail = {
  id: 'g-test',
  analogy: 'It asks the same question as the chi-square test: do the groups fall into the categories in different shares? The two tests measure the gap in slightly different ways, like measuring a distance in miles or in kilometres. With plenty of people they agree; the G-test is the version that comes from likelihood theory.',
  formula: {
    latex: '\\sym{g}{G} = 2\\sum \\sym{o}{O}\\,\\ln\\dfrac{O}{\\sym{e}{E}}',
    symbols: {
      g: 'The test score: large when the real counts are far from the "no difference" counts',
      o: 'The number of people actually counted in a box of the table',
      e: 'The number you would expect in that box if the groups did not differ',
    },
    substituted: (o) => `G = ${tex(o.values.stat)}\\ \\text{on}\\ ${tex(o.values.df, 0)}\\ \\text{df}`,
  },
  howToUse: {
    inputs: ['A table of counts: groups down the side and categories across the top', 'Each person counted once, in one box', 'At least about 5 expected people in every box'],
    steps: [
      'Count people into the table and work out the expected count for each box from the row and column totals.',
      'For every box with a count above zero, add O × ln(O ÷ E), then double the total to get G.',
      'Read the p-value from the same table the chi-square test uses. If boxes are small, use Fisher\'s exact test instead.',
    ],
  },
  keyMetrics: [
    { name: 'G', range: '0 upwards', meaning: 'The likelihood-based score. Large values mean the groups differ.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a G this large. Below 0.05 is the usual bar.' },
    { name: 'Degrees of freedom', range: '(rows − 1) × (columns − 1)', meaning: 'The size of the table. It sets which table the p-value is read from.' },
  ],
  benefits: [
    'Fits naturally with log-linear models, where G scores can be added and split into parts.',
    'Gives almost the same answer as chi-square in large samples.',
    'Standard in biology and ecology courses, so reviewers in those fields expect it.',
  ],
  interpretingResults: {
    rules: pRules(
      'the groups differ in how people fall into the categories by more than luck usually explains',
      'no clear difference: the category shares in each group are within what luck often produces',
    ),
    answerTheQuestion: 'Yes, the category and the group are linked when the p-value is small. The test does not say which box or how strong the link is.',
    nextAction: 'Compare real and expected counts to see which boxes drive the result. Report an effect size such as Cramér\'s V as well.',
  },
  watchOutFor: [
    'It needs about 5 expected people in every box. With fewer, use Fisher\'s exact test.',
    'In small samples G tends to give smaller p-values than chi-square, so be wary of borderline results.',
    'A box with zero people adds nothing to G, which is correct but can hide how rare that box is.',
    'Each person must appear in the table once. For repeated answers from the same people, use McNemar\'s or Cochran\'s Q test.',
  ],
  fitsWhen: [
    "You want a chi-square cousin that fits log-linear models.",
    "Your field, such as biology or ecology, expects the G score.",
    "You have large samples where it matches chi-square closely.",
  ],
  assumptions: [
    { text: "Each person is counted once, in one box. No repeat rows for the same person.", check: 'no-duplicates' },
    { text: "About 5 or more people are expected in every box. With fewer, use Fisher's exact test." },
    { text: "In small samples G gives smaller p-values than chi-square, so be wary of borderline results." },
  ],
  alternatives: [
    { id: "chi-square", pickWhen: "When you want the textbook test that most readers know." },
    { id: "fisher-exact", pickWhen: "When you have a 2 by 2 table with very small counts." },
  ],
  cues: { sql: "SELECT group_name, outcome, COUNT(*) AS people FROM responses GROUP BY group_name, outcome;" },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
yes = rng.binomial(100, [0.30, 0.45, 0.50])
table = np.array([yes, 100 - yes])
g, p, dof, expected = stats.chi2_contingency(table, correction=False, lambda_="log-likelihood")
print(f"G = {g:.2f} on {dof} df, p = {p:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do three habitats hold different shares of each of several bird species?',
      whatTheyDid: 'An ecologist counts birds by habitat and species into a table and runs the G-test of independence, as is common in biology.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.chi2_contingency (lambda_="log-likelihood")' },
  ],
  sandbox: {
    prep: ["Count each person once and drop duplicate rows.", "Build a table with groups down the side and categories across the top.", "Merge sparse categories until every box expects about 5 people."],
    kind: 'g-test', mode: 'real', headline: 'p',
    params: [
      { key: 'base', label: 'Share saying yes in the first group', min: 0, max: 1, step: 0.05, default: 0.3, meaning: "The share saying yes in the first group.", fromData: "Yes answers divided by all answers in the first group." },
      { key: 'gap', label: 'Extra share saying yes in each next group', min: 0, max: 0.3, step: 0.01, default: 0.1, meaning: "How much higher each next group's yes share is.", fromData: "The change in yes share from one group to the next in your table." },
      { key: 'n', label: 'People per group', min: 10, max: 300, step: 10, default: 60, meaning: "How many people each group has.", fromData: "Count the rows for each group label." },
      { key: 'groups', label: 'Number of groups', min: 2, max: 4, step: 1, default: 3, meaning: "How many groups you compare.", fromData: "Count the distinct labels in your group column." },
    ],
    labels: { p: 'p-value', stat: 'G', df: 'Degrees of freedom' },
    compute: (p, rng) => {
      const t = yesNoTable(rng, p), r = gTest(t);
      return { values: { p: r.p, stat: r.stat, df: r.df }, chart: tableChart(['Group', 'Yes', 'No'], t.map((row, j) => [`Group ${j + 1}`, ...row])) };
    },
  },
};
export default detail;
