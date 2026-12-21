import type { MethodDetail, VerdictRule } from '../../types';
import { baseSlider, barsOf, countData, effectSlider, nSlider, poissonOn, spreadSlider, tex } from '../sim';

const rules: VerdictRule[] = [
  { when: 'the spread check is above 2', metric: 'disp', op: 'gt', value: 2, means: 'the counts vary far more than Poisson allows: use negative binomial, because Poisson would make the error too small' },
  { when: 'the spread check is between 1.3 and 2', metric: 'disp', op: 'between', value: [1.3, 2], means: 'the counts vary somewhat more than Poisson allows: negative binomial is the safer choice' },
  { when: 'the spread check is below 1.3', metric: 'disp', op: 'lt', value: 1.3, means: 'the counts vary about as much as Poisson expects: plain Poisson is fine' },
];

const detail: MethodDetail = {
  id: 'negative-binomial-regression',
  analogy: 'Poisson regression assumes every shop with the same traffic gets the same trickle of customers. Real shops differ: some are just busier for reasons you did not record. Negative binomial regression allows for that hidden difference, so its error bars widen to match the real wobble.',
  formula: {
    latex: '\\operatorname{Var}(y_i) = \\sym{mu}{\\mu_i} + \\sym{alpha}{\\alpha}\\,\\mu_i^{2}',
    symbols: {
      mu: 'The average count the model expects for row i, set by the inputs as in Poisson regression',
      alpha: 'The extra-spread knob. At 0 the model is Poisson. The larger it is, the more the counts vary beyond their average',
    },
    substituted: (o) => `\\text{spread check} = ${tex(o.values.disp)}`,
  },
  howToUse: {
    inputs: ['One column of whole-number counts', 'One or more input columns', 'Optionally an exposure column (days observed, people served)'],
    steps: [
      'Fit a Poisson regression first and compute its spread check.',
      'If the check is clearly above 1, fit negative binomial regression on the same inputs.',
      'Read the weights the same way as Poisson: e raised to a weight is a rate ratio.',
      'Compare the two fits. Expect the same rate ratios but wider ranges, and a better fit score for negative binomial.',
    ],
  },
  keyMetrics: [
    { name: 'Spread check (Pearson χ² ÷ degrees of freedom)', range: 'about 1 if Poisson fits', meaning: 'Above about 1.5, the counts are over-spread and negative binomial is worth trying.' },
    { name: 'Spread parameter α', range: '0 and up', meaning: 'How much extra variation the model found. 0 means none.' },
    { name: 'Rate ratio', range: 'above 0; 1 = no effect', meaning: 'How many times larger the count is for one more unit of an input.' },
  ],
  benefits: [
    'Gives honest error bars when counts vary more than their average.',
    'Keeps the easy percentage reading of Poisson regression.',
    'Includes Poisson as the special case where the extra spread is 0.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Use negative binomial when the spread check shows over-spread counts. The rate ratios stay close to Poisson, but the ranges are wider and more honest.',
    nextAction: 'Fit it, compare the fit score (AIC) with Poisson, and report rate ratios with their ranges. If there are still too many zeros, try a zero-inflated negative binomial.',
  },
  fitsWhen: ['Your counts vary more than their average.', 'You want to keep the easy percentage reading of Poisson.', 'You want honest error bars.'],
  assumptions: [
    { text: 'Rows are independent of each other.' },
    { text: 'You have enough rows to estimate the extra spread; few rows give a poor estimate.' },
    { text: 'The extra spread is not caused by a pile of structural zeros.' },
  ],
  alternatives: [
    { id: 'poisson-regression', pickWhen: 'When the spread of your counts is close to their average.' },
    { id: 'zero-inflated', pickWhen: 'When a pile of zeros comes from cases that could never count.' },
  ],
  watchOutFor: [
    'It fixes extra spread, not excess zeros. A pile of structural zeros needs a zero-inflated model.',
    'Two versions exist (NB1 and NB2). Software defaults differ, so check which one you fitted.',
    'With very few rows the spread parameter is poorly estimated.',
    'Rows must still be independent of each other.',
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
x = rng.normal(size=300)
mu = np.exp(0.5 + 0.4 * x)
y = rng.negative_binomial(2, 2 / (2 + mu))   # more spread than Poisson

X = sm.add_constant(x)
poisson = sm.GLM(y, X, family=sm.families.Poisson()).fit()
nb = sm.NegativeBinomial(y, X).fit(disp=0)

print(f"Poisson spread check = {poisson.pearson_chi2 / poisson.df_resid:.2f}")
print(f"error on x: Poisson {poisson.bse[1]:.3f}, negative binomial {nb.bse[1]:.3f}")
print(f"extra-spread alpha = {nb.params[-1]:.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'National Center for Health Statistics (US)',
      question: 'Which patients wait longer in a hospital emergency department?',
      whatTheyDid: 'Two NCHS statisticians fitted a negative binomial regression to wait times from the 2009 National Hospital Ambulatory Medical Care Survey, after finding the Poisson model did not fit because of over-spread.',
      outcome: 'Non-Hispanic white patients had the shortest mean wait; the gaps to non-Hispanic Black and to Hispanic white patients were both significant.',
      sourceTitle: 'Negative Binomials Regression Model in Analysis of Wait Time at Hospital Emergency Department',
      sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7183738/',
      year: 2014,
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.discrete.discrete_model.NegativeBinomial' },
  ],
  sandbox: {
    prep: ['Check the counts are whole numbers that cannot go below zero.', 'Add an exposure column if rows cover different time spans or sizes.', 'Compare the variance of the counts with their mean.'],
    kind: 'negative-binomial', mode: 'illustrative', headline: 'disp',
    params: [effectSlider(), baseSlider(), nSlider(30, 150, 100, 'Number of rows'), spreadSlider(0.8)],
    labels: { disp: 'Spread check (1 = Poisson fits)', poissonSe: 'Poisson error on the weight', honestSe: 'Negative binomial error on the weight' },
    // Illustrative: the negative binomial error is a made-up widening of the real Poisson error (by the square root of the spread check).
    // The Poisson fit and the spread check are real.
    compute: (p, rng) => {
      const { x, y } = countData(p, rng);
      const { f, disp } = poissonOn(x, y), poissonSe = f.se[1], honestSe = poissonSe * Math.sqrt(Math.max(1, disp));
      return { values: { disp, poissonSe, honestSe }, chart: barsOf([['Poisson error', poissonSe], ['Negative binomial error', honestSe]]) };
    },
  },
};
export default detail;
