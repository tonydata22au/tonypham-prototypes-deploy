import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonShare, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'prophet',
  analogy: 'Think of drawing the future on tracing paper laid over the past. Prophet fits a flexible line that bends where the trend changed, adds the weekly and yearly rhythms, and marks holidays by name. You can tweak each part by hand, like moving a slider.',
  formula: {
    latex: '\\sym{y}{y(t)} = \\sym{g}{g(t)} + \\sym{s}{s(t)} + \\sym{h}{h(t)} + \\varepsilon_t',
    symbols: {
      y: 'The value at time t',
      g: 'The trend: a growth curve that may bend at changepoints',
      s: 'The repeating seasons (weekly, yearly), fitted with smooth waves',
      h: 'The holiday effects: extra lifts or drops on named days',
    },
  },
  howToUse: {
    inputs: ['A table with a date column (ds) and a value column (y)', 'Several months of history, ideally a year or more', 'A list of holidays or events, if they matter'],
    steps: [
      'Load the table and fit. Gaps and outliers do not need special handling.',
      'Add holidays and, if the trend is too stiff or too wiggly, change how flexible it is.',
      'Plot the forecast and its parts, and compare with held-back periods before trusting it.',
    ],
  },
  keyMetrics: [
    { name: 'Changepoint flexibility', range: '0.001 to 0.5', meaning: 'How easily the trend bends. Low means a stiff trend, high means a wiggly one.' },
    { name: 'Forecast range', range: 'a lower and an upper line', meaning: 'Where the actual is expected to fall most of the time.' },
    { name: 'Forecast miss', range: '0 or more', meaning: 'The typical gap between forecast and actual on held-back periods.' },
  ],
  benefits: [
    'Handles holidays, missing days and sudden trend changes with little tuning.',
    'Each part (trend, weekly, yearly, holidays) can be plotted and explained.',
    'Analysts can adjust it by hand with business knowledge, without statistics training.',
  ],
  interpretingResults: {
    rules: liftRules(
      'Prophet\'s forecast misses by clearly less than repeating the last value, so its trend and seasons are worth using',
      'Prophet misses by more than repeating the last value, so it has not found a stable pattern',
      'Prophet is about as good as repeating the last value, so there is little pattern to find',
      'lift'),
    answerTheQuestion: 'Yes, you can get a quick, reasonable forecast of business numbers with a trend, seasons and holidays, if it beats the plain "same as last" forecast on held-back periods.',
    nextAction: 'Plot the parts and check they make sense (a weekly shape that matches your week). Compare with a simpler method such as Holt-Winters, as Prophet is not always more accurate.',
  },
  fitsWhen: [
    'Holidays, missing days or sudden trend changes affect your numbers.',
    'You need to plot and explain the trend, weekly, yearly and holiday parts.',
    'Analysts must adjust the model by hand with business knowledge.',
  ],
  assumptions: [
    { text: 'Have more than two years of history (over 24 months) if you want a yearly pattern. Prophet adds it by default only then.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'Each period appears once, with no duplicate dates.', check: 'no-duplicates' },
    { text: 'Only the series and the holidays you list shape the forecast, unless you add other columns.' },
  ],
  alternatives: [
    { id: 'holt-winters', pickWhen: 'When the series is clean and a simpler three-weight model is enough.' },
    { id: 'sarima', pickWhen: 'When you want a classic model whose forecast ranges come from the series alone.' },
  ],
  watchOutFor: [
    'It is not always more accurate than simpler methods. Test it against Holt-Winters or SARIMA on held-back data.',
    'It looks only at the series and the holidays you list. It does not learn from other columns unless you add them.',
    'A trend that bends too easily can chase noise, and one that bends too little misses real changes.',
    'Long forecasts keep extending the last trend. Keep the horizon sensible.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from prophet import Prophet

rng = np.random.default_rng(42)
days = pd.date_range("2024-01-01", periods=400, freq="D")
t = np.arange(400)
y = 50 + 0.05 * t + 8 * np.sin(2 * np.pi * t / 7) + rng.normal(0, 2, 400)   # weekly rhythm
df = pd.DataFrame({"ds": days, "y": y})

model = Prophet(weekly_seasonality=True, yearly_seasonality=False)
model.fit(df)
future = model.make_future_dataframe(periods=14)
forecast = model.predict(future)
print(forecast[["ds", "yhat", "yhat_lower", "yhat_upper"]].tail(3).round(1))
`,
    packages: ['numpy', 'pandas', 'prophet'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Facebook (now Meta)', year: 2017,
      question: 'How do you make good business forecasts for many teams when there are too few forecasting experts?',
      whatTheyDid: 'Facebook built Prophet for the business forecasting tasks they met in house: hourly, daily or weekly data with strong seasons, holidays and trend changes. Analysts could adjust it in intuitive ways and review forecasts, so it could cover many use cases.',
      sourceTitle: 'Prophet: forecasting at scale (Meta Research blog)',
      sourceUrl: 'https://research.facebook.com/blog/2017/2/prophet-forecasting-at-scale/',
    },
  ],
  repos: [
    { fullName: 'facebook/prophet', role: 'implements', module: 'prophet.Prophet' },
  ],
  sandbox: {
    prep: ['Name the date column ds and the value column y.', 'Keep one row per date and drop duplicates.', 'List holidays and events that change the numbers.'],
    kind: 'prophet', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(), trendSlider(), seasonSlider(), noiseSlider(),
      { key: 'bends', label: 'Times the trend changes direction', min: 0, max: 3, step: 1, default: 1,
        meaning: 'How many times the trend changes direction.', fromData: 'Plot your value column and count the visible turns in direction.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, Prophet' },
    // Illustrative: the plain miss is exact (the planted trend bends once the slider says so). Prophet's cut is a made-up weight that grows with the season's share and history, plus a small credit for each trend bend it can follow.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.75 * seasonShare(q) * history(q.n, 36) + 0.04 * q.bends, (t) => (p.bends > 0 && t > p.n / 2 ? -p.bends * 0.4 * (t - p.n / 2) : 0)),
  },
};
export default detail;
