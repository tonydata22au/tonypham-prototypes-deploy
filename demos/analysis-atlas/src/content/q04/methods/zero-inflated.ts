import type { MethodDetail, VerdictRule } from '../../types';
import { baseSlider, barsOf, countData, effectSlider, nSlider, poissonOn, tex, zerosSlider } from '../sim';

const rules: VerdictRule[] = [
  { when: 'the data has more than 10 percentage points more zeros than Poisson expects', metric: 'zeroGap', op: 'gt', value: 0.1, means: 'far more zeros than Poisson expects: a zero-inflated model is worth fitting' },
  { when: 'the data has 4 to 10 percentage points more zeros than Poisson expects', metric: 'zeroGap', op: 'between', value: [0.04, 0.1], means: 'a few more zeros than expected: compare a zero-inflated fit with plain Poisson before choosing' },
  { when: 'the extra zeros are under 4 percentage points', metric: 'zeroGap', op: 'lt', value: 0.04, means: 'about the zeros Poisson expects: a zero-inflated model is not needed' },
];

const detail: MethodDetail = {
  id: 'zero-inflated',
  analogy: 'Count the fish each visitor caught at a lake. Some visitors caught none because the fish did not bite. Others caught none because they never put a line in the water. A zero-inflated model splits the zeros into those two groups, then models the bites among the people who fished.',
  formula: {
    latex: 'P(y_i = 0) = \\sym{pi}{\\pi_i} + (1 - \\pi_i)\\, e^{-\\sym{mu}{\\mu_i}}',
    symbols: {
      pi: 'The chance that row i is a "can never count" row. It is modelled from its own inputs',
      mu: 'The average count for rows that can count, as in Poisson or negative binomial regression',
    },
    substituted: (o) => `\\text{zeros seen} - \\text{zeros expected} = ${tex(o.values.zeroGap)}`,
  },
  howToUse: {
    inputs: ['One column of whole-number counts with many zeros', 'Inputs that may explain the counts', 'Inputs that may explain who can never count (can be the same columns)'],
    steps: [
      'Fit a Poisson (or negative binomial) regression and compare the zeros it expects with the zeros you see.',
      'If the data has clearly more zeros, ask whether some rows could never count. If not, a zero-inflated model has no story to tell.',
      'Fit the zero-inflated version, choosing Poisson (ZIP) or negative binomial (ZINB) for the count part.',
      'Compare fit scores (AIC) with the plain model and read both parts: who is a structural zero, and what drives the count for the rest.',
    ],
  },
  keyMetrics: [
    { name: 'Zeros seen minus zeros expected', range: '-1 to 1', meaning: 'The gap between the real share of zeros and the share Poisson predicts. Near 0 means no inflation.' },
    { name: 'Chance of a structural zero (π)', range: '0 to 1', meaning: 'The share of rows the model thinks could never count.' },
    { name: 'AIC against the plain model', range: 'any number; lower is better', meaning: 'A drop of more than about 2 supports the zero-inflated version.' },
  ],
  benefits: [
    'Separates "never could" zeros from "could, but did not" zeros.',
    'Fits data with far more zeros than Poisson or negative binomial allow.',
    'Gives two readable answers: who counts at all, and how much they count.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Fit a zero-inflated model only when the data has clearly more zeros than the plain model expects and you can name why some rows would never count.',
    nextAction: 'Compare it with plain negative binomial regression by AIC. Keep the simpler model if the two are close.',
  },
  fitsWhen: ['Your counts hold far more zeros than Poisson or negative binomial allow.', 'You need to separate "never could" zeros from "could, but did not".', 'You want two readable answers: who counts at all, and how much.'],
  assumptions: [
    { text: 'Excess zeros alone do not justify the model; a negative binomial can fit them without a second step.' },
    { text: 'You have a reason for which inputs drive the "never" part, not only a search.' },
    { text: 'Samples are large enough for the two parts to be told apart.' },
  ],
  alternatives: [
    { id: 'negative-binomial-regression', pickWhen: 'When extra spread, not a second process, explains the zeros.' },
    { id: 'poisson-regression', pickWhen: 'When there are no excess zeros and the spread matches the average.' },
  ],
  watchOutFor: [
    'Excess zeros alone do not justify the model. A negative binomial can fit them without a second process.',
    'The two parts can be hard to tell apart with small samples, and the fit may not converge.',
    'Choosing which inputs drive the "never" part needs a reason, not just a search.',
    'It is harder to explain than plain Poisson, so report both parts in plain words.',
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm
from statsmodels.discrete.count_model import ZeroInflatedPoisson

rng = np.random.default_rng(42)
n = 400
x = rng.normal(size=n)
never = rng.uniform(size=n) < 0.3                      # rows that can never count
y = np.where(never, 0, rng.poisson(np.exp(0.8 + 0.4 * x)))

X = sm.add_constant(x)
poisson = sm.GLM(y, X, family=sm.families.Poisson()).fit()
zip_fit = ZeroInflatedPoisson(y, X, exog_infl=np.ones((n, 1))).fit(disp=0, maxiter=200)

print(f"zeros seen: {np.mean(y == 0):.2f}, Poisson expects: {np.mean(np.exp(-poisson.mu)):.2f}")
print(f"AIC: Poisson {poisson.aic:.0f}, zero-inflated {zip_fit.aic:.0f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Zurich Insurance (Casablanca) and Mohammed V-Agdal University', year: 2012,
      question: 'How many claims will each member of a health insurance scheme file, when most members file none?',
      whatTheyDid: 'The study fitted Poisson and zero-inflated Poisson regression to the number of claims made by customers of a private health insurance scheme, comparing the two with the probability integral transform test and Vuong\'s test.',
      outcome: 'The number of claims was overdispersed because of the large share of zeros, and zero-inflated Poisson regression fitted the claim counts better.',
      sourceTitle: 'Poisson regression and Zero-inflated Poisson regression: application to private health insurance data (European Actuarial Journal)',
      sourceUrl: 'https://link.springer.com/article/10.1007/s13385-012-0056-2',
    },
    {
      kind: 'typical',
      question: 'How many times did each customer return an item last year?',
      whatTheyDid: 'A retailer finds most customers return nothing. Some never would (they buy low-risk items), while others might but did not. A zero-inflated model finds who never returns, then models the return count for the rest.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.discrete.count_model.ZeroInflatedPoisson / ZeroInflatedNegativeBinomialP' },
  ],
  sandbox: {
    prep: ['Count the share of zeros and decide whether some rows could never count.', 'Check the counts are whole numbers that cannot go below zero.', 'Pick the inputs for the "never" part with a business reason.'],
    kind: 'zero-inflated', mode: 'illustrative', headline: 'zeroGap',
    params: [effectSlider(), baseSlider(), nSlider(30, 150, 100, 'Number of rows'), zerosSlider(0.3)],
    labels: { zeroGap: 'Extra zeros vs Poisson', seen: 'Zeros in the data', expected: 'Zeros Poisson expects' },
    // Illustrative: the zero-inflated fit is not computed. The Poisson fit and the zero counts it is judged by are real.
    compute: (p, rng) => {
      const { x, y } = countData({ ...p, spread: 0 }, rng);
      const { zeroSeen, zeroExpected } = poissonOn(x, y);
      return { values: { zeroGap: zeroSeen - zeroExpected, seen: zeroSeen, expected: zeroExpected }, chart: barsOf([['Zeros in the data', zeroSeen], ['Zeros Poisson expects', zeroExpected]]) };
    },
  },
};
export default detail;
