import { anova, manova } from '../../../lib/stats/parametric';
import type { MethodDetail } from '../../types';
import { pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'manova',
  analogy: 'Three stores are compared on sales and on customer satisfaction. Looking at each measure alone, the stores look alike. But looked at together, store 3 has slightly more sales and slightly happier customers, and that pattern is too consistent to be luck. MANOVA tests the groups on all the measures at once.',
  formula: {
    latex: '\\sym{lambda}{\\Lambda} = \\dfrac{\\det \\sym{w}{W}}{\\det(\\sym{w2}{W} + \\sym{b}{B})}',
    symbols: {
      lambda: 'Wilks\' lambda: the share of the total variation not explained by the groups, from 0 to 1. Small means the groups differ',
      w: 'How much the measures vary inside each group (summed across groups)',
      w2: 'The same inside-group variation, added to the between-group part',
      b: 'How much the group averages differ from each other',
    },
    substituted: (o) => `\\Lambda = ${tex(o.values.lambda, 3)},\\quad F = ${tex(o.values.f)}`,
  },
  howToUse: {
    inputs: ['Two or more result columns measured on the same people', 'A column saying which group each person belongs to', 'Results that are roughly bell-shaped and move together in a similar way in every group'],
    steps: [
      'Plot each measure by group and check for wild values.',
      'Compute Wilks\' lambda for the groups across all the measures, and its F and p-value.',
      'If the p-value is small, run an ANOVA on each measure separately to see where the difference lies.',
    ],
  },
  keyMetrics: [
    { name: 'Wilks\' lambda', range: '0 to 1', meaning: 'The share of the variation not explained by the groups. Close to 1 means the groups look alike; close to 0 means they differ.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a lambda this small. Below 0.05 is the usual bar.' },
    { name: 'Single-measure p-values', range: '0 to 1', meaning: 'What each measure shows alone. They can miss what the measures show together.' },
  ],
  benefits: [
    'One test across all your measures, so you do not run many tests and collect false alarms.',
    'Can spot a difference that no single measure shows, because it uses how the measures move together.',
    'A natural first step before detailed one-by-one comparisons.',
  ],
  interpretingResults: {
    rules: pRules(
      'the groups differ on the measures taken together by more than luck usually explains',
      'no clear difference between the groups across the measures',
    ),
    answerTheQuestion: 'Yes, the groups differ on the measures as a whole when the p-value is small. This does not say which measure drives it.',
    nextAction: 'Run an ANOVA on each measure, with a correction for the number of tests, to find where the difference lies.',
  },
  watchOutFor: [
    'It needs more people than a single-measure test. With few people per group it has little power.',
    'Measures that are near-copies of each other add nothing and can make the maths unstable.',
    'Several wild values can distort the result badly. Check each measure first.',
    'A clear result tells you the groups differ, not which measure or which group.',
  ],
  fitsWhen: [
    "You want one test across several outcome measures instead of many tests with extra false alarms.",
    "A difference may show only in how the measures move together.",
    "You want a first step before one-by-one comparisons.",
  ],
  assumptions: [
    { text: "Each measure is roughly bell-shaped within each group.", check: 'roughly-normal' },
    { text: "No measure has wild values. Several of them can distort the result badly.", check: 'no-extreme-outliers' },
    { text: "Each group has far more people than you have measures, ideally 20 or more.", check: 'min-rows-per-group' },
    { text: "Each measure is a real number, such as sales or satisfaction score, where an average makes sense.", check: 'interval-scale' },
    { text: "The measures move together in a similar way in every group." },
    { text: "No two measures are near-copies of each other." },
  ],
  alternatives: [
    { id: "anova", pickWhen: "When you care about each outcome on its own." },
    { id: "kruskal-wallis", pickWhen: "When the data is lopsided or has wild values." },
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from statsmodels.multivariate.manova import MANOVA

rng = np.random.default_rng(42)
n = 15
group = np.repeat(["A", "B", "C"], n)
shift = np.repeat([0, 1, 2], n)
sales = 50 + 2 * shift + rng.normal(0, 4, 3 * n)
happy = 30 + 1.5 * shift + 0.4 * (sales - 50) + rng.normal(0, 3, 3 * n)

df = pd.DataFrame({"sales": sales, "happy": happy, "group": group})
res = MANOVA.from_formula("sales + happy ~ group", data=df).mv_test()
print(res.results["group"]["stat"].loc["Wilks' lambda"])
`,
    packages: ['numpy', 'pandas', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do three store layouts differ on sales and customer satisfaction taken together?',
      whatTheyDid: 'A retail analyst records sales and a satisfaction score for 30 shops under each layout, runs a MANOVA, and only then looks at each measure on its own.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.multivariate.manova.MANOVA' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.multivariate_ttest (two groups)' },
  ],
  sandbox: {
    prep: ["Put each outcome measure in its own column, with one group label column.", "Drop rows missing any of the measures.", "Check each measure for wild values and drop near-copy columns."],
    kind: 'manova', mode: 'real', headline: 'p',
    params: [
      { key: 'e1', label: 'Group shift on measure 1', min: 0, max: 6, step: 0.25, default: 1.5, meaning: "How far the groups truly differ on the first measure.", fromData: "Gap between the group averages on your first outcome column." },
      { key: 'e2', label: 'Group shift on measure 2', min: 0, max: 6, step: 0.25, default: 1, meaning: "How far the groups truly differ on the second measure.", fromData: "Gap between the group averages on your second outcome column." },
      { key: 'rho', label: 'How closely the two measures move together', min: -0.9, max: 0.9, step: 0.05, default: 0.6, meaning: "How closely the two measures rise and fall together.", fromData: "The correlation between the two outcome columns, CORREL in a spreadsheet." },
      { key: 'sd', label: 'Spread of each measure', min: 1, max: 10, step: 0.25, default: 4, meaning: "How much each measure varies inside a group.", fromData: "The standard deviation of each outcome column within one group." },
      { key: 'n', label: 'People per group', min: 4, max: 50, step: 1, default: 15, meaning: "How many people each group has.", fromData: "Count the rows for each group label." },
    ],
    labels: { p: 'p-value (both measures together)', lambda: 'Wilks\' lambda', f: 'F', p1: 'p-value, measure 1 alone', p2: 'p-value, measure 2 alone' },
    compute: (p, rng) => {
      const n = Math.round(p.n), z = pools(rng, 6), g1: number[][] = [], g2: number[][] = [];
      const y1: number[] = [], y2: number[] = [], grp: number[] = [];
      for (let g = 0; g < 3; g++) {
        const a = take(z[g], n, 50 + p.e1 * g, p.sd);
        const b = take(z[g], n, 0, 1).map((v, i) => 30 + p.e2 * g + p.sd * (p.rho * v + Math.sqrt(1 - p.rho ** 2) * z[3 + g][i]));
        g1.push(a); g2.push(b); y1.push(...a); y2.push(...b); grp.push(...a.map(() => g));
      }
      const r = manova(y1, y2, grp);
      const p1 = anova(g1).p, p2 = anova(g2).p;
      const bars = [['Both together', r.p], ['Measure 1 alone', p1], ['Measure 2 alone', p2]] as const;
      return {
        values: { p: r.p, lambda: r.lambda, f: r.f, p1, p2 },
        chart: { type: 'bars', bars: bars.filter(([, v]) => Number.isFinite(v)).map(([label, value]) => ({ label, value })) },
      };
    },
  },
};
export default detail;
