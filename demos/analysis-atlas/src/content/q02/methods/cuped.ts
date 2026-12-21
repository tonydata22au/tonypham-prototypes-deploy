import { cuped } from '../../../lib/stats/multiple';
import type { MethodDetail } from '../../types';
import { barsChart, pRules, pools, tex } from '../sim';

const detail: MethodDetail = {
  id: 'cuped',
  analogy: 'You want to know whether a new diet changes weight, but people start at very different weights. If you compare only end weights, that spread drowns the small effect. If you instead compare how much each person changed from their own starting weight, most of the spread disappears. CUPED does the same with any measure you have from before the test: it removes the part of each person\'s result that their past already explains, and leaves a much cleaner comparison.',
  formula: {
    latex: '\\begin{aligned} \\sym{y}{Y^{*}} &= Y - \\sym{theta}{\\theta}\\,(X - \\bar X), \\qquad \\theta = \\dfrac{\\mathrm{Cov}(X, Y)}{\\mathrm{Var}(X)} \\\\ \\mathrm{Var}(Y^{*}) &= \\left(1 - \\sym{rho}{\\rho^{2}}\\right)\\mathrm{Var}(Y) \\end{aligned}',
    symbols: {
      y: 'The cleaned-up result for one person: their test-period value with the part their past explains taken out',
      theta: 'How strongly the past value predicts the test-period value, per unit',
      rho: 'The correlation between the past value and the test-period value. The share of noise removed is ρ²',
    },
    substituted: (o) => `\\theta = ${tex(o.values.theta)},\\ \\ \\text{noise removed} = ${tex(100 * o.values.varReduction, 0)}\\%,\\ \\ p = ${tex(o.values.p, 4)}`,
  },
  howToUse: {
    inputs: ['A result for each person during the test (such as spend)', 'The same measure for each person from before the test started', 'Random assignment to the groups'],
    steps: [
      'Pool both groups and measure how closely the past value predicts the test-period value (this gives θ).',
      'For each person, subtract θ times how far their past value was from the average.',
      'Compare the groups on the cleaned-up values with an ordinary t-test.',
    ],
  },
  keyMetrics: [
    { name: 'Noise removed (ρ²)', range: '0 to 1', meaning: 'The share of the noise that the past value explains. 0.5 means half the noise is gone.' },
    { name: 'Error bar before and after', range: 'positive numbers', meaning: 'A smaller error bar means a smaller difference becomes visible with the same number of people.' },
    { name: 'p-value', range: '0 to 1', meaning: 'Whether the cleaned-up difference is bigger than luck. Compare it with the plain p-value to see the gain.' },
  ],
  benefits: [
    'Cuts the noise in an experiment without needing more people, sometimes by half.',
    'Does not change what the test measures. The average effect stays the same, only more precisely.',
    'Simple to add on top of a normal A/B test, and easy to explain.',
  ],
  interpretingResults: {
    rules: pRules(
      'after removing what each person\'s past explains, the groups differ by more than luck usually explains',
      'no clear difference even with the noise cut: the effect is small or absent',
    ),
    answerTheQuestion: 'Yes, the change had an effect when the p-value is small. The estimate is the same as an ordinary test, just more precise.',
    nextAction: 'Compare the error bar and the p-value with the plain test. If the gain is small, the past measure is not predictive enough: try one that is more closely linked to the result.',
  },
  watchOutFor: [
    'The past value must be measured before the test started. A value that the change itself can alter makes the answer wrong.',
    'It only helps when the past value predicts the result. With a correlation near zero there is no gain.',
    'People without past data (new users) get no adjustment. Handle them with a plain average, not by dropping them.',
    'Groups must be assigned at random. CUPED reduces noise; it does not fix a biased split.',
  ],
  fitsWhen: [
    "Your A/B test is too noisy and you want an answer without more people.",
    "You have each user's behaviour from before the test.",
    "You want a method that is easy to add and easy to explain.",
  ],
  assumptions: [
    { text: "Most users have a past value. Users with no history, such as new users, get no adjustment.", check: 'few-missing' },
    { text: "The result is a real measurement, such as spend or minutes, where an average makes sense.", check: 'interval-scale' },
    { text: "The past value was measured before the test started and the change cannot alter it." },
    { text: "Users were assigned to groups at random." },
  ],
  alternatives: [
    { id: "ancova", pickWhen: "When you want to adjust for a starting level in a study that was not randomised." },
    { id: "two-sample-t-test", pickWhen: "When you have no past data for your users." },
  ],
  cues: { sql: "SELECT user_id, variant, spend_during_test, spend_before_test FROM user_metrics;" },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
n = 500
x = rng.normal(50, 10, 2 * n)                                  # spend before the test
treat = np.repeat([0, 1], n)
y = 0.8 * x + rng.normal(0, 6, 2 * n) + 2.0 * treat            # spend during the test, +2 from the change

theta = np.cov(x, y)[0, 1] / np.var(x, ddof=1)
y_adj = y - theta * (x - x.mean())
plain = stats.ttest_ind(y[treat == 1], y[treat == 0], equal_var=False)
cleaned = stats.ttest_ind(y_adj[treat == 1], y_adj[treat == 0], equal_var=False)
print(f"theta = {theta:.2f}")
print(f"plain:   t = {plain.statistic:.2f}, p = {plain.pvalue:.4g}")
print(f"CUPED:   t = {cleaned.statistic:.2f}, p = {cleaned.pvalue:.4g}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Microsoft (Bing)', year: 2013,
      question: 'How can Bing detect small changes in online experiments more precisely without sending more users to them?',
      whatTheyDid: 'Researchers at Microsoft proposed CUPED, which uses each user\'s data from the period before the experiment to reduce metric variability. They applied it to Bing\'s experimentation system.',
      outcome: 'On Bing\'s experimentation system the paper reports variance reduced by about 50%.',
      sourceTitle: 'Improving the Sensitivity of Online Controlled Experiments by Utilizing Pre-Experiment Data (ExP Platform)',
      sourceUrl: 'https://exp-platform.com/cuped/',
    },
    {
      kind: 'typical',
      question: 'How can a search engine see the effect of a small change in an online experiment sooner, without sending more traffic to it?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'spotify/confidence', role: 'implements', module: 'spotify_confidence.ZTestLinreg' },
  ],
  sandbox: {
    prep: ["Join each user's result during the test to the same measure from before the test.", "Keep users with no history in the data and flag them.", "Check users were split by random assignment."],
    kind: 'cuped', mode: 'real', headline: 'p',
    params: [
      { key: 'rho', label: 'How well the past predicts the result', min: 0, max: 0.95, step: 0.05, default: 0.7, meaning: "How well a user's past value predicts their test result.", fromData: "The correlation between the before-test and during-test columns, CORREL in a spreadsheet." },
      { key: 'effect', label: 'True effect of the change', min: 0, max: 6, step: 0.5, default: 2, meaning: "How much the change truly lifts the result.", fromData: "Average of the test group minus average of the control group." },
      { key: 'n', label: 'People per group', min: 20, max: 100, step: 10, default: 60, meaning: "How many users each group has.", fromData: "Count the users for each variant." },
      { key: 'sd', label: 'Spread of the measure', min: 5, max: 20, step: 5, default: 10, meaning: "How much results vary from user to user.", fromData: "The standard deviation of the during-test column." },
    ],
    labels: { p: 'p-value with CUPED', naiveP: 'p-value without', varReduction: 'Noise removed', theta: 'θ', se: 'Error bar with CUPED', naiveSe: 'Error bar without' },
    compute: (p, rng) => {
      const [xc, ec, xt, et] = pools(rng, 4), k = Math.round(p.n), mix = Math.sqrt(1 - p.rho ** 2);
      const group = (x: number[], e: number[], lift: number) => ({
        x: x.slice(0, k).map((v) => 50 + p.sd * v),
        y: x.slice(0, k).map((v, i) => 50 + p.sd * (p.rho * v + mix * e[i]) + lift),
      });
      const c = group(xc, ec, 0), t = group(xt, et, p.effect), r = cuped(c.y, c.x, t.y, t.x);
      return {
        values: { p: r.p, naiveP: r.naiveP, varReduction: r.varReduction, theta: r.theta, se: r.se, naiveSe: r.naiveSe },
        chart: barsChart([['Error bar without CUPED', r.naiveSe], ['Error bar with CUPED', r.se]]),
      };
    },
  },
};
export default detail;
