import { ols } from '../../../lib/stats/ols';
import type { MethodDetail } from '../../types';
import { barsOf, closerRules } from '../sim';

const detail: MethodDetail = {
  id: 'causal-dags',
  analogy: 'A map of one-way streets. You draw an arrow from each cause to what it changes. Then the map tells you which other roads you must close off (adjust for) to see the real route from your change to your result, and which you must leave open.',
  formula: {
    latex: '\\sym{p}{P}(Y \\mid \\mathrm{do}(T=t)) = \\sum_{\\sym{z}{z}} P(Y \\mid T=t,\\, Z=z)\\, P(Z=z)',
    symbols: {
      p: 'The chance of a result',
      z: 'The set of factors the diagram says you must adjust for (the adjustment set)',
    },
  },
  howToUse: {
    inputs: ['A list of the things that matter and which you believe causes which', 'Data on those things', 'Domain knowledge: the diagram comes from you, not from the data'],
    steps: [
      'Draw an arrow from each cause to its effect, including the change and the result. Add arrows for factors you cannot measure.',
      'Read off which factors open a back door between the change and the result (confounders to adjust for) and which are caused by both (colliders to leave alone).',
      'Adjust for exactly that set in your model, then say what you assumed.',
    ],
  },
  keyMetrics: [
    { name: 'Adjustment set', range: 'a list of columns', meaning: 'The columns to include in your model so the remaining link between change and result is causal.' },
    { name: 'Open back doors', range: '0 means none left', meaning: 'Paths from the change to the result that do not start with an arrow out of the change. They create fake links.' },
    { name: 'Testable implications', range: 'a list of "A is unrelated to B once C is held fixed"', meaning: 'Checks you can run on the data to find a diagram that does not fit.' },
  ],
  benefits: [
    'Tells you what to adjust for and, as important, what not to.',
    'Makes your assumptions visible so others can challenge them.',
    'Works before you collect data: it shows which columns you need.',
  ],
  interpretingResults: {
    rules: closerRules(
      'adjusting as the diagram says lands closer to the true value than the plain slope',
      'this adjustment lands further from the truth than the plain slope: it includes something the diagram says to leave alone',
      'adjusting makes little difference here: little hidden mixing-up in this draw'),
    answerTheQuestion: 'Yes, you can read a causal effect from the data if every path from the change to the result that starts with an arrow into the change is closed, using only factors you measured.',
    nextAction: 'Share the diagram with someone who knows the business, ask what arrow is missing, and re-run the adjustment with their edits.',
  },
  watchOutFor: [
    'The diagram is an opinion. A missing arrow can give a wrong answer with no warning.',
    'Adjusting for everything you have is not safe: adjusting for something both the change and the result cause (a collider) creates a fake link.',
    'Adjusting for something on the path from the change to the result (a mediator) hides part of the effect.',
    'A diagram says what to adjust for, but you still need a method (matching, a regression) to do it.',
  ],
  fitsWhen: ["You need to decide what to control for before you analyse.","You want your assumptions about cause and effect visible to others.","You can describe which factors cause which, and want to plan the data you need."],
  assumptions: [
    {text: "The diagram comes from you and your field knowledge, not from the data."},
    {text: "A missing arrow can give a wrong answer with no warning, so ask others to challenge it."},
    {text: "You still need a method, such as matching or a regression, to do the adjusting."},
  ],
  alternatives: [
    { id: "causal-discovery", pickWhen: "When you do not know the arrows and want the data to suggest a starting map." },
    { id: "sem", pickWhen: "When you want to fit and test the whole chain of causes in one go." },
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
n = 5000
z = rng.normal(0, 1, n)                      # confounder: drives both T and Y
t = 1.5 * z + rng.normal(0, 1, n)
y = 1.0 * t + 1.5 * z + rng.normal(0, 1, n)  # true effect of T on Y is 1
c = t + y + rng.normal(0, 1, n)              # collider: caused by both T and Y

slope = lambda *cols: sm.OLS(y, sm.add_constant(np.column_stack(cols))).fit().params[1]
print(f"nothing adjusted      = {slope(t):.2f}")
print(f"adjust for Z (right)  = {slope(t, z):.2f}")
print(f"adjust for Z and C    = {slope(t, z, c):.2f}   <- the collider spoils it")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Does a bigger marketing budget lift sales, or do strong seasons just get both?',
      whatTheyDid: 'An analyst draws season as a cause of both budget and sales, notes that "brand awareness" is caused by budget and so should not be adjusted for, and adjusts for season only.',
    },
  ],
  repos: [
    { fullName: 'jtextor/dagitty', role: 'implements', module: 'dagitty::adjustmentSets (R)' },
    { fullName: 'py-why/dowhy', role: 'implements', module: 'dowhy.CausalModel (graph and identify_effect)' },
  ],
  sandbox: {
    kind: 'dag', mode: 'illustrative', headline: 'adjusted',
    prep: ["List the factors that matter and which you believe causes which.","Mark the change and the result.","Mark which factors you actually have in your data."],
    params: [
      { key: 'effect', label: 'True effect of T on Y', min: -3, max: 4, step: 0.5, default: 1, meaning: "The real effect of the change on the result.", fromData: 'Use the result column: compare its average with and without the change, after adjusting for your diagram columns.' },
      { key: 'confounder', label: 'Confounder strength', min: 0, max: 3, step: 0.25, default: 1.5, meaning: "How strongly a shared cause drives both the change and the result.", fromData: "Gap in a before-column between people with and without the change." },
      { key: 'collider', label: 'Collider strength', min: 0, max: 3, step: 0.25, default: 1, meaning: "How strongly the change and the result both drive a third factor.", fromData: "A column that both the change and the result affect, such as a later sign-up." },
      { key: 'adjust', label: 'Adjust for: 0 none, 1 confounder, 2 confounder + collider', min: 0, max: 2, step: 1, default: 1, meaning: "Which factors the analysis adjusts for.", fromData: "The columns you choose to control for in your regression." },
      { key: 'n', label: 'Number of people', min: 100, max: 2000, step: 100, default: 800, meaning: "How many people you have.", fromData: "Row count of your file." },
    ],
    labels: { adjusted: 'Effect after adjusting', plain: 'Plain slope', closer: 'Closer to truth than plain slope' },
    compute: (p, rng) => {
      const n = Math.round(p.n), z: number[] = [], t: number[] = [], y: number[] = [], c: number[] = [];
      for (let i = 0; i < n; i++) {
        const zi = rng.normal(), ti = p.confounder * zi + rng.normal(), yi = p.effect * ti + p.confounder * zi + rng.normal();
        z.push(zi); t.push(ti); y.push(yi); c.push(p.collider * (ti + yi) + rng.normal());
      }
      const slope = (k: number) => {
        try {
          const rows = t.map((ti, i) => [1, ti, ...(k >= 1 ? [z[i]] : []), ...(k >= 2 ? [c[i]] : [])]);
          return ols(rows, y, ['const', 't', ...(k >= 1 ? ['z'] : []), ...(k >= 2 ? ['c'] : [])]).coef.t;
        } catch { return NaN; }
      };
      const plain = slope(0), adjusted = slope(Math.round(p.adjust));
      return { values: { adjusted, plain, closer: Math.abs(plain - p.effect) - Math.abs(adjusted - p.effect) }, chart: barsOf([['True effect', p.effect], ['Plain slope', plain], ['Adjusted', adjusted]]) };
    },
  },
};
export default detail;
