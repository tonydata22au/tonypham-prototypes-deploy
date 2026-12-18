import { tukeyFences } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, column, groupsChart, pools, tex } from '../sim';

const detail: MethodDetail = {
  id: 'tukey-fences',
  analogy: 'Picture a field with a fence at each end. The fences are placed a little way beyond where the middle half of the herd stands. Any animal outside a fence has wandered a long way from the pack. Tukey\'s fences are the two cut-off lines, and the values beyond them are the strays.',
  formula: {
    latex: '[\\ \\sym{Q1}{Q_1} - \\sym{k}{k}\\,\\sym{IQR}{\\text{IQR}},\\ \\ \\sym{Q3}{Q_3} + k\\,\\text{IQR}\\ ]',
    symbols: {
      Q1: 'The first quartile: the value a quarter of the data falls below',
      Q3: 'The third quartile: the value three quarters of the data falls below',
      IQR: 'The interquartile range, Q3 minus Q1: the span of the middle half of the data',
      k: 'How far past the quartiles the fences sit. 1.5 is Tukey\'s usual choice; 3 marks "far out"',
    },
    substituted: (o) => `[${tex(o.values.lo, 1)},\\ ${tex(o.values.hi, 1)}],\\ \\text{flagged} = ${tex(o.values.flagged, 0)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'No bell shape needed', 'At least about 8 values'],
    steps: [
      'Find the first and third quartiles, and the IQR between them.',
      'Set the lower fence at Q1 minus 1.5 × IQR and the upper fence at Q3 plus 1.5 × IQR.',
      'Flag every value outside the fences. Use 3 × IQR instead to flag only the far-out ones.',
      'Look at each flagged value and decide whether it is an error, a rare case or a real finding.',
    ],
  },
  keyMetrics: [
    { name: 'Lower and upper fences', range: 'in your data\'s units', meaning: 'The cut-off lines. Values beyond them are flagged.' },
    { name: 'Number flagged', range: '0 or more', meaning: 'How many values fall outside the fences.' },
    { name: 'IQR', range: '0 or more', meaning: 'The span of the middle half of the data: the yardstick for the fence distance.' },
  ],
  benefits: [
    'Huge values cannot move the quartiles, so they cannot hide from the fences.',
    'Needs no bell shape, so it suits lopsided data.',
    'It is the rule behind the dots beyond the whiskers on a box plot, so most people already know it.',
    'Simple to calculate in a spreadsheet.',
  ],
  interpretingResults: {
    rules: [
      { when: 'one or more values fall outside the fences', metric: 'flagged', op: 'gte', value: 1, means: 'these values lie well beyond the middle half of the data: check each one' },
      { when: 'no value falls outside the fences', metric: 'flagged', op: 'lt', value: 1, means: 'no value falls outside the fences' },
    ],
    answerTheQuestion: 'The fences answer "which values lie far outside where most of the data sits?".',
    nextAction: 'Check each flagged value against its source before removing or changing anything. Report results with and without it if you are unsure.',
  },
  fitsWhen: [
    'Huge values must not hide themselves by moving the quartiles.',
    'Your data is lopsided, so you cannot assume a bell shape.',
    'Your audience already knows the dots beyond the whiskers on a box plot.',
  ],
  assumptions: [
    { text: 'Use at least about 8 values. With very few values or many ties the fences move a lot.' },
    { text: 'Tools calculate quartiles slightly differently, so say which one you used.' },
    { text: 'On lopsided data many flags on the long side are normal for that shape.' },
  ],
  alternatives: [
    { id: 'modified-z-score', pickWhen: 'When you prefer the median and MAD, or the data already holds many extremes.' },
    { id: 'z-score', pickWhen: 'When the data is clean and bell-shaped and your team uses "3 standard deviations".' },
  ],
  cues: { sql: 'SELECT * FROM t WHERE v < q1 - 1.5 * (q3 - q1) OR v > q3 + 1.5 * (q3 - q1);', tool: '=QUARTILE.INC(A2:A500,3)+1.5*(QUARTILE.INC(A2:A500,3)-QUARTILE.INC(A2:A500,1)) for the upper fence.' },
  fixedConstants: [
    {
      key: 'tukey-fences',
      value: '1.5 × IQR',
      kind: 'convention',
      promise: 'Set how far past the middle half a value must sit to be flagged.',
      whatItIs: 'You need a fence that separates ordinary values from odd ones. Tukey placed it 1.5 times the IQR beyond the quartiles, and 3 times for "far out". He chose these by judgement, so they are a common choice, not a rule of nature.',
      appliesWhen: ['Do you want the same rule a box plot uses?', 'Is it fine to flag candidates for review rather than prove errors?'],
      example: 'Q1 is 40 and Q3 is 60, so the IQR is 20. The fences sit at 40 − 30 = 10 and 60 + 30 = 90. A value of 95 is flagged.',
      takeaway: 'On lopsided data expect many flags on the long side. Try 3 to see only far-out values, or work on a log scale.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Outlier',
    },
  ],
  watchOutFor: [
    'With a lopsided shape the fences flag many values on the long side. They are not wrong, only normal for that shape.',
    'The 1.5 is a convention, not a law. A bigger multiplier flags fewer values.',
    'With very few values, or many ties, the quartiles are shaky and the fences move a lot.',
    'Different tools calculate quartiles slightly differently, so the fences can differ a little between them.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
x = rng.normal(50, 8, 30)
x[:2] = [110, 120]                                     # two huge values
q1, q3 = np.percentile(x, [25, 75])
lo, hi = q1 - 1.5 * (q3 - q1), q3 + 1.5 * (q3 - q1)
print(f"fences = [{lo:.1f}, {hi:.1f}], flagged = {x[(x < lo) | (x > hi)].round(1).tolist()}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which of the 40,000 orders in this export have a suspicious amount?',
      whatTheyDid: 'A data team works out the quartiles of the order amounts and sets fences 1.5 IQRs beyond them. Orders outside the fences are sent to a person to check for typing mistakes, test orders and genuine bulk buyers before the monthly report is built.',
    },
  ],
  repos: [
    { fullName: 'matplotlib/matplotlib', role: 'implements', module: 'matplotlib.axes.Axes.boxplot' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.iqr' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Check that every value is a number, not text.', 'Note which quartile rule your tool uses.'],
    kind: 'tukey-fences', mode: 'real', headline: 'flagged', params: COLUMN_SLIDERS,
    labels: { flagged: 'Values outside the fences', lo: 'Lower fence', hi: 'Upper fence', iqr: 'IQR' },
    compute: (p, rng) => {
      const { values } = column(pools(rng, 1)[0], p), t = tukeyFences(values), out = new Set(t.flagged);
      return {
        values: { flagged: t.flagged.length, lo: t.lo, hi: t.hi, iqr: t.q3 - t.q1 },
        chart: groupsChart([['Outside', values.filter((v) => out.has(v))], ['Inside', values.filter((v) => !out.has(v))]]),
      };
    },
  },
};
export default detail;
