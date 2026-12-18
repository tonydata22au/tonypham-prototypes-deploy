import type { MethodDetail } from '../../types';
import { barsOf, closerRules, mean, sigmoid, tex } from '../sim';

const detail: MethodDetail = {
  id: 'tmle',
  analogy: 'A chef makes a soup from a recipe (the result model). A taster then checks which kinds of diner the soup suits least, and adjusts the seasoning just for them. The final soup is built to get the one number you care about right.',
  formula: {
    latex: '\\hat{\\tau} = \\dfrac{1}{n}\\sum_i \\big[\\hat{m}_1^{*}(X_i) - \\hat{m}_0^{*}(X_i)\\big], \\quad \\hat{m}_a^{*} = \\hat{m}_a + \\sym{eps}{\\hat{\\varepsilon}}\\,\\sym{h}{H(a, X_i)}',
    symbols: {
      eps: 'A single nudge number, fitted from the data, that pushes the result model towards the effect you want',
      h: 'A weight built from the chance of getting the change: 1 over the chance for changed people, minus 1 over the chance of not changing for the rest',
    },
    substituted: (o) => `\\hat{\\tau} = ${tex(o.values.tmle)}`,
  },
  howToUse: {
    inputs: ['A yes/no column for who got the change', 'A result column', 'Before-columns that drove both who got the change and the result'],
    steps: [
      'Fit a first model of the result and a model of the chance of getting the change.',
      'Build the weight H from the chance model. Fit the one nudge number on the leftover errors of the result model.',
      'Update both predictions (change and no change) by the nudge times H.',
      'Average the updated gap over everyone. Report it with the error range from the same step.',
    ],
  },
  keyMetrics: [
    { name: 'TMLE effect', range: 'any number, in the units of your result', meaning: 'The average effect of the change after the nudge. Right if either model is right.' },
    { name: 'Size of the nudge', range: 'any number; near 0 means the first model was already on target', meaning: 'How far the update moved the result model. A big nudge shows the first model missed.' },
    { name: 'Error range', range: '0 upwards', meaning: 'How uncertain the effect is. Built from the same data, so no extra step is needed.' },
  ],
  benefits: [
    'Right if at least one of the two models is right.',
    'Gives an error range from the same step, with no extra work.',
    'Pairs well with flexible machine-learning models, with an error range that stays valid.',
  ],
  interpretingResults: {
    rules: closerRules(
      'the targeted estimate beats the plain result-model answer: the update fixed a model miss',
      'the plain result-model answer is closer: the update added noise, so check for extreme chances',
      'the two answers agree: the first model was already close, or mixing-up is mild'),
    answerTheQuestion: 'Yes, the change likely moved the result if the TMLE effect is clearly away from 0 and its error range excludes 0. This assumes you measured every factor that drove both.',
    nextAction: 'Report the plain model answer and the TMLE answer side by side. If they differ a lot, check for people with chances near 0 or 1 before trusting either.',
  },
  watchOutFor: [
    'It still cannot fix a hidden factor you did not measure, and it is still wrong if both models are poor.',
    'Chances near 0 or 1 make the weight huge. Trim them.',
    'This page shows the update for a number result. For a yes/no result, do the update on the log-odds scale so predictions stay between 0 and 1.',
    'With flexible models, fit on different slices of the data (cross-fitting) or the error range is too narrow.',
  ],
  fitsWhen: ['You have observational data and want a safety net: right if either model is right.', 'Your result is a number, such as spend or order value.', 'You plan to use flexible machine-learning models and still want a valid error range.'],
  assumptions: [
    { text: 'You measured every factor that drove both who got the change and the result.' },
    { text: 'Nobody has a chance of exactly 0 or 1 of getting the change.' },
    { text: 'Both groups have enough people to fit both models.', check: 'min-rows-per-group' },
    { text: 'You have no duplicate people in the file.', check: 'no-duplicates' },
  ],
  alternatives: [
    { id: 'aipw', pickWhen: 'When you want a simpler blend of two models and do not need the extra update step.' },
    { id: 'double-ml', pickWhen: 'When there are many columns with curved links and you want machine learning to adjust for them.' },
    { id: 'iptw', pickWhen: 'When you trust your model of who got the change and want the simplest weighting method.' },
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import LinearRegression, LogisticRegression

rng = np.random.default_rng(42)
n = 5000
w = rng.normal(0, 1, (n, 2))
g_true = 1 / (1 + np.exp(-(0.8 * w[:, 0] + 1.2 * (w[:, 1] ** 2 - 1))))
a = (rng.random(n) < g_true).astype(int)
y = 3.0 * a + 2.0 * w[:, 0] + 3.0 * w[:, 1] ** 2 + rng.normal(0, 1, n)   # true effect = 3
truth = 3.0

# 1. initial result model (too simple: it misses the curve in w[:, 1]) and chance-of-change model
q = LinearRegression().fit(np.column_stack([a, w]), y)
q1, q0 = (q.predict(np.column_stack([np.full(n, v), w])) for v in (1, 0))
wg = np.column_stack([w[:, 0], w[:, 1] ** 2])   # the chance model gets the curve right
g = np.clip(LogisticRegression().fit(wg, a).predict_proba(wg)[:, 1], 0.01, 0.99)

# 2. targeting step: nudge the result model along H(1) = 1/g, H(0) = -1/(1-g)
h = np.where(a == 1, 1 / g, -1 / (1 - g))
qa = np.where(a == 1, q1, q0)
eps = np.sum(h * (y - qa)) / np.sum(h ** 2)       # one nudge number, fitted on the leftover errors
q1s = q1 + eps / g
q0s = q0 - eps / (1 - g)

# 3. average the updated gap, with a standard error from the influence curve
est = (q1s - q0s).mean()
ic = h * (y - np.where(a == 1, q1s, q0s)) + q1s - q0s - est
print(f"plain result model  = {(q1 - q0).mean():.3f}")
print(f"TMLE effect         = {est:.3f} (se {ic.std(ddof=1) / np.sqrt(n):.3f})")
print(f"true effect         = {truth:.3f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Did a retention call lower churn, when the team called mostly customers who looked at risk?',
      whatTheyDid: 'An analyst models churn from customer history, models who got the call, and updates the churn model once so it targets the average effect. The answer holds if either model is right.',
    },
    {
      kind: 'typical',
      question: 'Did a discount raise repeat purchase (yes/no), when it went to frequent buyers?',
      whatTheyDid: 'The analyst fits a yes/no model of repeat purchase and a model of who got the discount, then runs the update step. The effect is a gap in the chance of buying again.',
    },
  ],
  repos: [
    { fullName: 'tlverse/tmle3', role: 'implements', module: 'tmle3 (R)' },
    { fullName: 'uber/causalml', role: 'implements', module: 'causalml.inference.meta.TMLELearner' },
  ],
  sandbox: {
    kind: 'tmle', mode: 'illustrative', headline: 'tmle',
    prep: ['Mark who got the change as a yes-no column.', 'Keep only columns measured before the change.', 'Split your rows into two halves so models are fitted on one and scored on the other.'],
    params: [
      { key: 'effect', label: 'True effect of the change', min: -5, max: 8, step: 0.5, default: 3, meaning: 'The real effect of the change on the result.', fromData: 'Use the result column: compare its average for changed and unchanged rows, adjusted for the before-columns.' },
      { key: 'confounding', label: 'How much keen people opt in', min: 0, max: 4, step: 0.25, default: 2, meaning: 'How much keen people are more likely to opt in and to do well.', fromData: 'Gap in a before-column, such as past spend, between people with and without the change.' },
      { key: 'omodel', label: 'Result model quality (1 = right)', min: 0, max: 1, step: 0.25, default: 0, meaning: 'How well the first result model fits (1 is right).', fromData: 'Count the before-columns you feed in; check how well they predict the result column on rows held back.' },
      { key: 'pmodel', label: 'Chance model quality (1 = right)', min: 0, max: 1, step: 0.25, default: 1, meaning: 'How well the model of who got the change fits (1 is right).', fromData: 'Count the before-columns you feed in; check how well they predict the column marking who got the change.' },
      { key: 'n', label: 'Number of people', min: 100, max: 2000, step: 100, default: 1000, meaning: 'How many people you have.', fromData: 'Row count of your file.' },
    ],
    labels: { tmle: 'Targeted effect', reg: 'Result model only', nudge: 'Size of the nudge', closer: 'Closer to truth than the plain result model' },
    compute: (p, rng) => {
      const n = Math.round(p.n), x: number[] = [], t: number[] = [], y: number[] = [];
      for (let i = 0; i < n; i++) {
        const xi = rng.normal(), ti = rng.next() < sigmoid(p.confounding * xi) ? 1 : 0;
        x.push(xi); t.push(ti); y.push(p.effect * ti + 2 * xi + rng.normal());
      }
      const g = x.map((v) => Math.min(0.95, Math.max(0.05, sigmoid(p.confounding * p.pmodel * v))));
      const slope = 2 * p.omodel;
      const arm = (a: number) => { const r = y.filter((_, i) => t[i] === a).map((v) => v); const xs = x.filter((_, i) => t[i] === a); return r.length ? mean(r) - slope * mean(xs) : 0; };
      const a1 = arm(1), a0 = arm(0);
      const reg = a1 - a0;
      // one linear nudge along H = A/g - (1-A)/(1-g), fitted on the result model's leftover errors
      let num = 0, den = 0;
      for (let i = 0; i < n; i++) {
        const h = t[i] / g[i] - (1 - t[i]) / (1 - g[i]), q = (t[i] ? a1 : a0) + slope * x[i];
        num += h * (y[i] - q); den += h * h;
      }
      const eps = den > 1e-9 ? num / den : 0;
      const tmle = reg + eps * mean(g.map((v) => 1 / v + 1 / (1 - v)));
      const closer = Math.abs(reg - p.effect) - Math.abs(tmle - p.effect);
      return { values: { tmle, reg, nudge: eps, closer }, chart: barsOf([['True effect', p.effect], ['Result model', reg], ['Targeted', tmle]]) };
    },
  },
};
export default detail;
