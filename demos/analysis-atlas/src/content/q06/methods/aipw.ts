import type { MethodDetail } from '../../types';
import { barsOf, closerRules, confounded, mean, sigmoid } from '../sim';

const detail: MethodDetail = {
  id: 'aipw',
  analogy: 'Two friends each give you a taxi-fare estimate: one from the route, one from past rides. Either can be wrong. This method blends them so that if at least one friend is right, your final number is right.',
  formula: {
    latex: '\\hat{\\tau} = \\dfrac{1}{n}\\sum_i \\Big[\\sym{m1}{\\hat{m}_1(X_i)} - \\hat{m}_0(X_i) + \\dfrac{\\sym{t}{T_i}\\,(Y_i - \\hat{m}_1(X_i))}{\\sym{e}{\\hat{e}(X_i)}} - \\dfrac{(1-T_i)\\,(Y_i - \\hat{m}_0(X_i))}{1-\\hat{e}(X_i)}\\Big]',
    symbols: {
      m1: 'What a model of the result predicts for this person if they get the change (m0: if they do not)',
      t: 'Whether the person got the change (1) or not (0)',
      e: 'The predicted chance the person got the change',
    },
  },
  howToUse: {
    inputs: ['A yes/no column for who got the change', 'A result column', 'Before-columns that drove both who got the change and the result'],
    steps: [
      'Fit a model of the result for each group, and a model of who got the change.',
      'For each person, take the outcome-model prediction of the gap, then correct it with the leftover error weighted by the chance model.',
      'Average over everyone. Compare with the outcome-model-only and weighting-only answers.',
    ],
  },
  keyMetrics: [
    { name: 'AIPW effect', range: 'any number, in the units of your result', meaning: 'The average effect, right if either the result model or the chance model is right.' },
    { name: 'Outcome-model-only effect', range: 'any number', meaning: 'What you get from the result model alone. Wrong if that model is wrong.' },
    { name: 'Weighting-only effect', range: 'any number', meaning: 'What you get from the chance model alone. Wrong if that model is wrong.' },
  ],
  benefits: [
    'Two chances to be right: one good model is enough.',
    'Works well with flexible machine-learning models when combined with cross-fitting.',
    'Usually more precise than weighting alone.',
  ],
  interpretingResults: {
    rules: closerRules(
      'the blended estimate beats the weaker single-model estimate: one good model was enough',
      'the blended estimate is no better than the weaker one: both models are off',
      'the three estimates agree: both models are close to right, or mixing-up is mild'),
    answerTheQuestion: 'Yes, the change likely moved the result if the blended effect is clearly away from 0 and agrees with at least one of the two single-model answers.',
    nextAction: 'Report all three answers side by side. If they disagree a lot, improve the models before trusting any of them.',
  },
  watchOutFor: [
    'It still cannot fix a hidden factor you did not measure.',
    'If both models are wrong, the blend can be wrong too.',
    'Chances near 0 or 1 make the correction term huge. Trim them.',
    'With flexible models, fit them on different slices of the data (cross-fitting) or the answer is too rosy.',
  ],
  fitsWhen: ["You want a safety net: the answer holds if either model is right.","You plan to use flexible machine-learning models.","You want a more precise answer than weighting alone."],
  assumptions: [
    {text: "You measured every factor that drove both who got the change and the result."},
    {text: "Nobody has a chance of exactly 0 or 1 of getting the change."},
    {text: "Both groups have enough people to fit both models.", check: "min-rows-per-group"},
    {text: "The result is a number you can average.", check: "interval-scale"},
  ],
  alternatives: [
    { id: "iptw", pickWhen: "When you want a simpler method and trust your model of who got the change." },
    { id: "double-ml", pickWhen: "When there are many columns with curved links and you want machine learning to adjust for them." },
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LinearRegression, LogisticRegression

rng = np.random.default_rng(42)
n = 3000
x = rng.normal(0, 1, (n, 1))
t = (rng.random(n) < 1 / (1 + np.exp(-1.5 * x[:, 0]))).astype(int)
y = 3 * t + 2 * x[:, 0] + rng.normal(0, 1, n)       # true effect is 3

e = np.clip(LogisticRegression().fit(x, t).predict_proba(x)[:, 1], 0.02, 0.98)
m1 = LinearRegression().fit(x[t == 1], y[t == 1]).predict(x)
m0 = LinearRegression().fit(x[t == 0], y[t == 0]).predict(x)
psi = m1 - m0 + t * (y - m1) / e - (1 - t) * (y - m0) / (1 - e)
print(f"AIPW effect = {psi.mean():.2f} (se {psi.std(ddof=1) / np.sqrt(n):.2f})")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'LinkedIn', year: 2019,
      question: 'Does a member\'s contribution (a post, comment, like or message) make them visit LinkedIn more often, without running an A/B test?',
      whatTheyDid: 'The authors used historical data for several million LinkedIn members. They combined propensity weighting with regression in a doubly robust estimator and compared it with correlation, weighting-only and fixed-effects models.',
      sourceTitle: 'Causal inference from observational data: Estimating the effect of contributions on visitation frequency at LinkedIn (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1903.07755',
    },
    {
      kind: 'typical',
      question: 'Did a free-shipping offer raise repeat orders, when the offer went mostly to frequent buyers?',
      whatTheyDid: 'An analyst models repeat orders for offered and not-offered customers, models who got the offer, and combines the two so the answer holds if either model is right.',
    },
  ],
  repos: [
    { fullName: 'py-why/EconML', role: 'implements', module: 'econml.dr.DRLearner' },
    { fullName: 'uber/causalml', role: 'implements', module: 'causalml.inference.meta.BaseDRLearner' },
  ],
  sandbox: {
    kind: 'aipw', mode: 'illustrative', headline: 'aipw',
    prep: ["Mark who got the change as a yes-no column.","Keep only columns measured before the change.","Split your rows into two halves so models are fitted on one and scored on the other."],
    params: [
      { key: 'effect', label: 'True effect of the change', min: -5, max: 8, step: 0.5, default: 3, meaning: "The real effect of the change on the result.", fromData: 'Use the result column: compare its average for changed and unchanged rows, adjusted for the before-columns.' },
      { key: 'confounding', label: 'How much keen people opt in', min: 0, max: 4, step: 0.25, default: 2, meaning: "How much keen people are more likely to opt in and to do well.", fromData: "Gap in a before-column, such as past spend, between people with and without the change." },
      { key: 'omodel', label: 'Result model quality (1 = right)', min: 0, max: 1, step: 0.25, default: 1, meaning: "How well the result model fits (1 is right).", fromData: 'Count the before-columns you feed in; check how well they predict the result column on rows held back.' },
      { key: 'pmodel', label: 'Chance model quality (1 = right)', min: 0, max: 1, step: 0.25, default: 0, meaning: "How well the model of who got the change fits (1 is right).", fromData: 'Count the before-columns you feed in; check how well they predict the column marking who got the change.' },
      { key: 'n', label: 'Number of people', min: 100, max: 2000, step: 100, default: 1000, meaning: "How many people you have.", fromData: "Row count of your file." },
    ],
    labels: { aipw: 'Blended effect', reg: 'Result model only', ipw: 'Weighting only', closer: 'Closer to truth than the weaker single model' },
    compute: (p, rng) => {
      const d = confounded({ n: p.n, effect: p.effect, confounding: p.confounding, noise: 1 }, rng);
      const eh = d.x.map((x) => Math.min(0.98, Math.max(0.02, sigmoid(p.confounding * p.pmodel * x))));
      const slope = 2 * p.omodel;
      const arm = (a: number) => mean(d.y.map((y, i) => (d.t[i] === a ? y - slope * d.x[i] : NaN)).filter(Number.isFinite));
      const a1 = arm(1), a0 = arm(0);
      const reg = a1 - a0;
      const ipw = mean(d.y.map((y, i) => (d.t[i] * y) / eh[i] - ((1 - d.t[i]) * y) / (1 - eh[i])));
      const aipw = mean(d.y.map((y, i) => {
        const m1 = a1 + slope * d.x[i], m0 = a0 + slope * d.x[i];
        return m1 - m0 + (d.t[i] * (y - m1)) / eh[i] - ((1 - d.t[i]) * (y - m0)) / (1 - eh[i]);
      }));
      const worse = Math.max(Math.abs(reg - p.effect), Math.abs(ipw - p.effect));
      return { values: { aipw, reg, ipw, closer: worse - Math.abs(aipw - p.effect) }, chart: barsOf([['True effect', p.effect], ['Result model', reg], ['Weighting', ipw], ['Blended', aipw]]) };
    },
  },
};
export default detail;
