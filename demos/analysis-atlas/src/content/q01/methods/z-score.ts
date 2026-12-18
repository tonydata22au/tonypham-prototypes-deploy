import { mean, modifiedZ, sd, zScores } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { COLUMN_SLIDERS, column, groupsChart, pools, tex } from '../sim';

const detail: MethodDetail = {
  id: 'z-score',
  analogy: 'A teacher says "you scored 85". Is that good? It depends on the class. "You are 2 standard steps above the class average" answers that at once. A z-score turns any value into "how many standard steps from the average", so unusual values stand out whatever the units.',
  formula: {
    latex: '\\sym{z}{z_i} = \\dfrac{\\sym{xi}{x_i} - \\sym{mu}{\\bar{x}}}{\\sym{s}{s}}',
    symbols: {
      z: 'The z-score of one value: how many standard deviations it sits from the mean',
      xi: 'One value in your column',
      mu: 'The mean of your column',
      s: 'The standard deviation of your column',
    },
    substituted: (o) => `\\max |z| = ${tex(o.values.maxZ)},\\ \\text{flagged} = ${tex(o.values.flagged, 0)}`,
  },
  howToUse: {
    inputs: ['One column of numbers', 'Works best for data shaped roughly like a bell curve', 'Needs at least about 10 values, and few huge ones'],
    steps: [
      'Find the mean and the standard deviation of the column.',
      'For each value, subtract the mean and divide by the standard deviation.',
      'Flag values with a z-score above 3 or below −3 (the usual "3-sigma" rule).',
      'Look at each flagged value: decide whether it is an error, a rare event or a real result.',
    ],
  },
  keyMetrics: [
    { name: 'z-score', range: 'about −3 to 3 for most values', meaning: 'How many standard deviations a value is from the mean. Beyond ±3 is rare for a bell curve (about 3 in 1,000).' },
    { name: 'Number flagged', range: '0 or more', meaning: 'How many values have |z| above the cut-off of 3.' },
    { name: 'Largest |z|', range: 'at most (n − 1) ÷ √n', meaning: 'The most extreme value. With few values it cannot reach 3, however wild the data.' },
  ],
  benefits: [
    'Puts different columns on one scale, so their unusual values can be compared.',
    'Simple, quick and easy to explain: "3 standard deviations away".',
    'Works as a rolling monitor on a stream of numbers.',
    'The same idea sits behind standardising inputs for many models.',
  ],
  interpretingResults: {
    rules: [
      { when: 'one or more values have |z| above 3', metric: 'flagged', op: 'gte', value: 1, means: 'these values are far from the mean for this data: check each one' },
      { when: 'no value has |z| above 3', metric: 'flagged', op: 'lt', value: 1, means: 'no value is more than 3 SDs from the mean (a few huge values can still hide by inflating the SD itself)' },
    ],
    answerTheQuestion: 'The z-score answers "how far from normal is this value, in standard steps?".',
    nextAction: 'Check the flagged values against their source. If the data has several huge values, switch to the modified z-score, which they cannot hide from.',
  },
  fitsWhen: [
    'You need to compare unusual values across columns on one scale.',
    'You want a simple rule to explain: "3 standard deviations away".',
    'You want a rolling monitor on a stream of numbers.',
  ],
  assumptions: [
    { text: 'The values are roughly bell-shaped. On lopsided data a 3 SD rule flags far too many values on the long side.', check: 'roughly-normal' },
    { text: 'Few huge values: they pull the mean and SD, so two big outliers can hide each other.', check: 'no-extreme-outliers' },
    { text: 'The column holds true numbers, so averages and distances make sense.', check: 'interval-scale' },
    { text: 'With small samples the largest possible z-score is limited, so 3 may be out of reach.' },
  ],
  alternatives: [
    { id: 'modified-z-score', pickWhen: 'When the data is lopsided or already holds extremes that would hide each other.' },
    { id: 'tukey-fences', pickWhen: 'When you prefer a rule based on quartiles, as in a box plot.' },
  ],
  cues: { sql: 'SELECT *, (v - AVG(v) OVER ()) / STDDEV_SAMP(v) OVER () AS z FROM t;', tool: '=STANDARDIZE(A2,AVERAGE(A$2:A$500),STDEV.S(A$2:A$500)) in a spreadsheet.' },
  watchOutFor: [
    'The mean and SD are themselves pulled by huge values, so two big outliers can hide each other ("masking").',
    'With small samples the largest possible z-score is (n − 1) ÷ √n, so 3 may be out of reach.',
    'It assumes a bell shape. For lopsided data, 3 SDs flags far too many values on the long side.',
    'Software differs on whether it divides by n or n − 1. For many values the gap is small.',
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
x = rng.normal(50, 8, 30)
x[:2] = [110, 120]                         # two huge values
z = stats.zscore(x)                        # divides by the population SD (ddof=0)
flagged = np.flatnonzero(np.abs(z) > 3)
print(f"largest |z| = {np.abs(z).max():.2f}, flagged = {flagged.tolist()}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Slack', year: 2024,
      question: 'How can a team automate deploys of a huge web app without a person watching every graph?',
      whatTheyDid: 'Slack\'s ReleaseBot turns each monitored metric into a z-score over the last 3 hours of data and treats a breach of 3 or −3 as a high-confidence signal that something changed. Its engineers say most of their thresholds are 3, and that one breach raises a low-urgency alert while several together raise a red one.',
      sourceTitle: 'The Scary Thing About Automating Deploys (Engineering at Slack)',
      sourceUrl: 'https://slack.engineering/the-scary-thing-about-automating-deploys/',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.zscore' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.preprocessing.StandardScaler' },
  ],
  sandbox: {
    prep: ['Remove or fill blank cells in the column.', 'Check that every value is a number, not text.', 'Decide whether to divide by n or n − 1, and keep it the same each run.'],
    kind: 'z-score', mode: 'real', headline: 'flagged', params: COLUMN_SLIDERS,
    labels: { flagged: 'Values flagged (|z| above 3)', maxZ: 'Largest |z|', flaggedModified: 'Flagged by modified z-score', sd: 'SD' },
    compute: (p, rng) => {
      const { values } = column(pools(rng, 1)[0], p), z = zScores(values), mz = modifiedZ(values);
      const hit = (v: number) => Math.abs(v) > 3;
      const maxZ = Math.max(...z.map(Math.abs));
      return {
        values: {
          flagged: z.filter(hit).length, maxZ, flaggedModified: mz.filter((v) => Math.abs(v) > 3.5).length, sd: sd(values), mean: mean(values),
        },
        chart: groupsChart([['Flagged', values.filter((_, i) => hit(z[i]))], ['Kept', values.filter((_, i) => !hit(z[i]))]]),
      };
    },
  },
};
export default detail;
