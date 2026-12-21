import { iv } from '../../../lib/stats/causal';
import type { MethodDetail } from '../../types';
import { tex, zOf } from '../sim';

const detail: MethodDetail = {
  id: 'instrumental-variables',
  analogy: 'You want to know if gym visits make people healthier, but healthy people go to the gym anyway. A random coupon for a free month nudges some people to go. Compare people by the coupon they got, and you see the effect of the gym without the "already healthy" mix-up.',
  formula: {
    latex: '\\sym{beta}{\\hat{\\beta}_{IV}} = \\dfrac{\\mathrm{Cov}(\\sym{z}{Z},\\, \\sym{y}{Y})}{\\mathrm{Cov}(Z,\\, \\sym{x}{X})}',
    symbols: {
      beta: 'The estimated effect of X on Y',
      z: 'The nudge (the instrument), such as a coupon or a random reminder',
      y: 'The result you care about',
      x: 'What people actually did, such as use the feature',
    },
    substituted: (o) => `\\hat{\\beta}_{IV} = ${tex(o.values.effect)}`,
  },
  howToUse: {
    inputs: ['A result (Y) and the thing you think causes it (X)', 'A nudge (Z) that changes X, is as good as random, and affects Y only through X', 'Enough people for the nudge to clearly move X'],
    steps: [
      'Check the nudge moves X: compare X between nudged and not-nudged people. A weak nudge gives a useless answer.',
      'Divide the nudge\'s effect on Y by the nudge\'s effect on X. This is the two-stage least squares estimate.',
      'Compare with the plain slope of Y on X and think about how the nudge could affect Y through some other path.',
    ],
  },
  keyMetrics: [
    { name: 'IV effect', range: 'any number, in the units of your result', meaning: 'The effect of X on Y for people whose behaviour the nudge changed.' },
    { name: 'First-stage F', range: '0 upwards', meaning: 'How strongly the nudge moves X. Below about 10 is a weak nudge and the estimate is unreliable.' },
    { name: 'Standard error', range: '0 upwards', meaning: 'How much the estimate would wobble from one sample to the next. IV estimates are usually wider than plain ones.' },
  ],
  benefits: [
    'Can recover a cause-and-effect answer even when hidden factors muddy the plain comparison.',
    'Fits randomised nudges (reminders, coupons) where you cannot force anyone to use the feature.',
    'Shows how far a plain slope is off by putting both side by side.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the nudge is weak (first-stage F below 10)', metric: 'firstStageF', op: 'lt', value: 10, means: 'a weak nudge: it barely moves who takes part, so this estimate is unreliable' },
      { when: 'the effect is more than 2 standard errors above 0', metric: 'tstat', op: 'gte', value: 2, means: 'a clear positive effect for the people the nudge moved' },
      { when: 'the effect is more than 2 standard errors below 0', metric: 'tstat', op: 'lte', value: -2, means: 'a clear negative effect for the people the nudge moved' },
      { when: 'the effect is within 2 standard errors of 0', metric: 'tstat', op: 'abs-lt', value: 2, means: 'no clear effect: the data cannot tell it from zero' },
    ],
    answerTheQuestion: 'Yes, X likely causes a change in Y for the people the nudge moved, when the nudge is strong and acts only through X. This is a statement about those people, not everyone.',
    nextAction: 'Report the IV effect next to the plain slope. Explain why the nudge can only act through X. If the nudge is weak, look for a stronger one.',
  },
  watchOutFor: [
    'The nudge must not affect Y by any route except X. This cannot be tested from the data, so argue it in words.',
    'A weak nudge makes the estimate swing wildly and lean towards the plain (muddied) slope.',
    'The answer holds only for people who respond to the nudge ("compliers"), not for everyone.',
    'IV estimates carry wide error bars. You usually need many more people than a plain comparison.',
  ],
  fitsWhen: ["A random nudge, such as a reminder or coupon, moved people toward the change.","Hidden factors make the plain comparison unreliable.","You want to see how far the plain slope is off."],
  assumptions: [
    {text: "The nudge affects the result only through the change. Argue this in words, because the data cannot test it."},
    {text: "The nudge is as good as random."},
    {text: "The nudge clearly moves the change for enough people."},
    {text: "The result is a number you can average.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "regression-discontinuity", pickWhen: "When a cutoff rule, not a nudge, decided who got the change." },
    { id: "propensity-score-matching", pickWhen: "When you believe you measured every factor that matters and have no nudge." },
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm
from statsmodels.sandbox.regression.gmm import IV2SLS

rng = np.random.default_rng(42)
n = 500
z = rng.integers(0, 2, n)                  # random nudge: 0 or 1
u = rng.normal(0, 1, n)                    # hidden factor
x = 1.5 * z + u + rng.normal(0, 0.5, n)    # what people actually did
y = 2 * x + 1.5 * u + rng.normal(0, 1, n)  # true effect of x is 2

naive = sm.OLS(y, sm.add_constant(x)).fit().params[1]
fit = IV2SLS(y, sm.add_constant(x), sm.add_constant(z)).fit()
print(f"plain slope = {naive:.2f}, IV effect = {fit.params[1]:.2f} (se {fit.bse[1]:.2f})")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Spotify', year: 2023,
      question: 'How do you measure a feature when every user must be allowed to use it?',
      whatTheyDid: 'Spotify describes running an "encouragement design": the feature is switched on for everyone, but a randomly chosen group sees a banner nudging them to use it. It uses the instrumental variables estimator to turn the nudge into the effect of using the feature.',
      outcome: 'It notes that the estimate applies to the users the nudge moves, and needs more users for the same statistical power.',
      sourceTitle: 'Encouragement Designs and Instrumental Variables for A/B Testing (Spotify Engineering)',
      sourceUrl: 'https://engineering.atspotify.com/2023/8/encouragement-designs-and-instrumental-variables-for-a-b-testing',
    },
  ],
  repos: [
    { fullName: 'bashtage/linearmodels', role: 'implements', module: 'linearmodels.iv.IV2SLS' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.sandbox.regression.gmm.IV2SLS' },
  ],
  sandbox: {
    kind: 'iv', mode: 'real', headline: 'effect',
    prep: ["Mark who got the nudge and who got the change as separate columns.","Check that the nudge really moved the change rate.","Drop rows with a missing result."],
    params: [
      { key: 'effect', label: 'True effect of X on Y', min: -3, max: 5, step: 0.5, default: 2, meaning: "The real effect of the change on the result.", fromData: 'Use the result column: compare averages between rows with high and low values of the instrument column.' },
      { key: 'hidden', label: 'Hidden factor strength', min: 0, max: 3, step: 0.25, default: 1.5, meaning: "How strongly a hidden factor drives both the change and the result.", fromData: 'Pick the closest recorded column as a proxy for motivation or intent you did not record.' },
      { key: 'strength', label: 'Nudge strength', min: 0.2, max: 3, step: 0.1, default: 1.5, meaning: "How strongly the nudge moves people toward the change.", fromData: "Difference in the change rate between nudged and not-nudged people in your file." },
      { key: 'n', label: 'Number of people', min: 30, max: 500, step: 10, default: 200, meaning: "How many people you have.", fromData: "Row count of your file." },
      { key: 'noise', label: "Person-to-person swings", min: 0, max: 3, step: 0.25, default: 1, meaning: "Unexplained swings in the result from person to person", fromData: "Spread of the result column among people with the same change and nudge." },
    ],
    labels: { effect: 'IV effect', naive: 'Plain slope', se: 'Standard error', firstStageF: 'Nudge strength (F)', tstat: 'Effect ÷ error' },
    compute: (p, rng) => {
      const n = Math.round(p.n), z: number[] = [], x: number[] = [], y: number[] = [];
      for (let i = 0; i < n; i++) {
        const zi = rng.next() < 0.5 ? 0 : 1, u = rng.normal(), e1 = rng.normal(), e2 = rng.normal();
        const xi = p.strength * zi + 0.5 * p.hidden * u + 0.5 * e1;
        z.push(zi); x.push(xi); y.push(p.effect * xi + p.hidden * u + p.noise * e2);
      }
      const r = iv(y, x, z);
      const chart = Number.isFinite(r.effect) ? {
        type: 'bars' as const,
        bars: [{ label: 'True effect', value: p.effect }, { label: 'Plain slope', value: r.naive }, { label: 'IV effect', value: r.effect }],
      } : undefined;
      return { values: { effect: r.effect, naive: r.naive, se: r.se, p: r.p, firstStageF: r.firstStageF, tstat: zOf(r.effect, r.se) }, chart };
    },
  },
};
export default detail;
