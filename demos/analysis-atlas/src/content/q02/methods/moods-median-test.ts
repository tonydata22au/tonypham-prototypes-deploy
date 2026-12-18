import { moodsMedian } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'moods-median-test',
  analogy: 'Find the middle score of everyone combined. Then ask each group a single question: how many of you scored above that line, and how many at or below? If one group has most of its people above the line and another has most below, the groups\' middles differ.',
  formula: {
    latex: '\\sym{chi}{\\chi^2} = \\sum \\dfrac{(\\sym{o}{O} - \\sym{e}{E})^2}{E}\\quad\\text{over counts above and below the grand median}',
    symbols: {
      chi: 'The test score: large when the groups split above and below the middle very differently',
      o: 'How many people in a group scored above (or at or below) the grand median',
      e: 'How many you would expect in that spot if every group had the same middle',
    },
    substituted: (o) => `\\chi^2 = ${tex(o.values.chi)}\\ \\text{on}\\ ${tex(o.values.df, 0)}\\ \\text{df}`,
  },
  howToUse: {
    inputs: ['One column of numbers and one column saying which group each row belongs to', 'Two or more separate groups', 'Any shape of data, including data with extreme values'],
    steps: [
      'Find the median of all values from all groups combined.',
      'For each group, count the values above that median and the values at or below it.',
      'Run a chi-square test on that table of counts. A small p-value means the groups\' middles differ.',
    ],
  },
  keyMetrics: [
    { name: 'χ²', range: '0 upwards', meaning: 'How unevenly the groups split above and below the grand median. Large values mean the middles differ.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a χ² this large. Below 0.05 is the usual bar.' },
    { name: 'Grand median', range: 'in your data\'s units', meaning: 'The middle of all values together. Each person is only counted as above or not above it.' },
  ],
  benefits: [
    'The simplest test of whether group middles differ: it needs only a count above and below one line.',
    'Not moved by extreme values at all, because only above or below matters.',
    'Works for two groups or many.',
  ],
  interpretingResults: {
    rules: pRules(
      'the groups\' middles differ by more than luck usually explains: some groups sit mostly above the overall middle',
      'no clear difference in the middles: each group splits about evenly around the overall median',
    ),
    answerTheQuestion: 'Yes, the group middles differ when the p-value is small. Compare each group\'s own median to see which way.',
    nextAction: 'This test throws away how far above or below the line each value is. If you want a more sensitive answer, run the Mann-Whitney U test (two groups) or Kruskal-Wallis (three or more).',
  },
  watchOutFor: [
    'It uses only above-or-below, so it is less sensitive than the Mann-Whitney U or Kruskal-Wallis tests.',
    'Many values exactly equal to the grand median can leave one row of the table nearly empty.',
    'It needs enough people in each group; boxes with fewer than about 5 expected counts make the p-value unreliable.',
    'It compares middles only. It will not notice that one group is more spread out.',
  ],
  fitsWhen: [
    "You want the simplest test of whether group middles differ.",
    "Your data has extreme values that must not move the result.",
    "You compare two groups or many.",
  ],
  assumptions: [
    { text: "Each group has enough values that every box has about 5 or more expected counts.", check: 'min-rows-per-group' },
    { text: "Few values sit exactly on the overall median, which can leave one row nearly empty." },
    { text: "The test compares middles only. It will not notice that one group is more spread out." },
  ],
  alternatives: [
    { id: "mann-whitney-u-test", pickWhen: "When you compare two groups and want a more sensitive rank test." },
    { id: "kruskal-wallis", pickWhen: "When you compare three or more groups and want a more sensitive rank test." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
a = rng.lognormal(3.0, 0.6, 20)
b = rng.lognormal(3.2, 0.6, 20)
c = rng.lognormal(3.5, 0.6, 20)
stat, p, grand_median, table = stats.median_test(a, b, c)
print(f"chi2 = {stat:.2f}, p = {p:.4g}, grand median = {grand_median:.1f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do salaries in three offices have different middles, when a few executives earn far more than everyone else?',
      whatTheyDid: 'An analyst counts how many people in each office earn above the company-wide median and tests whether the offices split differently.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.median_test' },
  ],
  sandbox: {
    prep: ["Put the values in one column and the group label in another.", "Delete blank cells and rows missing a group label.", "Find the overall median and count values above and below it in each group."],
    kind: 'moods-median', mode: 'real', headline: 'p',
    params: [
      { key: 'gap', label: 'Gap between neighbouring group middles', min: 0, max: 15, step: 0.5, default: 5, meaning: "How far each group's middle sits above the one before.", fromData: "Differences between neighbouring group medians, from a pivot of medians by group." },
      { key: 'sd', label: 'Spread inside each group', min: 1, max: 20, step: 0.5, default: 8, meaning: "How much values vary inside each group.", fromData: "The standard deviation of the column within one group." },
      { key: 'n', label: 'People per group', min: 3, max: 50, step: 1, default: 15, meaning: "How many people or items each group has.", fromData: "Count the rows for each group label." },
      { key: 'k', label: 'Number of groups', min: 2, max: 5, step: 1, default: 3, meaning: "How many groups you compare.", fromData: "Count the distinct labels in your group column." },
    ],
    labels: { p: 'p-value', chi: 'χ²', df: 'Groups − 1' },
    compute: (p, rng) => {
      const k = Math.round(p.k), z = pools(rng, 5);
      const groups = Array.from({ length: k }, (_, j) => take(z[j], p.n, 50 + p.gap * j, p.sd));
      const r = moodsMedian(groups);
      return { values: { p: r.p, chi: r.chi, df: r.df }, chart: groupsChart(groups.map((g, j) => [`Group ${j + 1}`, g])) };
    },
  },
};
export default detail;
