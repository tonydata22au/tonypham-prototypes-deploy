import { ols } from '../../../lib/stats/ols';
import type { MethodDetail } from '../../types';
import { barsOf, zOf, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'sem',
  analogy: 'Training leads to skill, and skill leads to pay. You draw that chain, then measure each link at once: how much of the pay rise travels through skill, and how much comes straight from training for other reasons.',
  formula: {
    latex: '\\sym{m}{M} = \\sym{a}{a}\\,X + e_1, \\qquad Y = \\sym{c}{c\'}\\,X + \\sym{b}{b}\\,M + e_2, \\qquad \\text{indirect effect} = a\\,b',
    symbols: {
      m: 'The middle step in the chain, such as skill',
      a: 'How much the first step moves the middle step',
      b: 'How much the middle step moves the result',
      c: 'The direct effect of the first step on the result, not through the middle step',
    },
  },
  howToUse: {
    inputs: ['Columns for each step in the chain you believe in', 'A diagram of which step causes which', 'At least a few hundred people, more for hidden traits measured through many questions'],
    steps: [
      'Write down the chain as arrows between measured columns, and between hidden traits and the questions that measure them.',
      'Fit all the arrows at once and check how well the fitted chain reproduces the relationships in your data.',
      'Read the indirect and direct effects with their error ranges, and compare with a competing chain.',
    ],
  },
  keyMetrics: [
    { name: 'Indirect effect (a × b)', range: 'any number, in the units of your result', meaning: 'How much of the effect travels through the middle step.' },
    { name: 'Direct effect', range: 'any number', meaning: 'What is left once the middle step is held fixed.' },
    { name: 'Fit measures (RMSEA, CFI)', range: 'RMSEA under 0.08, CFI over 0.90 are the usual targets', meaning: 'How well the whole chain reproduces the data. A poor fit means the chain is wrong.' },
  ],
  benefits: [
    'Tests a whole chain of causes in one go, not one link at a time.',
    'Splits an effect into the part that flows through a middle step and the part that does not.',
    'Handles hidden traits (such as "satisfaction") measured by several survey questions.',
  ],
  interpretingResults: {
    rules: zRules('sobel',
      'a clear positive indirect path: the effect does travel through the middle step',
      'a clear negative indirect path: the effect works against itself through the middle step',
      'no clear indirect path: the data cannot show the effect travelling through the middle step'),
    answerTheQuestion: 'Yes, the chain is supported if the model fits the data and the arrows you care about are clearly away from 0. A good fit does not prove the arrows point the right way.',
    nextAction: 'Compare your chain with a rival chain with some arrows reversed. If both fit equally, you need an experiment or a time ordering to decide.',
  },
  watchOutFor: [
    'A model that fits well can still have the arrows pointing the wrong way. Fit does not prove cause.',
    'It needs many more people than a simple regression, especially with hidden traits.',
    'Leaving out a hidden factor that drives two steps biases every link.',
    'Fit measures can look fine for a model that is wrong, so always test a rival chain.',
  ],
  fitsWhen: ["You believe in a chain of causes and want to test it in one go.","You want to split an effect into a part through a middle step and a part that is direct.","Hidden traits, such as satisfaction, are measured by several survey questions."],
  assumptions: [
    {text: "The arrows in your chain are right. Good fit does not prove the direction."},
    {text: "No hidden factor drives two steps in your chain."},
    {text: "Each step is a number or scale you can average.", check: "interval-scale"},
    {text: "Few rows have missing answers.", check: "few-missing"},
  ],
  alternatives: [
    { id: "causal-dags", pickWhen: "When you first need to decide what causes what and what to adjust for." },
    { id: "causal-discovery", pickWhen: "When you do not know the chain and want the data to suggest one." },
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
n = 1000
x = rng.normal(0, 1, n)                      # training
m = 0.8 * x + rng.normal(0, 1, n)            # skill
y = 0.5 * m + 0.3 * x + rng.normal(0, 1, n)  # pay: 0.5 through skill, 0.3 direct

a = sm.OLS(m, sm.add_constant(x)).fit()
b = sm.OLS(y, sm.add_constant(np.column_stack([x, m]))).fit()
a_hat, b_hat, direct = a.params[1], b.params[2], b.params[1]
se = np.sqrt(b_hat**2 * a.bse[1] ** 2 + a_hat**2 * b.bse[2] ** 2)  # Sobel error
print(f"indirect = {a_hat * b_hat:.2f} (z = {a_hat * b_hat / se:.1f}), direct = {direct:.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Does a staff training programme lift customer satisfaction through better service skill, or in some other way?',
      whatTheyDid: 'An analyst measures training hours, a skill score from three test questions, and satisfaction, fits the chain training → skill → satisfaction, and reads how much of the lift travels through skill.',
    },
  ],
  repos: [
    { fullName: 'yrosseel/lavaan', role: 'implements', module: 'lavaan::sem (R)' },
  ],
  sandbox: {
    kind: 'sem', mode: 'illustrative', headline: 'indirect',
    prep: ["Draw the chain of steps you believe in before you fit it.","Put each step in its own column.","Check for missing answers and decide how to fill them."],
    params: [
      { key: 'a', label: 'First step moves the middle step (a)', min: -2, max: 2, step: 0.25, default: 0.8, meaning: "How much the first step moves the middle step.", fromData: "Slope of the middle step against the first step in your two columns." },
      { key: 'b', label: 'Middle step moves the result (b)', min: -2, max: 2, step: 0.25, default: 0.5, meaning: "How much the middle step moves the result.", fromData: "Slope of the result against the middle step, with the first step held fixed." },
      { key: 'direct', label: 'Direct effect', min: -2, max: 2, step: 0.25, default: 0.3, meaning: "The part of the effect that skips the middle step.", fromData: "Slope of the result against the first step once the middle step is in the model." },
      { key: 'noise', label: "Person-to-person swings", min: 0, max: 3, step: 0.25, default: 1, meaning: "Unexplained swings at each step from person to person", fromData: "Spread of each step column around its own fitted line." },
      { key: 'n', label: 'Number of people', min: 100, max: 2000, step: 100, default: 500, meaning: "How many people you have.", fromData: "Row count of your file." },
    ],
    labels: { indirect: 'Indirect effect (a × b)', direct: 'Direct effect', total: 'Total effect', sobel: 'Indirect ÷ error' },
    compute: (p, rng) => {
      const n = Math.round(p.n), x: number[] = [], m: number[] = [], y: number[] = [];
      for (let i = 0; i < n; i++) {
        const xi = rng.normal(), mi = p.a * xi + p.noise * rng.normal();
        x.push(xi); m.push(mi); y.push(p.direct * xi + p.b * mi + p.noise * rng.normal());
      }
      try {
        const fa = ols(x.map((v) => [1, v]), m, ['const', 'x']), fb = ols(x.map((v, i) => [1, v, m[i]]), y, ['const', 'x', 'm']);
        const a = fa.coef.x, b = fb.coef.m, indirect = a * b;
        const se = Math.sqrt(b ** 2 * fa.se.x ** 2 + a ** 2 * fb.se.m ** 2);
        return {
          values: { indirect, direct: fb.coef.x, total: indirect + fb.coef.x, sobel: zOf(indirect, se) },
          chart: barsOf([['Indirect', indirect], ['Direct', fb.coef.x], ['Total', indirect + fb.coef.x]]),
        };
      } catch { return { values: { indirect: NaN, direct: NaN, total: NaN, sobel: NaN } }; }
    },
  },
};
export default detail;
