import type { MethodDetail } from '../../types';
import { barsOf, tex } from '../sim';

/** Least-squares effect of t on y after removing the straight-line part of x from both. Illustrative, not the page's tested stats. */
function adjusted(t: number[], y: number[], x: number[]) {
  const n = t.length, mt = t.reduce((a, v) => a + v, 0) / n, my = y.reduce((a, v) => a + v, 0) / n, mx = x.reduce((a, v) => a + v, 0) / n;
  let sxx = 0, sxt = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxt += (x[i] - mx) * (t[i] - mt); sxy += (x[i] - mx) * (y[i] - my); }
  const bt = sxx > 1e-9 ? sxt / sxx : 0, by = sxx > 1e-9 ? sxy / sxx : 0;
  const tr = t.map((v, i) => v - mt - bt * (x[i] - mx)), yr = y.map((v, i) => v - my - by * (x[i] - mx));
  const stt = tr.reduce((a, v) => a + v * v, 0), sty = tr.reduce((a, v, i) => a + v * yr[i], 0);
  if (stt < 1e-9) return { tau: 0, z: 0 };
  const tau = sty / stt, rss = yr.reduce((a, v, i) => a + (v - tau * tr[i]) ** 2, 0), se = Math.sqrt(rss / Math.max(1, n - 3) / stt);
  return { tau, z: se > 1e-9 ? tau / se : 0 };
}

const detail: MethodDetail = {
  id: 'refutation-tests',
  analogy: 'A doctor says a pill cured your cough. You hand a sugar pill to the same patients and check that nothing happens. You also look at something the pill cannot touch, such as hair length. If hair changes too, something else is going on.',
  formula: {
    latex: '\\sym{tp}{\\hat{\\tau}_{\\text{placebo}}} = \\dfrac{1}{\\sym{K}{K}}\\sum_{k=1}^{K} \\hat{\\tau}\\big(\\sym{pk}{\\pi_k}(T),\\, Y,\\, \\sym{X}{X}\\big)',
    symbols: {
      K: 'How many times you shuffle and re-run the estimate',
      pk: 'One random shuffle of who got the change, so the fake change has no link to the result',
      X: 'The before-columns you adjust for',
      tp: 'The average effect you get when the real change is swapped for a fake one. A sound analysis gives about 0.',
    },
    substituted: (o) => `\\hat{\\tau}_{\\text{placebo}} = ${tex(o.values.shuffled)}`,
  },
  howToUse: {
    inputs: ['Your finished effect estimate, with the data and method behind it', 'A yes/no column for who got the change and a result column', 'An outcome the change cannot affect, if you have one (a "negative control")'],
    steps: [
      'Re-run your analysis with the change column shuffled at random, many times. The effect should be about 0.',
      'Re-run it on an outcome the change cannot affect. The effect should again be about 0.',
      'Re-run it after adding a random extra column, and on a random 80% of rows. The effect should hardly move.',
      'List every test that failed. A failure points to a flaw in the design, not just the numbers.',
    ],
  },
  keyMetrics: [
    { name: 'Fake-treatment effect', range: 'any number; about 0 is a pass', meaning: 'The effect your method finds when the change is made up. A clear gap from 0 means the method invents effects.' },
    { name: 'Unaffected-outcome effect', range: 'any number; about 0 is a pass', meaning: 'The effect on a result the change cannot touch. A clear gap from 0 points to a hidden factor.' },
    { name: 'Shift under small changes', range: '0 upwards, in the units of your result', meaning: 'How far the estimate moves after adding a random column or dropping some rows. A big shift means a fragile result.' },
  ],
  benefits: [
    'Catches broken set-ups that a good-looking effect hides.',
    'Needs no new data, only re-runs of the same analysis.',
    'Works with any effect-estimation method.',
    'A negative-control test can reveal a hidden factor that no other check on the data can.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rule of thumb, the effect on the unaffected outcome is more than 2 standard errors from 0', metric: 'ncZ', op: 'abs-gte', value: 2, means: 'warning: something other than the change moves both groups apart, so the main estimate is likely biased' },
      { when: 'as a rule of thumb, the effect on the unaffected outcome is within 2 standard errors of 0', metric: 'ncZ', op: 'abs-lt', value: 2, means: 'no warning from this test, which is not proof that no hidden factor exists' },
    ],
    answerTheQuestion: 'The estimate survives if every fake test lands near 0 and every small change leaves it nearly unmoved. Passing does not prove the cause, but failing shows a problem.',
    nextAction: 'Report each test and its result beside the main estimate. If a test fails, fix the design (add the missing factor, change the comparison group) before you share the number.',
  },
  watchOutFor: [
    'A fake-treatment test passes even when a hidden factor biases the estimate, because shuffling destroys the hidden factor too. Pair it with an unaffected-outcome test.',
    'A negative-control outcome only helps if the hidden factor you fear also drives it. Pick it with care.',
    'Passing a test does not prove the effect is causal. It only fails to find a flaw.',
    'A test with few rows can pass by chance. Judge the size of the gap, not just the sign.',
  ],
  fitsWhen: ['You already have a causal estimate and want to stress-test it.', 'You have an outcome the change cannot affect.', 'You need to show a reviewer that the result is not a fluke of the method.'],
  assumptions: [
    { text: 'You have a finished causal analysis that you can re-run.' },
    { text: 'The unaffected outcome you pick shares the hidden factors you fear but is not changed by the treatment.' },
    { text: 'You have enough rows for a re-run to give a steady answer.', check: 'min-rows' },
    { text: 'The result is a number you can average.', check: 'interval-scale' },
  ],
  alternatives: [
    { id: 'e-value', pickWhen: 'When you cannot re-run the data and want one number for how strong a hidden factor would need to be.' },
    { id: 'causal-dags', pickWhen: 'When you want to draw out which factors to adjust for before testing the result.' },
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
n = 2000
x = rng.normal(0, 1, n)                              # a measured factor
u = rng.normal(0, 1, n)                              # a hidden factor you could not record
t = (rng.random(n) < 1 / (1 + np.exp(-(x + u)))).astype(float)
y = 3 * t + 2 * x + 1.5 * u + rng.normal(0, 1, n)    # true effect is 3
y_control = 2 * x + 1.5 * u + rng.normal(0, 1, n)    # an outcome the change cannot affect

def effect(t, y):
    X = sm.add_constant(np.column_stack([t, x]))
    return sm.OLS(y, X).fit().params[1]

print(f"real estimate        = {effect(t, y):.2f}  (true effect is 3)")
print(f"fake treatment       = {np.mean([effect(rng.permutation(t), y) for _ in range(100)]):.2f}  (near 0 is a pass)")
print(f"unaffected outcome   = {effect(t, y_control):.2f}  (near 0 is a pass; far from 0 flags a hidden factor)")
idx = rng.choice(n, int(0.8 * n), replace=False)
sub = sm.OLS(y[idx], sm.add_constant(np.column_stack([t[idx], x[idx]]))).fit().params[1]
print(f"80% of rows          = {sub:.2f}  (should match the real estimate)")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A loyalty programme looks like it lifted spend by 12%. Is the estimate sound?',
      whatTheyDid: 'An analyst shuffles who joined and re-runs the model (the effect drops to about 0). They also test the effect on spend from 12 months before joining, which the programme could not have changed. A clear effect there shows keen shoppers joined, so the 12% is inflated.',
    },
    {
      kind: 'typical',
      question: 'A new onboarding flow seems to cut churn. Can the team trust it?',
      whatTheyDid: 'The team re-runs the estimate with a random extra column and on 80% of customers. Both leave the effect almost unchanged. A fake outcome also gives about 0, so they report the result with those checks listed.',
    },
  ],
  repos: [
    { fullName: 'py-why/dowhy', role: 'implements', module: 'dowhy.CausalModel.refute_estimate' },
  ],
  keyPaper: {
    title: 'DoWhy: An End-to-End Library for Causal Inference',
    authors: 'Amit Sharma, Emre Kiciman',
    year: 2020,
    url: 'https://arxiv.org/abs/2011.04216',
  },
  sandbox: {
    kind: 'refutation-tests', mode: 'illustrative', headline: 'ncZ',
    prep: ['Mark who got the change as a yes-no column.', 'Pick a result the change cannot affect, such as the same measure from before the change.', 'Keep one measured factor to adjust for, as your main analysis does.'],
    params: [
      { key: 'effect', label: 'True effect of the change', min: 0, max: 8, step: 0.5, default: 3, meaning: 'The real effect of the change on the result.', fromData: 'Use the result column: compare its average for changed and unchanged rows, adjusted for your before-columns.' },
      { key: 'hidden', label: 'Pull of the hidden factor on who gets the change', min: 0, max: 2, step: 0.25, default: 1, meaning: 'How much a factor you could not record makes people more likely to get the change and to do well.', fromData: 'Gap in a before-column you wish you had, such as keenness, between people with and without the change.' },
      { key: 'control', label: 'Hidden factor link to the unaffected outcome', min: 0, max: 2, step: 0.25, default: 1, meaning: 'How much the same hidden factor also moves the outcome that the change cannot affect.', fromData: 'Use a column measured before the change, such as last year\'s spend, and see whether it differs between the two groups.' },
      { key: 'noise', label: 'Random scatter in the result', min: 0.5, max: 3, step: 0.25, default: 1, meaning: 'How much the result varies from person to person for no clear reason.', fromData: 'Spread of the result column among people with the same before-columns, from a quick chart by group.' },
      { key: 'n', label: 'Number of people', min: 200, max: 2000, step: 200, default: 1000, meaning: 'How many people you have.', fromData: 'Row count of your file.' },
    ],
    labels: { shuffled: 'Fake-treatment effect', nc: 'Unaffected-outcome effect', ncZ: 'Unaffected-outcome effect, in standard errors', est: 'Estimate you would report', bias: 'Error of the estimate' },
    compute: (p, rng) => {
      const n = Math.round(p.n), x: number[] = [], t: number[] = [], y: number[] = [], yc: number[] = [];
      for (let i = 0; i < n; i++) {
        const xi = rng.normal(), ui = rng.normal(), ti = rng.next() < 1 / (1 + Math.exp(-(xi + p.hidden * ui))) ? 1 : 0;
        x.push(xi); t.push(ti);
        y.push(p.effect * ti + 2 * xi + 1.5 * p.hidden * ui + p.noise * rng.normal());
        yc.push(2 * xi + 1.5 * p.control * ui + p.noise * rng.normal());
      }
      const main = adjusted(t, y, x), control = adjusted(t, yc, x);
      let sum = 0;
      for (let k = 0; k < 5; k++) {
        const s = t.slice();
        for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
        sum += adjusted(s, y, x).tau;
      }
      const shuffled = sum / 5;
      return {
        values: { est: main.tau, bias: main.tau - p.effect, shuffled, nc: control.tau, ncZ: control.z },
        chart: barsOf([['True effect', p.effect], ['Estimate', main.tau], ['Fake treatment', shuffled], ['Unaffected outcome', control.tau]]),
      };
    },
  },
  cues: { tool: 'In DoWhy, call model.refute_estimate(identified_estimand, estimate, method_name="placebo_treatment_refuter"), then try "random_common_cause" and "data_subset_refuter".' },
};
export default detail;
