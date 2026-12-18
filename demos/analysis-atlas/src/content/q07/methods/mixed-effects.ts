import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'mixed-effects',
  analogy: 'Think of a school district. Every school starts from a different place, and students inside one school are alike in many ways. A mixed-effects model keeps both: one effect for what you study that holds for all, and a small allowance for each school (or person, or store) that starts higher or lower.',
  formula: {
    latex: '\\sym{y}{y_{ij}} = \\sym{b}{\\beta_0 + \\beta_1 x_{ij}} + \\sym{u}{u_j} + \\varepsilon_{ij},\\qquad u_j \\sim N(0,\\ \\sigma_u^2)',
    symbols: {
      y: 'The outcome for measurement i in group j',
      b: 'The shared part: the average level and the effect of x that hold for everyone',
      u: 'The extra amount for group j, drawn from a bell curve. It lets each group start higher or lower',
    },
  },
  howToUse: {
    inputs: ['An outcome column and the columns that might explain it', 'A column that names the group (person, store, school) for each row', 'Several rows per group, in time order if the study is repeated'],
    steps: [
      'Plot the outcome by group to see how much the groups differ.',
      'Fit a model with a random baseline per group, and add a random slope only if groups differ in their effect.',
      'Read the shared effect, and the group variance next to the leftover variance.',
      'Check the leftovers for patterns before trusting the numbers.',
    ],
  },
  keyMetrics: [
    { name: 'Shared effect (β)', range: 'any number', meaning: 'The change in the outcome for one unit of x, across all groups.' },
    { name: 'Group variance (σu²)', range: '0 or more', meaning: 'How much the group baselines differ.' },
    { name: 'Intraclass correlation', range: '0 to 1', meaning: 'The share of the total variation that sits between groups. Near 1 means groups are very alike inside.' },
  ],
  benefits: [
    'Handles repeated measures, uneven group sizes and missing visits in one model.',
    'Honest standard errors, because it knows that rows in the same group are not independent.',
    'Small groups borrow strength from the crowd, so their estimates are steadier.',
  ],
  interpretingResults: {
    rules: liftRules(
      'giving each group its own baseline cuts the forecast miss clearly: the groups really differ',
      'giving each group its own baseline makes the miss worse: the groups are too small or too alike',
      'giving each group its own baseline changes little: the groups are close to the same',
      'lift'),
    answerTheQuestion: 'Yes, you can estimate the shared effect while letting each group start from its own level.',
    nextAction: 'Report the shared effect with its interval, and the group variance. If the group variance is near zero, a simple regression may do.',
  },
  fitsWhen: [
    'Your data holds repeated measures, uneven group sizes or missing visits.',
    'You need honest standard errors, since rows in one group are not independent.',
    'Small groups should borrow strength from the crowd.',
  ],
  assumptions: [
    { text: 'Use at least 5 groups with about 4 or more rows each, so 20 rows or more.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'Group baselines look like a bell curve; check this on a plot.', check: 'roughly-normal' },
    { text: 'Confounding still matters, since the model does not show a cause by itself.' },
  ],
  alternatives: [
    { id: 'panel-effects', pickWhen: 'When you only need the effect within groups and want steady group differences removed.' },
  ],
  watchOutFor: [
    'With few groups (under about 5) the group variance is poorly estimated.',
    'The model assumes group baselines look like a bell curve; check this on a plot.',
    'Fits can fail to converge when the model is too rich for the data.',
    'It does not by itself show a cause; confounding still matters.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
import statsmodels.formula.api as smf

rng = np.random.default_rng(42)
groups, per = 20, 10
g = np.repeat(np.arange(groups), per)
u = rng.normal(0, 2, groups)[g]                  # each group's own starting level
x = rng.normal(size=groups * per)
y = 1 + 0.5 * x + u + rng.normal(size=groups * per)
df = pd.DataFrame({"y": y, "x": x, "g": g})

fit = smf.mixedlm("y ~ x", df, groups=df["g"]).fit()
print(fit.fe_params.round(2))
print("group variance:", round(float(fit.cov_re.iloc[0, 0]), 2), "(true value is 4)")
`,
    packages: ['numpy', 'pandas', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Does a new teaching method raise test scores, when students sit in different classes?',
      whatTheyDid: 'An analyst fits a mixed-effects model with a random baseline for each class. The shared effect is the score gain from the method, and the group variance shows how much classes differ.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.regression.mixed_linear_model.MixedLM' },
    { fullName: 'lme4/lme4', role: 'implements', module: 'lme4::lmer' },
  ],
  sandbox: {
    prep: ['Name the column that identifies each group.', 'Keep one row per group and period, and drop duplicates.', 'Check that every group has several rows.'],
    kind: 'mixed-effects', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(36, 120, 96), trendSlider(), seasonSlider(0), noiseSlider(),
      { key: 'gap', label: 'How far apart the group baselines sit', min: 0, max: 30, step: 1, default: 12,
        meaning: 'How far apart the starting levels of the groups sit.', fromData: 'Take the highest minus the lowest group average of your outcome column.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, with a baseline per group' },
    // Illustrative: the plain miss is exact. The cut is a made-up weight that grows with the group gap relative to the noise.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.8 * (q.gap / (q.gap + q.noise + 1)) * history(q.n, 48)),
  },
};
export default detail;
