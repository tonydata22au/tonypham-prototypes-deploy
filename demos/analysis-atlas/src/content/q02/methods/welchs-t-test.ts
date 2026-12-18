import { twoSampleT } from '../../../lib/stats/parametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'welchs-t-test',
  analogy: 'You compare the delivery times of two couriers. One is steady, the other is all over the place. A fair judge gives each courier\'s own wobble its own weight instead of pretending they are alike. That is Welch\'s t-test.',
  formula: {
    latex: '\\sym{t}{t} = \\dfrac{\\sym{xa}{\\bar{x}_A} - \\sym{xb}{\\bar{x}_B}}{\\sqrt{\\dfrac{\\sym{sa}{s_A^2}}{\\sym{na}{n_A}} + \\dfrac{\\sym{sb}{s_B^2}}{\\sym{nb}{n_B}}}}',
    symbols: {
      t: 'How many standard errors apart the two averages are',
      xa: 'The average of group A',
      xb: 'The average of group B',
      sa: 'How spread out group A is (variance)',
      sb: 'How spread out group B is (variance)',
      na: 'How many values are in group A',
      nb: 'How many values are in group B',
    },
    substituted: (o) => `t = \\dfrac{${tex(o.values.diff)}}{${tex(o.values.se)}} = ${tex(o.values.t)}`,
  },
  howToUse: {
    inputs: ['One column of numbers split into two separate groups', 'No need for equal spreads or equal group sizes', 'At least 10 values per group is comfortable'],
    steps: [
      'Plot both groups side by side to see the shapes and the spreads.',
      'Compute t using each group\'s own spread, and the adjusted degrees of freedom.',
      'Report the gap between averages in real units, with the p-value.',
    ],
  },
  keyMetrics: [
    { name: 't', range: 'any number; beyond about ±2 is notable', meaning: 'The gap between averages in standard errors, each group weighted by its own spread.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a gap this big. Below 0.05 is the usual bar.' },
    { name: 'Degrees of freedom', range: 'between the smaller group size minus 1 and both groups combined minus 2', meaning: 'The effective sample size after allowing for unequal spreads. A lower figure makes the test more cautious.' },
  ],
  benefits: [
    'Stays honest when one group varies more than the other.',
    'Safe with unequal group sizes.',
    'Loses almost nothing against the pooled t-test when spreads are equal, so it is a safe default.',
  ],
  interpretingResults: {
    rules: pRules(
      'the two averages differ by more than luck usually explains, even after allowing each group its own spread',
      'no clear difference: the gap is within what luck often produces',
    ),
    answerTheQuestion: 'Yes, the groups differ when the p-value is small, and you did not have to assume equal spreads to say so.',
    nextAction: 'Report the gap with its range. If the groups are lopsided or have wild values, try the Mann-Whitney U test as a cross-check.',
  },
  watchOutFor: [
    'It still assumes roughly bell-shaped data. Heavy tails need more than a different t-test.',
    'The same person in both groups needs the paired t-test.',
    'With very small groups the p-value is rough. Plot the dots and be careful.',
  ],
  fitsWhen: [
    "The two groups may vary by different amounts.",
    "Your groups have different sizes.",
    "You want one safe default for comparing two averages.",
  ],
  assumptions: [
    { text: "Each group is roughly bell-shaped. Heavy tails need more than a different t-test.", check: 'roughly-normal' },
    { text: "Each group has at least about 10 values.", check: 'min-rows-per-group' },
    { text: "The column holds real measurements, such as trips or spend, where an average makes sense.", check: 'interval-scale' },
    { text: "No person or item sits in both groups. For the same people measured twice, use the paired t-test." },
  ],
  alternatives: [
    { id: "two-sample-t-test", pickWhen: "When you are sure both groups vary by the same amount and want a little more power." },
    { id: "mann-whitney-u-test", pickWhen: "When the data is lopsided or has wild values, or the scores are only ranked." },
  ],
  cues: { tool: "Excel or Sheets: =T.TEST(A2:A31, B2:B41, 2, 3) returns the p-value without assuming equal spread." },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
a = rng.normal(50, 8, 30)     # steady group
b = rng.normal(56, 16, 12)    # wobbly group, fewer values
res = stats.ttest_ind(a, b, equal_var=False)
print(f"t = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Uber', year: 2018,
      question: 'Is a difference in a continuous metric such as completed trips between A/B groups real or just noise?',
      whatTheyDid: 'Uber\'s experimentation platform uses Welch\'s t-test as its default test for continuous metrics, and compares the p-value to the 0.05 false positive rate to decide whether a result is reported as significant.',
      sourceTitle: 'Under the Hood of Uber\'s Experimentation Platform (Uber Blog)',
      sourceUrl: 'https://www.uber.com/en-US/blog/xp/',
    },
    {
      kind: 'typical',
      question: 'Is the new checkout faster than the old one when one version has far more variable load times?',
      whatTheyDid: 'An analyst compares page-load times for 400 old-version and 90 new-version visits. The new version is much more variable, so they use Welch\'s t-test and report the gap in milliseconds.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.ttest_ind(equal_var=False)' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.weightstats.ttest_ind(usevar="unequal")' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.ttest(correction=True)' },
  ],
  sandbox: {
    prep: ["Put the numbers in one column and the group label in another.", "Delete blank cells and rows missing a group label.", "Compare the spread of the two groups so you know why Welch's version matters."],
    kind: 't-test', mode: 'real', headline: 'p',
    params: [
      { key: 'diff', label: 'True gap between the groups', min: -20, max: 20, step: 0.5, default: 6, meaning: "How far apart the two groups' true averages are.", fromData: "Group A's average minus group B's average in your own file." },
      { key: 'sdA', label: 'Spread in group A', min: 1, max: 30, step: 0.5, default: 8, meaning: "How much values vary inside group A.", fromData: "The standard deviation of the column for group A's rows." },
      { key: 'sdB', label: 'Spread in group B', min: 1, max: 30, step: 0.5, default: 16, meaning: "How much values vary inside group B.", fromData: "The standard deviation of the column for group B's rows." },
      { key: 'nA', label: 'Group A size', min: 3, max: 100, step: 1, default: 30, meaning: "How many rows sit in group A.", fromData: "Count the rows with group A's label." },
      { key: 'nB', label: 'Group B size', min: 3, max: 100, step: 1, default: 12, meaning: "How many rows sit in group B.", fromData: "Count the rows with group B's label." },
    ],
    labels: { p: 'p-value', t: 't', diff: 'Gap between averages', se: 'Standard error', pooledP: 'p-value if you pooled the spreads' },
    compute: (p, rng) => {
      const z = pools(rng, 2), a = take(z[0], p.nA, 50, p.sdA), b = take(z[1], p.nB, 50 + p.diff, p.sdB);
      const r = twoSampleT(a, b, false);
      return { values: { p: r.p, t: r.t, diff: r.diff, se: r.se, df: r.df, pooledP: twoSampleT(a, b, true).p }, chart: groupsChart([['Group A', a], ['Group B', b]]) };
    },
  },
};
export default detail;
