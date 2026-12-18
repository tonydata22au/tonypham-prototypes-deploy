import type { MethodDetail } from '../../types';
import { probit, tex, yesNoData, yesNoFit, yesNoSliders, zOf, zRules } from '../sim';

const pdf = (z: number) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);

const detail: MethodDetail = {
  id: 'probit',
  analogy: 'Imagine each person has a hidden "readiness" that grows with the inputs and is nudged by luck. If it crosses a bar, the answer is yes. Probit assumes that luck follows a bell curve. It reads almost the same as logistic regression, with a slightly different link.',
  formula: {
    latex: '\\sym{p}{p_i} = \\Phi\\big(\\sym{b0}{\\beta_0} + \\sym{b1}{\\beta_1}\\, x_i\\big)',
    symbols: {
      p: 'The chance of "yes" for row i',
      b0: 'The bar-crossing score when x is 0. Φ turns a score into a chance with the bell curve',
      b1: 'How much the score moves per unit of x. Probit weights run about 1.7 times smaller than logistic ones',
    },
    substituted: (o) => `\\text{chance change per unit of } x \\approx ${tex(o.values.change * 100, 1)}\\text{ points}`,
  },
  howToUse: {
    inputs: ['One yes/no column to predict (1 = yes, 0 = no)', 'One or more input columns', 'Enough rows of each answer, ideally 10 or more per input'],
    steps: [
      'Code the answer as 1 and 0 and check both answers appear often enough.',
      'Fit the probit model. The raw weights are on a bell-curve scale and do not read like odds ratios.',
      'Turn the weights into marginal effects: how many percentage points the chance moves for one more unit of x.',
      'Check the fit on rows kept back and compare with logistic regression. If they agree, use whichever your field prefers.',
    ],
  },
  keyMetrics: [
    { name: 'Marginal effect', range: '-1 to 1 (as a chance)', meaning: 'The change in the chance of "yes" for one more unit of x, at an average row. 0.05 means 5 percentage points.' },
    { name: 'p-value of the weight', range: '0 to 1', meaning: 'How surprising the weight would be if x had no effect. Small values say the link is unlikely to be chance.' },
    { name: 'Share called right on new rows', range: '0% to 100%', meaning: 'Compare it with always guessing the commoner answer.' },
  ],
  benefits: [
    'Standard in economics and finance, with well-known extensions.',
    'Works well when the answer comes from a hidden score crossing a bar.',
    'Gives chances that stay between 0% and 100%.',
    'Behaves much like logistic regression, so results are easy to cross-check.',
  ],
  interpretingResults: {
    rules: zRules('z', 'a higher x makes "yes" more likely, and the rise is larger than chance', 'a higher x makes "yes" less likely, and the fall is larger than chance', 'no clear link between x and the answer at this sample size'),
    answerTheQuestion: 'Yes, x moves the chance when its weight is more than two standard errors from 0. Read the size from the marginal effect, in percentage points.',
    nextAction: 'Report the marginal effect with its range. Fit logistic regression as a check: the two should tell the same story. If your readers want odds ratios, use logistic regression instead.',
  },
  fitsWhen: ['The answer comes from a hidden score crossing a bar.', 'Your field uses probit by convention, as in economics and finance.', 'You want to cross-check logistic regression.'],
  assumptions: [
    { text: 'There are at least 10 rows of each answer for each input.', check: 'min-rows-per-group' },
    { text: 'Inputs link to the hidden score in a straight line.' },
    { text: 'No single input splits yes from no perfectly.' },
  ],
  alternatives: [
    { id: 'logistic-regression', pickWhen: 'When you want odds ratios and an easier explanation to non-specialists.' },
    { id: 'random-forest', pickWhen: 'When the link is curved or inputs interact.' },
  ],
  fixedConstants: [
    {
      key: 'probitOne',
      value: '1',
      kind: 'math',
      promise: 'Read probit weights knowing the hidden error spread is fixed at 1.',
      whatItIs: 'Probit regression models a hidden score plus a random error. The model fixes that error to a standard normal curve, with variance 1, because the data cannot tell the error size and the weight scale apart. So its weights are not comparable with logistic weights.',
      appliesWhen: ['Is your outcome a yes or no?', 'Do you compare weights across different model types?', 'Do you treat the answer as a hidden score crossing a bar?'],
      example: 'A probit weight of 1.0 and a logistic weight of 1.8 can describe the same effect. The logistic error has variance 3.29, so its weights run about 1.8 times larger.',
      takeaway: 'Convert weights to marginal effects, the change in chance per unit of input, before comparing with other models or reporting to others.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Probit_model',
    },
  ],
  watchOutFor: [
    'The raw weights are not odds ratios or percentage points. Convert them to marginal effects before you quote them.',
    'In most data it makes no practical difference from logistic regression, so do not agonise over the choice.',
    'Perfect separation breaks the fit, as it does for logistic regression.',
    'It assumes a straight link between the inputs and the hidden score.',
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm
from scipy.stats import norm

rng = np.random.default_rng(42)
x = rng.normal(size=300)
y = (rng.uniform(size=300) < norm.cdf(-0.2 + 0.6 * x)).astype(int)

fit = sm.Probit(y, sm.add_constant(x)).fit(disp=0)
print("weights:", fit.params.round(2))
effect = fit.get_margeff(at="mean").margeff[0]
print(f"chance moves {effect * 100:.1f} points per unit of x (at an average row)")
print(f"p-value of x = {fit.pvalues[1]:.4f}")
`,
    packages: ['numpy', 'scipy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Federal Reserve', year: 2018,
      question: 'How likely is a US recession in the next twelve months?',
      whatTheyDid: 'Two Federal Reserve economists, one of them at the New York Fed, estimated probit models that turn the gap between long-term and short-term Treasury yields into the chance of a recession in the following year. They then added a second input (the excess bond premium) to refine it.',
      outcome: 'The probit chance rose sharply ahead of each of the six most recent recessions.',
      sourceTitle: 'Predicting Recession Probabilities Using the Slope of the Yield Curve (FEDS Notes)',
      sourceUrl: 'https://www.federalreserve.gov/econres/notes/feds-notes/predicting-recession-probabilities-using-the-slope-of-the-yield-curve-20180301.html',
    },
    {
      kind: 'typical',
      question: 'Will this shopper buy after seeing the offer?',
      whatTheyDid: 'A marketing analyst fits a probit model of purchase on offer size, past spend and visit count. The marginal effects say how many percentage points each extra unit of discount adds to the chance of buying.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.discrete.discrete_model.Probit' },
  ],
  sandbox: {
    prep: ['Code the answer as 1 for yes and 0 for no.', 'Turn category inputs into separate 0/1 columns.', 'Check no single input splits yes from no perfectly.'],
    kind: 'probit', mode: 'real', headline: 'change',
    params: yesNoSliders(),
    labels: { change: 'Change in chance per unit of x (at average x)', z: 'Weight ÷ error', p: 'p-value', right: 'Rows called right (%)', trueChange: 'True change in chance' },
    compute: (p, rng) => {
      const { x, y } = yesNoData(p, rng, 'probit'), { f, right, chart } = yesNoFit(x, y, 'probit');
      const xbar = x.reduce((t, v) => t + v, 0) / x.length;
      return { values: { change: pdf(f.coef[0] + f.coef[1] * xbar) * f.coef[1], z: zOf(f.coef[1], f.se[1]), p: f.p[1], right, trueChange: pdf(probit(p.base)) * p.effect }, chart };
    },
  },
};
export default detail;
