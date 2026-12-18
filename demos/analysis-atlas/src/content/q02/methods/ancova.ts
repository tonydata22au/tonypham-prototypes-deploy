import { ancova } from '../../../lib/stats/parametric';
import type { MethodDetail, VerdictRule } from '../../types';
import { pools, tex } from '../sim';

const rules: VerdictRule[] = [
  { when: 'the adjusted gap is more than 2 standard errors above 0', metric: 'z', op: 'gte', value: 2, means: 'group B is clearly higher than group A, even for people who started at the same level' },
  { when: 'the adjusted gap is more than 2 standard errors below 0', metric: 'z', op: 'lte', value: -2, means: 'group B is clearly lower than group A, even for people who started at the same level' },
  { when: 'the adjusted gap is within 2 standard errors of 0', metric: 'z', op: 'abs-lt', value: 2, means: 'no clear gap between the groups once the starting level is allowed for' },
];

const detail: MethodDetail = {
  id: 'ancova',
  analogy: 'Two classes take a final exam. Class B scored higher, but class B also started the year with better marks. ANCOVA asks: if both classes had started at the same level, would B still be ahead? It compares the classes at the same starting point.',
  formula: {
    latex: '\\sym{y}{y_i} = \\sym{a}{a} + \\sym{tau}{\\tau}\\,\\sym{g}{g_i} + \\sym{b}{b}\\,\\sym{x}{x_i} + \\varepsilon_i',
    symbols: {
      y: 'The result for person i (for example the final exam score)',
      a: 'The starting intercept of the fitted line',
      tau: 'The gap between the groups at the same starting level (the adjusted effect)',
      g: 'Which group the person is in (0 for A, 1 for B)',
      b: 'How much the result moves for each one-point rise in the starting level',
      x: 'The starting level (the covariate), such as the first exam mark',
    },
    substituted: (o) => `\\tau = ${tex(o.values.adjDiff)}\\ (\\text{raw gap } ${tex(o.values.rawDiff)})`,
  },
  howToUse: {
    inputs: ['A result column, a group label and a "starting level" column measured before the groups were treated', 'A starting level that is linked to the result in a straight-line way', 'Groups that follow the same slope for the starting level'],
    steps: [
      'Plot the result against the starting level for each group. The lines should look roughly parallel.',
      'Fit the result on group and starting level together.',
      'Read the group coefficient. That is the adjusted gap, the one to report.',
      'Compare the adjusted gap with the raw gap to see how much the starting level explained.',
    ],
  },
  keyMetrics: [
    { name: 'Adjusted gap', range: 'same units as your result', meaning: 'The difference between groups at the same starting level. This is the size to report.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give an adjusted gap this far from zero. Below 0.05 is the usual bar.' },
    { name: 'Raw gap versus adjusted gap', range: 'any numbers', meaning: 'If they differ a lot, the groups started at different levels, which the plain comparison would have hidden.' },
  ],
  benefits: [
    'Gives a fairer comparison when the groups started at different levels.',
    'Cuts noise by removing what the starting level already explains, so smaller gaps show.',
    'Stays easy to explain: "at the same starting level, B is X points higher".',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Yes, the groups differ when the adjusted gap is clearly away from zero. This holds for people who started at the same level.',
    nextAction: 'Check the lines for each group run roughly parallel. If they cross, the group effect depends on the starting level: report it by level instead.',
  },
  watchOutFor: [
    'The starting level must be measured before the change. A measure the change itself moves would hide a real effect.',
    'If the groups were not randomised, adjusting for one measure cannot remove every other difference.',
    'The adjustment assumes a straight-line link and the same slope in each group. Plot them first.',
    'If groups barely overlap on the starting level, the comparison relies on guesswork.',
  ],
  fitsWhen: [
    "Your groups started at different levels and you want a fairer comparison.",
    "You want to cut noise by removing what the starting level already explains.",
    "You want a result you can explain as \"at the same starting level, B is X points higher\".",
  ],
  assumptions: [
    { text: "The result is roughly bell-shaped within each group.", check: 'roughly-normal' },
    { text: "Each group has at least about 10 people.", check: 'min-rows-per-group' },
    { text: "The result is a real measurement, such as score or spend, where an average makes sense.", check: 'interval-scale' },
    { text: "The starting level was measured before the change. A measure the change itself moves would hide a real effect." },
    { text: "The starting level links to the result in a straight line, with the same slope in each group." },
    { text: "The groups overlap on the starting level. If they barely overlap, the comparison relies on guesswork." },
  ],
  alternatives: [
    { id: "anova", pickWhen: "When the groups started at the same level or you have no starting measure." },
    { id: "cuped", pickWhen: "When you run a randomised A/B test and have each user's past behaviour." },
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
n = 12                                           # people per group
group = np.repeat([0, 1], n)
start = rng.normal(40, 8, 2 * n) + 6 * group     # group 1 starts higher
y = 20 + 0.5 * start + 3 * group + rng.normal(0, 3, 2 * n)

X = sm.add_constant(np.column_stack([group, start]))
fit = sm.OLS(y, X).fit()
print(f"adjusted gap = {fit.params[1]:.2f}, p = {fit.pvalues[1]:.4g}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Did a new onboarding flow raise first-month spend, when the two groups did not start with equal past spend?',
      whatTheyDid: 'An analyst compares first-month spend for two groups, adjusting for each customer\'s spend in the month before sign-up, and reports the adjusted gap rather than the raw one.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.formula.api.ols("y ~ C(group) + covariate")' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.ancova' },
  ],
  sandbox: {
    prep: ["Put the result, the group label and the starting level in separate columns.", "Check the starting level was measured before the change began.", "Plot result against starting level for each group and look for a straight line."],
    kind: 'ancova', mode: 'real', headline: 'adjDiff',
    params: [
      { key: 'effect', label: 'True effect of group B', min: -10, max: 10, step: 0.5, default: 3, meaning: "How much higher group B's result truly is at the same starting level.", fromData: "Group B's average result minus group A's, after matching on the starting level." },
      { key: 'slope', label: 'How much the starting level drives the result', min: 0, max: 1.5, step: 0.05, default: 0.5, meaning: "How strongly the starting level pushes the result up.", fromData: "The slope of a trend line of the result against the starting level." },
      { key: 'sd', label: 'Scatter around the trend line', min: 0.5, max: 10, step: 0.25, default: 3, meaning: "How much results scatter around the trend line.", fromData: "The spread of the result for people with a similar starting level." },
      { key: 'imbalance', label: 'Extra head start of group B', min: 0, max: 15, step: 0.5, default: 6, meaning: "How much higher group B's starting level is than group A's.", fromData: "Group B's average starting level minus group A's average starting level." },
      { key: 'n', label: 'People per group', min: 4, max: 50, step: 1, default: 12, meaning: "How many people each group has.", fromData: "Count the rows for each group label." },
    ],
    labels: { adjDiff: 'Adjusted gap', rawDiff: 'Raw gap', z: 'Adjusted gap ÷ error', p: 'p-value', se: 'Standard error' },
    compute: (p, rng) => {
      const n = Math.round(p.n), z = pools(rng, 4);
      const group: number[] = [], cov: number[] = [], y: number[] = [];
      for (const g of [0, 1]) for (let i = 0; i < n; i++) {
        const c = 40 + 8 * z[g][i] + p.imbalance * g;
        group.push(g); cov.push(c); y.push(20 + p.slope * c + p.effect * g + p.sd * z[2 + g][i]);
      }
      const r = ancova(y, group, cov);
      const m = (g: number) => { const v = y.filter((_, i) => group[i] === g); return v.reduce((s, q) => s + q, 0) / v.length; };
      const rawDiff = m(1) - m(0);
      // Bars cannot go below zero, so the chart shows how big each gap is, not its sign.
      const bars = [['Raw gap (size)', Math.abs(rawDiff)], ['Adjusted gap (size)', Math.abs(r.adjDiff)], ['True effect (size)', Math.abs(p.effect)]] as const;
      return {
        values: { adjDiff: r.adjDiff, rawDiff, z: Number.isFinite(r.se) && r.se > 1e-8 ? r.adjDiff / r.se : NaN, p: r.p, se: r.se },
        chart: { type: 'bars', bars: bars.filter(([, v]) => Number.isFinite(v)).map(([label, value]) => ({ label, value })) },
      };
    },
  },
};
export default detail;
