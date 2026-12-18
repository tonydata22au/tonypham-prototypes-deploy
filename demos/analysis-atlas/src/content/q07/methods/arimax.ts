import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonShare, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'arimax',
  analogy: 'Think of forecasting how many people walk into a shop. You can look at last week\'s foot traffic, but if you also know it will pour with rain tomorrow, you adjust. ARIMAX forecasts from the series\' own past and from outside numbers you already know, such as weather or a promotion calendar.',
  formula: {
    latex: '\\sym{y}{y_t} = \\sym{b}{\\beta}\\, \\sym{x}{x_t} + \\eta_t,\\quad \\eta_t \\text{ follows an ARIMA model}',
    symbols: {
      y: 'The series you want to forecast',
      b: 'How much the series moves for one unit of the outside number',
      x: 'The outside number at time t (price, weather, promotion flag)',
    },
  },
  howToUse: {
    inputs: ['The series, in time order', 'One or more outside columns, lined up to the same periods', 'The outside numbers for the future periods you want to forecast'],
    steps: [
      'Pick outside numbers that you will really know ahead of time, such as a promotion calendar or a published price list.',
      'Fit the model. The outside numbers get weights, and the leftover is modelled like ARIMA.',
      'Forecast with the future values of the outside numbers, and compare with held-back periods.',
    ],
  },
  keyMetrics: [
    { name: 'Outside weight (β)', range: 'any number, in series units per unit of x', meaning: 'How much the forecast moves when the outside number rises by one.' },
    { name: 'p-value of the weight', range: '0 to 1', meaning: 'How often chance alone would give a weight this big. Small means the outside number helps.' },
    { name: 'Forecast miss', range: '0 or more', meaning: 'The typical gap between forecast and actual on held-back periods.' },
  ],
  benefits: [
    'Brings in known future events, such as promotions, that ARIMA cannot see.',
    'Each outside number gets a weight you can read and explain.',
    'Lets you ask "what if" by changing the future values of the outside numbers.',
  ],
  interpretingResults: {
    rules: liftRules(
      'the outside numbers cut the forecast miss clearly below repeating the last value',
      'the model misses by more than repeating the last value: the outside numbers are adding noise',
      'the model is about as good as repeating the last value, so the outside numbers add little',
      'lift'),
    answerTheQuestion: 'Yes, you can forecast better by using outside numbers, if they move before the series does and you know their future values.',
    nextAction: 'Check that the outside numbers will be known when you forecast. If the series and the outside numbers affect each other, use VAR instead.',
  },
  fitsWhen: [
    'Known future events, such as promotions, change your numbers.',
    'You need a weight for each outside number that you can explain.',
    'You want to ask what-if questions by changing the outside numbers.',
  ],
  assumptions: [
    { text: 'Use at least 50 periods, and more is better.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'You know the outside numbers for every future period you forecast.' },
    { text: 'The effect of each outside number stays the same over time.' },
  ],
  alternatives: [
    { id: 'arima', pickWhen: 'When no outside number is known ahead of time.' },
    { id: 'prophet', pickWhen: 'When you can list holidays and events and want little tuning.' },
  ],
  watchOutFor: [
    'You need the future values of the outside numbers. A forecast of the forecast (such as next week\'s weather) adds its own error.',
    'It treats the outside number as a cause, but the link may be a coincidence. Check that it makes business sense.',
    'Several outside numbers that move together make the weights unstable. Keep only a few.',
    'It assumes the effect of the outside number stays the same over time.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.statespace.sarimax import SARIMAX

rng = np.random.default_rng(42)
promo = (np.arange(96) % 6 == 0).astype(float)       # a promotion every 6th month
y = 100 + 15 * promo + np.cumsum(rng.normal(0, 1, 96))
train, test = y[:90], y[90:]

fit = SARIMAX(train, exog=promo[:90], order=(1, 1, 0)).fit(disp=False)
forecast = fit.forecast(6, exog=promo[90:])           # the future promotion calendar is known
print(f"ARIMAX miss     = {np.abs(forecast - test).mean():.2f}")
print(f"promotion weight = {fit.params[0]:.1f} (true value 15)")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Moslemi et al. (California energy study)', year: 2024,
      question: 'How much energy will California use by source and sector, and how do outside factors such as COVID-19 change that?',
      whatTheyDid: 'The authors fitted ARIMA and ARIMAX models to California\'s historical energy consumption, with exogenous variables added to the ARIMAX versions. They forecast by energy source and by sector.',
      sourceTitle: 'Comprehensive Forecasting of California\'s Energy Consumption: A Multi-Source and Sectoral Analysis Using ARIMA and ARIMAX Models (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2402.04432',
    },
    {
      kind: 'typical',
      question: 'How many units will sell next month, given the promotion calendar the marketing team has already set?',
      whatTheyDid: 'An analyst fits ARIMAX to monthly sales with a promotion flag and the planned price as outside numbers, then forecasts the next quarter using the planned promotions.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.statespace.sarimax.SARIMAX (exog=)' },
    { fullName: 'alkaline-ml/pmdarima', role: 'implements', module: 'pmdarima.auto_arima (X=)' },
  ],
  sandbox: {
    prep: ['Line up each outside column with the same periods as the series.', 'Fill the outside numbers for every future period you forecast.', 'Keep only a few outside columns that do not move together.'],
    kind: 'arimax', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(), trendSlider(), seasonSlider(5), noiseSlider(),
      { key: 'helper', label: 'How much the outside numbers explain', min: 0, max: 1, step: 0.05, default: 0.6,
        meaning: 'How much of the series the outside numbers explain.', fromData: 'Correlate your outside column with the series column, then ignore the sign.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, ARIMAX' },
    // Illustrative: the plain miss is exact (a promotion lifts every 6th month). ARIMAX's cut is a made-up weight that grows with how much the outside numbers explain.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.85 * q.helper * history(q.n, 30) * (1 - 0.5 * seasonShare(q)), (t) => (t % 6 === 0 ? 20 * p.helper : 0)),
  },
};
export default detail;
