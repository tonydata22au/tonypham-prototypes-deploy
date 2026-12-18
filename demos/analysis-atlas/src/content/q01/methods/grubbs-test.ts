import { grubbs } from '../../../lib/stats/outliers';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, column, groupsChart, pools, tex } from '../sim';

const detail: MethodDetail = {
  id: 'grubbs-test',
  analogy: 'A referee asks one question about the player who finished furthest from the pack: "Is this gap too big to be luck?" Grubbs\' test measures how far the most extreme value sits from the average. It then compares that gap to the biggest gap you would expect from an ordinary bell-shaped crowd of the same size.',
  formula: {
    latex: '\\sym{G}{G} = \\dfrac{\\max_i |\\sym{xi}{x_i} - \\sym{xbar}{\\bar{x}}|}{\\sym{s}{s}} \\quad\\text{vs}\\quad \\sym{crit}{G_{\\text{crit}}} = \\dfrac{\\sym{n}{n}-1}{\\sqrt{n}}\\sqrt{\\dfrac{t^2}{n-2+t^2}}',
    symbols: {
      G: 'The test statistic: how many SDs the most extreme value sits from the average',
      xi: 'One value in your column',
      xbar: 'The average of your column',
      s: 'The standard deviation of your column',
      crit: 'The biggest G you would expect from a bell-shaped column of this size by chance',
      n: 'How many values you have; t is the t-distribution cut-off for that size at the 5% level',
    },
    substituted: (o) => `G = ${tex(o.values.G)},\\ G_{\\text{crit}} = ${tex(o.values.crit)}`,
  },
  howToUse: {
    inputs: ['One column of numbers that is roughly bell-shaped once the suspect is set aside', 'At least 7 values; the test is weak with fewer', 'A suspicion of one odd value, not several'],
    steps: [
      'Work out the average and standard deviation of the whole column.',
      'Find the value furthest from the average and divide its distance by the standard deviation. That is G.',
      'Look up the critical value for your column size at the 5% level.',
      'If G is bigger, call that one value an outlier. Remove it and repeat only if you have a good reason, and you know the repeat is less reliable.',
    ],
  },
  keyMetrics: [
    { name: 'G', range: '0 up to (n−1)/√n', meaning: 'How many standard deviations the most extreme value sits from the average.' },
    { name: 'Critical value', range: 'about 2 to 4 for typical column sizes', meaning: 'The line G must cross before the value counts as an outlier.' },
    { name: 'Which value', range: 'one value', meaning: 'The test only ever names the single most extreme value.' },
  ],
  benefits: [
    'Gives a formal yes or no on one suspect value, with a stated 5% false-alarm rate.',
    'Needs no settings beyond the confidence level.',
    'Short enough to quote in a quality report or lab note.',
    'Works on small columns where a plain "3 SDs" rule is too blunt.',
  ],
  interpretingResults: {
    rules: [
      { when: 'G is above the critical value', metric: 'excess', op: 'gt', value: 0, means: 'the most extreme value is a statistical outlier: check it at its source before deciding what to do' },
      { when: 'G is at or below the critical value', metric: 'excess', op: 'lte', value: 0, means: 'no single value stands out beyond what a bell-shaped column of this size produces' },
    ],
    answerTheQuestion: 'Grubbs\' test answers "is the single most extreme value too far from the rest to be chance?".',
    nextAction: 'Trace the flagged value to its source. Fix it if it is an error, keep it if it is real, and say which in your notes.',
  },
  fitsWhen: [
    'You suspect exactly one odd value and want a formal yes or no.',
    'You must quote the false-alarm rate in a quality report or lab note.',
    'Your column is small, where a plain "3 SDs" rule is too blunt.',
  ],
  assumptions: [
    { text: 'The other values are roughly bell-shaped. On lopsided data the test flags honest values.', check: 'roughly-normal' },
    { text: 'Only one odd value: two huge values inflate the SD and hide each other.', check: 'no-extreme-outliers' },
    { text: 'The column holds true numbers, so averages and distances make sense.', check: 'interval-scale' },
    { text: 'Do not remove a value and rerun it again and again. That raises the false-alarm rate.' },
  ],
  alternatives: [
    { id: 'modified-z-score', pickWhen: 'When you suspect several odd values or the data is lopsided.' },
    { id: 'z-score', pickWhen: 'When you want a quick rule for a large, bell-shaped column, without a formal test.' },
  ],
  watchOutFor: [
    'It assumes the other values are bell-shaped. On lopsided data it flags honest values.',
    'It tests one value at a time. Two huge values inflate the standard deviation and hide each other. Try the sliders.',
    'Removing a value and running it again repeatedly raises the false-alarm rate. Use a many-outlier version (generalized ESD) instead.',
    'A flagged value is a candidate, not proof of an error.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = rng.normal(50, 8, 25)
x[3] = 92.5                                           # one huge value
n = len(x)
G = np.abs(x - x.mean()).max() / x.std(ddof=1)
t = stats.t.ppf(1 - 0.05 / (2 * n), n - 2)            # two-sided, 5% level
crit = (n - 1) / np.sqrt(n) * np.sqrt(t**2 / (n - 2 + t**2))
print(f"G = {G:.2f}, critical = {crit:.2f}, outlier = {G > crit}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Is one of the 12 lab readings from this batch wrong, or just the high end of normal?',
      whatTheyDid: 'A quality team runs Grubbs\' test on the 12 readings. The furthest reading sits above the critical value, so they send that sample for a re-test before the batch is released. If it had not crossed the line they would keep all 12.',
    },
  ],
  repos: [
    { fullName: 'c-bata/outlier-utils', role: 'implements', module: 'outliers.smirnov_grubbs' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Draw a histogram to check the rest of the data looks bell-shaped.', 'Choose one confidence level, usually 95%, before you test.'],
    kind: 'grubbs-test', mode: 'real', headline: 'G', params: COLUMN_SLIDERS,
    labels: { G: 'G (distance of the furthest value, in SDs)', crit: 'Critical value', excess: 'G minus critical value' },
    compute: (p, rng) => {
      const { values } = column(pools(rng, 1)[0], p), r = grubbs(values);
      return {
        values: { G: r.G, crit: r.crit, excess: r.G - r.crit },
        chart: groupsChart([['Flagged', r.outlier ? [values[r.index]] : []], ['Kept', values.filter((_, i) => !(r.outlier && i === r.index))]]),
      };
    },
  },
};
export default detail;
