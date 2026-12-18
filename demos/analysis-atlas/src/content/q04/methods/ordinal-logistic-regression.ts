import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { tex } from '../sim';

const pct = (v: number) => `${(v * 100).toFixed(0)}%`;

const detail: MethodDetail = {
  id: 'ordinal-logistic-regression',
  analogy: 'Picture a hidden satisfaction dial that nobody can read. Each person has a setting, and the survey only records which band it falls in: 1 star, 2 stars, up to 5. Ordered logistic regression works out how far each input pushes the dial up, and where the band edges sit. It keeps the order of the stars without pretending the gaps are equal.',
  formula: {
    latex: '\\ln\\frac{P(y_i > k)}{P(y_i \\le k)} = \\sym{x}{\\beta\\, x_i} - \\sym{cut}{\\theta_k}, \\qquad \\text{hidden error variance} = \\fixed{logisticPi}{\\pi^2/3}',
    symbols: {
      x: 'The input row i brings. A positive weight pushes the hidden dial, and so the rating, up',
      cut: 'The edge between rating k and rating k+1. There is one edge for each step on the scale, so a 1 to 5 scale has four',
    },
    substituted: (o) => `\\text{odds ratio per step} = e^{\\beta} = ${tex(o.values.ratio)} \\quad (\\text{true value } ${tex(o.values.trueRatio)})`,
  },
  howToUse: {
    inputs: ['One ordered rating column, such as 1 to 5 stars or "poor" to "excellent"', 'One or more input columns (numbers, or categories turned into 0/1 columns)', 'Ideally at least 10 rows at each rating level'],
    steps: [
      'Put the ratings in order and check that every level has some rows. Merge levels that are almost empty.',
      'Fit the model. It returns one weight for each input and one edge for each step on the scale.',
      'Read each weight as an odds ratio: e raised to the weight. It tells you how much the odds of a higher rating rise.',
      'Check the p-values. Then test the "same effect at every step" assumption before you report one number per input.',
    ],
  },
  keyMetrics: [
    { name: 'Odds ratio per input', range: 'above 0; 1 = no effect', meaning: 'How many times larger the odds of a higher rating are for one more unit of x. 2 means the odds double at every step.' },
    { name: 'p-value of the weight', range: '0 to 1', meaning: 'How surprising the weight would be if x had no effect on ratings. Small values say the link is unlikely to be chance.' },
    { name: 'Edges between ratings', range: 'rise from low to high', meaning: 'Where the hidden dial switches from one rating to the next. Edges far apart mean that step is hard to cross.' },
  ],
  benefits: [
    'Respects the order of the ratings, which a yes/no or "which type" model throws away.',
    'Does not treat 1 to 5 as a true number line, which a straight-line model does.',
    'Gives one odds ratio per input, so the result is short to explain.',
    'Uses all the rating levels at once, so it needs fewer rows than separate yes/no models.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rule of thumb, the odds of a higher rating are at least 1.5 times larger for group B (a log odds ratio of 0.4 or more)', metric: 'logRatio', op: 'gte', value: 0.4, means: 'group B tends to give higher ratings, and the gap is large enough to care about' },
      { when: 'as a rule of thumb, the odds of a higher rating are at least 1.5 times smaller for group B (a log odds ratio of -0.4 or less)', metric: 'logRatio', op: 'lte', value: -0.4, means: 'group B tends to give lower ratings, and the gap is large enough to care about' },
      { when: 'as a rule of thumb, the log odds ratio sits between -0.4 and 0.4', metric: 'logRatio', op: 'between', value: [-0.4, 0.4], means: 'the two groups rate about the same, or the gap is too small to act on' },
    ],
    answerTheQuestion: 'Yes, x shifts ratings when the odds ratio is far from 1 and its range excludes 1. A ratio of 2 means the odds of a higher rating double at every cut-off on the scale.',
    nextAction: 'Report the odds ratio with its range, and the share in each rating for the groups you compare. If the effect looks different at different steps, try a multinomial model or split the scale.',
  },
  fitsWhen: ['Your answer is a rating on an ordered scale, such as 1 to 5 stars.', 'You want to know which inputs lift or lower the rating.', 'You want one clear odds ratio per input, not one for each rating.'],
  assumptions: [
    { text: 'The ratings have a clear order, and as a rule of thumb each level has at least 10 rows. A 5-step scale then needs about 50 rows in all.', check: 'min-rows-per-group' },
    { text: 'Each input has the same effect at every step of the scale. This is the "proportional odds" rule, and it needs a check.' },
    { text: 'Rows are independent, with no repeated rows from the same person.', check: 'no-duplicates' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When you can collapse the scale to two answers, such as "4 or 5 stars" against the rest.' },
    { id: 'multinomial-logistic-regression', pickWhen: 'When the categories have no order, or an input pushes the middle ratings and the top ratings differently.' },
    { id: 'ols-regression', pickWhen: 'When the scale has many levels and you accept treating each step as the same size.' },
  ],
  fixedConstants: [
    {
      key: 'logisticPi',
      value: 'π²/3 ≈ 3.29',
      kind: 'math',
      promise: 'See why ordered-logit weights are not directly comparable with weights from other models.',
      whatItIs: 'The model assumes a hidden score plus a random error. The logit version fixes that error to a standard logistic curve, whose variance is π²/3, about 3.29. The probit version fixes it differently, so the weights sit on different scales.',
      appliesWhen: ['Is your answer a rating on an ordered scale?', 'Do you compare weights across logit and probit fits?', 'Do you compare models fitted with different sets of inputs?'],
      example: 'An ordered-logit weight of 0.9 is not the same size as an ordered-probit weight of 0.5. Dividing the logit weight by about 1.8 (the square root of 3.29) puts it on the probit scale.',
      takeaway: 'Compare effects as odds ratios or as chances of each rating, not as raw weights, when models differ.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Logistic_distribution',
    },
  ],
  cues: { tool: 'In Excel, start with a pivot table of rating shares by group, then fit the model in Python (statsmodels OrderedModel) or R (MASS::polr).' },
  watchOutFor: [
    'A single odds ratio hides it when an input helps the top ratings but not the bottom ones. Check that the effect is the same at every step.',
    'Levels with very few rows make the edges unstable. Merge them with a neighbour first.',
    'An odds ratio is not a chance ratio. Odds of 2 do not mean the chance of a higher rating doubles.',
    'Rows must be independent. Repeated surveys from the same person need a different setup.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from statsmodels.miscmodels.ordinal_model import OrderedModel

rng = np.random.default_rng(42)
n = 400
x = rng.integers(0, 2, size=n)                       # 1 = saw the new onboarding
latent = 0.8 * x + rng.logistic(size=n)              # hidden satisfaction plus a logistic error
rating = np.digitize(latent, [-2.0, -0.7, 0.7, 2.0]) + 1   # ratings 1 to 5
y = pd.Series(pd.Categorical(rating, categories=[1, 2, 3, 4, 5], ordered=True))

fit = OrderedModel(y, pd.DataFrame({"x": x}), distr="logit").fit(method="bfgs", disp=False)
print("weight on x:", round(float(fit.params["x"]), 2))
print(f"odds ratio per step up: {np.exp(fit.params['x']):.2f}")
print(f"p-value of x = {fit.pvalues['x']:.4f}")
print("error variance fixed by the model:", round(np.pi**2 / 3, 2))
`,
    packages: ['numpy', 'pandas', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which parts of the onboarding lift a new customer\'s 1 to 5 satisfaction rating?',
      whatTheyDid: 'A product team fits an ordered logistic model of the rating on whether the customer saw a guided tour, their plan size and their support contacts. Each weight becomes an odds ratio of a higher rating, so the team can rank the changes.',
    },
    {
      kind: 'typical',
      question: 'Do customers in one region rate delivery lower than the rest?',
      whatTheyDid: 'An analyst models the 1 to 5 delivery rating on region and order size. The model keeps the order of the stars and gives one odds ratio for the region, instead of averaging stars as if they were exact numbers.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.miscmodels.ordinal_model.OrderedModel' },
  ],
  sandbox: {
    prep: ['Put the ratings in one column and code them in order, such as 1 to 5.', 'Mark which rows belong to the group you compare, as 0 and 1.', 'Count the rows at each rating level and merge levels with fewer than 10 rows.'],
    kind: 'ordinal-logistic', mode: 'illustrative', headline: 'ratio',
    params: [
      { key: 'n', label: 'People who rated', min: 40, max: 300, step: 10, default: 200, meaning: 'How many rows you have, split evenly between group A and group B.', fromData: 'The number of rows in your file that have a rating.' },
      { key: 'effect', label: 'How much group B lifts the hidden score', min: -1.5, max: 2, step: 0.1, default: 0.8, meaning: 'How far group B sits above group A on the hidden satisfaction dial. In the sandbox you set it so you can watch the estimate react.', fromData: 'Compare the average rating of group B with group A: a gap of one star is roughly a value of 1.' },
      { key: 'levels', label: 'Steps on the rating scale', min: 3, max: 7, step: 1, default: 5, meaning: 'How many rating levels the survey offers.', fromData: 'The number of distinct values in your rating column.' },
      { key: 'generosity', label: 'How generous raters are overall', min: -1.5, max: 1.5, step: 0.1, default: 0, meaning: 'Shifts everyone toward the top or bottom of the scale. High values pile ratings up at the top.', fromData: 'The average rating compared with the middle of the scale: above the middle means a positive value.' },
    ],
    labels: { ratio: 'Odds ratio of a higher rating, group B vs A', logRatio: 'Log of the odds ratio', trueRatio: 'True odds ratio', topA: 'Group A rating at the top step (%)', topB: 'Group B rating at the top step (%)' },
    compute: (p, rng) => {
      const n = Math.max(10, Math.round(p.n)), L = Math.max(3, Math.round(p.levels)), half = Math.floor(n / 2);
      const cuts = Array.from({ length: L - 1 }, (_, k) => (k - (L - 2) / 2) * 1.2 - p.generosity);
      const count = Array.from({ length: 2 }, () => new Array<number>(L).fill(0));
      for (let i = 0; i < n; i++) {
        const g = i < half ? 0 : 1, u = Math.min(0.999, Math.max(0.001, rng.next()));
        const latent = (g ? p.effect : 0) + Math.log(u / (1 - u));
        count[g][cuts.filter((c) => c < latent).length] += 1;
      }
      const tot = (g: number) => count[g].reduce((a, b) => a + b, 0) || 1;
      // shortcut: crude average of the odds ratios at each cut-off, not a fitted model
      const logs = cuts.map((_, k) => {
        const up = (g: number) => count[g].slice(k + 1).reduce((a, b) => a + b, 0) + 0.5, dn = (g: number) => count[g].slice(0, k + 1).reduce((a, b) => a + b, 0) + 0.5;
        return Math.log((up(1) / dn(1)) / (up(0) / dn(0)));
      });
      const logRatio = logs.reduce((a, b) => a + b, 0) / logs.length;
      return {
        values: { ratio: Math.exp(logRatio), logRatio, trueRatio: Math.exp(p.effect), topA: (100 * count[0][L - 1]) / tot(0), topB: (100 * count[1][L - 1]) / tot(1) },
        chart: tableChart(['Rating', 'Group A share', 'Group B share'], count[0].map((c, k) => [String(k + 1), pct(c / tot(0)), pct(count[1][k] / tot(1))])),
      };
    },
  },
};
export default detail;
