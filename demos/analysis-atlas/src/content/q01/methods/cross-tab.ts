import { chiSquare } from '../../../lib/stats/nonparametric';
import { topBox } from '../../../lib/stats/prep';
import type { MethodDetail } from '../../types';
import { normPool, pRules, tableChart, tex } from '../sim';

const SCALE_MAX = 5;
const rate = (z: number[], n: number, mean: number, sd: number) =>
  z.slice(0, n).map((v) => Math.min(SCALE_MAX, Math.max(1, Math.round(mean + sd * v))));

const detail: MethodDetail = {
  id: 'cross-tab',
  analogy: 'Picture a seating chart for a school hall, with one block of seats per class. A cross-tab counts how many students from each class chose each answer, then turns the counts into shares so classes of different size can be compared fairly. The top-box share is the share of answers on the highest points of the scale, such as 4 and 5 on a 5-point scale.',
  formula: {
    latex: '\\sym{T}{T_g} = \\dfrac{\\sym{top}{n_{g,\\text{top}}}}{\\sym{ng}{n_g}} \\qquad \\sym{chi}{\\chi^2} = \\sum \\dfrac{(\\sym{O}{O} - \\sym{E}{E})^2}{E}',
    symbols: {
      T: 'The top-box share for segment g: the share of its answers in the top scale points',
      top: 'How many answers in segment g fall in the top scale points',
      ng: 'How many answers segment g gave in total',
      chi: 'The chi-square statistic: how far the table sits from "all segments answer alike"',
      O: 'The count you observed in one cell of the table',
      E: 'The count you would expect in that cell if the segments answered alike',
    },
    substituted: (o) => `T_A = ${tex(o.values.shareA, 0)}\\%,\\ T_B = ${tex(o.values.shareB, 0)}\\%,\\ \\chi^2 = ${tex(o.values.stat)},\\ p = ${tex(o.values.p, 3)}`,
  },
  howToUse: {
    inputs: ['One column that says which segment each answer comes from', 'One column of ratings on a scale such as 1 to 5', 'At least about 30 answers in each segment'],
    steps: [
      'Put the segments down the side of a table and the answer choices across the top.',
      'Count the answers in each box, then divide each row by its total to get shares.',
      'For a top-box score, add up the answers in the top scale points and divide by the segment total.',
      'Run a chi-square test on the counts to see whether the gap between segments is more than chance.',
    ],
  },
  keyMetrics: [
    { name: 'Top-box share', range: '0% to 100%', meaning: 'The share of a segment that chose the top scale points. Compare it across segments.' },
    { name: 'Gap between segments', range: '-100 to 100 points', meaning: 'Segment A top-box share minus segment B top-box share.' },
    { name: 'Chi-square p-value', range: '0 to 1', meaning: 'How often a gap this big would appear if the segments really answered alike. Small means unlikely to be chance.' },
  ],
  benefits: [
    'Turns raw answers into shares anyone can read.',
    'Works on any category or rating scale, with no bell shape needed.',
    'Shows every segment side by side in one table.',
    'The top-box figure boils a whole scale down to one number per segment.',
  ],
  interpretingResults: {
    rules: pRules(
      'the top-box gap between the segments is unlikely to be chance: treat the segments as different',
      'the gap could be chance: do not report the segments as different yet',
    ),
    answerTheQuestion: 'The table answers "what share of each segment gave each answer?", and the p-value answers "is the difference more than chance?".',
    nextAction: 'Report the top-box share for each segment with its answer count, state which scale points you counted, and add the p-value.',
  },
  fitsWhen: [
    'You want the percentage of each answer for every customer segment, such as age band or region.',
    'You report satisfaction as the share who chose the top scale points.',
    'You need to tell whether two segments really answer differently.',
  ],
  assumptions: [
    { text: 'Each person appears once, so the answers are independent.', check: 'no-duplicates' },
    { text: 'Use at least about 30 answers in each segment, so every box holds a few people.', check: 'min-rows-per-group' },
    { text: 'You choose how many top points to count. Top 2 is a reporting choice that depends on the scale length, so state it every time.' },
  ],
  alternatives: [
    { id: 'chi-square', pickWhen: 'When you only need the test on a table of counts and no top-box reporting.' },
    { id: 'fisher-exact', pickWhen: 'When some boxes hold very few answers, so the chi-square test is unreliable.' },
    { id: 'mann-whitney-u-test', pickWhen: 'When you want to compare the whole rating scale, not just the top points.' },
  ],
  cues: {
    tool: 'A pivot table with the segment in rows, the answer in columns and "Count" as the value, then show values as "% of row total".',
    sql: 'SELECT segment, AVG(CASE WHEN rating >= 4 THEN 1.0 ELSE 0 END) AS top2_share, COUNT(*) AS answers FROM survey GROUP BY segment;',
  },
  fixedConstants: [],
  watchOutFor: [
    'Counting the top 2 points on a 5-point scale covers 40% of the options. On a 7-point scale the same idea fits better as the top 3. State your choice.',
    'Compare top-box shares only across surveys that used the same scale and wording.',
    'Many segments and many questions give many tests: some small p-values will be chance.',
    'Shares from tiny segments swing a lot. Always show the answer count next to each share.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from scipy.stats import chi2_contingency

rng = np.random.default_rng(42)
n = 60
rating = np.concatenate([
    np.clip(np.round(rng.normal(3.8, 1.0, n)), 1, 5),   # segment A
    np.clip(np.round(rng.normal(3.3, 1.0, n)), 1, 5),   # segment B
])
df = pd.DataFrame({"segment": ["A"] * n + ["B"] * n, "rating": rating})
df["top2"] = np.where(df["rating"] >= 4, "top 2", "rest")  # 4 and 5 on a 5-point scale
table = pd.crosstab(df["segment"], df["top2"])
print(table)
print(pd.crosstab(df["segment"], df["top2"], normalize="index").round(2))
stat, p, dof, _ = chi2_contingency(table, correction=False)
print(f"chi-square = {stat:.2f}, df = {dof}, p = {p:.3f}")
`,
    packages: ['numpy', 'pandas', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do customers in two regions rate a new service differently?',
      whatTheyDid: 'A research team splits 5-point satisfaction answers by region, counts the share who answered 4 or 5 in each, and runs a chi-square test on the counts. They report the top 2 box share per region with the answer counts and the p-value.',
    },
  ],
  repos: [
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.crosstab' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.chi2_contingency' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the segment and rating columns.', 'Check that every rating is a whole number on the same scale.', 'Count each person once and drop duplicate rows.'],
    kind: 'cross-tab', mode: 'real', headline: 'p',
    params: [
      { key: 'n', label: 'Answers per segment', min: 20, max: 300, step: 10, default: 60,
        meaning: 'How many answers each segment gave.', fromData: 'Count the rows for each segment label, for example with a pivot table.' },
      { key: 'meanA', label: 'Typical rating, segment A', min: 1, max: 5, step: 0.1, default: 3.8,
        meaning: 'The usual rating from segment A on the 1 to 5 scale.', fromData: 'Take the average rating of the rows in segment A.' },
      { key: 'meanB', label: 'Typical rating, segment B', min: 1, max: 5, step: 0.1, default: 3.3,
        meaning: 'The usual rating from segment B on the 1 to 5 scale.', fromData: 'Take the average rating of the rows in segment B.' },
      { key: 'spread', label: 'Spread of ratings', min: 0.5, max: 2, step: 0.1, default: 1,
        meaning: 'How much ratings differ from person to person inside a segment.', fromData: 'Take the standard deviation of the ratings inside one segment.' },
      { key: 'k', label: 'Top points counted', min: 1, max: 3, step: 1, default: 2,
        meaning: 'How many of the highest scale points count as the top box. This is your reporting choice.', fromData: 'Pick it from your scale length: top 2 for a 5-point scale, top 3 for a 7-point scale.' },
    ],
    labels: { p: 'Chi-square p-value', stat: 'χ²', gap: 'Gap in top-box share (points)', shareA: 'Top-box share, segment A (%)', shareB: 'Top-box share, segment B (%)' },
    compute: (p, rng) => {
      const [za, zb] = [normPool(rng, 300), normPool(rng, 300)], n = Math.round(p.n), k = Math.round(p.k);
      const a = topBox(rate(za, n, p.meanA, p.spread), k, SCALE_MAX), b = topBox(rate(zb, n, p.meanB, p.spread), k, SCALE_MAX);
      const r = chiSquare([[a.top, a.rest], [b.top, b.rest]]);
      return {
        values: { p: r.p, stat: r.stat, gap: 100 * (a.share - b.share), shareA: 100 * a.share, shareB: 100 * b.share },
        chart: tableChart(['Segment', `Top ${k} points`, 'Other answers', 'Top-box share'],
          [['Segment A', a.top, a.rest, `${(100 * a.share).toFixed(0)}%`], ['Segment B', b.top, b.rest, `${(100 * b.share).toFixed(0)}%`]]),
      };
    },
  },
};
export default detail;
