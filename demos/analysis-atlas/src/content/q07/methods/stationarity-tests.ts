import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'stationarity-tests',
  analogy: 'Picture a ball in a bowl and a ball on a flat table. In the bowl, the ball always rolls back to the middle. On the table, it drifts wherever it was last pushed. A stationarity test asks which one your series is: does it return to a steady level, or does it wander?',
  formula: {
    latex: '\\sym{d}{\\Delta y_t} = a + \\sym{g}{\\gamma}\\, \\sym{y}{y_{t-1}} + \\sum_{i=1}^{p} \\delta_i\\, \\Delta y_{t-i} + \\varepsilon_t',
    symbols: {
      d: 'The change in the series since the last period',
      g: 'The pull-back. Below zero means the series is pulled back to its level; zero means it wanders (a unit root)',
      y: 'Yesterday\'s value of the series',
    },
  },
  howToUse: {
    inputs: ['One series in time order', 'At least 50 observations, and more is better', 'A view on whether it has a trend or only a level'],
    steps: [
      'Plot the series and decide whether to allow a level only or a level and a trend.',
      'Run the ADF test (it assumes the series wanders unless proven steady) and the KPSS test (it assumes the series is steady unless proven to wander).',
      'Read both tests together. If they disagree, treat the series as unclear and be careful.',
      'If it wanders, difference it (take changes) and test again.',
    ],
  },
  keyMetrics: [
    { name: 'ADF p-value', range: '0 to 1', meaning: 'Small (under 0.05) says the series is steady. Large says it may wander.' },
    { name: 'KPSS p-value', range: '0 to 1', meaning: 'Small (under 0.05) says the series is NOT steady. Large says it looks steady.' },
    { name: 'Test statistic', range: 'any number', meaning: 'The distance from "wandering". More negative (ADF) means stronger evidence of steadiness.' },
  ],
  benefits: [
    'Tells you whether to difference a series before modelling, which avoids false relationships.',
    'Two tests with opposite starting points give a check on each other.',
    'Quick, standard and built into every time-series package.',
  ],
  interpretingResults: {
    rules: liftRules(
      'making the series steady first cuts the forecast miss clearly: it was wandering, and the models need a steady series',
      'making the series steady first makes the miss worse: it was already steady, and differencing added noise',
      'making the series steady first changes little: the series is steady enough as it is',
      'lift'),
    answerTheQuestion: 'Yes, you can tell whether a series is steady enough to model, or whether you need to remove a trend or take changes first.',
    nextAction: 'If both tests say steady, model the series as it is. If both say it wanders, difference it once and test again.',
  },
  fitsWhen: [
    'You must decide whether to difference a series before modelling.',
    'You want two tests with opposite starting points to check each other.',
    'You need a standard test that every time-series package includes.',
  ],
  assumptions: [
    { text: 'Use at least 50 observations; short series give weak tests.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'You checked for a sudden jump first, since it can look like wandering.' },
    { text: 'You picked from the plot whether to allow a trend.' },
  ],
  alternatives: [
    { id: 'changepoint-detection', pickWhen: 'When you suspect a sudden jump rather than slow wandering.' },
    { id: 'johansen-cointegration', pickWhen: 'When several series wander and you want to know whether they stay tied.' },
  ],
  watchOutFor: [
    'A series with a sudden jump can look like it wanders, so check for breaks first.',
    'The tests have low power on short series; a "wandering" verdict may just mean too little data.',
    'The answer depends on whether you allow a trend, so pick it from the plot.',
    'ADF and KPSS can disagree. That is a warning, not a verdict.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.stattools import adfuller, kpss

rng = np.random.default_rng(42)
steady = rng.normal(0, 1, 300)                    # returns to its level
wandering = np.cumsum(rng.normal(0, 1, 300))      # a random walk

for name, y in [("steady", steady), ("wandering", wandering)]:
    adf_p = adfuller(y)[1]
    kpss_p = kpss(y, regression="c", nlags="auto")[1]
    print(f"{name}: ADF p = {adf_p:.3f} (small = steady), KPSS p = {kpss_p:.3f} (small = NOT steady)")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Kareem and Aue (independent research project)', year: 2025,
      question: 'Are Bitcoin returns stable enough in their statistics to fit classical time series models?',
      whatTheyDid: 'The authors ran an Augmented Dickey-Fuller test on Bitcoin log returns and an ARCH test for volatility clustering. They used the results to choose ARIMA-type and GARCH-type models.',
      outcome: 'The ADF test rejected a unit root in log returns, so returns were treated as stationary.',
      sourceTitle: 'Bitcoin Forecasting with Classical Time Series Models on Prices and Volatility (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2511.06224',
    },
    {
      kind: 'typical',
      question: 'Can we model monthly web traffic as it is, or must we remove the trend first?',
      whatTheyDid: 'An analyst runs the ADF and KPSS tests on three years of monthly traffic. Both point to a wandering series, so they difference it once, test again, and then fit the forecast model on the changes.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.stattools.adfuller / kpss' },
    { fullName: 'bashtage/arch', role: 'implements', module: 'arch.unitroot (ADF, KPSS)' },
  ],
  sandbox: {
    prep: ['Sort the rows by date and fill gaps.', 'Plot the series and look for sudden jumps.', 'Decide from the plot whether to allow a trend.'],
    kind: 'stationarity-tests', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(36, 120, 96), trendSlider(), seasonSlider(5), noiseSlider(),
      { key: 'wander', label: 'How much the series wanders instead of returning', min: 0, max: 1, step: 0.05, default: 0.6,
        meaning: 'How much the series drifts away instead of returning to its level.', fromData: 'Count how often your value column crosses its own average; fewer crossings mean more wandering.' },
    ],
    labels: { lift: 'Miss cut by making the series steady first (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, after steadying' },
    // Illustrative: the plain miss is exact. The cut is a made-up weight that grows with the wandering and the trend.
    compute: (p, rng) => illustrate(p, rng, (q) => (0.6 * q.wander + 0.15 * Math.min(1, Math.abs(q.trend))) * history(q.n, 48)),
  },
};
export default detail;
