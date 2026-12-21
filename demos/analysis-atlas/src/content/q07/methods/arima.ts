import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonShare, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'arima',
  analogy: 'Picture a driver steering from the last few road signs and the last few steering mistakes. Today\'s position depends on where the car was a moment ago, and on the small errors it just made. ARIMA first removes any steady drift, then learns how far back to look.',
  formula: {
    latex: '\\sym{y}{y\'_t} = \\sym{c}{c} + \\sym{p}{\\phi_1}\\, y\'_{t-1} + \\dots + \\sym{m}{\\theta_1}\\, \\varepsilon_{t-1} + \\dots + \\varepsilon_t',
    symbols: {
      y: 'The series after differencing (subtracting the previous value) d times to remove drift',
      c: 'A constant: the average level or drift of the differenced series',
      p: 'The weights on the past values (the AR part, p of them)',
      m: 'The weights on the past forecast errors (the MA part, q of them)',
    },
  },
  howToUse: {
    inputs: ['One number per period, in time order', 'A series without a strong repeating season (otherwise use SARIMA)', 'At least 50 periods, and more is better'],
    steps: [
      'Check whether the series drifts. If it does, difference it once (d = 1) until it looks steady.',
      'Choose p and q by trying a few small values and keeping the one with the lowest AIC, or let auto-ARIMA search.',
      'Check that the leftover errors look like noise, then forecast and compare with held-back periods.',
    ],
  },
  keyMetrics: [
    { name: 'Orders (p, d, q)', range: 'small whole numbers, often 0 to 3', meaning: 'How many past values, how many times differenced, and how many past errors the model uses.' },
    { name: 'AIC', range: 'lower is better', meaning: 'A fit score that penalises extra terms. Use it to pick between models.' },
    { name: 'Forecast miss', range: '0 or more', meaning: 'The typical gap between forecast and actual on periods you held back.' },
  ],
  benefits: [
    'A classic that works well for short-term forecasts of steady series.',
    'Fits a wide range of patterns with just three small numbers.',
    'Gives forecast ranges as well as a single number.',
  ],
  interpretingResults: {
    rules: liftRules(
      'ARIMA\'s forecast misses by clearly less than repeating the last value, so the recent past carries real information',
      'ARIMA misses by more than repeating the last value, so the series has little memory or a season it cannot see',
      'ARIMA is about as good as repeating the last value, so the series behaves like a random walk',
      'lift'),
    answerTheQuestion: 'Yes, you can forecast from the series\' own recent past if the miss beats the plain "same as last" forecast on held-back periods.',
    nextAction: 'Check the leftover errors for patterns. If they repeat every cycle, move to SARIMA. If outside numbers matter, move to ARIMAX.',
  },
  fitsWhen: [
    'You need a short-term forecast of a steady series.',
    'You want forecast ranges, not only one number.',
    'A few small settings should cover many patterns.',
  ],
  assumptions: [
    { text: 'Use at least 50 periods, and more is better.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'The series has no strong repeating season; otherwise use SARIMA.' },
    { text: 'The rules stay the same, since a sudden level change breaks the model.' },
  ],
  alternatives: [
    { id: 'sarima', pickWhen: 'When the series repeats a season, such as every month or every week.' },
    { id: 'arimax', pickWhen: 'When outside numbers, such as promotions or weather, help explain the series.' },
  ],
  watchOutFor: [
    'It ignores seasons, holidays and promotions. A strong season makes the forecast flat and wrong.',
    'Choosing p, d and q by eye is subjective. Compare several and test on held-back data.',
    'Long forecasts drift towards a flat line and the ranges widen quickly. Keep the horizon short.',
    'A sudden change in level (a new price, a new law) breaks it. It assumes the rules stay the same.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.arima.model import ARIMA

rng = np.random.default_rng(42)
y = 100 + np.cumsum(0.5 + rng.normal(0, 2, 120))   # a drifting series
train, test = y[:114], y[114:]

fit = ARIMA(train, order=(1, 1, 1)).fit()
forecast = fit.forecast(6)
print(f"ARIMA miss      = {np.abs(forecast - test).mean():.2f}")
print(f"last value miss = {np.abs(train[-1] - test).mean():.2f}")
print(f"AIC = {fit.aic:.1f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Rahimi and Patel (healthcare energy case study)', year: 2025,
      question: 'How much electricity will a healthcare facility need, so energy can be managed efficiently?',
      whatTheyDid: 'The authors fitted ARIMA as a baseline on healthcare energy demand data and compared it with Prophet and an LSTM network.',
      outcome: 'In this study the LSTM beat ARIMA on error (MAE 21.69 vs 87.73), so ARIMA served as the weaker baseline.',
      sourceTitle: 'AI-Based Demand Forecasting and Load Balancing for Optimising Energy use in Healthcare Systems: A real case study (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2507.06077',
    },
    {
      kind: 'typical',
      question: 'How many calls will the support line get next week?',
      whatTheyDid: 'An analyst fits ARIMA to two years of weekly call counts, checks that the leftover errors look like noise, then forecasts the next four weeks and compares them with the weeks held back.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.arima.model.ARIMA' },
    { fullName: 'Nixtla/statsforecast', role: 'implements', module: 'statsforecast.models.AutoARIMA' },
    { fullName: 'alkaline-ml/pmdarima', role: 'implements', module: 'pmdarima.auto_arima' },
  ],
  sandbox: {
    prep: ['Sort the rows by date and keep one row per period.', 'Fill or drop missing periods.', 'Plot the series and note any sudden jump in level.'],
    kind: 'arima', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(), trendSlider(), seasonSlider(5), noiseSlider(),
      { key: 'memory', label: 'How much today depends on yesterday', min: 0, max: 0.95, step: 0.05, default: 0.6,
        meaning: 'How strongly today follows yesterday.', fromData: 'Correlate your column with itself shifted down one row, then use that figure.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, ARIMA' },
    // Illustrative: the plain miss is exact. ARIMA's cut is a made-up weight that grows with the series' memory and history, and shrinks when a strong season is present.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.8 * q.memory * history(q.n, 40) * (1 - 0.7 * seasonShare(q))),
  },
};
export default detail;
