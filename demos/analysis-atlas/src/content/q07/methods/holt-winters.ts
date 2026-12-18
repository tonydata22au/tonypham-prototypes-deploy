import type { MethodDetail } from '../../types';
import { hwRun, liftRules, noiseSlider, seasonSlider, tex, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'holt-winters',
  analogy: 'Picture a shop owner who keeps three notes: "sales are about this much now", "they are rising this fast", and "December is always this much above normal". Each month she nudges all three notes toward what she just saw, and trusts recent months more than old ones.',
  formula: {
    latex: '\\hat{y}_{t+h} = \\sym{l}{\\ell_t} + h\\,\\sym{b}{b_t} + \\sym{s}{s_{t+h-m}},\\quad \\ell_t = \\sym{a}{\\alpha}(y_t - s_{t-m}) + (1-\\alpha)(\\ell_{t-1} + b_{t-1})',
    symbols: {
      l: 'The current level: where the series is now, with the season removed',
      b: 'The current trend: how much the series rises or falls per period',
      s: 'The seasonal effect for this point in the cycle (m periods per cycle)',
      a: 'How fast the level forgets old values. Near 1 follows the latest value, near 0 changes slowly. Trend and season have their own weights, β and γ',
    },
    substituted: (o) => `\\text{miss: } ${tex(o.values.naiveMiss, 1)} \\to ${tex(o.values.hwMiss, 1)}`,
  },
  howToUse: {
    inputs: ['One number per period, in time order', 'The length of the cycle, such as 12 for monthly data with a yearly pattern', 'At least two full cycles of history'],
    steps: [
      'Set the cycle length. Pick additive seasons if the swing stays the same size, multiplicative if it grows with the level.',
      'Let the software choose the three weights (level, trend, season) by minimising past forecast errors.',
      'Forecast the next cycle, and compare it with the months you held back before trusting it.',
    ],
  },
  keyMetrics: [
    { name: 'Level weight (α)', range: '0 to 1', meaning: 'How quickly the level follows new values. Higher means more weight on the latest data.' },
    { name: 'Trend weight (β) and season weight (γ)', range: '0 to 1', meaning: 'How quickly the trend and the seasonal pattern update. Low values keep them steady.' },
    { name: 'Forecast miss (MAE)', range: '0 or more, in the units of your series', meaning: 'The typical gap between forecasts and what happened on months you held back.' },
  ],
  benefits: [
    'Handles a trend and a repeating season in one small model.',
    'Fast, with only three weights to choose, so it works on thousands of series.',
    'Easy to explain: three notes, nudged each period.',
  ],
  interpretingResults: {
    rules: liftRules(
      'Holt-Winters misses by clearly less than just repeating the last value, so the trend and season are worth modelling',
      'Holt-Winters misses by more than repeating the last value, so it is chasing noise',
      'Holt-Winters is about as good as repeating the last value, so there is little pattern to learn',
      'lift'),
    answerTheQuestion: 'Yes, you can forecast the next period from the series\' own trend and season if its miss on held-back months beats the plain "same as last" forecast.',
    nextAction: 'Test it on the last cycle you held back. If the season changes shape, try SARIMA or Prophet. If you have several seasons, try TBATS.',
  },
  fitsWhen: [
    'Your series has a trend and a repeating season.',
    'You need forecasts for thousands of series, with only three weights each.',
    'You must explain the model as three notes nudged each period.',
  ],
  assumptions: [
    { text: 'You have at least two full cycles of history, such as 24 months for a yearly pattern.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'Promotions, holidays and price changes are not in the model, so the pattern must come from the series alone.' },
  ],
  alternatives: [
    { id: 'sarima', pickWhen: 'When you also want forecast ranges and the memory of recent misses.' },
    { id: 'prophet', pickWhen: 'When holidays, gaps or trend changes matter and you want little tuning.' },
  ],
  cues: { tool: '=FORECAST.ETS(A26, B2:B25, A2:A25, 12) gives a seasonal smoothing forecast in a spreadsheet.' },
  watchOutFor: [
    'It needs at least two full cycles of history to start. With less, the forecast is a guess.',
    'It follows the series only: promotions, holidays and price changes are invisible to it.',
    'A fast-growing trend carried far ahead gives forecasts that are too confident. Keep the horizon short.',
    'Wrong season type (additive vs multiplicative) gives a visible misfit when the swing grows with the level.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.holtwinters import ExponentialSmoothing

rng = np.random.default_rng(42)
t = np.arange(48)
y = 100 + 0.8 * t + 10 * np.sin(2 * np.pi * t / 12) + rng.normal(0, 2, 48)
train, test = y[:42], y[42:]

fit = ExponentialSmoothing(train, trend="add", seasonal="add", seasonal_periods=12).fit()
forecast = fit.forecast(6)
print(f"Holt-Winters miss = {np.abs(forecast - test).mean():.2f}")
print(f"last value miss   = {np.abs(train[-1] - test).mean():.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Karabağ and Fadıloğlu (with data from a brewery in Turkey)', year: 2020,
      question: 'How can a beer maker forecast sales when two calendars, Gregorian and Hijri (Ramadan), both shape the seasons?',
      whatTheyDid: 'The authors adapted Winters\' method (Holt-Winters) so it can handle two asynchronous seasonal calendars. They tested it on a real dataset from a brewery in Turkey and compared it with Winters, TBATS, ETS and ARIMA.',
      outcome: 'The abstract reports better forecasts with the new method when two asynchronous calendars both affect sales.',
      sourceTitle: 'Augmented Winter\'s method for forecasting under asynchronous seasonalities (Erasmus RePub)',
      sourceUrl: 'https://repub.eur.nl/pub/132590',
    },
    {
      kind: 'typical',
      question: 'How many units of each product should the warehouse order next month?',
      whatTheyDid: 'A planner fits Holt-Winters to three years of monthly sales for each product, forecasts the next month, and compares the forecast with the last six months held back before using it.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.holtwinters.ExponentialSmoothing' },
    { fullName: 'unit8co/darts', role: 'implements', module: 'darts.models.ExponentialSmoothing' },
    { fullName: 'Nixtla/statsforecast', role: 'implements', module: 'statsforecast.models.HoltWinters' },
  ],
  sandbox: {
    prep: ['Sort the rows by date and keep one row per period.', 'Fill gaps so no period is missing.', 'Note promotions and holidays, since the model cannot see them.'],
    kind: 'holt-winters', mode: 'real', headline: 'lift',
    params: [
      trendSlider(), seasonSlider(), noiseSlider(),
      { key: 'alpha', label: 'Level weight (how fast it forgets old values)', min: 0.05, max: 0.95, step: 0.05, default: 0.3,
        meaning: 'How quickly the level follows the latest value.', fromData: 'Compare misses on the last 6 rows of your value column for several settings.' },
      { key: 'gamma', label: 'Season weight (how fast the season updates)', min: 0.05, max: 0.95, step: 0.05, default: 0.2,
        meaning: 'How quickly the seasonal pattern updates each cycle.', fromData: 'Compare misses on the last 6 rows of your value column for several settings.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', hwMiss: 'Miss, Holt-Winters' },
    compute: hwRun,
  },
};
export default detail;
