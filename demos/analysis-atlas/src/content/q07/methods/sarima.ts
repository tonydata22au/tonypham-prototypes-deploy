import type { MethodDetail } from '../../types';
import { common, history, illustrate, liftRules, seasonShare } from '../sim';

const detail: MethodDetail = {
  id: 'sarima',
  analogy: 'Think of a bakery manager who plans from two memories: what happened in the last few days, and what happened on the same day last year. SARIMA looks at both the recent past and the same point in earlier cycles.',
  formula: {
    latex: '\\sym{Phi}{\\Phi(B^m)}\\,\\sym{phi}{\\phi(B)}\\,(1-\\sym{B}{B})^{d}(1-B^{\\sym{m}{m}})^{D}\\, y_t = \\Theta(B^m)\\,\\theta(B)\\,\\varepsilon_t',
    symbols: {
      Phi: 'The seasonal AR weights, looking back whole cycles (m periods apart)',
      phi: 'The ordinary AR weights, looking back a few periods',
      B: 'A step back in time: B y_t = y_{t-1}. (1 - B^m) subtracts the same period last cycle',
      m: 'The cycle length, such as 12 for monthly data or 7 for daily data',
    },
  },
  howToUse: {
    inputs: ['One number per period, in time order', 'The cycle length m (12 for monthly, 7 for daily with a weekly rhythm)', 'At least three cycles of history'],
    steps: [
      'Subtract the value from the same period last cycle (seasonal differencing) if the season is strong, and difference once more if there is drift.',
      'Choose the small orders for the ordinary and the seasonal parts, by AIC or by an automatic search.',
      'Check that the leftover errors look like noise, then forecast and compare with held-back cycles.',
    ],
  },
  keyMetrics: [
    { name: 'Orders (p, d, q)(P, D, Q)m', range: 'small whole numbers', meaning: 'The ordinary and seasonal settings, and the cycle length.' },
    { name: 'AIC', range: 'lower is better', meaning: 'A fit score that penalises extra terms. Use it to pick between models.' },
    { name: 'Forecast miss', range: '0 or more', meaning: 'The typical gap between forecast and actual on cycles you held back.' },
  ],
  benefits: [
    'Handles a repeating season and short-term memory in one model.',
    'Gives forecast ranges, not only a single line.',
    'A well-known standard, so results are easy to review and reproduce.',
  ],
  interpretingResults: {
    rules: liftRules(
      'SARIMA misses by clearly less than repeating the last value, so the season and recent past both help',
      'SARIMA misses by more than repeating the last value, so the season is not stable enough to learn',
      'SARIMA is about as good as repeating the last value, so there is little season to learn',
      'lift'),
    answerTheQuestion: 'Yes, you can forecast a series with a steady season from its own recent past and the same point in earlier cycles.',
    nextAction: 'Test on the last full cycle. If you have several seasons at once, or the cycle is not a whole number, try TBATS. If outside numbers matter, add them with ARIMAX.',
  },
  fitsWhen: [
    'A repeating season and short-term memory both shape the series.',
    'You want forecast ranges, not only a single line.',
    'Reviewers expect a well-known standard they can reproduce.',
  ],
  assumptions: [
    { text: 'You have at least three full cycles of history, such as 36 months for a yearly pattern.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'The season keeps the same shape from year to year.' },
  ],
  alternatives: [
    { id: 'holt-winters', pickWhen: 'When you want a lighter model with only three weights.' },
    { id: 'prophet', pickWhen: 'When holidays move or the season changes shape and you want little tuning.' },
  ],
  watchOutFor: [
    'It needs at least three full cycles. With fewer, the seasonal part is a guess.',
    'It assumes the season keeps the same shape. A season that changes shape fits badly.',
    'Fitting gets slow and unstable for long cycles such as 365 days. Use a different method for those.',
    'Holidays that move (Easter, Lunar New Year) look like random noise to it.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.statespace.sarimax import SARIMAX

rng = np.random.default_rng(42)
t = np.arange(96)
y = 100 + 0.5 * t + 12 * np.sin(2 * np.pi * t / 12) + rng.normal(0, 2, 96)
train, test = y[:90], y[90:]

fit = SARIMAX(train, order=(1, 1, 1), seasonal_order=(1, 1, 1, 12)).fit(disp=False)
forecast = fit.forecast(6)
print(f"SARIMA miss     = {np.abs(forecast - test).mean():.2f}")
print(f"last value miss = {np.abs(train[-1] - test).mean():.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Technical University of Denmark (with data from a Danish aviation fuel distributor)', year: 2025,
      question: 'How much jet fuel will airlines at Copenhagen Airport need over the next 30 days, so sourcing can be planned?',
      whatTheyDid: 'The authors compared SARIMA with Prophet, LSTM and hybrid models on fuel demand data from a major aviation fuel distributor in Denmark. They used three datasets: a flag carrier, a low-cost carrier and Copenhagen Airport.',
      sourceTitle: 'Data-driven jet fuel demand forecasting: A case study of Copenhagen Airport (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2511.05569',
    },
    {
      kind: 'typical',
      question: 'How much electricity will the region use each month next year?',
      whatTheyDid: 'An energy analyst fits SARIMA to eight years of monthly demand with a 12-month cycle, forecasts the next 12 months, and compares them with the last year held back.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.statespace.sarimax.SARIMAX' },
    { fullName: 'Nixtla/statsforecast', role: 'implements', module: 'statsforecast.models.AutoARIMA (season_length)' },
    { fullName: 'alkaline-ml/pmdarima', role: 'implements', module: 'pmdarima.auto_arima (seasonal=True, m=12)' },
  ],
  sandbox: {
    prep: ['Sort the rows by date and keep one row per period.', 'Fill gaps so no period is missing.', 'Set the cycle length, such as 12 for monthly rows.'],
    kind: 'sarima', mode: 'illustrative', headline: 'lift',
    params: common(),
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, SARIMA' },
    // Illustrative: the plain miss is exact. SARIMA's cut is a made-up weight that grows with the season's share of the wiggle and with the number of full cycles.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.9 * seasonShare(q) * history(q.n, 36)),
  },
};
export default detail;
