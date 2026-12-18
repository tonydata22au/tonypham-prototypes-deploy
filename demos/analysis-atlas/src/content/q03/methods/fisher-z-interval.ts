import { normalQuantile } from '../../../lib/stats/multiple';
import { fisherZInterval } from '../../../lib/stats/rb3';
import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { tex } from '../sim';

const detail: MethodDetail = {
  id: 'fisher-z-interval',
  analogy: 'A correlation from 40 rows is one reading on a bathroom scale that wobbles. The Fisher range tells you how much the needle could move if you weighed yourself again. The fewer rows you have, the more the scale wobbles. The trick is to stretch the score onto a scale where the wobble is the same everywhere, work out the range there, and shrink it back.',
  formula: {
    latex: '[\\sym{lo}{r_{\\text{low}}},\\ \\sym{hi}{r_{\\text{high}}}] = \\tanh\\!\\Big(\\operatorname{artanh}(\\sym{r}{r}) \\mp \\sym{zc}{z_c}\\,\\sym{se}{\\mathrm{SE}}\\Big), \\qquad \\mathrm{SE} = \\dfrac{1}{\\sqrt{\\sym{n}{n} - \\fixed{three}{3}}}',
    symbols: {
      lo: 'The low end of the range for the true correlation',
      hi: 'The high end of the range for the true correlation',
      r: 'The correlation you saw in your rows, from −1 to +1',
      zc: 'The cut-off that sets how sure you want to be. A 95% range uses about 1.96',
      se: 'How much the stretched score wobbles from sample to sample. It depends only on the number of rows',
      n: 'How many rows have both values filled in',
    },
    substituted: (o) => `[${tex(o.values.lo)},\\ ${tex(o.values.hi)}] = \\tanh\\big(\\operatorname{artanh}(${tex(o.values.r)}) \\mp ${tex(o.values.zc)} \\times ${tex(o.values.se, 3)}\\big) \\quad (n = ${tex(o.values.n, 0)})`,
  },
  howToUse: {
    inputs: ['A correlation you already computed from two number columns', 'The number of rows that had both values filled in', 'How sure you want to be about the range (95% is the usual choice)'],
    steps: [
      'Count only the rows where both columns have a value. That count is n.',
      'Stretch the correlation with artanh, add and subtract the cut-off times 1 divided by the square root of n minus 3.',
      'Shrink both ends back with tanh. You now have a low end and a high end for the true correlation.',
      'Report the score with its range, such as "r = 0.40 (0.10 to 0.63)". If the range crosses zero, you cannot say the link is real.',
    ],
  },
  keyMetrics: [
    { name: 'Correlation you saw', range: '−1 to +1', meaning: 'Your best single guess for the link between the two columns. It is the middle of the story, not all of it.' },
    { name: 'Low and high end', range: '−1 to +1, never outside', meaning: 'The span that holds the true correlation in about 95 of 100 samples like yours at the 95% level. The span is not symmetric: it is longer on the side nearer zero.' },
    { name: 'Does the range cross zero?', range: 'yes or no', meaning: 'If zero sits inside the range, the data are consistent with no link at all.' },
  ],
  benefits: [
    'Says how firm a correlation is, which a single number cannot do.',
    'Stays between −1 and +1, which the plain "plus or minus" range can break.',
    'Needs only three numbers: the correlation, the number of rows and the level.',
    'Makes small-sample correlations look as shaky as they are, so you stop over-reading them.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the range sits entirely above zero or entirely below zero', metric: 'straddles', op: 'lt', value: 1, means: 'zero is outside the range, so the data point to a real link in one direction. How strong it is still depends on how wide the range is' },
      { when: 'the range crosses zero', metric: 'straddles', op: 'gte', value: 1, means: 'the true correlation could be positive, negative or nothing at all. Do not report a link until you have more rows' },
    ],
    answerTheQuestion: 'The true correlation for everyone you could have measured probably lies inside this range. The correlation you saw is only the middle guess.',
    nextAction: 'Quote the score with its range. If the range is too wide to act on, collect more rows: the range narrows roughly with the square root of the row count. To control for a shared driver such as season, use a partial correlation.',
  },
  watchOutFor: [
    'The range describes the correlation of a straight-line link. If the real link is a curve, the range is about the wrong thing.',
    'Each row must count once. If one customer fills several rows, the range comes out too narrow.',
    'An extreme row can swing r by a lot before the range is even computed. Check your scatter chart first.',
    'A narrow range does not mean the link is useful. A correlation of 0.05 with 10,000 rows is firmly tiny.',
  ],
  fitsWhen: [
    'You have a Pearson correlation and need to say how much it could move.',
    'You compare a correlation with zero, or with a target such as 0.5.',
    'Your sample is small enough that the single number could be luck.',
  ],
  assumptions: [
    { text: 'As a rough guide, you have at least 10 rows with both values filled in. With fewer rows the range is too wide to act on.', check: 'min-rows' },
    { text: 'Both columns are roughly bell-shaped, with no extreme far-out values.', check: 'roughly-normal' },
    { text: 'Each row is one person or one week, and rows do not repeat or depend on each other.' },
  ],
  alternatives: [
    { id: 'pearson', pickWhen: 'When you only need the score itself, not how firm it is.' },
    { id: 'spearman', pickWhen: 'When the link is steady but curved, or the columns have extreme values, and you want a score based on ranks.' },
    { id: 'bootstrap-ci', pickWhen: 'When the columns are clearly not bell-shaped and you want a range that does not rely on that.' },
  ],
  fixedConstants: [
    {
      key: 'three',
      value: '3',
      kind: 'math',
      promise: 'Explain where the 3 in n − 3 comes from.',
      whatItIs: 'After the stretch with artanh, the correlation behaves like a bell curve whose spread depends only on the number of rows. Its standard deviation is 1 divided by the square root of n − 3. The 3 comes from the maths of that stretch, and you do not choose it.',
      appliesWhen: ['Is your correlation a Pearson correlation of two number columns?', 'Do you have more than 3 rows with both values filled in? With 3 or fewer the formula breaks.', 'Are the two columns roughly bell-shaped, so the stretched score is close to a bell curve?'],
      example: 'With 40 rows, the spread is 1 divided by the square root of 37, which is about 0.164.',
      takeaway: 'Leave the 3 alone. It is why 10 rows give a very wide range and why the range shrinks slowly as rows grow.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Fisher_transformation',
    },
  ],
  cues: { tool: 'Python: scipy.stats.pearsonr(x, y).confidence_interval(confidence_level=0.95). Excel: build it from FISHER, FISHERINV, NORM.S.INV and SQRT, as in the formula above.' },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
n = 40
x = rng.normal(size=n)
y = 0.4 * x + rng.normal(size=n)          # a true link of moderate strength

r = np.corrcoef(x, y)[0, 1]
z = np.arctanh(r)                          # Fisher transform
se = 1 / np.sqrt(n - 3)                    # spread of z
crit = stats.norm.ppf(0.975)               # 95% level
lo, hi = np.tanh(z - crit * se), np.tanh(z + crit * se)
print(f"r = {r:.3f} from n = {n} rows")
print(f"By hand:  {lo:.3f} to {hi:.3f}")

ci = stats.pearsonr(x, y).confidence_interval(confidence_level=0.95)
print(f"SciPy:    {ci.low:.3f} to {ci.high:.3f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A survey of 40 customers finds r = 0.40 between satisfaction score and how often they reorder. Is the link real?',
      whatTheyDid: 'They computed the Fisher range at the 95% level. It ran from about 0.10 to 0.63. Zero was outside, so the link looks real, but the range was too wide to say whether it is weak or strong.',
    },
    {
      kind: 'typical',
      question: 'A retail analyst sees r = 0.30 between weekly ad spend and sales across 60 weeks. Can she report it?',
      whatTheyDid: 'The range ran from about 0.05 to 0.52. It only just cleared zero, so she reported the link as "probably positive, strength unclear" and asked for another year of weeks.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.pearsonr(...).confidence_interval' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.compute_esci' },
  ],
  sandbox: {
    prep: ['Compute the correlation of your two columns first, for example with =CORREL in Excel.', 'Count the rows where both cells are filled in. Leave out rows with a blank in either column.', 'Choose the level before you look at the range, usually 95%.'],
    kind: 'fisher-z', mode: 'real', headline: 'width',
    params: [
      { key: 'r', label: 'Correlation you saw', min: -0.95, max: 0.95, step: 0.05, default: 0.4, meaning: 'The correlation score you computed from your two columns.', fromData: 'The result of =CORREL on your two columns, or the r from your Pearson step.' },
      { key: 'n', label: 'Rows in your file', min: 10, max: 500, step: 5, default: 40, meaning: 'How many rows, such as weeks or customers, went into the correlation.', fromData: 'The row count of your two columns.' },
      { key: 'skipped', label: 'Rows with a blank cell', min: 0, max: 6, step: 1, default: 0, meaning: 'Rows where either column is empty. They cannot enter the correlation, so they shrink n.', fromData: 'The number of rows where either of the two columns has a blank cell.' },
      { key: 'level', label: 'How sure you want to be', min: 0.8, max: 0.99, step: 0.01, default: 0.95, meaning: 'How often the range should hold the true correlation. A higher level gives a wider range.', fromData: 'Pick it before you look. Count your rows: with few rows the range stays wide at any level.' },
    ],
    labels: { width: 'Width of the range (in correlation points)', r: 'Correlation you saw', lo: 'Low end', hi: 'High end', se: 'Wobble of the stretched score (SE)', zc: 'Cut-off z', n: 'Rows used', straddles: 'Range crosses zero (1 = yes)' },
    compute: (p) => {
      const n = Math.max(4, Math.round(p.n) - Math.round(p.skipped));
      const f = fisherZInterval(p.r, n, p.level), zc = normalQuantile(1 - (1 - p.level) / 2);
      const straddles = f.lo <= 0 && f.hi >= 0 ? 1 : 0;
      return {
        values: { width: f.hi - f.lo, r: p.r, lo: f.lo, hi: f.hi, se: f.se, zc, n, straddles },
        chart: tableChart(['Measure', 'Value'], [
          ['Correlation you saw', tex(p.r)], ['Low end', tex(f.lo)], ['High end', tex(f.hi)],
          ['Rows used', tex(n, 0)], ['Crosses zero', straddles ? 'yes' : 'no'],
        ]),
      };
    },
  },
};
export default detail;
