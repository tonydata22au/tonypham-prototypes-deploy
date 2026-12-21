import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonShare, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'tbats',
  analogy: 'Picture a tide chart for a harbour. The water rises and falls with the moon twice a day, swells with the month, and shifts with the season, all at once. TBATS adds up several waves of different lengths, even when a wave length is not a whole number of days, and then forecasts the sum.',
  formula: {
    latex: '\\sym{y}{y_t^{(\\omega)}} = \\sym{l}{\\ell_{t-1}} + \\sym{p}{\\phi\\, b_{t-1}} + \\sum_{i=1}^{M} \\sym{s}{s^{(i)}_{t-1}} + d_t',
    symbols: {
      y: 'The value at time t after a power transform (Box-Cox) that evens out the swings',
      l: 'The level: where the series is now',
      p: 'The trend, damped so that it fades over long forecasts',
      s: 'One seasonal wave for each cycle length. M cycles in all (for example 24 hours and 168 hours)',
    },
  },
  howToUse: {
    inputs: ['A series with at least two cycles of the longest season', 'The cycle lengths, such as 24 and 168 hours. They do not need to be whole numbers', 'Enough points per cycle to describe the wave shape'],
    steps: [
      'List the cycle lengths you expect (for hourly data: 24 and 168).',
      'Fit the model. It chooses by itself whether to use the power transform, the trend and the correlated errors.',
      'Forecast, and compare the miss with a simpler model on held-back cycles.',
    ],
  },
  keyMetrics: [
    { name: 'Seasonal periods', range: 'one or more cycle lengths', meaning: 'The cycles the model fits, such as daily and weekly.' },
    { name: 'Number of harmonics', range: '1 or more per cycle', meaning: 'How many waves are added to draw each cycle. More waves draw a more detailed shape.' },
    { name: 'Forecast miss', range: '0 or more', meaning: 'The typical gap between forecast and actual on held-back periods.' },
  ],
  benefits: [
    'Handles several seasons at once, such as daily and weekly cycles.',
    'Handles cycle lengths that are not whole numbers, such as 365.25 days.',
    'Tries several model options and keeps the best by AIC, so little tuning is needed.',
  ],
  interpretingResults: {
    rules: liftRules(
      'TBATS misses by clearly less than repeating the last value, so the several cycles are worth modelling',
      'TBATS misses by more than repeating the last value, so the extra cycles are fitting noise',
      'TBATS is about as good as repeating the last value, so there is little cycle to learn',
      'lift'),
    answerTheQuestion: 'Yes, you can forecast a series that has more than one repeating cycle, if it beats the plain "same as last" forecast on held-back periods.',
    nextAction: 'Compare with a simpler model with one season. If outside numbers (weather, promotions) matter, a model with regressors may beat it.',
  },
  fitsWhen: [
    'Your series has several seasons at once, such as daily and weekly cycles.',
    'A cycle length is not a whole number, such as 365.25 days.',
    'You want little tuning, since it tries several options and keeps the best.',
  ],
  assumptions: [
    { text: 'Have at least two cycles of the longest season, such as 336 hourly rows for a weekly pattern.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'Each cycle keeps the same shape over time.' },
  ],
  alternatives: [
    { id: 'sarima', pickWhen: 'When the series has one season with a whole-number length.' },
    { id: 'prophet', pickWhen: 'When holidays and outside events matter more than exact season lengths.' },
  ],
  watchOutFor: [
    'It can be slow on long series with many cycles. Fit on a recent window if you can.',
    'It has no place for outside numbers such as weather or promotions.',
    'It assumes each cycle keeps the same shape. A cycle that changes shape fits badly.',
    'It needs long history: at least two of the longest cycle.',
  ],
  python: {
    snippet: `import numpy as np
from tbats import TBATS

rng = np.random.default_rng(42)
t = np.arange(24 * 7 * 6)                          # six weeks of hourly data
y = 100 + 10 * np.sin(2 * np.pi * t / 24) + 5 * np.sin(2 * np.pi * t / 168) + rng.normal(0, 1, t.size)

model = TBATS(seasonal_periods=[24, 168])
fit = model.fit(y)
print("cycles used:", fit.params.components.seasonal_periods)
print("next 3 hours:", np.round(fit.forecast(steps=3), 1))
`,
    packages: ['numpy', 'tbats'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Korea Energy Economics Institute', year: 2013,
      question: 'How can Korea forecast its electricity use by the hour when demand has daily, weekly and yearly cycles?',
      whatTheyDid: 'A researcher at the institute forecast hourly electricity load in Korea with a TBATS model that included three seasons: daily, weekly and annual. The study compared top-down and bottom-up one-week hourly forecasts with a rolling window.',
      outcome: 'The study found TBATS useful for forecasting daily average and peak load, while BATS did better for hourly data that is mostly an intra-day pattern.',
      sourceTitle: 'Forecasting hourly electricity load of Korea using multi seasonal exponential smoothing (KEEI)',
      sourceUrl: 'https://www.keei.re.kr/board.es?mid=a20102000000&bid=0028&act=view&list_no=119110&nPage=32',
    },
  ],
  repos: [
    { fullName: 'Nixtla/statsforecast', role: 'implements', module: 'statsforecast.models.TBATS' },
    { fullName: 'unit8co/darts', role: 'implements', module: 'darts.models.TBATS' },
    { fullName: 'intive-DataScience/tbats', role: 'implements', module: 'tbats.TBATS' },
  ],
  sandbox: {
    prep: ['Sort the rows by time and keep one row per period.', 'Fill gaps so no period is missing.', 'List the cycle lengths you expect, such as 24 and 168 hours.'],
    kind: 'tbats', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(), trendSlider(), seasonSlider(), noiseSlider(),
      { key: 'season2', label: 'Size of a second, shorter cycle', min: 0, max: 20, step: 1, default: 8,
        meaning: 'How big a second, shorter repeating wave is.', fromData: 'Average your value column by hour or weekday, then take the highest minus the lowest.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, TBATS' },
    // Illustrative: the plain miss is exact (a second 5.3-month cycle is planted on top of the yearly one). TBATS's cut is a made-up weight that grows with both cycles' share of the wiggle and with more history.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.9 * seasonShare(q, q.season2) * history(q.n, 48), (t) => p.season2 * Math.sin((2 * Math.PI * t) / 5.3)),
  },
};
export default detail;
