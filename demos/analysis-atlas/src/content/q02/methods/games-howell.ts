import type { MethodDetail } from '../../types';
import { groupsChart, pools, take, tex } from '../sim';

/** 95% points of the studentized range for k = 3, 4, 5 groups at df = 5, 8, 12, 20, 40, 120, 1000 (scipy.stats.studentized_range.ppf). */
const DF = [5, 8, 12, 20, 40, 120, 1000];
const Q95: Record<number, number[]> = {
  3: [4.602, 4.041, 3.773, 3.578, 3.442, 3.356, 3.319],
  4: [5.218, 4.529, 4.199, 3.958, 3.791, 3.685, 3.639],
  5: [5.673, 4.886, 4.508, 4.232, 4.039, 3.917, 3.865],
};
/** Critical q for k groups at `df`, interpolated in 1/df between table rows. Illustrative: a lookup, not the exact distribution. */
const qCrit = (k: number, df: number) => {
  const d = Math.min(1000, Math.max(5, df)), i = Math.max(0, DF.findIndex((x) => x >= d) - 1), a = 1 / DF[i], b = 1 / DF[i + 1];
  return Q95[k][i] + ((1 / d - a) / (b - a)) * (Q95[k][i + 1] - Q95[k][i]);
};

const detail: MethodDetail = {
  id: 'games-howell',
  analogy: 'You grade pairs of school classes on the same exam. One class is small and its marks are all over the place. Another is large and its marks are tightly bunched. A grader who assumes every class is equally spread out will be unfair to one of them. Games-Howell judges each pair with that pair\'s own spreads and sizes, so a wild small class cannot trick a calm large one.',
  formula: {
    latex: '\\sym{q}{q} = \\dfrac{\\sym{gap}{|\\bar{y}_i - \\bar{y}_j|}}{\\sqrt{\\dfrac{1}{2}\\left(\\dfrac{\\sym{si}{s_i^2}}{\\sym{ni}{n_i}} + \\dfrac{\\sym{sj}{s_j^2}}{\\sym{nj}{n_j}}\\right)}}',
    symbols: {
      q: 'The pair\'s score. It is compared with a studentized-range value that grows with the number of groups, to pay for the extra pairs',
      gap: 'The size of the gap between the averages of group i and group j, ignoring the sign',
      si: 'The variance (spread squared) inside group i',
      sj: 'The variance (spread squared) inside group j',
      ni: 'How many people are in group i',
      nj: 'How many people are in group j',
    },
    substituted: (o) => `\\text{pairs flagged} = ${tex(o.values.flagged, 0)} \\text{ of } ${tex(o.values.pairs, 0)}`,
  },
  howToUse: {
    inputs: ['A number for each person, and which group they are in', 'Three or more groups, which may differ in size and in spread', 'At least a handful of values in every group'],
    steps: [
      'Compute the average, the spread and the count for each group.',
      'For every pair, divide the gap between the averages by that pair\'s own standard error. Use the pair\'s own spreads, not a pooled one.',
      'Compare each score with the studentized-range bar for the number of groups and for that pair\'s degrees of freedom. A score above the bar means the pair differs.',
    ],
  },
  keyMetrics: [
    { name: 'Gap between two averages', range: 'in your own units, can be negative', meaning: 'Average of one group minus the other. The sign says which group is higher.' },
    { name: 'Adjusted p-value for each pair', range: '0 to 1', meaning: 'Below your chosen level (often 0.05) means that pair differs, with false alarms held down across the whole set of pairs.' },
    { name: 'Confidence range for each gap', range: 'in your own units', meaning: 'A range that excludes zero when the pair differs. It is wider for small or very spread-out groups.' },
  ],
  benefits: [
    'Stays honest when the groups have different spreads or different sizes, where Tukey\'s test can be wrong.',
    'Compares every pair while keeping the false-alarm rate for the whole set close to 5%.',
    'Needs no equal-spread check before you start.',
  ],
  interpretingResults: {
    rules: [
      { when: 'at least one pair beats the bar', metric: 'flagged', op: 'gte', value: 1, means: 'at least one pair of groups differs by more than luck usually explains, even after counting every pair' },
      { when: 'no pair beats the bar', metric: 'flagged', op: 'lt', value: 1, means: 'no pair stands out once all the comparisons are counted' },
    ],
    answerTheQuestion: 'Yes, the flagged pairs differ. The pairs that are not flagged may still differ, but this test cannot tell them apart from luck.',
    nextAction: 'Report the flagged pairs with their gaps and ranges. If the groups are skewed or have extreme values, follow a Kruskal-Wallis test with a rank-based pairwise method instead.',
  },
  watchOutFor: [
    'Groups with only a few values give shaky spreads. With fewer than about 6 per group the test can mislead.',
    'It can run a little loose when groups are small and very unequal, so treat a result near the 5% line with care.',
    'Not being flagged does not mean two groups are equal, only that the data cannot separate them.',
    'It compares averages only. For skewed data, a rank-based follow-up is safer.',
  ],
  fitsWhen: [
    'An overall test says the groups differ and you need to know which pairs.',
    'The groups have clearly different spreads or sizes, so Tukey\'s test does not fit.',
    'You follow up a Welch ANOVA, which also allows different spreads.',
  ],
  assumptions: [
    { text: 'Each group is roughly bell-shaped.', check: 'roughly-normal' },
    { text: 'Each group has at least about 6 values.', check: 'min-rows-per-group' },
    { text: 'The column holds real measurements, such as spend or minutes, where an average makes sense.', check: 'interval-scale' },
    { text: 'The people in the groups are separate, not the same person measured more than once.' },
  ],
  alternatives: [
    { id: 'tukey-hsd', pickWhen: 'When the groups have similar spreads and similar sizes, where Tukey\'s test is a little more sensitive.' },
    { id: 'kruskal-wallis', pickWhen: 'When the data is skewed or has extreme values, so averages mislead.' },
  ],
  python: {
    snippet: `import numpy as np
from itertools import combinations
from scipy import stats

rng = np.random.default_rng(42)
groups = [rng.normal(50, 4, 40), rng.normal(54, 8, 30), rng.normal(60, 16, 12)]
k = len(groups)
for i, j in combinations(range(k), 2):
    a, b = groups[i], groups[j]
    va, vb = a.var(ddof=1) / len(a), b.var(ddof=1) / len(b)
    q = abs(a.mean() - b.mean()) / np.sqrt((va + vb) / 2)
    df = (va + vb) ** 2 / (va ** 2 / (len(a) - 1) + vb ** 2 / (len(b) - 1))
    p = stats.studentized_range.sf(q, k, df)
    print(f"group {i + 1} vs {j + 1}: gap = {a.mean() - b.mean():.2f}, p = {p:.4f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A survey team compared satisfaction scores across four customer segments. One small segment had far more varied answers than the rest. Which segments differ?',
      whatTheyDid: 'They ran Games-Howell on all six pairs, because the segments had different sizes and spreads. Two pairs were flagged, and the wide, small segment was not wrongly singled out.',
    },
    {
      kind: 'typical',
      question: 'A product team tested three onboarding flows with very different numbers of users. Time to first task varied much more in the smallest flow. Which flows differ?',
      whatTheyDid: 'They used Games-Howell after a Welch ANOVA. Each pair was judged with its own spreads and sizes, so the noisy small flow did not distort the others.',
    },
  ],
  repos: [
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.pairwise_gameshowell', note: 'The snippet above writes the same formula by hand with numpy and scipy, so it does not need pingouin.' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.studentized_range' },
  ],
  sandbox: {
    prep: ['Put the numbers in one column and the group label in another.', 'Count the rows and measure the spread for each group.', 'Run an overall test that allows different spreads (Welch ANOVA) before the pairs.'],
    kind: 'games-howell', mode: 'illustrative', headline: 'flagged',
    params: [
      { key: 'groups', label: 'Number of groups', min: 3, max: 5, step: 1, default: 4, meaning: 'How many groups you compare.', fromData: 'Count the distinct labels in your group column.' },
      { key: 'gap', label: 'Gap between neighbouring group averages', min: 0, max: 15, step: 1, default: 5, meaning: 'The true step in average from one group to the next.', fromData: 'Differences between neighbouring group averages, from a pivot of averages by group.' },
      { key: 'sd', label: 'Spread inside the steadiest group', min: 2, max: 10, step: 1, default: 5, meaning: 'How much values vary inside the group with the least spread.', fromData: 'The smallest standard deviation of the column within a single group.' },
      { key: 'ratio', label: 'How many times wider the last group spreads', min: 1, max: 4, step: 0.5, default: 3, meaning: 'The last group varies this many times more than the steadiest one. Groups in between rise evenly.', fromData: 'Divide the largest within-group standard deviation by the smallest.' },
      { key: 'n', label: 'People in the smallest group', min: 6, max: 40, step: 2, default: 12, meaning: 'The last group, which is also the most spread out, has this many people. The other groups have twice as many.', fromData: 'Count the rows for the group with the fewest rows.' },
    ],
    labels: { flagged: 'Pairs flagged as different', pairs: 'Pairs compared' },
    compute: (p, rng) => {
      const z = pools(rng, 5), k = Math.round(p.groups), n = Math.round(p.n);
      const data = Array.from({ length: k }, (_, j) => take(z[j], j === k - 1 ? n : 2 * n, 50 + j * p.gap, p.sd * (1 + ((p.ratio - 1) * j) / (k - 1))));
      const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
      const varOf = (v: number[]) => v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / (v.length - 1);
      let flagged = 0;
      for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
        const va = varOf(data[i]) / data[i].length, vb = varOf(data[j]) / data[j].length;
        const q = Math.abs(mean(data[i]) - mean(data[j])) / Math.sqrt((va + vb) / 2);
        const df = (va + vb) ** 2 / (va ** 2 / (data[i].length - 1) + vb ** 2 / (data[j].length - 1));
        if (q > qCrit(k, df)) flagged++;
      }
      return { values: { flagged, pairs: (k * (k - 1)) / 2 }, chart: groupsChart(data.map((g, j) => [`Group ${j + 1}`, g])) };
    },
  },
};
export default detail;
