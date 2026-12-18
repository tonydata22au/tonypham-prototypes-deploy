import { pairedT, twoSampleT } from '../../../lib/stats/parametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'paired-t-test',
  analogy: 'Ten people step on the scale before a diet and again after. People differ hugely from each other, but each person is their own yardstick. The paired t-test looks only at each person\'s change, so the huge differences between people drop out.',
  formula: {
    latex: '\\sym{t}{t} = \\dfrac{\\sym{dbar}{\\bar{d}}}{\\sym{sd}{s_d} / \\sqrt{\\sym{n}{n}}}',
    symbols: {
      t: 'How many standard errors the average change sits from zero',
      dbar: 'The average change (after minus before) across the pairs',
      sd: 'How much the changes vary from pair to pair',
      n: 'How many pairs there are',
    },
    substituted: (o) => `t = \\dfrac{${tex(o.values.diff)}}{${tex(o.values.se)}} = ${tex(o.values.t)}`,
  },
  howToUse: {
    inputs: ['Two columns of numbers, one row per person or item, measured twice', 'Rows that really are the same person or item in both columns', 'Changes that are roughly bell-shaped, with no wild values'],
    steps: [
      'Subtract before from after for each row, and plot the changes.',
      'Check they look roughly bell-shaped. If lopsided, use the Wilcoxon signed-rank test.',
      'Compute t and the p-value from the average change and its spread.',
      'Quote the average change in real units, with its range.',
    ],
  },
  keyMetrics: [
    { name: 't', range: 'any number; beyond about ±2 is notable', meaning: 'The average change measured in standard errors.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give an average change this far from zero. Below 0.05 is the usual bar.' },
    { name: 'Average change', range: 'same units as your data', meaning: 'How far the typical person moved. This is the size to report.' },
  ],
  benefits: [
    'Removes the spread between people, so it spots small changes a two-group test would miss.',
    'Needs fewer people than comparing two separate groups.',
    'Simple to explain: "on average each person moved by X".',
  ],
  interpretingResults: {
    rules: pRules(
      'people moved by more than luck usually explains: the average change is probably real (evidence, not proof)',
      'no clear change: the average movement is within what luck often produces',
    ),
    answerTheQuestion: 'Yes, there was a real change when the p-value is small. Say which way and how much.',
    nextAction: 'If the change is real, check what else changed between the two moments (season, a launch). The test shows a change, not its cause.',
  },
  watchOutFor: [
    'Anything else that changed between the two moments is rolled into the result. Without a comparison group you cannot say it was your action.',
    'If rows do not match up (different people in each column), the test is meaningless. Use the two-sample t-test.',
    'A few wild changes can swing the average. Look at the changes before trusting the number.',
  ],
  fitsWhen: [
    "You measured the same people or items twice, such as before and after.",
    "You want to spot small changes that a two-group test would miss.",
    "You have fewer people than a two-group comparison would need.",
  ],
  assumptions: [
    { text: "The changes (after minus before) are roughly bell-shaped.", check: 'roughly-normal' },
    { text: "The changes have no wild values that could swing the average.", check: 'no-extreme-outliers' },
    { text: "The column holds real measurements, such as scores or minutes, where an average makes sense.", check: 'interval-scale' },
    { text: "Every row has both the first and the second value. Drop rows with a gap.", check: 'few-missing' },
    { text: "Each row is the same person or item in both columns." },
    { text: "Nothing else changed between the two moments. Without a comparison group you cannot credit your action." },
  ],
  alternatives: [
    { id: "wilcoxon-signed-rank", pickWhen: "When the changes are lopsided or have wild values." },
    { id: "sign-test", pickWhen: "When you only know whether each person went up or down." },
    { id: "two-sample-t-test", pickWhen: "When the two columns hold different people, not the same ones." },
  ],
  cues: { tool: "Excel or Sheets: =T.TEST(A2:A31, B2:B31, 2, 1) returns the paired p-value; add a column =B2-A2 to see each change." },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
before = rng.normal(50, 8, 15)
after = before + rng.normal(2, 2, 15)   # each person moves by about +2
res = stats.ttest_rel(after, before)
print(f"t = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Did a training course raise sales calls booked per rep?',
      whatTheyDid: 'A manager takes each of 30 reps\' calls booked in the month before and the month after the course, runs a paired t-test on the change per rep, and reports the average gain.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.ttest_rel' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.weightstats.DescrStatsW.ttest_mean (on the differences)' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.ttest(paired=True)' },
  ],
  sandbox: {
    prep: ["Match each row to one person or item and drop rows missing either value.", "Add a column holding after minus before for every row.", "Plot the changes and look for wild values before you average them."],
    kind: 't-test', mode: 'real', headline: 'p',
    params: [
      { key: 'change', label: 'True average change', min: -10, max: 10, step: 0.25, default: 2, meaning: "The true average change from the first to the second reading.", fromData: "Average of the after column minus the before column for your own rows." },
      { key: 'between', label: 'Spread between people', min: 1, max: 20, step: 0.5, default: 8, meaning: "How much the starting levels differ from person to person.", fromData: "The standard deviation of the before column." },
      { key: 'noise', label: 'Spread of each person\'s change', min: 0, max: 10, step: 0.25, default: 2, meaning: "How much each person's change varies around the average change.", fromData: "The standard deviation of the after-minus-before column." },
      { key: 'n', label: 'Number of people', min: 3, max: 100, step: 1, default: 15, meaning: "How many people or items you measured twice.", fromData: "Count the rows that have both a before and an after value." },
    ],
    labels: { p: 'p-value', t: 't', diff: 'Average change', se: 'Standard error', unpairedP: 'p-value if you ignored the pairing' },
    compute: (p, rng) => {
      const z = pools(rng, 2), before = take(z[0], p.n, 50, p.between);
      const after = before.map((v, i) => v + p.change + p.noise * z[1][i]);
      const r = pairedT(after, before);
      return { values: { p: r.p, t: r.t, diff: r.diff, se: r.se, df: r.df, unpairedP: twoSampleT(after, before, true).p }, chart: groupsChart([['Before', before], ['After', after]]) };
    },
  },
};
export default detail;
