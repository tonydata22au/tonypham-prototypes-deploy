import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { tex } from '../sim';

const pct = (v: number) => `${(v * 100).toFixed(0)}%`;

const detail: MethodDetail = {
  id: 'multinomial-logistic-regression',
  analogy: 'A customer walks up to a counter with three doors: stay, downgrade or leave. Each door gets a score from the customer\'s situation, and the highest score wins, give or take some luck. Multinomial logistic regression learns how each input raises or lowers the score of each door, compared with one door you pick as the baseline.',
  formula: {
    latex: 'P(y_i = k) = \\frac{e^{\\sym{score}{\\beta_{k0} + \\beta_{k1} x_i}}}{\\sum_j e^{\\beta_{j0} + \\beta_{j1} x_i}}, \\qquad \\text{error variance} = \\fixed{gumbel}{\\pi^2/6}',
    symbols: {
      score: 'The score of outcome k for row i. The baseline outcome has a score of 0, so every weight reads as "compared with the baseline"',
    },
    substituted: (o) => `\\text{odds ratio of leaving vs staying} = e^{\\beta_{\\text{leave}}} = ${tex(o.values.leaveRatio)} \\quad (\\text{true value } ${tex(o.values.trueLeave)})`,
  },
  howToUse: {
    inputs: ['One category column with three or more unordered answers, such as stay, downgrade or leave', 'One or more input columns (numbers, or categories turned into 0/1 columns)', 'Ideally at least 10 rows of every answer for each input'],
    steps: [
      'Pick the baseline answer, usually the most common or the "no change" one.',
      'Fit the model. It returns one set of weights for every answer except the baseline.',
      'Read each weight as an odds ratio against the baseline: e raised to the weight.',
      'Check the p-values, then score the model on rows it has not seen before you act on a prediction.',
    ],
  },
  keyMetrics: [
    { name: 'Odds ratio against the baseline', range: 'above 0; 1 = no effect', meaning: 'How many times larger the odds of this answer are, compared with the baseline answer, for one more unit of x.' },
    { name: 'p-value of each weight', range: '0 to 1', meaning: 'How surprising the weight would be if x had no effect on that answer. Small values say the link is unlikely to be chance.' },
    { name: 'Predicted share of each answer', range: '0% to 100%, adding up to 100%', meaning: 'The chance of each answer for a given row. Compare these with the shares you see in the data.' },
  ],
  benefits: [
    'Handles three or more answers in one model, with chances that add up to 100%.',
    'Needs no order between the answers, unlike a rating-scale model.',
    'Each input gets one odds ratio for each answer, which is easy to read.',
    'Fast and stable with a modest number of inputs.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rule of thumb, the odds of the answer are at least 1.5 times larger than the baseline (a log odds ratio of 0.4 or more)', metric: 'logLeave', op: 'gte', value: 0.4, means: 'the input pushes people toward this answer, and the push is large enough to care about' },
      { when: 'as a rule of thumb, the odds of the answer are at least 1.5 times smaller than the baseline (a log odds ratio of -0.4 or less)', metric: 'logLeave', op: 'lte', value: -0.4, means: 'the input pushes people away from this answer, and the push is large enough to care about' },
      { when: 'as a rule of thumb, the log odds ratio sits between -0.4 and 0.4', metric: 'logLeave', op: 'between', value: [-0.4, 0.4], means: 'the input barely changes the odds of this answer, or the change is too small to act on' },
    ],
    answerTheQuestion: 'Yes, x moves people toward an answer when the odds ratio against the baseline is far from 1 and its range excludes 1. Check each non-baseline answer on its own.',
    nextAction: 'Report the odds ratio for each answer with its range, plus the predicted shares for the groups you care about. If the answers have a natural order, an ordered model may fit better.',
  },
  fitsWhen: ['Your answer has three or more types with no order, such as stay, downgrade or leave.', 'You want chances for each type that add up to 100%.', 'You want to see which inputs push people toward each type.'],
  assumptions: [
    { text: 'As a rule of thumb, every answer has at least 10 rows for each input. With three answers and one input, that is about 30 rows in all.', check: 'min-rows-per-group' },
    { text: 'Adding or removing one answer would not change how people trade off the others (the "independence of irrelevant alternatives" rule).' },
    { text: 'Each input moves the log-odds in a straight line; curves need extra terms.' },
    { text: 'Rows are independent, with no repeated rows from the same person.', check: 'no-duplicates' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When you have only two answers, such as yes and no.' },
    { id: 'ordinal-logistic-regression', pickWhen: 'When the answers have a natural order, such as a rating from 1 to 5.' },
    { id: 'random-forest', pickWhen: 'When the links are curved or inputs interact and you can give up easy explanation.' },
  ],
  fixedConstants: [
    {
      key: 'gumbel',
      value: 'π²/6 ≈ 1.64',
      kind: 'math',
      promise: 'See where the softmax formula comes from and why its weights are on a fixed scale.',
      whatItIs: 'The model assumes each person scores every answer, adds a random error, and picks the best. If the errors follow a standard Gumbel (extreme-value) curve, whose variance is π²/6, about 1.64, the chance of each answer takes the softmax form in the formula.',
      appliesWhen: ['Do you have three or more answers with no order?', 'Do you want chances that add up to 100%?', 'Do you compare weights across models with different error assumptions, such as probit?'],
      example: 'With this error, a weight of 1 for leaving versus staying means the odds of leaving are about 2.7 times larger (e to the power 1).',
      takeaway: 'The error scale is fixed by the formula, so the weights have a fixed unit. Read them as odds ratios, and do not compare raw weights with other model types.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Gumbel_distribution',
    },
  ],
  cues: { tool: 'In Excel, start with a pivot table of answer shares by group, then fit the model in Python (statsmodels MNLogit) or R (nnet::multinom).' },
  watchOutFor: [
    'Weights are always against the baseline you picked. Change the baseline and every weight changes, though the predictions do not.',
    'When a new answer is added that is close to an old one, the model can mis-split the shares. Test this before you forecast a launch.',
    'A rare answer with few rows gives weights with very wide ranges. Merge it with a neighbour or collect more rows.',
    'An odds ratio is not a chance ratio. Odds of 2 do not mean the chance doubles.',
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
n = 600
x = rng.integers(0, 2, size=n)                       # 1 = price rise
u = np.column_stack([np.zeros(n), -1.5 + 0.5 * x, -1.8 + 1.0 * x])   # stay, downgrade, leave
p = np.exp(u) / np.exp(u).sum(axis=1, keepdims=True)
y = np.array([rng.choice(3, p=row) for row in p])    # 0 stay, 1 downgrade, 2 leave

fit = sm.MNLogit(y, sm.add_constant(x)).fit(disp=0)
print("weights (rows: constant, x; columns: downgrade, leave):")
print(fit.params.round(2))
print("odds ratio vs staying, per column:", np.exp(fit.params[1]).round(2).tolist())
print("p-values of x:", fit.pvalues[1].round(4).tolist())
print("Gumbel error variance fixed by the model:", round(np.pi**2 / 6, 2))
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'After a price rise, which subscribers stay, downgrade or leave?',
      whatTheyDid: 'A subscription team fits a multinomial model of the three outcomes on plan size, tenure and support contacts. Each weight becomes an odds ratio against staying, so the team sees which customers lean toward downgrading and which toward leaving.',
    },
    {
      kind: 'typical',
      question: 'Which brand does a shopper pick when three brands are on the shelf?',
      whatTheyDid: 'An analyst models the brand picked on price, promotion and shopper type. The model returns a chance for each brand that adds up to 100%, and shows which inputs favour which brand.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.discrete.discrete_model.MNLogit' },
    { fullName: 'pymc-labs/pymc-marketing', role: 'implements', module: 'pymc_marketing.customer_choice.mnl_logit' },
  ],
  sandbox: {
    prep: ['Put the answer in one column with a label for each type, such as stay, downgrade or leave.', 'Pick the baseline answer and mark which rows belong to the group you compare, as 0 and 1.', 'Count the rows for each answer and merge answers with fewer than 10 rows.'],
    kind: 'multinomial-logistic', mode: 'illustrative', headline: 'leaveRatio',
    params: [
      { key: 'n', label: 'Customers in the file', min: 60, max: 300, step: 10, default: 200, meaning: 'How many rows you have, split evenly between group A and group B.', fromData: 'The number of rows in your file.' },
      { key: 'leaveEffect', label: 'How much group B leans toward leaving', min: -1, max: 2, step: 0.1, default: 1, meaning: 'How much larger the odds of leaving are for group B compared with staying. In the sandbox you set it so you can watch the estimate react.', fromData: 'Compare the leave-to-stay ratio in group B with the same ratio in group A: if B is double, the effect is about 0.7.' },
      { key: 'downEffect', label: 'How much group B leans toward downgrading', min: -1, max: 2, step: 0.1, default: 0.5, meaning: 'How much larger the odds of downgrading are for group B compared with staying.', fromData: 'Compare the downgrade-to-stay ratio in group B with the same ratio in group A: if B is double, the effect is about 0.7.' },
      { key: 'baseLeave', label: 'Share of group A who leave', min: 0.05, max: 0.4, step: 0.05, default: 0.15, meaning: 'The share of the baseline group that chooses to leave.', fromData: 'The number of group A rows marked "leave" divided by the number of group A rows.' },
      { key: 'baseDown', label: 'Share of group A who downgrade', min: 0.05, max: 0.4, step: 0.05, default: 0.2, meaning: 'The share of the baseline group that chooses to downgrade.', fromData: 'The number of group A rows marked "downgrade" divided by the number of group A rows.' },
    ],
    labels: { leaveRatio: 'Odds ratio of leaving vs staying, group B vs A', logLeave: 'Log of that odds ratio', trueLeave: 'True odds ratio of leaving', downRatio: 'Odds ratio of downgrading vs staying', stayB: 'Group B who stay (%)' },
    compute: (p, rng) => {
      const n = Math.max(20, Math.round(p.n)), half = Math.floor(n / 2);
      const stayA = Math.max(0.05, 1 - p.baseLeave - p.baseDown);
      const count = [[0, 0, 0], [0, 0, 0]]; // columns: stay, downgrade, leave
      for (let i = 0; i < n; i++) {
        const g = i < half ? 0 : 1;
        const w = [stayA, p.baseDown * (g ? Math.exp(p.downEffect) : 1), p.baseLeave * (g ? Math.exp(p.leaveEffect) : 1)];
        const u = rng.next() * (w[0] + w[1] + w[2]);
        count[g][u < w[0] ? 0 : u < w[0] + w[1] ? 1 : 2] += 1;
      }
      const tot = (g: number) => count[g].reduce((a, b) => a + b, 0) || 1;
      // shortcut: crude ratio of raw counts, not a fitted model; smoothed by 0.5 so empty cells stay finite
      const ratio = (k: number) => ((count[1][k] + 0.5) / (count[1][0] + 0.5)) / ((count[0][k] + 0.5) / (count[0][0] + 0.5));
      const leaveRatio = ratio(2);
      return {
        values: { leaveRatio, logLeave: Math.log(leaveRatio), trueLeave: Math.exp(p.leaveEffect), downRatio: ratio(1), stayB: (100 * count[1][0]) / tot(1) },
        chart: tableChart(['Answer', 'Group A share', 'Group B share'], ['Stay', 'Downgrade', 'Leave'].map((a, k) => [a, pct(count[0][k] / tot(0)), pct(count[1][k] / tot(1))])),
      };
    },
  },
};
export default detail;
