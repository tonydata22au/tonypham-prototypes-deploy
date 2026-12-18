import type { MethodDetail } from '../../types';
import { groupsChart, pools, take, tex } from '../sim';

/** 95% points of the studentized range for k groups with plenty of data (df ≈ ∞), from scipy.stats.studentized_range. */
const Q95: Record<number, number> = { 2: 2.772, 3: 3.314, 4: 3.633, 5: 3.858, 6: 4.03 };

const detail: MethodDetail = {
  id: 'tukey-hsd',
  analogy: 'Four sales teams have different average results, and an overall test says "they are not all the same." Now you want to know which teams differ. If you compare every pair with an ordinary test, the many comparisons will turn up some false winners. Tukey\'s test sets one shared bar for the whole set of pairs: a gap must be bigger than the bar to count. It is like a fair referee for the whole round-robin, not for each match alone.',
  formula: {
    latex: '\\sym{hsd}{HSD} = \\sym{q}{q_{\\alpha,\\,k,\\,\\nu}}\\ \\sqrt{\\dfrac{\\sym{mse}{MSE}}{\\sym{n}{n}}}',
    symbols: {
      hsd: 'The honest significant difference: the smallest gap between two group averages that counts as real',
      q: 'A number from the studentized-range table. It grows with the number of groups, to pay for the extra comparisons',
      mse: 'The average spread inside the groups (the within-group variance)',
      n: 'How many people are in each group',
    },
    substituted: (o) => `HSD = ${tex(o.values.crit)},\\ \\ \\text{pairs flagged} = ${tex(o.values.flagged, 0)} \\text{ of } ${tex(o.values.pairs, 0)}`,
  },
  howToUse: {
    inputs: ['A number for each person, and which group they are in', 'Three or more groups, ideally with about the same number of people', 'Spreads inside the groups that are roughly alike'],
    steps: [
      'Run the overall test (ANOVA) first, to see whether the groups differ at all.',
      'Compute the honest significant difference from the within-group spread, the group size and the number of groups.',
      'Compare every pair of group averages with it. A pair whose gap is bigger than the HSD differs.',
    ],
  },
  keyMetrics: [
    { name: 'Honest significant difference', range: 'in your own units', meaning: 'The size a gap between two averages must beat to count as real. Smaller means a more sensitive test.' },
    { name: 'Adjusted p-value for each pair', range: '0 to 1', meaning: 'Below 0.05 means that pair differs, with the false-alarm rate held for the whole set of pairs.' },
    { name: 'Confidence range for each gap', range: 'in your own units', meaning: 'A range for each pair that excludes zero when the pair differs.' },
  ],
  benefits: [
    'Compares every pair of groups while keeping the false-alarm rate for the whole set at about 5%.',
    'More sensitive than Bonferroni for comparing group averages, because it uses the structure of the data.',
    'Gives a range for every gap, not just a yes or no.',
  ],
  interpretingResults: {
    rules: [
      { when: 'at least one pair differs by more than the HSD', metric: 'flagged', op: 'gte', value: 1, means: 'at least one pair of groups differs by more than luck usually explains, even after counting every pair' },
      { when: 'no pair beats the HSD', metric: 'flagged', op: 'lt', value: 1, means: 'no pair stands out once all the comparisons are counted' },
    ],
    answerTheQuestion: 'Yes, the flagged pairs pass the test, so a chance gap is unlikely, though not impossible. The ones that are not flagged may still differ, but this test cannot tell them apart from luck.',
    nextAction: 'Report the flagged pairs with their gaps and ranges. If the groups have very different spreads or sizes, use Games-Howell or a similar variant.',
  },
  watchOutFor: [
    'It assumes equal spreads inside the groups. With very unequal spreads, the answers can be wrong.',
    'It works best with equal group sizes. With unequal sizes it becomes a little conservative.',
    'Not being flagged does not mean two groups are equal, only that the data cannot separate them.',
    'It compares averages only. For skewed data, use a rank-based test followed by a pairwise rank method.',
  ],
  fitsWhen: [
    "An overall test says the groups differ and you need to know which pairs.",
    "You want a range for every gap, not just a yes or no.",
    "You compare every pair of group averages.",
  ],
  assumptions: [
    { text: "Each group is roughly bell-shaped.", check: 'roughly-normal' },
    { text: "Each group has at least about 10 values, ideally the same number in every group.", check: 'min-rows-per-group' },
    { text: "The column holds real measurements, such as spend or minutes, where an average makes sense.", check: 'interval-scale' },
    { text: "The groups vary by a similar amount. Very unequal spreads can give wrong answers." },
  ],
  alternatives: [
    { id: "bonferroni", pickWhen: "When you chose a few comparisons in advance rather than all pairs." },
    { id: "benjamini-hochberg", pickWhen: "When you screen many comparisons and can accept a few false leads." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
a = rng.normal(50, 8, 30)
b = rng.normal(53, 8, 30)
c = rng.normal(60, 8, 30)
res = stats.tukey_hsd(a, b, c)
print("adjusted p-values:")
print(np.round(res.pvalue, 4))
for i, j in [(0, 1), (0, 2), (1, 2)]:
    print(f"group {i + 1} vs {j + 1}: gap = {res.statistic[i, j]:.2f}, p = {res.pvalue[i, j]:.4f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A bank compared the average loan-approval time across five regional offices. The overall test said the offices differ. Which ones?',
      whatTheyDid: 'They ran Tukey\'s test across all ten pairs of offices. Two offices were flagged as slower than the rest, and the other pairs were left alone.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.multicomp.pairwise_tukeyhsd' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.tukey_hsd' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.pairwise_tukey' },
  ],
  sandbox: {
    prep: ["Put the numbers in one column and the group label in another.", "Run the overall test first and continue only if it says the groups differ.", "Check group sizes and spreads before you compare pairs."],
    kind: 'tukey-hsd', mode: 'illustrative', headline: 'flagged',
    params: [
      { key: 'groups', label: 'Number of groups', min: 3, max: 6, step: 1, default: 4, meaning: "How many groups you compare.", fromData: "Count the distinct labels in your group column." },
      { key: 'gap', label: 'Gap between neighbouring group averages', min: 0, max: 10, step: 1, default: 4, meaning: "The true step in average from one group to the next.", fromData: "Differences between neighbouring group averages, from a pivot of averages by group." },
      { key: 'sd', label: 'Spread inside each group', min: 4, max: 15, step: 1, default: 8, meaning: "How much values vary inside each group.", fromData: "The standard deviation of the column within one group." },
      { key: 'n', label: 'People per group', min: 10, max: 100, step: 10, default: 30, meaning: "How many people or items each group has.", fromData: "Count the rows for each group label." },
    ],
    labels: { flagged: 'Pairs flagged as different', pairs: 'Pairs compared', crit: 'Smallest gap that counts' },
    compute: (p, rng) => {
      const z = pools(rng, 6), k = Math.round(p.groups), data = Array.from({ length: k }, (_, j) => take(z[j], p.n, 50 + j * p.gap, p.sd));
      const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
      const mse = data.reduce((s, g) => s + g.reduce((t, v) => t + (v - mean(g)) ** 2, 0), 0) / (data.reduce((s, g) => s + g.length, 0) - k);
      const crit = Q95[k] * Math.sqrt(mse / Math.round(p.n)), m = data.map(mean);
      let flagged = 0;
      for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) if (Math.abs(m[i] - m[j]) > crit) flagged++;
      return { values: { flagged, pairs: (k * (k - 1)) / 2, crit }, chart: groupsChart(data.map((g, j) => [`Group ${j + 1}`, g])) };
    },
  },
};
export default detail;
