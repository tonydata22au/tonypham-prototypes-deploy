import { mannWhitney } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'mann-whitney-u-test',
  analogy: 'Line up everyone from both groups by score, lowest to highest, and hand out place numbers. If group A keeps landing near the front and group B near the back, the groups differ. The test only looks at the places, so one wild score cannot drag the answer around.',
  formula: {
    latex: '\\sym{u}{U_A} = \\sym{r}{R_A} - \\dfrac{n_A(n_A+1)}{2}',
    symbols: {
      u: 'How often a value from group A beats a value from group B (a tie counts as half)',
      r: 'The total of the place numbers group A gets when both groups are ranked together',
    },
    substituted: (o) => `U_A = ${tex(o.values.u, 1)},\\ \\ z = ${tex(o.values.z)}`,
  },
  howToUse: {
    inputs: ['One column of numbers and one column saying which of two groups each row belongs to', 'Two separate groups, with different people or items in each', 'Any shape of data, including lopsided data and wild values'],
    steps: [
      'Put all values from both groups in one list and give each a place number. Tied values share the average place.',
      'Add up the place numbers for one group and turn that total into U.',
      'Read the p-value. If it is small, one group tends to score higher than the other.',
    ],
  },
  keyMetrics: [
    { name: 'U', range: '0 to n₁ × n₂', meaning: 'How often a value from the first group beats a value from the second. Half of n₁ × n₂ means no tendency either way.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a U this far from the middle. Below 0.05 is the usual bar.' },
    { name: 'z', range: 'about −3 to 3', meaning: 'U expressed in standard steps from the middle. This is what the p-value is read from in larger samples.' },
  ],
  benefits: [
    'Needs no bell-shaped data, so it suits lopsided numbers such as time on page or spend per customer.',
    'Wild values change only one place number, not the whole result.',
    'Also works when your scores are only an order, such as satisfaction from 1 to 5.',
  ],
  interpretingResults: {
    rules: pRules(
      'the two groups differ by more than luck usually explains: values in one group tend to be higher',
      'no clear difference: values in one group are not reliably higher than in the other',
    ),
    answerTheQuestion: 'Yes, one group tends to score higher when the p-value is small. The test says "tends to be higher", not "has a higher average".',
    nextAction: 'Report how big the tendency is, for example the median of each group. If the groups look like bells with no wild values, a t-test answers the same question about averages.',
  },
  watchOutFor: [
    'It compares the whole shape of the groups, not their averages. Groups with equal averages but different spreads can give a small p-value.',
    'Many tied values (such as ratings from 1 to 5) weaken the test; check the result is stable.',
    'With very few values per group (under about 8) the usual p-value is only a rough guide; use the exact version.',
    'Using it on paired data (before and after on the same people) throws away the pairing. Use the Wilcoxon signed-rank test instead.',
  ],
  fitsWhen: [
    "Your numbers are lopsided, such as time on page or spend per customer.",
    "Wild values should move the result by one place only.",
    "Your scores are only an order, such as satisfaction from 1 to 5.",
  ],
  assumptions: [
    { text: "Each group has at least about 8 values; with fewer, use the exact version.", check: 'min-rows-per-group' },
    { text: "The groups hold different people or items. For the same people measured twice, use the Wilcoxon signed-rank test." },
    { text: "Both groups have a similar shape and spread. The test compares whole shapes, not only averages." },
    { text: "Not too many tied values, such as ratings from 1 to 5. Check the result is stable." },
  ],
  alternatives: [
    { id: "welchs-t-test", pickWhen: "When both groups are roughly bell-shaped and you want to compare averages." },
    { id: "moods-median-test", pickWhen: "When you only want to compare the middle values and ignore everything else." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
a = rng.lognormal(3.0, 0.6, 20)  # lopsided data, such as seconds on a page
b = rng.lognormal(3.3, 0.6, 20)
res = stats.mannwhitneyu(a, b, alternative="two-sided")
print(f"U = {res.statistic:.1f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Uber', year: 2018,
      question: 'Which test should an experimentation platform use when a metric is heavily skewed?',
      whatTheyDid: 'Uber\'s experimentation platform runs the Mann-Whitney U test, a nonparametric rank-sum test, for severely skewed data because it needs weaker assumptions than the t-test and performs better with skewed data.',
      sourceTitle: 'Under the Hood of Uber\'s Experimentation Platform (Uber Blog)',
      sourceUrl: 'https://www.uber.com/en-US/blog/xp/',
    },
    {
      kind: 'typical',
      question: 'Did the new checkout page change how much people spend per order, when a few big orders skew the numbers?',
      whatTheyDid: 'An analyst compares order values from the old and new page with the Mann-Whitney U test, because a handful of very large orders would distort an average-based test.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.mannwhitneyu' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.mwu' },
  ],
  sandbox: {
    prep: ["Put the values in one column and the group label in another.", "Delete blank cells and rows missing a group label.", "Count ties in your data. Many repeated scores weaken the test."],
    kind: 'mann-whitney', mode: 'real', headline: 'p',
    params: [
      { key: 'gap', label: 'Shift of group B above group A', min: 0, max: 20, step: 0.5, default: 6, meaning: "How far group B's values are shifted above group A's.", fromData: "Group B's median minus group A's median in your file." },
      { key: 'sd', label: 'Spread inside each group', min: 1, max: 20, step: 0.5, default: 8, meaning: "How much values vary inside each group.", fromData: "The standard deviation of the column within one group." },
      { key: 'n', label: 'People per group', min: 3, max: 50, step: 1, default: 15, meaning: "How many people or items each group has.", fromData: "Count the rows for each group label." },
      { key: 'extremes', label: 'Wild values added to group B', min: 0, max: 5, step: 1, default: 1, meaning: "How many wild values are added to group B.", fromData: "Count rows far above the rest, for example beyond 1.5 times the IQR." },
    ],
    labels: { p: 'p-value', u: 'U for group A', z: 'z' },
    compute: (p, rng) => {
      const z = pools(rng, 2), a = take(z[0], p.n, 50, p.sd), b = take(z[1], p.n, 50 + p.gap, p.sd);
      for (let i = 0; i < Math.min(Math.round(p.extremes), b.length); i++) b[b.length - 1 - i] = 50 + p.gap + 8 * p.sd; // wild highs
      const r = mannWhitney(a, b);
      return { values: { p: r.p, u: r.u, z: r.z }, chart: groupsChart([['Group A', a], ['Group B', b]]) };
    },
  },
};
export default detail;
