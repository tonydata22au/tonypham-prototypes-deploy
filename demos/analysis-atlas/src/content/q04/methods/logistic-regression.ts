import type { MethodDetail } from '../../types';
import { tex, yesNoData, yesNoFit, yesNoSliders, zOf, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'logistic-regression',
  analogy: 'Think of a set of dials, one for each input. Each dial nudges the odds of "yes" up or down, and a squashing curve turns the total into a chance between 0% and 100%. Logistic regression finds how far to turn each dial, and shows you which ones matter.',
  formula: {
    latex: '\\ln\\frac{\\sym{p}{p_i}}{1-p_i} = \\sym{b0}{\\beta_0} + \\sym{b1}{\\beta_1}\\, x_i',
    symbols: {
      p: 'The chance of "yes" for row i',
      b0: 'The log-odds of "yes" when x is 0',
      b1: 'How much the log-odds move per unit of x. Raise e to this power to get the odds ratio',
    },
    substituted: (o) => `\\text{odds ratio} = e^{\\beta_1} = ${tex(o.values.ratio)}`,
  },
  howToUse: {
    inputs: ['One yes/no column to predict (1 = yes, 0 = no)', 'One or more input columns (numbers, or categories turned into 0/1 columns)', 'Ideally at least 10 rows of the rarer answer for each input'],
    steps: [
      'Code the answer as 1 and 0, and check that both answers appear often enough.',
      'Fit the model and read each input as an odds ratio: e raised to its weight.',
      'Check the p-values and the range around each odds ratio, and drop inputs that add nothing.',
      'Score it on rows the model has not seen, and pick the cut-off chance that suits the cost of each kind of mistake.',
    ],
  },
  keyMetrics: [
    { name: 'Odds ratio (e to the weight)', range: 'above 0; 1 = no effect', meaning: 'How many times larger the odds of "yes" are for one more unit of x. 2 means the odds double.' },
    { name: 'p-value of the weight', range: '0 to 1', meaning: 'How surprising the weight would be if x had no effect. Small values say the link is unlikely to be chance.' },
    { name: 'Share called right on new rows', range: '0% to 100%', meaning: 'Compare it with always guessing the commoner answer. If you barely beat that, the model adds little.' },
  ],
  benefits: [
    'Gives a chance between 0% and 100%, not just a yes or no.',
    'Each input comes with a clear "how much" and "how sure".',
    'Fast, stable and hard to overfit with a modest number of inputs.',
    'Easy to explain to a manager or a regulator.',
  ],
  interpretingResults: {
    rules: zRules('z', 'the odds of "yes" rise as x rises, and the rise is larger than chance', 'the odds of "yes" fall as x rises, and the fall is larger than chance', 'no clear link between x and the answer at this sample size'),
    answerTheQuestion: 'Yes, x moves the odds when the odds ratio is far from 1 and the weight is more than two standard errors from 0. How far from 1 decides whether it matters in practice.',
    nextAction: 'Report the odds ratio with its range. If it matters, check how well the model scores on rows kept back before you act on it. If the pattern bends, try adding a squared term or a tree-based model.',
  },
  fitsWhen: ['You need a chance between 0% and 100%, not only a yes or no.', 'Each input needs a clear "how much" and "how sure".', 'You must explain the model to a manager or regulator.'],
  assumptions: [
    { text: 'There are at least 10 rows of the rarer answer for each input.', check: 'min-rows-per-group' },
    { text: 'Each input moves the log-odds in a straight line; curves need extra terms.' },
    { text: 'Rows are independent, with no repeated rows from the same person.' },
  ],
  alternatives: [
    { id: 'probit', pickWhen: 'When a hidden score crossing a bar drives the answer, as in economics.' },
    { id: 'random-forest', pickWhen: 'When the link is curved or inputs interact and you can give up easy explanation.' },
  ],
  fixedConstants: [
    {
      key: 'logisticPi',
      value: 'π²/3 ≈ 3.29',
      kind: 'math',
      promise: 'See why logistic weights are not directly comparable with weights from other models.',
      whatItIs: 'Logistic regression models a hidden score plus a random error. The formula fixes that error to a standard logistic curve, whose variance is π²/3, about 3.29. Linear and probit models fix it differently, so their weights sit on different scales.',
      appliesWhen: ['Is your outcome a yes or no?', 'Do you compare weights across different model types?', 'Do you compare models fitted on different sets of inputs?'],
      example: 'A logistic weight of 1.8 is not the same size as a probit weight of 1.0. Dividing by about 1.8 (the square root of 3.29) puts logistic weights on the probit scale.',
      takeaway: 'Compare effects as chances or odds ratios, not raw weights, when models differ. Do not compare raw weights across logistic and probit fits.',
      sourceUrl: 'https://en.wikipedia.org/wiki/Logistic_distribution',
    },
  ],
  cues: { tool: 'In Excel, start with a pivot table of the yes-rate by input band, then fit the model in Python or R.' },
  watchOutFor: [
    'An odds ratio is not a risk ratio. Odds of 2 do not mean a chance twice as high, unless "yes" is rare.',
    'When one input splits the answers perfectly (separation), the weight runs off to infinity and the fit breaks.',
    'It assumes each input moves the log-odds in a straight line. Curves need extra terms.',
    'Rows must be independent. Repeated rows from the same person need a different setup.',
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
x = rng.normal(size=300)
chance = 1 / (1 + np.exp(-(-0.4 + 1.0 * x)))
y = (rng.uniform(size=300) < chance).astype(int)

fit = sm.Logit(y, sm.add_constant(x)).fit(disp=0)
print("weights:", fit.params.round(2))
print(f"odds ratio per unit of x = {np.exp(fit.params[1]):.2f}")
print(f"p-value of x = {fit.pvalues[1]:.4f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Facebook', year: 2014,
      question: 'Which ads is a person likely to click?',
      whatTheyDid: "Facebook's ads team built a click predictor that feeds the answers of a set of decision trees into a logistic regression. Their paper reports that the combination beats either method on its own by over 3%.",
      outcome: 'Over 3% better than either trees or logistic regression alone, which they call a significant gain for the whole ads system.',
      sourceTitle: 'Practical Lessons from Predicting Clicks on Ads at Facebook (Meta AI)',
      sourceUrl: 'https://ai.meta.com/research/publications/practical-lessons-from-predicting-clicks-on-ads-at-facebook/',
    },
    {
      kind: 'typical',
      question: 'Which loan applicants are likely to miss payments?',
      whatTheyDid: 'A lender fits logistic regression of missed payments on income, existing debt and past late payments. Each weight turns into an odds ratio the credit team can explain, and the chance feeds an approve, review or decline rule.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.discrete.discrete_model.Logit' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.linear_model.LogisticRegression' },
  ],
  sandbox: {
    prep: ['Code the answer as 1 for yes and 0 for no.', 'Turn category inputs into separate 0/1 columns.', 'Check no single input splits yes from no perfectly.'],
    kind: 'logistic', mode: 'real', headline: 'ratio',
    params: yesNoSliders(),
    labels: { ratio: 'Odds ratio per unit of x', z: 'Weight ÷ error', p: 'p-value', right: 'Rows called right (%)', trueRatio: 'True odds ratio' },
    compute: (p, rng) => {
      const { x, y } = yesNoData(p, rng, 'logit'), { f, right, chart } = yesNoFit(x, y, 'logit');
      return { values: { ratio: Math.exp(f.coef[1]), z: zOf(f.coef[1], f.se[1]), p: f.p[1], right, trueRatio: Math.exp(p.effect) }, chart };
    },
  },
};
export default detail;
