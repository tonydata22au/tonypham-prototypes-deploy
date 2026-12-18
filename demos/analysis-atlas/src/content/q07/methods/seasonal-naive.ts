import type { ChartData, MethodDetail, Outputs, Params, Rng, VerdictRule } from '../../types';
import { driftForecast, mae, naiveForecast, seasonalNaiveForecast } from '../../../lib/stats/rb5a';
import { tex } from '../sim';

const POOL = 130;
const pts = (y: number[], from = 0): [number, number][] => y.map((v, i) => [from + i, v]);
/** 100 x (1 - new miss / old miss); 0 when the old miss is zero, so a perfectly flat series never shows NaN. */
const cut = (now: number, before: number) => (before > 1e-9 && Number.isFinite(now) ? 100 * (1 - now / before) : 0);

/** A planted series (level 100, steady trend, repeating swing, random bounce); the last cycle is held back. */
function snaiveRun(p: Params, rng: Rng): Outputs {
  const z = Array.from({ length: POOL }, () => rng.normal()), n = Math.round(p.n), m = Math.round(p.m);
  const y = Array.from({ length: n + m }, (_, t) => 100 + p.trend * t + p.season * Math.sin((2 * Math.PI * t) / m) + p.noise * z[t]);
  const fit = y.slice(0, n), actual = y.slice(n);
  const sn = seasonalNaiveForecast(fit, m, m), nv = naiveForecast(fit, m), dr = driftForecast(fit, m);
  const [snMiss, naiveMiss, driftMiss] = [sn, nv, dr].map((f) => mae(actual, f));
  const chart: ChartData = { type: 'line', marker: n, series: [
    { label: 'Actual', points: pts(y) },
    { label: 'Seasonal naive forecast', points: pts(sn, n) },
    { label: 'Last value carried forward', points: pts(nv, n) },
  ] };
  return { values: { lift: cut(snMiss, naiveMiss), naiveMiss, snMiss, driftMiss }, chart };
}

const rules: VerdictRule[] = [
  { when: 'as a rough guide, the miss is at least 15% smaller than repeating the last value', metric: 'lift', op: 'gte', value: 15,
    means: 'Copying last cycle beats repeating the last value, so the series has a repeating season. Any fancier model must beat this score.' },
  { when: 'as a rough guide, the miss is at least 15% bigger than repeating the last value', metric: 'lift', op: 'lte', value: -15,
    means: 'Copying last cycle does worse than repeating the last value. The season is weak or the cycle length is wrong, so the copy carries last cycle\'s random bounce.' },
  { when: 'as a rough guide, the miss is within 15% of repeating the last value', metric: 'lift', op: 'abs-lt', value: 15,
    means: 'The season adds little here. Compare both against a trend-aware model before choosing.' },
];

const detail: MethodDetail = {
  id: 'seasonal-naive',
  analogy: 'A shop owner who has no model at all just opens last December\'s sales sheet and says "this December will look the same". That is the seasonal naive forecast. It is the score every cleverer forecast has to beat.',
  formula: {
    latex: '\\hat{y}_{T+h} = y_{T+h-\\sym{m}{m}(k+1)},\\quad k = \\left\\lfloor \\frac{\\sym{h}{h}-1}{m} \\right\\rfloor \\qquad\\text{(plain naive: } \\hat{y}_{T+h} = y_T\\text{; drift: } y_T + h\\,\\frac{y_T - y_1}{T-1}\\text{)}',
    symbols: {
      m: 'The number of rows in one full cycle, such as 12 for monthly data with a yearly pattern',
      h: 'How many rows ahead you forecast. The forecast copies the value from the same point in the latest full cycle',
    },
    substituted: (o) => `\\text{miss: } ${tex(o.values.naiveMiss, 1)} \\to ${tex(o.values.snMiss, 1)}`,
  },
  howToUse: {
    inputs: ['One number per row, in time order, with one row per period (for example one row per month)', 'The cycle length in rows, such as 12 for months or 7 for days', 'At least two full cycles of history to judge it (24 rows for monthly data)'],
    steps: [
      'Set the cycle length: 12 for monthly data with a yearly pattern, 7 for daily data with a weekly pattern.',
      'For each period you need, copy the value from the same point in the latest full cycle.',
      'Hold back the last full cycle, forecast it this way, and record the typical miss (MAE).',
      'Score every other model against that miss. A model that cannot beat it is not worth running.',
    ],
  },
  keyMetrics: [
    { name: 'Typical miss (MAE)', range: '0 or more, in the units of your series', meaning: 'The average gap between the copied values and what happened on the cycle you held back.' },
    { name: 'Miss cut vs repeating the last value', range: 'Below 100%; negative means worse', meaning: 'How much smaller the seasonal naive miss is than the miss from carrying the last value forward. Above zero means the season is real.' },
    { name: 'Cycle length (m)', range: '2 or more rows', meaning: 'The number of rows in one full cycle. A wrong length copies the wrong point and the forecast misses badly.' },
  ],
  benefits: [
    'No fitting, no settings except the cycle length, and it runs on any number of series.',
    'Explains in one sentence: "same as this time last cycle".',
    'Gives a fair yardstick: a model that loses to it adds cost and no value.',
    'Keeps the real shape of the season, even an odd one, because it copies actual values.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Yes, the next periods can be forecast from the same time last cycle if the miss on the held-back cycle is clearly smaller than from repeating the last value. Treat that miss as the score to beat.',
    nextAction: 'Write down its miss on your held-back cycle. Then try Holt-Winters or SARIMA and keep one only if it beats that miss by a clear margin.',
  },
  fitsWhen: [
    'Your series has a clear repeating season, such as the same weekly or yearly shape.',
    'You need a fast, explainable forecast or a benchmark to judge other models against.',
    'You have many series and no time to tune each one.',
  ],
  assumptions: [
    { text: 'The pattern repeats at the cycle length you chose, and last cycle is a fair guide to the next one.' },
    { text: 'You have at least two full cycles of history, such as 24 monthly rows, so one cycle can be copied and another used to judge it.', check: 'min-rows' },
    { text: 'The numbers are real measurements, such as sales, so copying and averaging them means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history, so "same point last cycle" is the right row.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'moving-average', pickWhen: 'When there is no clear season and you only want to smooth the noise.' },
    { id: 'holt-winters', pickWhen: 'When a trend sits on top of the season and you want it to carry on.' },
    { id: 'sarima', pickWhen: 'When you also want forecast ranges and the memory of recent misses.' },
  ],
  cues: {
    tool: 'In a spreadsheet, in the row for next January type =B14 (the value 12 rows above) and fill down. That is the forecast.',
    sql: 'SELECT period, value, LAG(value, 12) OVER (ORDER BY period) AS seasonal_naive_forecast FROM monthly_sales;',
  },
  watchOutFor: [
    'It copies last cycle\'s random bounce along with the season, so noisy series give noisy forecasts.',
    'It ignores any trend. A series that grows each year is forecast one year too low unless you add drift.',
    'A wrong cycle length copies the wrong rows. Check the length against a chart first.',
    'One odd cycle, such as a strike or a stock-out, is copied forward in full.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
m, n = 12, 48
t = np.arange(n + m)
y = 100 + 0.5 * t + 12 * np.sin(2 * np.pi * t / m) + rng.normal(0, 3, n + m)
train, test = y[:n], y[n:]

seasonal_naive = train[-m:]                       # same point, one cycle back
naive = np.repeat(train[-1], m)                   # repeat the last value
drift = train[-1] + np.arange(1, m + 1) * (train[-1] - train[0]) / (n - 1)

mae = lambda f: np.abs(test - f).mean()
print(f"seasonal naive miss = {mae(seasonal_naive):.2f}")
print(f"naive miss          = {mae(naive):.2f}")
print(f"drift miss          = {mae(drift):.2f}")
print(f"cut vs naive        = {100 * (1 - mae(seasonal_naive) / mae(naive)):.0f}%")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Is our new demand model worth running, or is "same as last year" just as good?',
      whatTheyDid: 'A planner copies each month of last year\'s sales as this year\'s forecast, measures the miss on the last 12 months held back, and keeps a new model only if it beats that miss.',
    },
    {
      kind: 'typical',
      question: 'How many staff do we need on each day of next week?',
      whatTheyDid: 'A call centre copies the call counts from the same weekday last week (a cycle of 7), checks the miss on the previous week, and uses it as the plan until a better model wins.',
    },
  ],
  repos: [
    { fullName: 'Nixtla/statsforecast', role: 'implements', module: 'statsforecast.models.SeasonalNaive' },
    { fullName: 'unit8co/darts', role: 'implements', module: 'darts.models.forecasting.baselines.NaiveSeasonal' },
  ],
  keyPaper: { title: 'Forecasting: Principles and Practice, 3rd ed., section 5.2 Some simple forecasting methods', authors: 'Rob J Hyndman and George Athanasopoulos', year: 2021, url: 'https://otexts.com/fpp3/simple-methods.html' },
  sandbox: {
    prep: ['Sort the rows by date and keep one row per period.', 'Fill gaps so no period is missing.', 'Set aside the last full cycle to score the forecast against.'],
    kind: 'seasonal-naive', mode: 'real', headline: 'lift',
    params: [
      { key: 'season', label: 'Size of the repeating swing', min: 0, max: 30, step: 1, default: 12,
        meaning: 'How far a typical row sits above or below normal because of the season.',
        fromData: 'Average the value column for each point in the cycle, then halve the gap between the highest and lowest averages.' },
      { key: 'noise', label: 'How much values bounce at random', min: 0, max: 10, step: 0.5, default: 3,
        meaning: 'How much each row wobbles at random after trend and season are removed.',
        fromData: 'Subtract each row\'s value from the same row one cycle earlier and take the typical size of the gaps.' },
      { key: 'trend', label: 'Steady rise per row', min: -1, max: 3, step: 0.25, default: 0.5,
        meaning: 'How much the series climbs each row, on average.',
        fromData: 'Subtract the first value from the last, then divide by the number of rows between them.' },
      { key: 'm', label: 'Rows in one cycle', min: 4, max: 12, step: 1, default: 12,
        meaning: 'How many rows make one full cycle of the pattern.',
        fromData: 'Use 12 for one row per month with a yearly pattern, or 7 for one row per day with a weekly pattern.' },
      { key: 'n', label: 'Rows of history', min: 24, max: 96, step: 6, default: 48,
        meaning: 'How many past rows you have before the cycle you hold back.',
        fromData: 'Count the rows in your table, after removing duplicate periods.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', snMiss: 'Miss, seasonal naive', driftMiss: 'Miss, drift (straight line)' },
    compute: snaiveRun,
  },
};
export default detail;
