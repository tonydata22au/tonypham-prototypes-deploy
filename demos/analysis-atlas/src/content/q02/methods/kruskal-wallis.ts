import { kruskalWallis } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'kruskal-wallis',
  analogy: 'Three classes sit the same exam. Instead of comparing average marks, you rank every student in the school and ask each class for its average place. If one class\'s students keep landing near the top, that class really does differ, however odd the marks themselves look.',
  formula: {
    latex: '\\sym{h}{H} = \\dfrac{12}{N(N+1)} \\sum_{j=1}^{k} \\dfrac{\\sym{r}{R_j}^{2}}{n_j} - 3(N+1)',
    symbols: {
      h: 'The test score: large when the groups\' average places are far apart',
      r: 'The total of the place numbers in group j, after ranking all values together',
    },
    substituted: (o) => `H = ${tex(o.values.h)}\\ \\text{on}\\ ${tex(o.values.df, 0)}\\ \\text{df}`,
  },
  howToUse: {
    inputs: ['One column of numbers and one column saying which group each row belongs to', 'Three or more separate groups', 'Any shape of data, including lopsided data and wild values'],
    steps: [
      'Rank all values from all groups together. Tied values share the average place.',
      'Add up the places in each group and compute H.',
      'If the p-value is small, run a follow-up such as Dunn\'s test to find which groups differ.',
    ],
  },
  keyMetrics: [
    { name: 'H', range: '0 upwards', meaning: 'How far apart the groups\' average places are. Large values mean the groups differ.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give an H this large. Below 0.05 is the usual bar.' },
    { name: 'Degrees of freedom', range: 'k − 1', meaning: 'The number of groups minus one. It sets which table the p-value is read from.' },
  ],
  benefits: [
    'Compares many groups at once without needing bell-shaped data.',
    'Wild values change only one place number, so they cannot swamp the result.',
    'Works on ordered ratings as well as measurements.',
  ],
  interpretingResults: {
    rules: pRules(
      'at least one group tends to score higher or lower than the others by more than luck usually explains',
      'no clear difference between the groups: the gaps are within what luck often produces',
    ),
    answerTheQuestion: 'Yes, at least one group differs when the p-value is small. The test does not say which group, so a follow-up comes next.',
    nextAction: 'If the result is clear, run Dunn\'s test (with a multiple-comparison correction) to see which pairs differ. If the groups look like bells, ANOVA is the more powerful choice.',
  },
  watchOutFor: [
    'It says "at least one group differs", not which one. Follow up with pairwise tests.',
    'It compares the whole shape of each group, not only the middle. Groups with different spreads can give a small p-value.',
    'With very small groups (under about 5 each) the usual p-value is only a rough guide.',
    'Use the Friedman test, not this one, when the same people appear in every group.',
  ],
  fitsWhen: [
    "You compare many groups at once and the data is not bell-shaped.",
    "Wild values should move one rank place only.",
    "Your scores are ordered ratings, not exact measurements.",
  ],
  assumptions: [
    { text: "Each group has at least about 5 values; with fewer the p-value is only a rough guide.", check: 'min-rows-per-group' },
    { text: "The groups hold different people. When the same people appear in every group, use the Friedman test." },
    { text: "The groups have a similar shape and spread. The test compares whole shapes, not only middles." },
  ],
  alternatives: [
    { id: "anova", pickWhen: "When each group is roughly bell-shaped with similar spread." },
    { id: "moods-median-test", pickWhen: "When you only want to compare the middle values and ignore everything else." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
a = rng.lognormal(3.0, 0.6, 15)
b = rng.lognormal(3.2, 0.6, 15)
c = rng.lognormal(3.5, 0.6, 15)
res = stats.kruskal(a, b, c)
print(f"H = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do customers in four regions wait different times for a delivery, when a few deliveries take weeks?',
      whatTheyDid: 'An operations analyst compares delivery times across regions with the Kruskal-Wallis test, then uses Dunn\'s test to name the slow regions.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.kruskal' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.kruskal' },
  ],
  sandbox: {
    prep: ["Put the values in one column and the group label in another.", "Delete blank cells and rows missing a group label.", "Count the rows in each group and merge groups with very few rows."],
    kind: 'kruskal', mode: 'real', headline: 'p',
    params: [
      { key: 'gap', label: 'Gap between neighbouring group middles', min: 0, max: 15, step: 0.5, default: 4, meaning: "How far each group's middle sits above the one before.", fromData: "Differences between neighbouring group medians, from a pivot of medians by group." },
      { key: 'sd', label: 'Spread inside each group', min: 1, max: 20, step: 0.5, default: 8, meaning: "How much values vary inside each group.", fromData: "The standard deviation of the column within one group." },
      { key: 'n', label: 'People per group', min: 3, max: 50, step: 1, default: 12, meaning: "How many people or items each group has.", fromData: "Count the rows for each group label." },
      { key: 'k', label: 'Number of groups', min: 2, max: 6, step: 1, default: 3, meaning: "How many groups you compare.", fromData: "Count the distinct labels in your group column." },
      { key: 'extremes', label: 'Wild values added to the first group', min: 0, max: 5, step: 1, default: 1, meaning: "How many wild values are added to the first group.", fromData: "Count rows far above the rest, for example beyond 1.5 times the IQR." },
    ],
    labels: { p: 'p-value', h: 'H', df: 'Groups − 1' },
    compute: (p, rng) => {
      const k = Math.round(p.k), z = pools(rng, 6);
      const groups = Array.from({ length: k }, (_, j) => take(z[j], p.n, 50 + p.gap * j, p.sd));
      for (let i = 0; i < Math.min(Math.round(p.extremes), groups[0].length); i++) groups[0][groups[0].length - 1 - i] = 50 + 8 * p.sd;
      const r = kruskalWallis(groups);
      return { values: { p: r.p, h: r.h, df: r.df }, chart: groupsChart(groups.map((g, j) => [`Group ${j + 1}`, g])) };
    },
  },
};
export default detail;
