import { levene } from '../../../lib/stats/parametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'levenes-test',
  analogy: 'Several factories make the same part. Before comparing their averages you want to know whether they are equally consistent. Levene\'s test measures how far each part sits from its factory\'s middle and asks whether those distances differ between factories.',
  formula: {
    latex: '\\sym{w}{W} = \\dfrac{(N-k)\\sum_j n_j(\\bar{z}_j - \\bar{z})^2}{(k-1)\\sum_j\\sum_i (z_{ij} - \\bar{z}_j)^2},\\quad \\sym{z}{z_{ij}} = |x_{ij} - \\tilde{x}_j|',
    symbols: {
      w: 'The test score: large means the groups differ in spread',
      z: 'How far one value sits from the middle (median) of its own group',
    },
    substituted: (o) => `W = ${tex(o.values.w)}\\ \\text{on}\\ (${tex(o.values.df1, 0)},\\ ${tex(o.values.df2, 0)})\\ \\text{df}`,
  },
  howToUse: {
    inputs: ['One column of numbers and one column of group labels', 'Two or more groups', 'No need for bell-shaped data'],
    steps: [
      'For each value, find how far it sits from the median of its own group.',
      'Run a one-way ANOVA on those distances. This is Levene\'s test.',
      'If the p-value is small, the groups differ in spread: use Welch\'s versions of the t-test or ANOVA.',
    ],
  },
  keyMetrics: [
    { name: 'W', range: '0 upwards', meaning: 'The Levene score. Large values mean some groups are more spread out than others.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a W this large. Below 0.05 is the usual bar.' },
    { name: 'Spread of each group', range: 'same units as your data', meaning: 'The standard deviation of each group, which shows how big the differences are.' },
  ],
  benefits: [
    'Holds up when the data is not bell-shaped, unlike the F-test for variances.',
    'Works with any number of groups in one test.',
    'A quick safety check before ANOVA or a t-test.',
  ],
  interpretingResults: {
    rules: pRules(
      'the groups differ in spread by more than luck usually explains: use methods that allow unequal spreads',
      'no clear difference in spread: the groups are about equally consistent',
    ),
    answerTheQuestion: 'Yes, the spreads differ when the p-value is small. No, if it is large, you have no evidence they differ, which is not proof they are equal.',
    nextAction: 'If spreads differ, compare averages with Welch\'s t-test or Welch\'s ANOVA. If not, the standard tests are fine.',
  },
  watchOutFor: [
    'A large p-value does not prove equal spreads, especially with small groups. Plot the groups too.',
    'Using it as a gate before every t-test makes your final answer depend on two tests. Many analysts use Welch\'s t-test by default.',
    'In very big samples it flags tiny, harmless differences in spread.',
  ],
  fitsWhen: [
    "Your data may not be bell-shaped, so the F-test for variances would be unsafe.",
    "You want a quick check of spread before ANOVA or a t-test.",
    "You have two or more groups in one test.",
  ],
  assumptions: [
    { text: "Each group has enough values, ideally 10 or more, because small groups hide spread differences.", check: 'min-rows-per-group' },
    { text: "Each person or item appears in one group only." },
    { text: "A large p-value does not prove the spreads are equal. Plot the groups too." },
  ],
  alternatives: [
    { id: "f-test", pickWhen: "When you compare exactly two groups and the data is close to bell-shaped." },
    { id: "welchs-t-test", pickWhen: "When you only want to compare two averages and skip the spread check." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
a = rng.normal(50, 8, 20)
b = rng.normal(50, 8, 20)
c = rng.normal(50, 16, 20)     # this group is twice as spread out
res = stats.levene(a, b, c, center="median")
print(f"W = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do three delivery depots have the same spread in delivery times?',
      whatTheyDid: 'An operations analyst runs Levene\'s test on delivery times by depot before comparing averages, and switches to Welch\'s ANOVA when one depot turns out to be much less steady.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.levene' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.homoscedasticity(method="levene")' },
  ],
  sandbox: {
    prep: ["Put the numbers in one column and the group label in another.", "Delete blank cells and rows missing a group label.", "Plot each group's dots to see the spread before you test."],
    kind: 'levene', mode: 'real', headline: 'p',
    params: [
      { key: 'sd', label: 'Spread in the first groups', min: 1, max: 20, step: 0.5, default: 8, meaning: "How much values vary inside the first groups.", fromData: "The standard deviation of the column within one group." },
      { key: 'ratio', label: 'How much more spread the last group is (×)', min: 1, max: 4, step: 0.1, default: 2, meaning: "How many times more spread out the last group is.", fromData: "The last group's standard deviation divided by the first group's." },
      { key: 'n', label: 'People per group', min: 3, max: 50, step: 1, default: 20, meaning: "How many rows each group has.", fromData: "Count the rows for each group label." },
      { key: 'k', label: 'Number of groups', min: 2, max: 6, step: 1, default: 3, meaning: "How many groups you compare.", fromData: "Count the distinct labels in your group column." },
    ],
    labels: { p: 'p-value', w: 'W' },
    compute: (p, rng) => {
      const k = Math.round(p.k), z = pools(rng, 6);
      const groups = Array.from({ length: k }, (_, j) => take(z[j], p.n, 50, j === k - 1 ? p.sd * p.ratio : p.sd));
      const r = levene(groups);
      return { values: { p: r.p, w: r.w, df1: r.df1, df2: r.df2 }, chart: groupsChart(groups.map((g, j) => [`Group ${j + 1}`, g])) };
    },
  },
};
export default detail;
