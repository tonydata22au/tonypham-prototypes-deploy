import { ols } from '../../../lib/stats/ols';
import type { MethodDetail } from '../../types';
import { barsOf, tex, zOf } from '../sim';

const detail: MethodDetail = {
  id: 'mediation-analysis',
  analogy: 'A coupon email makes people visit the site, and visits make them spend. Mediation splits the extra spend into the part that travelled through visits and the part that came from the email some other way.',
  formula: {
    latex: '\\sym{m}{M} = \\sym{a}{a}\\,X + \\sym{e1}{e_1}, \\qquad Y = \\sym{c}{c\'}\\,X + \\sym{b}{b}\\,M + \\sym{e2}{e_2}, \\qquad \\text{indirect} = a\\,b',
    symbols: {
      m: 'The step in between, such as site visits',
      e1: 'The part of the step in between that the change does not explain',
      e2: 'The part of the result that neither the change nor the step in between explains',
      a: 'How much the change (such as the email) moves the step in between',
      b: 'How much the step in between moves the result, with the change held fixed',
      c: 'The direct effect: what the change does to the result without going through the step in between',
    },
    substituted: (o) => `\\text{indirect} = ${tex(o.values.indirect)}, \\quad \\text{direct} = ${tex(o.values.direct)}, \\quad \\text{total} = ${tex(o.values.total)}`,
  },
  howToUse: {
    inputs: ['A column for the change (such as got the email or not), the step in between, and the result', 'One row per person, with at least 100 people', 'A reason to believe the change comes before the step in between, and the step before the result'],
    steps: [
      'Fit the step in between against the change to get a, the effect of the change on the step.',
      'Fit the result against both the change and the step in between to get b and the direct effect.',
      'Multiply a by b to get the indirect effect, and add the direct effect to get the total.',
      'Judge the indirect effect against its error. The check on this page divides a times b by its approximate error (the Sobel error). Resampling your rows many times, as the Python does, gives a safer range for small samples. Then read how much of the total travels through the step.',
    ],
  },
  keyMetrics: [
    { name: 'Indirect effect (a × b)', range: 'any number, in the units of your result', meaning: 'The part of the effect that travels through the step in between.' },
    { name: 'Direct effect', range: 'any number, in the units of your result', meaning: 'The part of the effect that does not go through the step in between.' },
    { name: 'Share through the step', range: 'usually 0% to 100%, can fall outside when effects pull in opposite directions', meaning: 'The indirect effect divided by the total. A guide to where to act.' },
  ],
  benefits: [
    'Shows why a change works, not just whether it works.',
    'Points to the step worth improving when the effect is partly indirect.',
    'Needs only three columns and a regression you already know.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rule of thumb, the indirect effect is more than 2 times its error in the positive direction', metric: 'sobel', op: 'gte', value: 2, means: 'a clear positive part of the effect travels through the step in between' },
      { when: 'as a rule of thumb, the indirect effect is more than 2 times its error in the negative direction', metric: 'sobel', op: 'lte', value: -2, means: 'a clear negative part of the effect travels through the step in between' },
      { when: 'as a rule of thumb, the indirect effect is within 2 times its error', metric: 'sobel', op: 'abs-lt', value: 2, means: 'no clear sign that the effect travels through the step in between' },
    ],
    answerTheQuestion: 'Part of the effect likely runs through the step in between if the indirect effect is clearly away from zero and the order of events (change, step, result) is believable.',
    nextAction: 'If a large share runs through the step, improve that step and track it. If not, look for another route, or test a different step in between.',
  },
  watchOutFor: [
    'A hidden factor that drives both the step in between and the result makes the indirect effect look bigger or smaller than it is.',
    'If the step in between and the result affect each other, the split into two parts is unreliable.',
    'People were not randomly given the step in between, so it shows association along the chain, not proof of cause.',
    'A small share through the step does not prove the step is useless. It may be poorly measured.',
  ],
  fitsWhen: ['You want to know how much of an effect runs through one step in between.', 'You measured the change, the step and the result for each person.', 'You can say what happens first, second and third.'],
  assumptions: [
    { text: 'The change is randomised, or you adjusted for everything that drives both the change and the result.' },
    { text: 'No hidden factor drives both the step in between and the result.' },
    { text: 'No hidden factor drives both the change and the step in between.' },
    { text: 'Nothing that affects the step in between and the result is itself changed by the change.' },
    { text: 'The step in between and the result are numbers you can add and compare.', check: 'interval-scale' },
    { text: 'You have at least 100 people.', check: 'min-rows' },
  ],
  alternatives: [
    { id: 'sem', pickWhen: 'When you have a longer chain of steps, or the steps are hidden traits measured through many questions.' },
    { id: 'causal-dags', pickWhen: 'When you first need to decide what causes what and what to adjust for.' },
    { id: 'double-ml', pickWhen: 'When many background columns need adjusting and the effect may bend.' },
  ],
  cues: { tool: 'Spreadsheet: two LINEST regressions give a and b. Multiply them. Python: statsmodels Mediation class.' },
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
n = 800
sent = rng.integers(0, 2, n)                         # 1 = got the email
visits = 2.0 * sent + rng.normal(0, 3, n)            # step in between: site visits
spend = 1.0 * sent + 1.5 * visits + rng.normal(0, 5, n)

def effects(idx):
    a = sm.OLS(visits[idx], sm.add_constant(sent[idx])).fit().params[1]
    X = sm.add_constant(np.column_stack([sent[idx], visits[idx]]))
    fit = sm.OLS(spend[idx], X).fit()
    return a * fit.params[2], fit.params[1]          # indirect (a*b), direct

indirect, direct = effects(np.arange(n))
boot = np.array([effects(rng.integers(0, n, n))[0] for _ in range(500)])
lo, hi = np.percentile(boot, [2.5, 97.5])
print(f"indirect effect = {indirect:.2f} (range {lo:.2f} to {hi:.2f})")
print(f"direct effect   = {direct:.2f}")
print(f"share through the middle step = {indirect / (indirect + direct):.0%}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    { kind: 'typical', question: 'Does a coupon email lift spend because it brings people back to the site?', whatTheyDid: 'A shop sent the email to half its customers, measured site visits and spend for everyone, and split the extra spend into the part that travelled through visits and the part that did not.' },
    { kind: 'typical', question: 'Does a loyalty offer cut churn by raising how often people use the app?', whatTheyDid: 'A subscription team compared offered and non-offered customers, measured weekly app use as the step in between, and found how much of the lower churn ran through more use.' },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.mediation.Mediation' },
    { fullName: 'py-why/dowhy', role: 'implements', note: 'Causal inference library that covers effect estimation with a stated causal graph.' },
  ],
  sandbox: {
    kind: 'mediation-analysis', mode: 'illustrative', headline: 'indirect',
    prep: ['Put the change, the step in between and the result in three columns, one row per person.', 'Check that the step in between is measured before the result.', 'Decide how to treat missing answers.'],
    params: [
      { key: 'a', label: 'Change moves the step (a)', min: -3, max: 3, step: 0.25, default: 2, meaning: 'How much the change moves the step in between, such as extra visits from the email.', fromData: 'Difference in the average of the step column between people who got the change and people who did not.' },
      { key: 'b', label: 'Step moves the result (b)', min: -3, max: 3, step: 0.25, default: 1.5, meaning: 'How much each unit of the step moves the result, such as spend per visit.', fromData: 'Slope of the result column against the step column, with the change column in the same fit.' },
      { key: 'direct', label: 'Direct effect', min: -3, max: 3, step: 0.25, default: 1, meaning: 'The part of the effect that skips the step in between.', fromData: 'Slope of the result column against the change column in the same fit as the step column.' },
      { key: 'noise', label: 'Person-to-person swings', min: 0.5, max: 8, step: 0.5, default: 3, meaning: 'How much people differ from each other for reasons you did not measure.', fromData: 'Spread of the result column around its fitted line.' },
      { key: 'n', label: 'Number of people', min: 100, max: 2000, step: 100, default: 800, meaning: 'How many people you have.', fromData: 'Row count of your file.' },
    ],
    labels: { indirect: 'Indirect effect (a × b)', direct: 'Direct effect', total: 'Total effect', sobel: 'Indirect ÷ its error' },
    compute: (p, rng) => {
      const n = Math.round(p.n), x: number[] = [], m: number[] = [], y: number[] = [];
      for (let i = 0; i < n; i++) {
        const xi = rng.next() < 0.5 ? 0 : 1, mi = p.a * xi + p.noise * rng.normal();
        x.push(xi); m.push(mi); y.push(p.direct * xi + p.b * mi + p.noise * rng.normal());
      }
      try {
        const fa = ols(x.map((v) => [1, v]), m, ['const', 'x']), fb = ols(x.map((v, i) => [1, v, m[i]]), y, ['const', 'x', 'm']);
        const a = fa.coef.x, b = fb.coef.m, indirect = a * b, direct = fb.coef.x;
        // Product-of-coefficients error (the Sobel shortcut). The page's Python uses a resampled range instead.
        const se = Math.sqrt(b ** 2 * fa.se.x ** 2 + a ** 2 * fb.se.m ** 2);
        return {
          values: { indirect, direct, total: indirect + direct, sobel: zOf(indirect, se) },
          chart: barsOf([['Indirect', indirect], ['Direct', direct], ['Total', indirect + direct]]),
        };
      } catch { return { values: { indirect: NaN, direct: NaN, total: NaN, sobel: NaN } }; }
    },
  },
};
export default detail;
