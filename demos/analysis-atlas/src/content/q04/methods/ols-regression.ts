import type { MethodDetail } from '../../types';
import { line, tex, zOf, zRules } from '../sim';

const detail: MethodDetail = {
  id: 'ols-regression',
  analogy: 'Pin a stiff ruler to a scatter of dots and slide it until the dots sit as close to it as they can, counting a miss twice as bad when it is twice as far. The tilt of the ruler tells you how much the number moves when your input moves by one.',
  formula: {
    latex: '\\sym{b1}{\\hat{\\beta}_1} = \\dfrac{\\sum_i (\\sym{x}{x_i} - \\sym{xb}{\\bar{x}})(\\sym{y}{y_i} - \\sym{yb}{\\bar{y}})}{\\sum_i (x_i - \\bar{x})^2}',
    symbols: {
      b1: 'The slope: how much the number changes when the input goes up by one',
      x: 'The input value for one row, such as ad spend',
      xb: 'The average of the input across all rows',
      y: 'The number you want to predict for one row, such as sales',
      yb: 'The average of that number across all rows',
    },
    substituted: (o) => `\\hat{\\beta}_1 = ${tex(o.values.slope)} \;(\\text{error } ${tex(o.values.se)})`,
  },
  howToUse: {
    inputs: ['One column of numbers to predict, such as sales or hours', 'One or more input columns, usually numbers (yes-or-no columns coded 0 and 1 also work)', 'At least 10 rows for each input you use'],
    steps: [
      'Plot the number against each input first. If the dots roughly follow a line, a line is a fair start.',
      'Fit the line. The computer picks the intercept and the slopes that make the squared misses as small as possible.',
      'Read each slope with its standard error and p-value, and read R² for how much of the ups and downs the line explains.',
      'Plot the misses (the residuals) against the fitted values. They should look like a shapeless cloud.',
    ],
  },
  keyMetrics: [
    { name: 'Slope (coefficient)', range: 'any number', meaning: 'How much the predicted number moves when that input rises by one, holding the other inputs fixed.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often chance alone would give a slope this far from 0. Below 0.05 is the usual bar.' },
    { name: 'R²', range: '0 to 1', meaning: 'The share of the ups and downs the line explains. 0 means none, 1 means all.' },
  ],
  benefits: [
    'Gives a number you can say out loud: "each extra unit of X goes with this much more Y".',
    'Fast, with no tuning, and every stats tool has it.',
    'Shows how unsure each slope is, through its error and p-value.',
    'The base that many other methods build on.',
  ],
  interpretingResults: {
    rules: zRules('tstat',
      'the number goes up as the input goes up, beyond what noise explains',
      'the number goes down as the input goes up, beyond what noise explains',
      'the slope is too small to tell from noise: no clear link yet'),
    answerTheQuestion: 'Yes, the input helps predict the number when its slope is clearly away from 0 (more than 2 errors) and the misses look shapeless. How much it helps is in R² and in the slope itself.',
    nextAction: 'Check the residual plot. If the misses curve, try Polynomial regression. If a few points drag the line, try Robust regression. If you have many overlapping inputs, try Ridge.',
  },
  fitsWhen: ['You want a number you can say out loud for each input.', 'You need a fast model with no tuning.', 'You want to know how unsure each slope is.'],
  assumptions: [
    { text: 'The outcome is a number on a scale with equal steps, such as sales or hours.', check: 'interval-scale' },
    { text: 'No extreme points tilt the line, especially with few rows.', check: 'no-extreme-outliers' },
    { text: 'The link is a straight line; bending dots are missed even when R-squared looks fine.' },
    { text: 'There are at least 10 rows for each input, and inputs do not move together too much.' },
  ],
  alternatives: [
    { id: 'robust-regression', pickWhen: 'When a few wild rows tilt the line.' },
    { id: 'ridge', pickWhen: 'When your inputs overlap and the weights jump around.' },
  ],
  cues: { sql: 'SELECT REGR_SLOPE(y, x) AS slope, REGR_INTERCEPT(y, x) AS intercept, REGR_R2(y, x) AS r2 FROM sales;', tool: 'Excel: =SLOPE(y, x), =INTERCEPT(y, x), =RSQ(y, x); LINEST handles several inputs.' },
  watchOutFor: [
    'A slope shows a link, not a cause. Something else may move both.',
    'One extreme point can tilt the whole line, especially with few rows.',
    'If the dots bend, a straight line misses the pattern even when R² looks fine.',
    'Inputs that move together make each slope jump around. Their sum is still stable.',
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
ad_spend = rng.uniform(0, 10, 60)
sales = 20 + 3 * ad_spend + rng.normal(0, 4, 60)

fit = sm.OLS(sales, sm.add_constant(ad_spend)).fit()
print(f"Each extra unit of spend adds {fit.params[1]:.2f} sales (p = {fit.pvalues[1]:.4g})")
print(f"R-squared = {fit.rsquared:.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How many more sales does each extra £1,000 of advertising bring?',
      whatTheyDid: 'A marketing team lines up 60 weeks of ad spend against sales and fits a line. The slope says how many extra sales each £1,000 goes with, and its error says how far to trust that number before they move budget.',
    },
    {
      kind: 'typical',
      question: 'What should a home of this size be priced at?',
      whatTheyDid: 'An estate agent fits price against floor area and number of rooms for recent sales, then reads off a price for a new listing and checks that the misses are small and shapeless.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.regression.linear_model.OLS' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.linear_model.LinearRegression' },
  ],
  sandbox: {
    prep: ['Remove or flag rows with an empty input or outcome.', 'Plot the outcome against each input and look for wild points.', 'Code yes-or-no inputs as 0 and 1.'],
    kind: 'ols', mode: 'real', headline: 'slope',
    params: [
      { key: 'slope', label: 'True slope', min: -5, max: 5, step: 0.5, default: 2, meaning: 'How much the outcome rises per unit of the input.', fromData: 'Compare average outcomes at low and high input values in your file.' },
      { key: 'noise', label: 'Noise around the line', min: 0, max: 10, step: 0.5, default: 3, meaning: 'How far dots scatter around the true line.', fromData: 'Standard deviation of the gaps between your outcome and the fitted line.' },
      { key: 'n', label: 'Number of points', min: 4, max: 100, step: 1, default: 30, meaning: 'How many rows are available to learn from.', fromData: 'The number of filled rows in your table (COUNT(*)).' },
      { key: 'spread', label: 'How spread out the input is', min: 0, max: 4, step: 0.25, default: 2, meaning: 'How widely the input values range.', fromData: 'Standard deviation of your input column.' },
      { key: 'outlier', label: 'Add one wild point (0 = none)', min: 0, max: 10, step: 1, default: 0, meaning: 'How far one wild point sits from the pattern.', fromData: 'Largest gap between a single row and the pattern in your file.' },
    ],
    labels: { slope: 'Slope', se: 'Standard error', p: 'p-value', r2: 'R²', tstat: 'Slope ÷ error' },
    compute: (p, rng) => {
      // Fixed draws, so moving one slider never reshuffles the dots.
      const zx = Array.from({ length: 100 }, () => rng.normal()), ze = Array.from({ length: 100 }, () => rng.normal());
      const n = Math.round(p.n), x = zx.slice(0, n).map((v) => 5 + p.spread * v), y = x.map((v, i) => 2 + p.slope * v + p.noise * ze[i]);
      if (p.outlier > 0) { const xm = Math.max(...x); x.push(xm); y.push(2 + p.slope * xm - 3 * p.outlier * (1 + p.noise)); }
      const l = line(x, y), lo = Math.min(...x), hi = Math.max(...x);
      return {
        values: { slope: l.b1, se: l.se, p: l.p, r2: l.r2, tstat: zOf(l.b1, l.se) },
        chart: Number.isFinite(l.b1) ? { type: 'scatter', points: x.map((v, i) => [v, y[i]] as [number, number]), fit: [[lo, l.b0 + l.b1 * lo], [hi, l.b0 + l.b1 * hi]] } : undefined,
      };
    },
  },
};
export default detail;
