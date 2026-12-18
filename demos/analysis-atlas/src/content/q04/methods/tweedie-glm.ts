import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { tex } from '../sim';

const detail: MethodDetail = {
  id: 'tweedie-glm',
  analogy: 'Think of a shop where many visitors buy nothing and a few buy a lot. Some baskets are small and a handful are huge. A plain average and a straight-line model handle that badly. A Tweedie model treats spend as "how many purchases, times how big each one is", so it copes with the pile of zeros and the long tail in one model.',
  formula: {
    latex: '\\ln \\sym{mu}{\\mu_i} = \\beta_0 + \\beta_1 x_i, \\qquad \\text{Var}(y_i) = \\sym{phi}{\\phi}\\, \\mu_i^{\\,\\sym{p}{p}}, \\quad 1 < p < 2',
    symbols: {
      mu: 'The typical spend for row i. The log link keeps it above zero and makes each weight a percentage change',
      phi: 'A spread constant the model estimates. Larger values mean spend varies more from row to row',
      p: 'The variance power, which you choose. Between 1 and 2 the model mixes a count of purchases with skewed purchase sizes, and it allows exact zeros',
    },
    substituted: (o) => `\\text{spend ratio} = e^{\\beta_1} = ${tex(o.values.ratio)} \\quad (\\text{true value } ${tex(o.values.trueRatio)})`,
  },
  howToUse: {
    inputs: ['One spend column that is zero or above, with many zeros and a long tail of big values', 'One or more input columns (numbers, or categories turned into 0/1 columns)', 'Enough rows that the zeros and the big spenders both appear'],
    steps: [
      'Check that spend is never negative, and note what share of rows are zero.',
      'Fit the model with a log link. Try a few values of p between 1 and 2 and keep the one that scores best on rows held back.',
      'Read each weight as a percentage change in typical spend: e raised to the weight is the spend ratio.',
      'Score on rows the model has not seen, and compare with a plain average so you know the model adds something.',
    ],
  },
  keyMetrics: [
    { name: 'Spend ratio (e to the weight)', range: 'above 0; 1 = no effect', meaning: 'How many times larger the typical spend is for one more unit of x. 1.5 means 50% more spend.' },
    { name: 'Share of rows with zero spend', range: '0% to 100%', meaning: 'The share of people who spent nothing. A high share is the main reason to choose this model over a plain Gamma model.' },
    { name: 'Error on rows held back', range: '0 and up; lower is better', meaning: 'How far predicted spend sits from real spend on rows the model has not seen. Compare it with the plain average.' },
  ],
  benefits: [
    'Handles exact zeros and a long tail of big spenders in one model.',
    'Weights read as percentage changes in spend, which managers grasp quickly.',
    'Never predicts negative spend, which a straight-line model can.',
    'Builds on the same family as Poisson counts, so the idea carries over.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rule of thumb, spend in group B is at least 10% higher than in group A (a spend ratio of 1.1 or more)', metric: 'ratio', op: 'gte', value: 1.1, means: 'group B spends more, and the gap is large enough to care about' },
      { when: 'as a rule of thumb, spend in group B is at least 10% lower than in group A (a spend ratio of 0.9 or less)', metric: 'ratio', op: 'lte', value: 0.9, means: 'group B spends less, and the gap is large enough to care about' },
      { when: 'as a rule of thumb, the spend ratio sits between 0.9 and 1.1', metric: 'ratio', op: 'between', value: [0.9, 1.1], means: 'the two groups spend about the same, or the gap is too small to act on' },
    ],
    answerTheQuestion: 'Yes, x changes spend when the spend ratio is far from 1 and its range excludes 1. A ratio of 1.5 means typical spend is 50% higher for one more unit of x.',
    nextAction: 'Report the spend ratio with its range and compare predicted spend with real spend on rows held back. If many rows are zero for a different reason from the big ones, such as people who never shop, model the two parts separately.',
  },
  fitsWhen: ['Your outcome is money that is zero or above, with many zeros and a long tail.', 'You want to know which inputs raise or lower typical spend.', 'A plain average or a straight-line model predicts negative or wildly off values.'],
  assumptions: [
    { text: 'Spend is never negative.' },
    { text: 'As a rough guide, there are at least 100 rows, so that both the zeros and the bigger spends show up.', check: 'min-rows' },
    { text: 'The spread of spend grows with the typical level in a steady way, as set by the variance power p.' },
    { text: 'Not too many rows are zero for a different reason, such as people who never shop at all.' },
    { text: 'Rows are independent, with no repeated rows from the same person.', check: 'no-duplicates' },
  ],
  alternatives: [
    { id: 'poisson-regression', pickWhen: 'When you count events, such as purchases or calls, instead of measuring money.' },
    { id: 'zero-inflated', pickWhen: 'When a separate group of rows can never produce a value, and you want to model them apart.' },
    { id: 'negative-binomial-regression', pickWhen: 'When you count events and the counts vary more than a Poisson model allows.' },
  ],
  cues: { tool: 'In Excel, start with a pivot table of average spend and zero share by group, then fit the model in Python (scikit-learn TweedieRegressor) or R (statmod or tweedie).' },
  watchOutFor: [
    'The variance power p is your choice, not a measured fact. Try values between 1 and 2 and keep the one that scores best on rows held back.',
    'Exact zeros need p strictly between 1 and 2. A plain Gamma model (p = 2) cannot handle them.',
    'A few very large spenders can dominate the fit. Check the biggest rows before you trust a weight.',
    'Weights are percentage changes in typical spend, not in spend for each person.',
  ],
  python: {
    snippet: `import numpy as np
from sklearn.linear_model import TweedieRegressor

rng = np.random.default_rng(42)
n = 2000
x = rng.integers(0, 2, size=n)                       # 1 = got the offer
visits = rng.poisson(0.8 * np.exp(0.5 * x))          # number of purchases, often 0
spend = np.array([rng.gamma(2.0, 25.0, size=k).sum() for k in visits])   # skewed baskets
print(f"rows with zero spend: {np.mean(spend == 0):.0%}")

fit = TweedieRegressor(power=1.5, alpha=0, link="log").fit(x.reshape(-1, 1), spend)
print(f"spend ratio, offer vs none: {np.exp(fit.coef_[0]):.2f}")
print(f"observed ratio of group means: {spend[x == 1].mean() / spend[x == 0].mean():.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which customers will spend the most next quarter, when most spend nothing?',
      whatTheyDid: 'A retailer fits a Tweedie model of quarterly spend on past orders, channel and offer. The model keeps the zeros, copes with a few huge spenders and gives a spend ratio for each input.',
    },
    {
      kind: 'typical',
      question: 'What premium should an insurer charge for the claims it expects per policy?',
      whatTheyDid: 'Most policies have no claim in a year and a few have very large ones. An analyst fits a Tweedie model of total claim cost per policy on driver age and region, and uses the typical cost as the base for the price.',
    },
  ],
  repos: [
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.linear_model.TweedieRegressor' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.genmod.generalized_linear_model.GLM (family Tweedie)' },
  ],
  sandbox: {
    prep: ['Put spend in one column, with zero for people who bought nothing.', 'Mark which rows belong to the group you compare, as 0 and 1.', 'Note the share of zero rows and the size of the biggest baskets.'],
    kind: 'tweedie-glm', mode: 'illustrative', headline: 'ratio',
    params: [
      { key: 'n', label: 'Customers in the file', min: 100, max: 1000, step: 50, default: 400, meaning: 'How many rows you have, split evenly between group A and group B.', fromData: 'The number of rows in your file.' },
      { key: 'effect', label: 'How much the offer lifts the buying rate', min: -1, max: 1.5, step: 0.1, default: 0.5, meaning: 'How much more often group B buys than group A. 0.7 means about twice as often. In the sandbox you set it so you can watch the estimate react.', fromData: 'Compare the number of purchases per customer in group B with group A: if B buys double, the effect is about 0.7.' },
      { key: 'rate', label: 'Purchases per customer in group A', min: 0.2, max: 4, step: 0.1, default: 0.8, meaning: 'How many purchases a typical group A customer makes over the period. Low values give many zeros.', fromData: 'The number of purchases in group A divided by the number of group A customers.' },
      { key: 'spread', label: 'How uneven basket sizes are', min: 0.3, max: 1.5, step: 0.1, default: 0.7, meaning: 'How far basket sizes vary around their average. Higher values give a few very large baskets.', fromData: 'The standard deviation of basket sizes divided by their average.' },
    ],
    labels: { ratio: 'Spend ratio, group B vs A', trueRatio: 'True spend ratio', zeroShare: 'Rows with zero spend (%)', topShare: 'Share of all spend from the top 10% of rows (%)', meanA: 'Average spend, group A', meanB: 'Average spend, group B' },
    compute: (p, rng) => {
      const n = Math.max(20, Math.round(p.n)), half = Math.floor(n / 2), shape = 1 / (p.spread * p.spread), basket = 50;
      const poisson = (lam: number) => { let k = 0, t = Math.exp(-lam), s = t; const u = rng.next(); while (u > s && k < 200) { k += 1; t *= lam / k; s += t; } return k; };
      const spend = Array.from({ length: n }, (_, i) => {
        const k = poisson(p.rate * (i < half ? 1 : Math.exp(p.effect)));
        let s = 0;
        for (let j = 0; j < k; j++) s += (rng.gamma(shape) * basket) / shape;
        return s;
      });
      const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
      const meanA = mean(spend.slice(0, half)), meanB = mean(spend.slice(half));
      // shortcut: ratio of group means, which is what a log-link model with one 0/1 input returns; no fitting here
      const ratio = (meanB + 0.01) / (meanA + 0.01);
      const sorted = [...spend].sort((a, b) => b - a), total = sorted.reduce((a, b) => a + b, 0);
      const top = sorted.slice(0, Math.max(1, Math.round(n / 10))).reduce((a, b) => a + b, 0);
      const zeroShare = (100 * spend.filter((v) => v === 0).length) / n;
      return {
        values: { ratio, trueRatio: Math.exp(p.effect), zeroShare, topShare: total > 0 ? (100 * top) / total : 0, meanA, meanB },
        chart: tableChart(['Group', 'Average spend', 'Rows with zero spend'], [
          ['A', meanA.toFixed(1), `${((100 * spend.slice(0, half).filter((v) => v === 0).length) / half).toFixed(0)}%`],
          ['B', meanB.toFixed(1), `${((100 * spend.slice(half).filter((v) => v === 0).length) / (n - half)).toFixed(0)}%`],
        ]),
      };
    },
  },
};
export default detail;
