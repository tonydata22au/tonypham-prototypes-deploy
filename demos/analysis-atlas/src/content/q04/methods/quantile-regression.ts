import type { MethodDetail, VerdictRule } from '../../types';
import { bendSlider, curveData, nSlider, noiseSlider, probit, tex, truth } from '../sim';

const rules: VerdictRule[] = [
  { when: 'the share of points below the line is within 7 points of the target', metric: 'gap', op: 'abs-lt', value: 0.07, means: 'the line sits where it should: about the chosen share of points fall below it' },
  { when: 'more points fall below the line than the target', metric: 'gap', op: 'gt', value: 0.07, means: 'the line sits too high: too many points fall below it' },
  { when: 'fewer points fall below the line than the target', metric: 'gap', op: 'lt', value: -0.07, means: 'the line sits too low: too few points fall below it' },
];

const detail: MethodDetail = {
  id: 'quantile-regression',
  analogy: 'Ordinary regression draws the line through the middle of the dots. Quantile regression lets you draw the line that has 9 in 10 dots below it, or only 1 in 10. A delivery firm that wants to promise "arrives by 6 pm" needs the 9-in-10 line, not the average one.',
  formula: {
    latex: '\\sym{b}{\\hat{\\beta}_{\\tau}} = \\arg\\min_{\\beta}\; \\sum_i \\sym{rho}{\\rho_{\\tau}}\\big(y_i - x_i^{\\top}\\beta\\big)',
    symbols: {
      b: 'The weights for the chosen point in the spread of outcomes',
      rho: 'The tilted miss: a miss above the line counts τ times, a miss below counts (1 − τ) times',
    },
    substituted: (o, p) => `\\tau = ${tex(p.q)}: \;${tex(100 * o.values.below, 0)}\\% \\text{ of points below the line}`,
  },
  howToUse: {
    inputs: ['One column of numbers to predict, such as delivery minutes', 'One or more input columns', 'The point in the spread you care about, such as the median or the 90th percentile'],
    steps: [
      'Decide which point in the spread you need: 0.5 for the typical case, 0.9 for the bad-day case, 0.1 for the good-day case.',
      'Fit the model for that point. It tilts the miss penalty so that line ends up with that share of dots below it.',
      'Check the share of real dots below the line. It should be close to your chosen point.',
      'Fit two points, such as 0.1 and 0.9, to get a range that likely holds the real answer.',
    ],
  },
  keyMetrics: [
    { name: 'Share below the line', range: '0 to 1', meaning: 'Should match the chosen point. For 0.9, about 9 in 10 dots fall below.' },
    { name: 'Slope at each point', range: 'any', meaning: 'How the input moves that part of the spread. It can differ between the low and the high end.' },
    { name: 'Gap between two lines', range: '0 and up', meaning: 'The width of the range. A fan that opens up means the spread grows with the input.' },
  ],
  benefits: [
    'Answers "what is the worst case?" and "what is a likely range?", not only "what is the average?".',
    'Not pulled by extreme values the way a mean-based line is.',
    'Shows when an input changes the spread of outcomes as well as the middle.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Yes, the line works for that point in the spread when about the chosen share of real dots fall below it. If the share is far off, the model is not telling the truth about that point.',
    nextAction: 'Fit two points, say 0.1 and 0.9, and report them as a range. Check that the lines do not cross. If they do, you need more data or a simpler model.',
  },
  fitsWhen: ['You need the worst case or a likely range, not only the average.', 'Extreme values should not pull the line.', 'You want to see whether an input changes the spread as well as the middle.'],
  assumptions: [
    { text: 'There are many rows when you target the far tails, such as the 1st or 99th percentile.' },
    { text: 'The lines for different points stay in order; crossing lines mean thin data.' },
  ],
  alternatives: [
    { id: 'ols-regression', pickWhen: 'When the average is all you need and the spread is even.' },
    { id: 'conformal-prediction', pickWhen: 'When you want ranges with a promised coverage around any model.' },
  ],
  cues: { sql: 'SELECT segment, PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY minutes) AS p90 FROM deliveries GROUP BY segment;' },
  watchOutFor: [
    'Points far out in the tails (0.01, 0.99) need lots of rows, or the line is shaky.',
    'Lines for different points can cross when data is thin, which makes no sense.',
    'There is no tidy closed-form answer, so it is slower than plain least squares on huge tables.',
    'It describes the spread of the data, not the uncertainty in the slope itself.',
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
x = rng.uniform(0, 10, 200)
y = 2 + 0.6 * x + rng.normal(0, 1, 200) * (1 + x / 2)  # the spread grows with x
X = sm.add_constant(x)

for q in (0.1, 0.5, 0.9):
    fit = sm.QuantReg(y, X).fit(q=q)
    below = np.mean(y <= X @ fit.params)
    print(f"q = {q}: y = {fit.params[0]:.2f} + {fit.params[1]:.2f} * x  ({below:.0%} of points below)")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Chicago Graduate School of Business', year: 2001,
      question: 'Do smoking, education and prenatal care affect underweight babies more than average-weight babies?',
      whatTheyDid: 'The study used quantile regression on large samples of US births from 1992 and 1996 to estimate the effect of demographics and maternal behaviour at different points of the birthweight distribution.',
      outcome: 'Several factors, including race, education and prenatal care, had a significantly higher impact at lower quantiles and a lower impact at higher quantiles.',
      sourceTitle: 'The effects of demographics and maternal behavior on the distribution of birth outcomes (Empirical Economics)',
      sourceUrl: 'https://link.springer.com/doi/10.1007/s001810000052',
    },
    {
      kind: 'typical',
      question: 'By what time can we promise this order will arrive?',
      whatTheyDid: 'A delivery team fits a 0.9 quantile of delivery time on distance, traffic and time of day. They quote the 0.9 line as the promised time, so nine in ten orders arrive early, and the median line as the usual time.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.regression.quantile_regression.QuantReg' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.linear_model.QuantileRegressor' },
  ],
  sandbox: {
    prep: ['Fill or flag empty cells in the input columns, and write down how you did it.', 'Decide the point in the spread you care about, such as the median or 90th percentile.', 'Check there are enough rows near the point you target.'],
    sliderHelp: {
      bend: { meaning: 'How strongly the middle of the data curves instead of running straight.', fromData: 'Plot the outcome against your main input and see how far the dots depart from a line.' },
    },
    kind: 'quantile', mode: 'illustrative', headline: 'below',
    params: [
      { key: 'q', label: 'Point in the spread (0.5 = middle)', min: 0.05, max: 0.95, step: 0.05, default: 0.9, meaning: 'Which point in the spread to track; 0.9 is near the top.', fromData: 'The share of rows you want covered, such as the slowest 10% of deliveries.' },
      { key: 'fan', label: 'How much the spread opens up', min: 0, max: 2, step: 0.25, default: 1, meaning: 'How much the scatter widens as the input grows.', fromData: 'Compare gaps between actual and predicted values for low and high inputs.' },
      noiseSlider(1, 3, 'Scatter around the trend'),
      nSlider(20, 150, 80),
      bendSlider(0),
    ],
    labels: { below: 'Share of points below the line', gap: 'Gap from the target' },
    // Illustrative: the line is the planted quantile (a normal-noise shortcut), not fitted by quantile regression. The points and the share below it are real arithmetic.
    compute: (p, rng) => {
      const { x, y, sd } = curveData(p, rng), at = (g: number) => truth(g, p.bend) + probit(p.q) * sd(g);
      const below = x.filter((xi, i) => y[i] <= at(xi)).length / x.length;
      return {
        values: { below, gap: below - p.q },
        chart: { type: 'scatter', points: x.map((v, i) => [v, y[i]] as [number, number]), fit: Array.from({ length: 21 }, (_, i) => [i / 2, at(i / 2)] as [number, number]) },
      };
    },
  },
};
export default detail;
