import type { MethodDetail } from '../../types';
import { barsChart, normPool, unifs } from '../../q02/sim';
import { tex } from '../sim';

const NMAX = 300;

const detail: MethodDetail = {
  id: 'price-elasticity',
  analogy: 'A shop owner wants one number: if I raise the price by 1%, how many percent fewer units do I sell? Plot sales against price on a log scale and the points fall along a straight line. The slope of that line is the answer.',
  formula: {
    latex: '\\ln \\sym{q}{Q_i} = \\sym{a}{\\alpha} + \\sym{e}{\\varepsilon}\\,\\ln \\sym{p}{P_i} + \\text{error}',
    symbols: {
      q: 'Units sold in week (or store) i',
      p: 'The price charged in week (or store) i',
      a: 'The log of sales when the log of price is 0. It sets the overall level and has no business meaning on its own',
      e: 'The price elasticity: the percent change in sales for each 1% change in price. It is the same at every price in this model',
    },
    substituted: (o) => `\\varepsilon = ${tex(o.values.elasticity)}\\ \\Rightarrow\\ \\text{a } ${tex(o.values.change, 0)}\\%\\ \\text{price change moves sales by } ${tex(o.values.effect, 1)}\\%`,
  },
  howToUse: {
    inputs: ['A sales column (units sold), one row per week or store', 'A price column for the same rows, with prices that really differ across rows', 'Ideally other columns that move sales, such as promotions or season'],
    steps: [
      'Keep only rows with a price above 0 and sales above 0, and take the natural log of both columns.',
      'Fit sales on price in logs with ordinary least squares, adding promotion and season columns if you have them.',
      'Read the weight on log price as the elasticity, and read its range to see how sure you can be.',
      'Turn it into a plan: a price change of d percent moves sales by about (1 + d)^elasticity - 1.',
    ],
  },
  keyMetrics: [
    { name: 'Price elasticity', range: 'usually below 0', meaning: 'The percent change in sales for a 1% price rise. -1.5 means a 1% rise cuts sales by about 1.5%.' },
    { name: 'Range around the elasticity', range: 'a low and a high value', meaning: 'Where the true elasticity probably sits. A wide range means prices did not vary enough to learn from.' },
    { name: 'Effect on sales of the planned price change', range: 'percent', meaning: 'What your next price move would do to units sold, if the past pattern holds.' },
  ],
  benefits: [
    'Gives one number a price decision needs: percent change in sales per percent change in price.',
    'Needs only a table of prices and sales, fitted with ordinary regression.',
    'Is easy to explain and easy to reuse for what-if plans.',
    'Extends to other drivers, such as competitor price, with one more column each.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the elasticity is below -1', metric: 'elasticity', op: 'lt', value: -1, means: 'sales are price-sensitive: a price rise cuts units by a larger percent, so revenue falls' },
      { when: 'the elasticity is between -1 and 0', metric: 'elasticity', op: 'between', value: [-1, 0], means: 'sales are not very price-sensitive: a price rise cuts units by a smaller percent, so revenue rises' },
      { when: 'the elasticity is 0 or above', metric: 'elasticity', op: 'gte', value: 0, means: 'sales did not fall as price rose, which usually means something else moved with price, such as demand or promotions' },
    ],
    answerTheQuestion: 'The weight on log price is the elasticity. Below -1, a price rise lowers revenue; between -1 and 0, it raises revenue. It holds only within the price range you saw.',
    nextAction: 'Report the elasticity with its range, then price the plan with it. If it is positive or the range is very wide, add controls or run a price test before you act.',
  },
  fitsWhen: ['You want the percent change in sales for a percent change in price.', 'Prices varied across weeks or stores, and sales and prices are above 0.', 'A constant elasticity is a fair guess across the price range you consider.'],
  assumptions: [
    { text: 'As a rough guide, there are at least 30 rows, and prices differ across them.', check: 'min-rows' },
    { text: 'There are no extreme sales weeks (such as a one-off bulk order) that drag the line.', check: 'no-extreme-outliers' },
    { text: 'The elasticity stays the same across the price range, so the log-log line is straight.' },
    { text: 'Price is not set in response to demand. If it is, the weight mixes the two effects.' },
  ],
  alternatives: [
    { id: 'ols-regression', pickWhen: 'When you want the unit change in sales per unit of price, not percents.' },
    { id: 'poisson-regression', pickWhen: 'When sales are small counts, including many zeros.' },
    { id: 'polynomial-regression', pickWhen: 'When elasticity clearly changes along the price range, so a straight log-log line misses the bend.' },
  ],
  cues: { tool: 'In Excel, add LN(price) and LN(sales) columns and use LINEST or the Data Analysis regression tool. The slope is the elasticity.' },
  watchOutFor: [
    'Prices that were set because demand was high or low give a biased answer. Prefer prices that changed for other reasons.',
    'Promotions, season and competitor prices move sales too. Leave them out and the elasticity absorbs their effect.',
    'The elasticity holds only inside the price range you saw. Do not stretch it to a price far outside.',
    'Rows with zero sales or zero price drop out of a log, which can hide how people react to big price rises.',
  ],
  python: {
    snippet: `import numpy as np
import statsmodels.api as sm

rng = np.random.default_rng(42)
n = 200
price = rng.uniform(5, 15, size=n)
qty = 400 * price ** -1.5 * np.exp(rng.normal(scale=0.2, size=n))

fit = sm.OLS(np.log(qty), sm.add_constant(np.log(price))).fit()
e, (lo, hi) = fit.params[1], fit.conf_int()[1]
print(f"elasticity = {e:.2f} (95% range {lo:.2f} to {hi:.2f})")
print(f"a 10% price rise changes sales by about {100 * (1.10 ** e - 1):.1f}%")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How many fewer units do we sell if we raise a grocery item by 5%?',
      whatTheyDid: 'A grocer regresses log weekly units on log shelf price across 80 stores, with promotion flags as extra columns. The log-price weight is -1.8, so a 5% rise cuts units by about 8% and the price rise loses revenue.',
    },
    {
      kind: 'typical',
      question: 'Is our subscription price-sensitive enough to hold off a rise?',
      whatTheyDid: 'A software team compares sign-ups across regions that pay different prices. The log-log weight is -0.6, so sign-ups fall by less than the price rises and revenue per month goes up.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.regression.linear_model.OLS' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.linear_model.LinearRegression' },
  ],
  keyPaper: { title: 'Introductory Business Statistics 2e, 13.5 Interpretation of Regression Coefficients: Elasticity and Logarithmic Transformation', authors: 'Alexander Holmes, Barbara Illowsky, Susan Dean (OpenStax)', year: 2023, url: 'https://openstax.org/books/introductory-business-statistics-2e/pages/13-5-interpretation-of-regression-coefficients-elasticity-and-logarithmic-transformation' },
  sandbox: {
    prep: ['Put units sold and price in two columns, one row per week or store.', 'Remove rows where price or sales are 0 or blank.', 'Add promotion and season columns if you have them.'],
    kind: 'price-elasticity', mode: 'illustrative', headline: 'elasticity',
    params: [
      { key: 'n', label: 'Weeks (or stores) of data', min: 20, max: 300, step: 10, default: 60, meaning: 'How many rows you fit. More rows narrow the range.', fromData: 'The number of rows with both price and sales above 0.' },
      { key: 'trueE', label: 'True price elasticity', min: -3, max: -0.3, step: 0.1, default: -1.5, meaning: 'How strongly sales respond to price. In real data you do not know it; it is set here so you can see how close the fit lands.', fromData: 'Not known in real data. Your own fit estimates it.' },
      { key: 'spreadP', label: 'How far prices range (highest / lowest)', min: 1.1, max: 3, step: 0.1, default: 1.8, meaning: 'The highest price divided by the lowest in your file. Narrow ranges teach you little.', fromData: 'Divide the highest price in your price column by the lowest.' },
      { key: 'swing', label: 'Week-to-week swings in sales unrelated to price (%)', min: 5, max: 60, step: 5, default: 20, meaning: 'How much sales bounce around for reasons other than price, in percent.', fromData: 'Look at weeks with the same price: by what percent do units usually differ from the average?' },
      { key: 'change', label: 'Planned price change (%)', min: -20, max: 20, step: 1, default: 10, meaning: 'The price move you want to test, in percent.', fromData: 'The price rise or cut you are considering, as a percent of today\'s price.' },
    ],
    labels: { elasticity: 'Price elasticity', lo: 'Low end of the range', hi: 'High end of the range', effect: 'Change in sales from the planned price move (%)', change: 'Planned price change (%)' },
    compute: (p, rng) => {
      const u = unifs(rng, 1)[0], z = normPool(rng, NMAX), n = Math.round(p.n);
      const lp = u.slice(0, n).map((v) => Math.log(10) + (v - 0.5) * Math.log(p.spreadP));
      const sd = p.swing / 100, lq = lp.map((v, i) => 6 + p.trueE * v + sd * z[i]);
      const mx = lp.reduce((s, v) => s + v, 0) / n, my = lq.reduce((s, v) => s + v, 0) / n;
      const sxx = lp.reduce((s, v) => s + (v - mx) ** 2, 0), sxy = lp.reduce((s, v, i) => s + (v - mx) * (lq[i] - my), 0);
      const e = sxx > 0 ? sxy / sxx : 0, a = my - e * mx;
      const rss = lp.reduce((s, v, i) => s + (lq[i] - a - e * v) ** 2, 0), se = sxx > 0 && n > 2 ? Math.sqrt(rss / (n - 2) / sxx) : 0;
      const effect = 100 * ((1 + p.change / 100) ** e - 1);
      return {
        values: { elasticity: e, lo: e - 1.96 * se, hi: e + 1.96 * se, effect, change: p.change },
        chart: barsChart([['True elasticity', p.trueE], ['Fitted elasticity', e]]),
      };
    },
  },
};
export default detail;
