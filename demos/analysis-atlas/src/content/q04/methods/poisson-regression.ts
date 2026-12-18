import type { MethodDetail, VerdictRule } from '../../types';
import { baseSlider, countData, effectSlider, poissonOn, spreadSlider, tex, zOf, zRules, zerosSlider } from '../sim';

const rules: VerdictRule[] = zRules('z', 'the count rises as x rises, and the rise is larger than chance', 'the count falls as x rises, and the fall is larger than chance', 'no clear link between x and the count at this sample size');

const detail: MethodDetail = {
  id: 'poisson-regression',
  analogy: 'Think of a shop that gets a steady trickle of customers each hour. Rain or a sale changes the trickle by a fixed percentage, not by a fixed number. Poisson regression finds those percentage changes, and it never predicts a negative number of customers.',
  formula: {
    latex: '\\log \\sym{mu}{\\mu_i} = \\sym{b0}{\\beta_0} + \\sym{b1}{\\beta_1} x_i, \\qquad y_i \\sim \\text{Poisson}(\\mu_i)',
    symbols: {
      mu: 'The average count the model expects for row i',
      b0: 'The log of the typical count when x is 0',
      b1: 'How much the log of the count moves per unit of x. Raise e to this power to get the rate ratio',
    },
    substituted: (o) => `\\text{rate ratio} = e^{\\beta_1} = ${tex(o.values.ratio)}`,
  },
  howToUse: {
    inputs: ['One column of whole-number counts (0, 1, 2, ...)', 'One or more input columns', 'Optionally an exposure column, such as days observed or customers served'],
    steps: [
      'Check the counts are whole numbers that cannot go below zero.',
      'If rows cover different time spans or population sizes, add the exposure so you model a rate.',
      'Fit the model and read each input as a percentage change in the count: e raised to its weight.',
      'Compare the spread of the counts with their average. If the spread is much larger, switch to negative binomial regression.',
    ],
  },
  keyMetrics: [
    { name: 'Rate ratio (e to the weight)', range: 'above 0; 1 = no effect', meaning: 'How many times larger the count is for one more unit of x. 1.5 means 50% more.' },
    { name: 'p-value of the weight', range: '0 to 1', meaning: 'How surprising the weight would be if x had no effect. Small values say the link is unlikely to be chance.' },
    { name: 'Spread check (Pearson χ² ÷ degrees of freedom)', range: 'about 1 if Poisson fits', meaning: 'Well above 1 means the counts vary more than Poisson allows, so the p-values are too optimistic.' },
  ],
  benefits: [
    'Built for counts: it never predicts a negative number of events.',
    'Reads as percentage changes, which are easy to explain.',
    'Handles different observation periods through an exposure term.',
    'Fast and stable, with one clear answer (no local optimum).',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Yes, x moves the count when the rate ratio is far from 1 and the weight is more than two standard errors from 0. Check the spread check first: if it is well above 1 the answer is not trustworthy.',
    nextAction: 'Report the rate ratio with its range. If the spread check is above about 1.5, refit with negative binomial regression. If there are far too many zeros, try a zero-inflated model.',
  },
  fitsWhen: ['Your outcome is a whole-number count that cannot go below zero.', 'You want effects as percentage changes.', 'Rows cover different time spans, and you want to model a rate.'],
  assumptions: [
    { text: 'The spread of the counts matches their average; much larger means switch to negative binomial.' },
    { text: 'There are not too many zeros.', check: 'not-many-zeros' },
    { text: 'Rows are independent; repeated counts from the same person or place need a different setup.' },
  ],
  alternatives: [
    { id: 'negative-binomial-regression', pickWhen: 'When the counts vary much more than their average.' },
    { id: 'zero-inflated', pickWhen: 'When there are far too many zeros.' },
  ],
  fixedConstants: [
    {
      key: 'varMean',
      value: 'variance = mean',
      kind: 'math',
      promise: 'Check whether your counts spread as little as Poisson regression assumes.',
      whatItIs: 'Counts such as tickets per day often swing more than expected, which makes p-values too small. Poisson regression fixes the spread of the counts to equal their average, so a mean of 4 means a variance of 4. The formula sets this, not your data.',
      appliesWhen: ['Are the counts whole numbers that cannot go below zero?', 'Do events happen independently, with no clumping?', 'Is the observed spread close to the average?'],
      example: 'Daily tickets average 4. A Poisson model expects a variance near 4. If your data shows a variance of 12, the ratio is 3 and the p-values are far too optimistic.',
      takeaway: 'When the variance is well above the mean, switch to negative binomial regression. When there are far too many zeros, try a zero-inflated model.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Poisson_distribution',
    },
  ],
  cues: { sql: 'SELECT AVG(cnt) AS mean_count, VAR_SAMP(cnt) AS variance FROM daily_counts;' },
  watchOutFor: [
    'Poisson assumes the variance equals the average. Real counts often vary more, which makes the p-values too small.',
    'Too many zeros break the assumption in a different way.',
    'Rows must be independent. Repeated counts from the same person or place need a different setup.',
    'A rate ratio is a relative change. A 50% rise on a count of 0.1 is still a small count.',
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
x = rng.normal(size=200)
y = rng.poisson(np.exp(0.3 + 0.5 * x))

fit = sm.GLM(y, sm.add_constant(x), family=sm.families.Poisson()).fit()
print("weights:", fit.params.round(2))
print(f"rate ratio per unit of x = {np.exp(fit.params[1]):.2f}")
print(f"p-value of x = {fit.pvalues[1]:.4f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How many support tickets will we get next week, and what pushes the number up?',
      whatTheyDid: 'A support team fits Poisson regression of daily ticket counts on release days, weekday and marketing sends. A release day comes out as a rate ratio of 1.4, so they staff 40% more on those days.',
    },
    {
      kind: 'typical',
      question: 'Which roads have more crashes than their traffic explains?',
      whatTheyDid: 'A city counts crashes per road segment and models them on traffic volume, speed limit and lane count, using segment length as the exposure. Segments with far more crashes than predicted go on the review list.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.discrete.discrete_model.Poisson' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.linear_model.PoissonRegressor' },
  ],
  sandbox: {
    prep: ['Check the counts are whole numbers that cannot go below zero.', 'Add an exposure column, such as days observed, if rows cover different spans.', 'Compare the variance of the counts with their mean.'],
    kind: 'poisson', mode: 'real', headline: 'ratio',
    params: [effectSlider(), baseSlider(), { key: 'n', label: 'Number of rows', min: 10, max: 150, step: 1, default: 60, meaning: 'How many rows are available to learn from.', fromData: 'The number of filled rows in your table (COUNT(*)).' }, spreadSlider(0), zerosSlider(0)],
    labels: { ratio: 'Rate ratio per unit of x', z: 'Weight ÷ error', p: 'p-value', disp: 'Spread check (1 = Poisson fits)', trueRatio: 'True rate ratio' },
    compute: (p, rng) => {
      const { x, y } = countData(p, rng);
      const { f, disp } = poissonOn(x, y), lo = Math.min(...x), hi = Math.max(...x);
      const grid = Array.from({ length: 21 }, (_, i) => lo + ((hi - lo) * i) / 20);
      return {
        values: { ratio: Math.exp(f.coef[1]), z: zOf(f.coef[1], f.se[1]), p: f.p[1], disp, trueRatio: Math.exp(p.effect) },
        chart: Number.isFinite(f.coef[1]) ? { type: 'scatter', points: x.map((v, i) => [v, y[i]] as [number, number]), fit: grid.map((g) => [g, Math.exp(f.coef[0] + f.coef[1] * g)] as [number, number]) } : undefined,
      };
    },
  },
};
export default detail;
