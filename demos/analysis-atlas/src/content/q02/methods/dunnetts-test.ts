import type { MethodDetail } from '../../types';
import { groupsChart, pools, take, tex } from '../sim';

/** Two-sided 95% critical values of Dunnett's d for 1 to 5 versions against one control, with plenty of data (df ≈ ∞).
 *  Solved from the multivariate normal with correlation 0.5 (scipy.stats.multivariate_normal). Illustrative: ignores the small-sample widening. */
const D95: Record<number, number> = { 1: 1.96, 2: 2.212, 3: 2.349, 4: 2.442, 5: 2.511 };

const detail: MethodDetail = {
  id: 'dunnetts-test',
  analogy: 'A champion boxer defends the title against four challengers in a row. Each challenger fights only the champion, never each other, so there are four fights, not ten. Dunnett\'s test is built for exactly that card. It sets one fair bar for "beat the champion", and it counts only the fights that happen. That makes the bar lower than Tukey\'s, which pays for every pair.',
  formula: {
    latex: '\\sym{d}{d_i} = \\dfrac{\\sym{ybar}{\\bar{y}_i - \\bar{y}_0}}{\\sqrt{\\sym{mse}{MSE}\\left(\\dfrac{1}{\\sym{ni}{n_i}} + \\dfrac{1}{\\sym{n0}{n_0}}\\right)}}',
    symbols: {
      d: 'The test score for version i. It is compared with one shared critical value for the whole set of versions',
      ybar: 'The average of version i minus the average of the control',
      mse: 'The average spread inside the groups (the within-group variance), pooled over all groups',
      ni: 'How many people are in version i',
      n0: 'How many people are in the control',
    },
    substituted: (o) => `\\text{shared bar} = ${tex(o.values.crit)},\\ \\ \\text{versions flagged} = ${tex(o.values.flagged, 0)} \\text{ of } ${tex(o.values.versions, 0)}`,
  },
  howToUse: {
    inputs: ['A number for each person, such as spend or minutes', 'Which group each person is in: one control and two or more versions', 'Spreads inside the groups that are roughly alike'],
    steps: [
      'Compute the average of every version and of the control, and the pooled spread inside the groups.',
      'For each version, divide its gap from the control by its standard error. This gives that version\'s score d.',
      'Compare every score with one shared critical value, which grows with the number of versions. A score above it means that version differs from the control.',
    ],
  },
  keyMetrics: [
    { name: 'Gap from the control', range: 'in your own units, can be negative', meaning: 'Version average minus control average. Negative means the version did worse than the control.' },
    { name: 'Adjusted p-value for each version', range: '0 to 1', meaning: 'Below your chosen level (often 0.05) means that version differs from the control, with false alarms held down across all versions together.' },
    { name: 'Confidence range for each gap', range: 'in your own units', meaning: 'A range that excludes zero when the version differs from the control.' },
  ],
  benefits: [
    'Compares each version with the control while keeping the false-alarm rate for the whole set at about 5%.',
    'More sensitive than Tukey or Bonferroni for this job, because it counts only the comparisons you care about.',
    'Gives a range for every gap, not just a yes or no.',
  ],
  interpretingResults: {
    rules: [
      { when: 'at least one version beats the shared bar', metric: 'flagged', op: 'gte', value: 1, means: 'at least one version differs from the control by more than luck usually explains, even after counting every version' },
      { when: 'no version beats the shared bar', metric: 'flagged', op: 'lt', value: 1, means: 'no version stands out from the control once all the versions are counted' },
    ],
    answerTheQuestion: 'Yes, the flagged versions pass the test against the control, so a chance gap is unlikely, though not impossible. A gap above zero means the version is higher, and a gap below zero means it is lower.',
    nextAction: 'Report each flagged version with its gap and range, and say how many versions you tested. If you also need to compare the versions with each other, use Tukey\'s test instead.',
  },
  watchOutFor: [
    'It answers only "version against control". It says nothing about version against version.',
    'It assumes the groups vary by a similar amount. With very unequal spreads, use separate tests with a correction such as Holm. The sandbox bar assumes plenty of data, so it is a few percent too low at 10 rows per group.',
    'Not being flagged does not mean a version equals the control, only that the data cannot separate them.',
    'Name the control before you look at the data. Picking the control afterwards breaks the false-alarm promise.',
  ],
  fitsWhen: [
    'You test several versions against one control, such as an A/B/n test.',
    'You want the false-alarm rate kept at about 5% across all the versions.',
    'You do not need to compare the versions with each other.',
  ],
  assumptions: [
    { text: 'Each group is roughly bell-shaped.', check: 'roughly-normal' },
    { text: 'Each group has at least about 10 values.', check: 'min-rows-per-group' },
    { text: 'The column holds real measurements, such as spend or minutes, where an average makes sense.', check: 'interval-scale' },
    { text: 'The groups vary by a similar amount, and you chose the control before seeing the results.' },
  ],
  alternatives: [
    { id: 'tukey-hsd', pickWhen: 'When you also want to compare the versions with each other, not only with the control.' },
    { id: 'holm-correction', pickWhen: 'When the groups have very different spreads or you ran separate tests of different kinds.' },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
control = rng.normal(50, 8, 30)
v1 = rng.normal(50, 8, 30)   # no real lift
v2 = rng.normal(58, 8, 30)   # real lift of 8
v3 = rng.normal(53, 8, 30)
res = stats.dunnett(v1, v2, v3, control=control)
for name, diff, p in zip(["v1", "v2", "v3"], np.array([v.mean() for v in (v1, v2, v3)]) - control.mean(), res.pvalue):
    print(f"{name} vs control: gap = {diff:.2f}, adjusted p = {p:.4f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'An online shop tested four new checkout layouts against the current one, measuring basket value. Which layouts beat the current one?',
      whatTheyDid: 'They ran Dunnett\'s test with the current layout as the control. One layout was flagged as higher, and the other three could not be told apart from the control.',
    },
    {
      kind: 'typical',
      question: 'A training team tried three new lesson formats against the standard one and compared the quiz scores. Which formats changed the scores?',
      whatTheyDid: 'They compared each format with the standard one using Dunnett\'s test. This used one shared bar, so a lucky format was not reported as a win.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.dunnett' },
  ],
  sandbox: {
    prep: ['Put the numbers in one column and the group label in another.', 'Mark which label is the control.', 'Check the groups have about the same spread before you compare them.'],
    kind: 'dunnetts-test', mode: 'illustrative', headline: 'flagged',
    params: [
      { key: 'versions', label: 'Number of versions besides the control', min: 1, max: 5, step: 1, default: 3, meaning: 'How many versions you compare with the control.', fromData: 'Count the distinct group labels in your file and subtract the control.' },
      { key: 'lift', label: 'Real lift of the best version', min: 0, max: 12, step: 1, default: 6, meaning: 'How far the best version is truly above the control. The other versions sit between zero and this lift.', fromData: 'The gap between the best version\'s average and the control\'s average, from a pivot of averages by group.' },
      { key: 'sd', label: 'Spread inside each group', min: 4, max: 15, step: 1, default: 8, meaning: 'How much values vary inside each group.', fromData: 'The standard deviation of the column within one group.' },
      { key: 'n', label: 'People per group', min: 10, max: 100, step: 10, default: 30, meaning: 'How many people or items each group has, control included.', fromData: 'Count the rows for each group label.' },
    ],
    labels: { flagged: 'Versions flagged as different', versions: 'Versions compared', crit: 'Smallest gap that counts', naive: 'Flagged with the plain 95% bar' },
    compute: (p, rng) => {
      const z = pools(rng, 6), m = Math.round(p.versions), n = Math.round(p.n);
      const data = Array.from({ length: m + 1 }, (_, j) => take(z[j], n, 50 + (j === 0 ? 0 : m === 1 ? p.lift : (p.lift * (j - 1)) / (m - 1)), p.sd));
      const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
      const mse = data.reduce((s, g) => s + g.reduce((t, v) => t + (v - mean(g)) ** 2, 0), 0) / ((m + 1) * (n - 1));
      const se = Math.sqrt((2 * mse) / n), crit = D95[m] * se, c0 = mean(data[0]);
      const gaps = data.slice(1).map((g) => Math.abs(mean(g) - c0));
      return {
        values: { flagged: gaps.filter((g) => g > crit).length, versions: m, crit, naive: gaps.filter((g) => g > 1.96 * se).length },
        chart: groupsChart(data.map((g, j) => [j === 0 ? 'Control' : `Version ${j}`, g])),
      };
    },
  },
};
export default detail;
