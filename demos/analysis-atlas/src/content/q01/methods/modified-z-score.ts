import { mad, median, modifiedZ, zScores } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, column, groupsChart, pools, tex } from '../sim';

const detail: MethodDetail = {
  id: 'modified-z-score',
  analogy: 'To find the odd one out in a crowd, you would not ask the loudest person to define "normal". You would ask the middle of the crowd. The modified z-score measures every value against the median and the typical distance from it, so a few wild values cannot shift the yardstick.',
  formula: {
    latex: '\\sym{M}{M_i} = \\dfrac{\\fixed{modified-z-score}{0.6745}\\,(\\sym{xi}{x_i} - \\sym{med}{\\tilde{x}})}{\\sym{mad}{\\text{MAD}}}',
    symbols: {
      M: 'The modified z-score of one value. Beyond 3.5 (in either direction) it is flagged',
      xi: 'One value in your column',
      med: 'The median of your column: its middle value',
      mad: 'The MAD: the median distance of a value from the median',
    },
    substituted: (o) => `\\max |M| = ${tex(o.values.maxM)},\\ \\text{flagged} = ${tex(o.values.flagged, 0)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'Fine for lopsided data and for data that already contains extremes', 'At least about 8 values'],
    steps: [
      'Find the median of the column, and the median absolute deviation (MAD) around it.',
      'For each value, take its distance from the median and multiply by 0.6745.',
      'Divide by the MAD. The result is the modified z-score.',
      'Flag values with an absolute score above 3.5, the cut-off Iglewicz and Hoaglin recommend.',
    ],
  },
  keyMetrics: [
    { name: 'Modified z-score', range: 'about −3.5 to 3.5 for most values', meaning: 'How far a value is from the median, in robust standard steps.' },
    { name: 'Number flagged', range: '0 or more', meaning: 'How many values have an absolute score above 3.5.' },
    { name: 'MAD', range: '0 or more, in your data\'s units', meaning: 'The robust spread used as the yardstick. If it is 0, the score cannot be computed.' },
  ],
  benefits: [
    'Huge values barely move the median and MAD, so they cannot hide themselves.',
    'Works on lopsided data where the plain z-score gives false alarms.',
    'Still easy to explain: "3.5 robust steps from the middle".',
    'Cheap to compute on a rolling window.',
  ],
  interpretingResults: {
    rules: [
      { when: 'one or more values have |M| above 3.5', metric: 'flagged', op: 'gte', value: 1, means: 'these values sit far from the middle of the data even by a yardstick they cannot distort: check each one' },
      { when: 'no value has |M| above 3.5', metric: 'flagged', op: 'lt', value: 1, means: 'no value sits unusually far from the median' },
    ],
    answerTheQuestion: 'The modified z-score answers "which values are far from the middle of the data, even when some values are wild?".',
    nextAction: 'Inspect each flagged value against its source. Decide whether to fix it, keep it or analyse it on its own.',
  },
  fitsWhen: [
    'Your data is lopsided or already contains extremes.',
    'You want a rule that is easy to explain: "3.5 robust steps from the middle".',
    'You need a cheap rule you can run on a rolling window.',
  ],
  assumptions: [
    { text: 'Fewer than half the values are identical. Otherwise the MAD is 0 and the score is undefined.' },
    { text: 'The bulk of the data is roughly bell-shaped, because the constants 0.6745 and 3.5 assume it.' },
    { text: 'Use at least about 8 values.' },
  ],
  alternatives: [
    { id: 'z-score', pickWhen: 'When the data is clean and bell-shaped and your team already uses 3 standard deviations.' },
    { id: 'tukey-fences', pickWhen: 'When you prefer quartiles and the box-plot rule to the median and MAD.' },
  ],
  fixedConstants: [
    {
      key: 'modified-z-score',
      value: '0.6745',
      kind: 'math',
      promise: 'Turn distance from the median into steps that read like ordinary z-scores.',
      whatItIs: 'You want a z-score that extremes cannot distort, so you use the median and MAD. But the MAD runs smaller than a standard deviation. On bell-shaped data it is 0.6745 of the standard deviation, so the score multiplies by 0.6745 to land on the familiar scale.',
      appliesWhen: ['Is the bulk of your data roughly bell-shaped?', 'Do you want scores that read like ordinary z-scores?'],
      example: 'A value sits 20 above the median and the MAD is 10. The score is 0.6745 × 20 ÷ 10 = 1.35, about the z-score you would see on clean bell-shaped data.',
      takeaway: 'If the bulk of the data is lopsided, the scale is off. Treat the score as a ranking and judge each flagged value by hand.',
      sourceUrl: 'https://www.itl.nist.gov/div898/handbook/eda/section3/eda35h.htm',
    },
    {
      key: 'modified-z-cutoff',
      value: '3.5',
      kind: 'convention',
      promise: 'Pick the score above which a value gets flagged for review.',
      whatItIs: 'You need a line between "ordinary" and "worth checking". Iglewicz and Hoaglin recommend flagging modified z-scores above 3.5 in absolute value. It is a common choice that works well in practice, not a rule of nature.',
      appliesWhen: ['Do you want a short list of values to review rather than a verdict?', 'Can a person check each flagged value?'],
      example: 'Of 200 delivery times, 3 score above 3.5 and go to a person to check. A line of 3 would flag more values and give reviewers more to read.',
      takeaway: 'Raise the line if reviewers drown in flags. Lower it if real problems slip through.',
      sourceUrl: 'https://www.itl.nist.gov/div898/handbook/eda/section3/eda35h.htm',
    },
  ],
  watchOutFor: [
    'If more than half the values are identical, the MAD is 0 and the score is undefined.',
    'The constant 0.6745 and cut-off 3.5 assume a roughly bell-shaped bulk. Treat them as a guide, not a law.',
    'It flags candidates, not errors. A flagged value can be the most important one in the data.',
    'It is a one-column method. It cannot spot a value that is odd only in combination with other columns.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = rng.normal(50, 8, 30)
x[:2] = [110, 120]                                    # two huge values
mad = stats.median_abs_deviation(x)                   # raw MAD
m = 0.6745 * (x - np.median(x)) / mad                 # modified z-score
print(f"flagged = {np.flatnonzero(np.abs(m) > 3.5).tolist()}")
print(f"plain z-score flags {int((np.abs(stats.zscore(x)) > 3).sum())} value(s)")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which of last week\'s delivery times are wrong, when a few earlier mistakes are already in the data?',
      whatTheyDid: 'An operations analyst scores each delivery time with the modified z-score instead of the plain one. The earlier mistakes do not widen the yardstick, so new bad readings above 3.5 are flagged and sent to a person to check.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.median_abs_deviation' },
    { fullName: 'yzhao062/pyod', role: 'implements', module: 'pyod.models.mad' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Check that fewer than half the values are identical.', 'Decide who reviews each flagged value before you run it.'],
    kind: 'modified-z-score', mode: 'real', headline: 'flagged', params: COLUMN_SLIDERS,
    labels: { flagged: 'Values flagged (|M| above 3.5)', maxM: 'Largest |M|', flaggedPlain: 'Flagged by plain z-score', mad: 'MAD' },
    compute: (p, rng) => {
      const { values } = column(pools(rng, 1)[0], p), m = modifiedZ(values), z = zScores(values);
      const hit = (v: number) => Math.abs(v) > 3.5;
      return {
        values: {
          flagged: m.filter(hit).length, maxM: Math.max(...m.map(Math.abs)), flaggedPlain: z.filter((v) => Math.abs(v) > 3).length, mad: mad(values), median: median(values),
        },
        chart: groupsChart([['Flagged', values.filter((_, i) => hit(m[i]))], ['Kept', values.filter((_, i) => !hit(m[i]))]]),
      };
    },
  },
};
export default detail;
