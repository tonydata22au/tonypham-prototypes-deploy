import { twoSampleT } from '../../../lib/stats/parametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'two-sample-t-test',
  analogy: 'Two classes sit the same exam. Class A averages 72 and class B averages 68. Is B really weaker, or did the luck of the draw give you a few weak students? The two-sample t-test compares the gap between the averages with how much each class naturally varies.',
  formula: {
    latex: '\\sym{t}{t} = \\dfrac{\\sym{xa}{\\bar{x}_A} - \\sym{xb}{\\bar{x}_B}}{\\sym{sp}{s_p}\\sqrt{\\dfrac{1}{\\sym{na}{n_A}} + \\dfrac{1}{\\sym{nb}{n_B}}}}',
    symbols: {
      t: 'How many standard errors apart the two averages are',
      xa: 'The average of group A',
      xb: 'The average of group B',
      sp: 'The spread of the two groups blended into one figure',
      na: 'How many values are in group A',
      nb: 'How many values are in group B',
    },
    substituted: (o) => `t = \\dfrac{${tex(o.values.diff)}}{${tex(o.values.se)}} = ${tex(o.values.t)}`,
  },
  howToUse: {
    inputs: ['One column of numbers split into two separate groups of different people or items', 'Groups that vary by a similar amount (otherwise use Welch\'s t-test)', 'At least 10 values per group is comfortable'],
    steps: [
      'Plot both groups side by side. Check the shapes are roughly even and the spreads look alike.',
      'Compute t and the p-value from the two averages, the blended spread and the group sizes.',
      'Quote the gap between the averages in real units, with its range.',
    ],
  },
  keyMetrics: [
    { name: 't', range: 'any number; beyond about ±2 is notable', meaning: 'The gap between averages, measured in standard errors.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a gap this big. Below 0.05 is the usual bar.' },
    { name: 'Gap between averages', range: 'same units as your data', meaning: 'How much higher or lower group A is than group B. The size that matters for decisions.' },
  ],
  benefits: [
    'The classic way to compare two groups, understood by every reviewer.',
    'More powerful than Welch when the spreads really are equal.',
    'Works well with small groups when the data is roughly bell-shaped.',
  ],
  interpretingResults: {
    rules: pRules(
      'the two averages differ by more than luck usually explains',
      'no clear difference: the gap is within what luck often produces',
    ),
    answerTheQuestion: 'Yes, the groups differ when the p-value is small. How big the gap is decides whether it matters.',
    nextAction: 'If the spreads look different, switch to Welch\'s t-test. If the data is lopsided or has wild values, try the Mann-Whitney U test.',
  },
  watchOutFor: [
    'It assumes both groups vary by a similar amount. If one group is clearly more spread out, use Welch\'s t-test.',
    'A person counted in both groups breaks the test. Use the paired t-test for the same people measured twice.',
    'Wild values can swing an average. Look at the dots before you trust the number.',
    'With huge groups a trivial gap becomes "significant". Check the gap is large enough to matter.',
  ],
  fitsWhen: [
    "You compare the averages of two separate groups of different people or items.",
    "Both groups vary by about the same amount.",
    "Your groups are small and roughly bell-shaped.",
  ],
  assumptions: [
    { text: "Each group is roughly bell-shaped.", check: 'roughly-normal' },
    { text: "Neither group has wild values that could swing its average.", check: 'no-extreme-outliers' },
    { text: "Each group has at least about 10 values.", check: 'min-rows-per-group' },
    { text: "The column holds real measurements, such as spend or minutes, where an average makes sense.", check: 'interval-scale' },
    { text: "Both groups vary by a similar amount. If one is clearly more spread out, use Welch's t-test." },
    { text: "No person or item sits in both groups." },
  ],
  alternatives: [
    { id: "welchs-t-test", pickWhen: "When one group varies clearly more than the other, or the group sizes differ a lot." },
    { id: "mann-whitney-u-test", pickWhen: "When the data is lopsided or has wild values, or the scores are only ranked." },
  ],
  cues: { tool: "Excel or Sheets: =T.TEST(A2:A31, B2:B31, 2, 2) returns the p-value for two groups with similar spread." },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
a = rng.normal(72, 8, 25)
b = rng.normal(68, 8, 25)
res = stats.ttest_ind(a, b, equal_var=True)
print(f"t = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Guinness', year: 1907,
      question: 'Which barley variety gives the best yield, when each trial can only be run a few times?',
      whatTheyDid: 'William Gosset, Head Experimental Brewer at Guinness, developed small-sample methods, including stratified and repeated balanced experiments on barley, to prove which varieties yielded best. His t-test is the base of the comparison between two groups.',
      sourceTitle: 'William Sealy Gosset (Wikipedia)',
      sourceUrl: 'https://en.wikipedia.org/wiki/William_Sealy_Gosset',
    },
    {
      kind: 'typical',
      question: 'Do customers shown the new page spend more than customers shown the old one?',
      whatTheyDid: 'An analyst takes the order value of 200 visitors per page, runs a two-sample t-test, and reports the gap in dollars with its range.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.ttest_ind' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.weightstats.ttest_ind' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.ttest' },
  ],
  sandbox: {
    prep: ["Put the numbers in one column and the group label in another.", "Delete blank cells and rows where the group label is missing.", "Look at each group's dots for wild values before you trust the averages."],
    kind: 't-test', mode: 'real', headline: 'p',
    params: [
      { key: 'diff', label: 'True gap between the groups', min: -15, max: 15, step: 0.5, default: 5, meaning: "How far apart the two groups' true averages are.", fromData: "Group A's average minus group B's average, using your own file." },
      { key: 'sd', label: 'Spread within each group', min: 1, max: 20, step: 0.5, default: 8, meaning: "How much people or items vary inside each group.", fromData: "The standard deviation of the column within one group." },
      { key: 'nA', label: 'Group A size', min: 3, max: 100, step: 1, default: 25, meaning: "How many rows sit in group A.", fromData: "Count the rows with group A's label." },
      { key: 'nB', label: 'Group B size', min: 3, max: 100, step: 1, default: 25, meaning: "How many rows sit in group B.", fromData: "Count the rows with group B's label." },
    ],
    labels: { p: 'p-value', t: 't', diff: 'Gap between averages', se: 'Standard error' },
    compute: (p, rng) => {
      const z = pools(rng, 2), a = take(z[0], p.nA, 50 + p.diff, p.sd), b = take(z[1], p.nB, 50, p.sd), r = twoSampleT(a, b, true);
      return { values: { p: r.p, t: r.t, diff: r.diff, se: r.se, df: r.df }, chart: groupsChart([['Group A', a], ['Group B', b]]) };
    },
  },
};
export default detail;
