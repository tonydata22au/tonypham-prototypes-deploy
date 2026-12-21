import { iqr, median, quantile, sd } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, barsChart, column, pools, stretchRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'iqr',
  analogy: 'Line up a school year by height, then ignore the shortest quarter and the tallest quarter. The gap between the shortest and the tallest of the kids left is the interquartile range: how wide the middle half is. A basketball star at the end of the line changes nothing.',
  formula: {
    latex: '\\sym{iqr}{\\text{IQR}} = \\sym{q3}{Q_3} - \\sym{q1}{Q_1}',
    symbols: {
      iqr: 'The interquartile range: the width of the middle half of the values',
      q3: 'The value that a quarter of the data lies above (75th percentile)',
      q1: 'The value that a quarter of the data lies below (25th percentile)',
    },
    substituted: (o) => `\\text{IQR} = ${tex(o.values.q3)} - ${tex(o.values.q1)} = ${tex(o.values.iqr)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'Fine for skewed data or data with extremes', 'At least about 8 values for the quartiles to mean anything'],
    steps: [
      'Sort the values and find the 25th and 75th percentiles (Q1 and Q3).',
      'Subtract: IQR = Q3 − Q1.',
      'Report it with the median: "the middle half of orders sit between Q1 and Q3".',
      'To flag odd values, see Tukey\'s fences, which build on this number.',
    ],
  },
  keyMetrics: [
    { name: 'IQR', range: '0 or more, in your data\'s units', meaning: 'The width of the middle half of the values.' },
    { name: 'Q1 and Q3', range: 'in your data\'s units', meaning: 'The edges of the middle half. A quarter of values sit below Q1 and a quarter above Q3.' },
    { name: 'SD compared with IQR', range: 'about 1 for a bell shape', meaning: 'The SD divided by IQR ÷ 1.35. Well above 1 means extremes are stretching the SD.' },
  ],
  benefits: [
    'Not moved by extremes: the top and bottom quarters are ignored.',
    'Works on skewed data, where the SD is misleading.',
    'Is the box in a box plot, so it is easy to show.',
    'Gives a ready-made rule for flagging odd values.',
  ],
  interpretingResults: {
    rules: stretchRules(
      'ratio',
      'extremes are not stretching the SD: the IQR and SD tell the same story',
      'extremes are stretching the SD well beyond the middle half: trust the IQR for the typical spread',
    ),
    answerTheQuestion: 'The IQR answers "how wide is the middle half of my data?". It is a spread that extremes cannot inflate.',
    nextAction: 'Quote the median with the IQR. Use the 1.5 × IQR rule (Tukey\'s fences) to list values worth checking.',
  },
  fitsWhen: [
    'Your data is skewed or holds extremes, where the standard deviation misleads.',
    'You want the box of a box plot to show to your audience.',
    'You want a ready-made rule for flagging odd values.',
  ],
  assumptions: [
    { text: 'Use at least about 8 values, so the quartiles mean something.' },
    { text: 'Tools use slightly different quartile rules. Say which one you used.' },
    { text: 'With many tied values the IQR can come out as 0 even though the data varies.' },
  ],
  alternatives: [
    { id: 'mad', pickWhen: 'When you want a spread figure that survives even more wild values.' },
    { id: 'standard-deviation', pickWhen: 'When the data is clean and bell-shaped and later formulas need the SD.' },
  ],
  cues: { sql: 'SELECT PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY v) - PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY v) FROM t;', tool: '=QUARTILE.INC(A2:A500,3)-QUARTILE.INC(A2:A500,1) in a spreadsheet.' },
  watchOutFor: [
    'It ignores half the data on purpose, so a heavy tail can hide outside it.',
    'Software uses slightly different quartile rules, so small samples can give different IQRs. Say which you used.',
    'It is not a drop-in replacement for the SD in formulas that assume a bell curve.',
    'With many tied values the IQR can come out as 0 even though the data varies.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = rng.normal(50, 8, 30)
x[:2] = [120, 135]                       # two giant values
q1, q3 = np.percentile(x, [25, 75])
print(f"Q1 = {q1:.2f}, Q3 = {q3:.2f}, IQR = {stats.iqr(x):.2f}")
print(f"SD = {np.std(x, ddof=1):.2f}   # stretched by the giants")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How consistent are delivery times, when a few deliveries get badly delayed?',
      whatTheyDid: 'A logistics team reports the median delivery time and the IQR, so "half of deliveries arrive between 2 and 3 days" is stated without a few lost parcels inflating the spread.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.iqr' },
    { fullName: 'numpy/numpy', role: 'implements', module: 'numpy.percentile' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Check that every value is a number, not text.', 'Note which quartile rule your tool uses.'],
    kind: 'iqr', mode: 'real', headline: 'iqr', params: COLUMN_SLIDERS,
    labels: { iqr: 'IQR', q1: 'Q1', q3: 'Q3', sd: 'SD', ratio: 'SD compared with IQR' },
    compute: (p, rng) => {
      const { values } = column(pools(rng, 1)[0], p), q1 = quantile(values, 0.25), q3 = quantile(values, 0.75), w = iqr(values), s = sd(values);
      return {
        values: { iqr: w, q1, q3, sd: s, ratio: w > 1e-12 ? s / (w / 1.349) : NaN },
        chart: barsChart([['Q1', q1], ['Median', median(values)], ['Q3', q3]]),
      };
    },
  },
};
export default detail;
