import { anova } from '../../../lib/stats/parametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'anova',
  analogy: 'Three coaches train three teams. At the end the teams have different average scores. But even within one team the scores vary. ANOVA asks: is the difference between the team averages bigger than the variation you already see inside each team? If yes, the coach matters.',
  formula: {
    latex: '\\sym{f}{F} = \\dfrac{\\sym{msb}{MS_{between}}}{\\sym{msw}{MS_{within}}} = \\dfrac{\\sum_j n_j(\\bar{x}_j - \\bar{x})^2 / (k-1)}{\\sum_j \\sum_i (x_{ij} - \\bar{x}_j)^2 / (N-k)}',
    symbols: {
      f: 'The ratio of how far apart the group averages are to how much values vary inside groups',
      msb: 'How much the group averages differ from each other (per degree of freedom)',
      msw: 'How much values vary inside their own group (per degree of freedom)',
    },
    substituted: (o) => `F = ${tex(o.values.f)}\\ \\text{on}\\ (${tex(o.values.df1, 0)},\\ ${tex(o.values.df2, 0)})\\ \\text{df}`,
  },
  howToUse: {
    inputs: ['One column of numbers and one column saying which group each row belongs to', 'Three or more separate groups', 'Roughly bell-shaped data with similar spreads in each group'],
    steps: [
      'Plot every group side by side and check the shapes and spreads.',
      'Compute F and its p-value. This tests "do all the averages match?".',
      'If the p-value is small, run a follow-up such as Tukey\'s HSD to find which groups differ.',
    ],
  },
  keyMetrics: [
    { name: 'F', range: '0 upwards; near 1 means no difference', meaning: 'Between-group variation divided by within-group variation. Large values mean the groups really differ.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give an F this large. Below 0.05 is the usual bar.' },
    { name: 'Degrees of freedom', range: 'k − 1 and N − k', meaning: 'The number of groups and the number of values, shown beside F so others can check it.' },
  ],
  benefits: [
    'Compares many groups in one test, so you do not run lots of t-tests and collect false alarms.',
    'The base of experimental design, and every tool supports it.',
    'Extends to several factors at once (two-way ANOVA) when you are ready.',
  ],
  interpretingResults: {
    rules: pRules(
      'at least one group average differs from the others by more than luck usually explains',
      'no clear difference between the group averages: any gaps are within what luck often produces',
    ),
    answerTheQuestion: 'Yes, at least one group differs when the p-value is small. ANOVA does not say which group, so a follow-up test comes next.',
    nextAction: 'If the result is clear, run Tukey\'s HSD to see which pairs differ. If the groups are lopsided or have wild values, try Kruskal-Wallis.',
  },
  watchOutFor: [
    'A small p-value says "something differs", not which groups differ. Follow up with a pairwise test.',
    'Very different spreads between groups can fool the standard test. Check with Levene\'s test or use Welch\'s ANOVA.',
    'Ordered groups (low, medium, high dose) deserve a trend test; ANOVA ignores the order.',
    'Do not run ANOVA, then a pile of t-tests, without correcting for the number of tests.',
  ],
  fitsWhen: [
    "You compare three or more groups in one test instead of running many t-tests.",
    "Your data is roughly bell-shaped with similar spreads in each group.",
    "You plan to follow up with a pairwise test if the groups differ.",
  ],
  assumptions: [
    { text: "Each group is roughly bell-shaped.", check: 'roughly-normal' },
    { text: "Each group has at least about 5 values; 15 rows in total is a bare minimum.", check: 'min-rows-per-group' },
    { text: "The column holds real measurements, such as spend or minutes, where an average makes sense.", check: 'interval-scale' },
    { text: "The groups vary by a similar amount. Check with Levene's test or use Welch's ANOVA." },
    { text: "Each person or item appears in one group only." },
  ],
  alternatives: [
    { id: "kruskal-wallis", pickWhen: "When the data is lopsided, has wild values, or is only a ranked rating." },
    { id: "tukey-hsd", pickWhen: "When the overall test says the groups differ and you need to know which pairs." },
  ],
  cues: { tool: "Excel: Data > Data Analysis > Anova: Single Factor, with one column per group." },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
a = rng.normal(50, 8, 15)
b = rng.normal(54, 8, 15)
c = rng.normal(58, 8, 15)
res = stats.f_oneway(a, b, c)
print(f"F = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do three versions of an email subject line lead to different click rates per send?',
      whatTheyDid: 'A marketer sends each subject line to 20 batches, runs ANOVA on the click rate per batch, and follows up with Tukey\'s HSD to name the winner.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.f_oneway' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.anova.anova_lm' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.anova' },
  ],
  sandbox: {
    prep: ["Put the numbers in one column and the group label in another.", "Remove blank cells and rows missing a group label.", "Check each group has several rows and compare their spreads."],
    kind: 'anova', mode: 'real', headline: 'p',
    params: [
      { key: 'gap', label: 'Gap between neighbouring group averages', min: 0, max: 15, step: 0.5, default: 4, meaning: "The true step in average from one group to the next.", fromData: "Differences between neighbouring group averages, from a spreadsheet pivot of averages by group." },
      { key: 'sd', label: 'Spread inside each group', min: 1, max: 20, step: 0.5, default: 8, meaning: "How much values vary inside each group.", fromData: "The standard deviation of the column within one group." },
      { key: 'n', label: 'People per group', min: 3, max: 50, step: 1, default: 15, meaning: "How many rows each group has.", fromData: "Count the rows for each group label." },
      { key: 'k', label: 'Number of groups', min: 2, max: 6, step: 1, default: 3, meaning: "How many groups you compare.", fromData: "Count the distinct labels in your group column." },
    ],
    labels: { p: 'p-value', f: 'F', df1: 'Groups − 1', df2: 'Values − groups' },
    compute: (p, rng) => {
      const k = Math.round(p.k), z = pools(rng, 6);
      const groups = Array.from({ length: k }, (_, j) => take(z[j], p.n, 50 + p.gap * j, p.sd));
      const r = anova(groups);
      return { values: { p: r.p, f: r.f, df1: r.df1, df2: r.df2 }, chart: groupsChart(groups.map((g, j) => [`Group ${j + 1}`, g])) };
    },
  },
};
export default detail;
