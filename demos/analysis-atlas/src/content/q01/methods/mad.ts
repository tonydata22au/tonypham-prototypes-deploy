import { mad, sd } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, barsChart, column, pools, stretchRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'mad',
  analogy: 'Ask ten friends how far each lives from the town centre, then take the middle of those distances. Even if one friend lives on another continent, the middle distance barely moves. That "typical distance from the middle" is the median absolute deviation.',
  formula: {
    latex: '\\sym{mad}{\\text{MAD}} = \\text{median}\\left( \\left| \\sym{xi}{x_i} - \\sym{med}{\\text{median}(x)} \\right| \\right)',
    symbols: {
      mad: 'The MAD: the typical distance of a value from the median',
      xi: 'One value in your column',
      med: 'The median of your column: its middle value',
    },
    substituted: (o) => `\\text{MAD} = ${tex(o.values.mad)}\\ \\ (\\times 1.4826 = ${tex(o.values.madScaled)})`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'Fine for skewed data and for data with extremes', 'At least about 8 values'],
    steps: [
      'Find the median of the column.',
      'Take each value\'s distance from that median, ignoring the sign.',
      'The MAD is the median of those distances.',
      'Multiply by 1.4826 to put it on the same scale as a standard deviation for bell-shaped data.',
    ],
  },
  keyMetrics: [
    { name: 'MAD', range: '0 or more, in your data\'s units', meaning: 'The median distance from the median.' },
    { name: 'Scaled MAD (× 1.4826)', range: '0 or more', meaning: 'MAD rescaled to match the SD on bell-shaped data, so the two can be compared directly.' },
    { name: 'SD compared with scaled MAD', range: 'about 1 for a bell shape', meaning: 'Well above 1 means extremes are stretching the SD.' },
  ],
  benefits: [
    'Keeps working when up to half the values are wild.',
    'The base of the robust "modified Z-score" for flagging outliers.',
    'Easy to rescale to match the SD.',
    'Does not assume a bell shape.',
  ],
  interpretingResults: {
    rules: stretchRules(
      'ratio',
      'the SD and the scaled MAD agree: extremes are not distorting the spread',
      'the SD is far above the scaled MAD: a few extreme values are stretching it, so use the MAD',
    ),
    answerTheQuestion: 'The MAD answers "how far is a typical value from the middle?" without letting extremes shout over the rest.',
    nextAction: 'Use the median and the scaled MAD to flag values that sit more than about 3.5 scaled MADs from the median (the modified Z-score).',
  },
  fitsWhen: [
    'Your data holds wild values, and up to half of them may be wrong.',
    'You plan to flag outliers with the modified z-score.',
    'You want a spread figure that does not assume a bell shape.',
  ],
  assumptions: [
    { text: 'More than half the values must differ from each other. If more than half are identical, the MAD is 0.' },
    { text: 'Check whether your tool reports the raw MAD or the rescaled one before comparing numbers.' },
    { text: 'Use at least about 8 values.' },
  ],
  alternatives: [
    { id: 'iqr', pickWhen: 'When you also want quartiles and a box-plot rule for flagging odd values.' },
    { id: 'standard-deviation', pickWhen: 'When the data is clean and bell-shaped and you need the most precise spread.' },
  ],
  cues: { tool: '=MEDIAN(ABS(A2:A500-MEDIAN(A2:A500))) as an array formula in a spreadsheet.' },
  fixedConstants: [
    {
      key: 'mad',
      value: '1.4826',
      kind: 'math',
      promise: 'Rescale the MAD so it reads like a standard deviation.',
      whatItIs: 'You want to compare the MAD with a standard deviation, but the MAD reads about a third smaller. On bell-shaped data the MAD is 0.6745 of the standard deviation, so multiplying by 1.4826 (the reciprocal) puts the two on one scale.',
      appliesWhen: ['Is your column roughly bell-shaped?', 'Do you want to compare the MAD with a standard deviation?', 'Do you plan to flag outliers with a "number of standard deviations" rule?'],
      example: 'A column has a median of 50 and a raw MAD of 5. Multiplying by 1.4826 gives 7.4, the standard deviation you would see on clean bell-shaped data.',
      takeaway: 'If the data is lopsided, the factor no longer matches the standard deviation. Report the raw MAD and say which version you used.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Median_absolute_deviation',
    },
  ],
  watchOutFor: [
    'It can be 0 when more than half the values are identical. Then it tells you nothing.',
    'Software differs on whether MAD means the raw value or the rescaled one. Check before comparing numbers.',
    'It is less efficient than the SD on clean bell-shaped data: you need more data for the same precision.',
    'It describes spread only: pair it with the median.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = rng.normal(50, 8, 30)
x[:2] = [120, 135]                                     # two giant values
raw = stats.median_abs_deviation(x)                    # raw MAD
scaled = stats.median_abs_deviation(x, scale="normal") # comparable to the SD
print(f"MAD = {raw:.2f}, scaled MAD = {scaled:.2f}, SD = {np.std(x, ddof=1):.2f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How do you flag a sensor reading that has gone wrong when the history already contains some bad readings?',
      whatTheyDid: 'A monitoring team keeps a rolling median and MAD of recent readings, and raises an alert when a new reading is more than about three scaled MADs away. A few earlier glitches do not widen the limits the way an SD would.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.median_abs_deviation' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.robust.scale.mad' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Check that every value is a number, not text.', 'Check that more than half the values are not identical.'],
    kind: 'mad', mode: 'real', headline: 'mad', params: COLUMN_SLIDERS,
    labels: { mad: 'MAD', madScaled: 'Scaled MAD', sd: 'SD', ratio: 'SD compared with scaled MAD' },
    compute: (p, rng) => {
      const { values } = column(pools(rng, 1)[0], p), m = mad(values), ms = mad(values, true), s = sd(values);
      return {
        values: { mad: m, madScaled: ms, sd: s, ratio: ms > 1e-12 ? s / ms : NaN },
        chart: barsChart([['MAD (raw)', m], ['MAD (scaled)', ms], ['SD', s]]),
      };
    },
  },
};
export default detail;
