import { fSf } from '../../../lib/distributions';
import type { MethodDetail } from '../../types';
import { normPool, pools, pRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'repeated-measures-anova',
  analogy: 'Five runners each run three routes. Some runners are simply faster than others, whatever the route. If you compare the routes as if the runners were strangers, that speed gap drowns out the route differences. Repeated-measures ANOVA first lines up each runner against themselves. Only then does it ask whether the routes differ. The fast runner no longer hides the effect of the route.',
  formula: {
    latex: '\\sym{f}{F} = \\dfrac{\\sym{msc}{MS_{\\text{conditions}}}}{\\sym{mse}{MS_{\\text{error}}}}',
    symbols: {
      f: 'The test score. A large value means the conditions differ by more than the left-over noise',
      msc: 'How much the condition averages differ from each other (the between-condition variance)',
      mse: 'The noise left after removing each person\'s own level (the within-person variance)',
    },
    substituted: (o) => `F = ${tex(o.values.F)},\\ \\ p = ${tex(o.values.p, 4)}`,
  },
  howToUse: {
    inputs: ['One row per person and condition (such as wave 1, 2, 3), with a number measured in each', 'An ID for each person so their rows can be linked', 'The same people in every condition'],
    steps: [
      'Compute each condition\'s average and each person\'s own average across the conditions.',
      'Split the variation into three parts: between conditions, between people, and the left-over noise. Set the between-people part aside.',
      'Divide the between-condition variance by the left-over noise to get F. A large F means the conditions differ.',
    ],
  },
  keyMetrics: [
    { name: 'F value', range: '0 and up, never negative', meaning: 'The size of the condition differences compared with the noise left after removing each person\'s level.' },
    { name: 'p-value', range: '0 to 1', meaning: 'As a rule of thumb, below 0.05 means the conditions differ by more than luck usually explains. It does not say which ones.' },
    { name: 'Sphericity-corrected p-value', range: '0 to 1', meaning: 'A safer p-value for when the gaps between pairs of conditions vary in spread. Report it when the plain test warns about it.' },
  ],
  benefits: [
    'Removes each person\'s own level from the noise, so it finds smaller changes than a test that treats people as strangers.',
    'Handles three or more conditions or waves in one test, with one false-alarm rate.',
    'Mixed versions add a between-person split, such as new users against old users, in the same model.',
  ],
  interpretingResults: {
    rules: pRules(
      'the conditions differ by more than luck usually explains, even after removing each person\'s own level',
      'the data cannot separate the conditions once each person\'s level is removed: any differences could be luck',
    ),
    answerTheQuestion: 'Yes if the p-value is below your chosen level (often 0.05): at least one condition differs from the others. The test does not say which one.',
    nextAction: 'Follow a yes with paired comparisons between the conditions, corrected for the number of pairs. Check the sphericity-corrected p-value too.',
  },
  watchOutFor: [
    'A person with a missing wave is dropped completely in the basic version. Many gaps can shrink your data fast.',
    'It assumes the gaps between pairs of conditions are similarly spread (sphericity). With many waves this often fails, so use a corrected p-value.',
    'A yes only says some condition differs. You still need pairwise follow-ups to say which.',
    'If people differ in order effects, such as learning across waves, change the order of conditions where you can.',
  ],
  fitsWhen: [
    'The same people are measured under three or more conditions or at three or more times.',
    'Each person has a number in every condition.',
    'People differ a lot from one another, so removing their own level helps.',
  ],
  assumptions: [
    { text: 'The differences between conditions are roughly bell-shaped.', check: 'roughly-normal' },
    { text: 'Few people have a missing condition, because a person with a gap is dropped.', check: 'few-missing' },
    { text: 'The column holds real measurements, such as scores or minutes, where an average makes sense.', check: 'interval-scale' },
    { text: 'You have at least about 10 people, each measured in every condition.' },
  ],
  alternatives: [
    { id: 'friedman-test', pickWhen: 'When the scores are ranks or skewed, so averages mislead, and the same people are measured in every condition.' },
    { id: 'anova', pickWhen: 'When different people appear in each group, so there is no pairing to remove.' },
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from statsmodels.stats.anova import AnovaRM

rng = np.random.default_rng(42)
n, waves = 20, 3
person = rng.normal(0, 10, n)                      # each person's own level
score = 50 + 4 * np.arange(waves) + person[:, None] + rng.normal(0, 5, (n, waves))
long = pd.DataFrame({
    "person": np.repeat(np.arange(n), waves),
    "wave": np.tile(["wave 1", "wave 2", "wave 3"], n),
    "score": score.ravel(),
})
res = AnovaRM(long, "score", "person", within=["wave"]).fit()
print(res.anova_table.round(4))
`,
    packages: ['numpy', 'pandas', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A survey team asked the same 200 panel members to rate a brand in three waves. Did the average rating move between waves?',
      whatTheyDid: 'They ran a repeated-measures ANOVA with the wave as the condition, which removed each person\'s own habit of rating high or low. The waves differed, and paired follow-ups showed that the third wave was higher.',
    },
    {
      kind: 'typical',
      question: 'A usability team had 24 testers try three versions of a checkout page and recorded the time to finish. Do the versions differ in speed?',
      whatTheyDid: 'They used the same testers for every version and ran the test on the finish times. Fast and slow testers no longer blurred the comparison between versions.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.anova.AnovaRM' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.rm_anova and pingouin.mixed_anova', note: 'Adds the sphericity correction and the mixed (between plus within) version.' },
  ],
  sandbox: {
    prep: ['Put one row per person and condition, with the number and a person ID.', 'Keep only people who have a number in every condition.', 'Check that the same people appear in all conditions.'],
    kind: 'repeated-measures-anova', mode: 'illustrative', headline: 'p',
    params: [
      { key: 'k', label: 'Number of conditions or waves', min: 3, max: 5, step: 1, default: 3, meaning: 'How many conditions or time points each person is measured in.', fromData: 'Count the distinct wave or condition labels in your file.' },
      { key: 'step', label: 'Real change from one condition to the next', min: 0, max: 8, step: 1, default: 3, meaning: 'The true step in average from one condition to the next.', fromData: 'Differences between neighbouring condition averages, from a pivot of averages by condition.' },
      { key: 'between', label: 'How much people differ from each other', min: 0, max: 20, step: 2, default: 10, meaning: 'How far apart people sit on their own, whatever the condition.', fromData: 'The standard deviation of each person\'s average across the conditions.' },
      { key: 'within', label: 'Left-over noise for one person', min: 2, max: 15, step: 1, default: 5, meaning: 'How much one person\'s numbers wobble from one condition to the next, beyond the real change.', fromData: 'The typical size of the gap between a person\'s number and their own average.' },
      { key: 'n', label: 'Number of people', min: 10, max: 100, step: 5, default: 20, meaning: 'How many people are measured in every condition.', fromData: 'Count the distinct person IDs in your file.' },
    ],
    labels: { p: 'p-value', F: 'F value', pIgnoring: 'p-value if people were treated as strangers', FIgnoring: 'F value if people were treated as strangers' },
    compute: (p, rng) => {
      const u = normPool(rng, 100), e = pools(rng, 5), k = Math.round(p.k), n = Math.round(p.n);
      const y = Array.from({ length: n }, (_, i) => Array.from({ length: k }, (_, j) => 50 + p.step * j + p.between * u[i] + p.within * e[j][i]));
      const grand = y.flat().reduce((a, b) => a + b, 0) / (n * k);
      const colMean = Array.from({ length: k }, (_, j) => y.reduce((s, r) => s + r[j], 0) / n);
      const rowMean = y.map((r) => r.reduce((a, b) => a + b, 0) / k);
      const ssCond = n * colMean.reduce((s, m) => s + (m - grand) ** 2, 0);
      const ssPeople = k * rowMean.reduce((s, m) => s + (m - grand) ** 2, 0);
      const ssTotal = y.flat().reduce((s, v) => s + (v - grand) ** 2, 0);
      const ssErr = ssTotal - ssCond - ssPeople, d1 = k - 1, dErr = (k - 1) * (n - 1), dAll = k * (n - 1);
      const F = ssCond / d1 / (ssErr / dErr), FIgnoring = ssCond / d1 / ((ssTotal - ssCond) / dAll);
      const xs = (j: number) => j + 1;
      return {
        values: { p: fSf(F, d1, dErr), F, pIgnoring: fSf(FIgnoring, d1, dAll), FIgnoring },
        chart: {
          type: 'line' as const,
          series: [
            ...y.slice(0, 8).map((r, i) => ({ label: `Person ${i + 1}`, points: r.map((v, j) => [xs(j), v] as [number, number]) })),
            { label: 'Average of everyone', points: colMean.map((v, j) => [xs(j), v] as [number, number]) },
          ],
        },
      };
    },
  },
};
export default detail;
