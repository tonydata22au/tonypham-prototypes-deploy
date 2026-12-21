import { oneSampleT } from '../../../lib/stats/parametric';
import type { MethodDetail } from '../../types';
import { groupsChart, pRules, pools, take, tex } from '../sim';

const detail: MethodDetail = {
  id: 'one-sample-t-test',
  analogy: 'A cereal box says 500 g. You weigh 20 boxes and the average is 497 g. Is the factory really short-changing people, or did you just pick a few light boxes? The one-sample t-test weighs the gap against the natural wobble from box to box.',
  formula: {
    latex: '\\sym{t}{t} = \\dfrac{\\sym{xbar}{\\bar{x}} - \\sym{mu}{\\mu_0}}{\\sym{s}{s} / \\sqrt{\\sym{n}{n}}}',
    symbols: {
      t: 'How many standard errors your average sits from the target',
      xbar: 'The average of your group',
      mu: 'The target number you compare against',
      s: 'How spread out the values in your group are (standard deviation)',
      n: 'How many values are in your group',
    },
    substituted: (o) => `t = \\dfrac{${tex(o.values.diff)}}{${tex(o.values.se)}} = ${tex(o.values.t)}`,
  },
  howToUse: {
    inputs: ['One column of numbers, one value per item', 'A target number fixed before you looked at the data', 'At least 5 values; with fewer, only a huge gap will show'],
    steps: [
      'Fix the target first (a spec, a promise, last year\'s figure). Do not pick it after peeking.',
      'Plot the values. If one value is wildly out, check it before going on.',
      'Compute t and the p-value from your average, spread and count.',
      'Read the gap and its range, not only the p-value: a tiny gap can be "significant" in a huge sample and still not matter.',
    ],
  },
  keyMetrics: [
    { name: 't', range: 'any number; beyond about ±2 is notable', meaning: 'How far the average is from the target, measured in standard errors.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often pure luck would put the average this far (or further) from the target. Below 0.05 is the usual bar.' },
    { name: 'Gap', range: 'same units as your data', meaning: 'Your average minus the target. This is the size of the difference, which matters more than the p-value.' },
  ],
  benefits: [
    'Answers "does this batch meet the target?" with a clear yes or no.',
    'Works with small samples, where a plain z-test would mislead.',
    'Needs only one column of numbers and one target.',
  ],
  interpretingResults: {
    rules: pRules(
      'the average is clearly different from the target: the gap is bigger than luck would usually leave',
      'no clear difference from the target: the gap is within what luck often produces',
    ),
    answerTheQuestion: 'Yes, the group differs from the target when the p-value is small. Say how big the gap is as well, not only that it exists.',
    nextAction: 'If the gap is real, decide if it is big enough to matter for the business. If not clear, collect more values: a larger sample shrinks the wobble.',
  },
  watchOutFor: [
    'A small p-value says the gap is not luck, not that it is large. Always quote the gap in real units.',
    'With very few values and a lopsided shape, the t-test can mislead. Try the Wilcoxon signed-rank test instead.',
    'Picking the target after seeing the data makes the p-value meaningless.',
    'Values must be independent. Ten readings from one machine on one day count as fewer than ten.',
  ],
  fitsWhen: [
    "You have one column of numbers and one target number to compare it with.",
    "You want a clear yes or no on whether a batch meets the spec.",
    "Your sample is small, so a plain z-test would mislead.",
  ],
  assumptions: [
    { text: "The values are roughly bell-shaped, or you have enough rows to smooth out a lopsided shape.", check: 'roughly-normal' },
    { text: "The column holds real measurements, such as grams or minutes, where an average makes sense.", check: 'interval-scale' },
    { text: "Each value is independent. Ten readings from one machine on one day count as fewer than ten." },
    { text: "You fixed the target number before you looked at the data." },
  ],
  alternatives: [
    { id: "wilcoxon-signed-rank", pickWhen: "When you have few values and the shape is lopsided or has wild values." },
    { id: "sign-test", pickWhen: "When you can only say whether each value is above or below the target." },
  ],
  cues: { tool: "Excel or Sheets: =AVERAGE(A2:A21), =STDEV.S(A2:A21) and =COUNT(A2:A21) give the three numbers the test needs." },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = rng.normal(54, 8, 20)      # 20 measurements; the true average is 54
res = stats.ttest_1samp(x, popmean=50)
print(f"t = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Guinness', year: 1907,
      question: 'How sure can a brewer be about a measure of a batch of malt when only a few samples can be taken?',
      whatTheyDid: 'William Gosset, who worked at Guinness, needed to draw conclusions from very small samples. Writing as "Student", he published the small-sample method that became the t-test. The article describes how the method was used in brewing.',
      sourceTitle: 'The role of t test in beer brewing (PMC)',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7063556/',
    },
    {
      kind: 'typical',
      question: 'Does a batch of 25 bags really weigh 500 g on average?',
      whatTheyDid: 'A quality analyst weighs 25 bags, runs a one-sample t-test against 500 g, and stops the line only if the gap is clear and large enough to matter.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.ttest_1samp' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.weightstats.DescrStatsW.ttest_mean' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.ttest' },
  ],
  sandbox: {
    prep: ["Delete blank and non-numeric cells so the column holds only numbers.", "Check that each row is a different item, not the same item measured twice.", "Write down the target number before you compare any averages."],
    kind: 't-test', mode: 'real', headline: 'p',
    params: [
      { key: 'gap', label: 'True gap from the target', min: -15, max: 15, step: 0.5, default: 4, meaning: "How far the true average sits from the target.", fromData: "Your column's average minus the target number." },
      { key: 'sd', label: 'Spread between items', min: 1, max: 20, step: 0.5, default: 8, meaning: "How much single items differ from each other.", fromData: "The standard deviation of your column: STDEV.S in a spreadsheet." },
      { key: 'n', label: 'Number of items', min: 3, max: 100, step: 1, default: 20, meaning: "How many items you measured.", fromData: "Count the rows in your column of numbers." },
      { key: 'target', label: 'Target number', min: 0, max: 100, step: 1, default: 50, meaning: "The number you compare your average against.", fromData: "The spec or goal value, such as the 500 g printed on the box." },
    ],
    labels: { p: 'p-value', t: 't', diff: 'Gap from target', se: 'Standard error' },
    compute: (p, rng) => {
      const x = take(pools(rng, 1)[0], p.n, p.target + p.gap, p.sd), r = oneSampleT(x, p.target);
      return { values: { p: r.p, t: r.t, diff: r.diff, se: r.se, df: r.df }, chart: groupsChart([[`Your group (target ${p.target})`, x]]) };
    },
  },
};
export default detail;
