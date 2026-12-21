import { mantelHaenszel } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { clamp01, pRules, tableChart, tex, unifs, yesCount } from '../sim';

const detail: MethodDetail = {
  id: 'mantel-haenszel',
  analogy: 'A drug looks bad overall because sicker people were more likely to get it. To be fair, compare treated and untreated people only within the same sickness level: mild with mild, severe with severe. Then combine the level-by-level comparisons into one answer. That is the Mantel-Haenszel test.',
  formula: {
    latex: '\\begin{aligned} \\sym{chi}{\\chi^2_{MH}} &= \\dfrac{\\left(\\left|\\sum_s (a_s - E_s)\\right| - \\tfrac{1}{2}\\right)^2}{\\sum_s V_s} \\\\ \\sym{or}{OR_{MH}} &= \\dfrac{\\sum_s a_s d_s / n_s}{\\sum_s b_s c_s / n_s} \\end{aligned}',
    symbols: {
      chi: 'The test score: large when the groups differ even after the third factor is held fixed',
      or: 'One combined odds ratio across all the levels. 1 means no difference',
    },
    substituted: (o) => `\\chi^2_{MH} = ${tex(o.values.stat)},\\ \\ OR_{MH} = ${tex(o.values.or)}`,
  },
  howToUse: {
    inputs: ['A 2 × 2 table (group against yes or no) for each level of a third factor, such as age band or region', 'Each person counted once, in one level and one box', 'The group effect should point the same way in every level'],
    steps: [
      'Split your data by the third factor and build a 2 × 2 table for each level.',
      'In each level, compare the real count in the top-left box to the count expected if the groups did not differ, and add up the gaps.',
      'Compute the test score and the combined odds ratio. If the odds ratios differ a lot between levels, report the levels separately.',
    ],
  },
  keyMetrics: [
    { name: 'Combined odds ratio', range: '0 to infinity; 1 means no difference', meaning: 'How many times higher the odds of "yes" are in the first group, once the third factor is held fixed.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a gap this large across the levels. Below 0.05 is the usual bar.' },
    { name: 'Odds ratio per level', range: '0 to infinity', meaning: 'The same ratio inside each level. They should be roughly alike for one combined answer to make sense.' },
  ],
  benefits: [
    'Removes the distortion from a third factor that makes groups look different when they are not.',
    'Works with small tables, because it combines the levels without fitting a model.',
    'Gives both a test and one easy-to-read combined odds ratio.',
  ],
  interpretingResults: {
    rules: pRules(
      'the groups differ by more than luck usually explains, even after comparing like with like inside each level',
      'no clear difference once the third factor is held fixed: any overall gap may come from that factor',
    ),
    answerTheQuestion: 'Yes, the groups differ when the p-value is small. The answer holds within each level, not just overall.',
    nextAction: 'Check the odds ratio in each level. If they point in different directions, a single combined answer hides the story; report the levels separately.',
  },
  watchOutFor: [
    'It assumes the group effect is about the same in every level. If it flips direction, the combined answer misleads.',
    'It can only adjust for the factors you split on, not for ones you did not record.',
    'Too many levels leave tiny tables. Combine similar levels where that makes sense.',
    'Each person must appear in exactly one table. For the same people measured twice, use McNemar\'s test.',
  ],
  fitsWhen: [
    "A third factor, such as region or age band, may make groups look different when they are not.",
    "Some of your slices have small tables.",
    "You want one test and one easy-to-read combined odds ratio.",
  ],
  assumptions: [
    { text: "Each person is counted once, in one slice and one box.", check: 'no-duplicates' },
    { text: "The group effect points the same way in every slice. If it flips, the combined answer misleads." },
    { text: "You recorded the factor you adjust for. It cannot adjust for factors you did not record." },
  ],
  alternatives: [
    { id: "chi-square", pickWhen: "When you have no third factor to adjust for." },
    { id: "fisher-exact", pickWhen: "When you have one 2 by 2 table with very small counts." },
  ],
  cues: { sql: "SELECT region, group_name, outcome, COUNT(*) AS people FROM responses GROUP BY region, group_name, outcome;" },
  python: {
    snippet: `import numpy as np
from statsmodels.stats.contingency_tables import StratifiedTable

rng = np.random.default_rng(42)
tables = []
for control_rate in [0.2, 0.35, 0.5]:  # three levels of a third factor
    treated = rng.binomial(40, control_rate + 0.12)
    control = rng.binomial(40, control_rate)
    tables.append(np.array([[treated, 40 - treated], [control, 40 - control]]))
st = StratifiedTable(tables)
res = st.test_null_odds(correction=True)
print(f"pooled odds ratio = {st.oddsratio_pooled:.2f}, chi2 = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Does a loyalty offer raise repeat purchases, once you compare customers only within the same region?',
      whatTheyDid: 'An analyst builds one offer-versus-repeat table per region, because regions differ in both offer take-up and baseline loyalty, and combines them with the Mantel-Haenszel test.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.contingency_tables.StratifiedTable' },
  ],
  sandbox: {
    prep: ["Count each person once and drop duplicate rows.", "Build one 2 by 2 table of group against yes or no for each slice.", "Merge slices with very few people into similar ones."],
    kind: 'mantel-haenszel', mode: 'real', headline: 'p',
    params: [
      { key: 'gap', label: 'Treated minus control success rate', min: -0.3, max: 0.3, step: 0.01, default: 0.12, meaning: "How much higher the treated group's success rate is.", fromData: "Treated success rate minus control success rate, in each slice." },
      { key: 'spread', label: 'How much the baseline rate varies between levels', min: 0, max: 0.4, step: 0.05, default: 0.2, meaning: "How much the starting success rate differs between slices.", fromData: "The range of control success rates across your slices." },
      { key: 'n', label: 'People per group in each level', min: 10, max: 150, step: 10, default: 40, meaning: "How many people each group has in each slice.", fromData: "Count the rows per group within one slice." },
      { key: 'strata', label: 'Number of levels', min: 2, max: 5, step: 1, default: 3, meaning: "How many slices you split the data into.", fromData: "Count the distinct labels in your slice column, such as regions." },
    ],
    labels: { p: 'p-value', stat: 'χ²', or: 'Combined odds ratio' },
    compute: (p, rng) => {
      const S = Math.round(p.strata), u = unifs(rng, 10);
      const tables = Array.from({ length: S }, (_, s) => {
        const control = clamp01(0.2 + (p.spread * s) / (S - 1)), yT = yesCount(u[2 * s], p.n, clamp01(control + p.gap)), yC = yesCount(u[2 * s + 1], p.n, control);
        return [[yT, Math.round(p.n) - yT], [yC, Math.round(p.n) - yC]];
      });
      const r = mantelHaenszel(tables), ratio = ([[a, b], [c, d]]: number[][]) => (b * c > 0 ? ((a * d) / (b * c)).toFixed(2) : '—');
      return {
        values: { p: r.p, stat: r.stat, or: r.oddsRatio },
        chart: tableChart(['Level', 'Treated yes / no', 'Control yes / no', 'Odds ratio'], tables.map((t, s) => [`Level ${s + 1}`, `${t[0][0]} / ${t[0][1]}`, `${t[1][0]} / ${t[1][1]}`, ratio(t)])),
      };
    },
  },
};
export default detail;
