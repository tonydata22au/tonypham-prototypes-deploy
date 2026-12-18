import type { MethodDetail } from '../../types';
import { barsChart } from '../../q02/sim';
import { tex } from '../sim';

const AVG = 4; // the stand-in forecast: the average of the last 4 weeks

/** Rolling-origin test of "average of the last 4 weeks" against the naive forecast, scaled by in-sample naive error. */
export const backtest = (y: number[], h: number) => {
  const n = y.length, t0 = Math.floor(n / 2);
  let sum = 0;
  for (let t = 1; t < t0; t++) sum += Math.abs(y[t] - y[t - 1]);
  const scale = Math.max(sum / (t0 - 1), 1e-9);
  let eModel = 0, eNaive = 0, origins = 0;
  for (let T = t0 - 1; T + h < n; T++) {
    const f = y.slice(T - AVG + 1, T + 1).reduce((a, b) => a + b, 0) / AVG;
    eModel += Math.abs(y[T + h] - f);
    eNaive += Math.abs(y[T + h] - y[T]);
    origins++;
  }
  const mae = eModel / origins;
  const mase = mae / scale, naiveMase = eNaive / origins / scale;
  return { scale, mae, mase, naiveMase, ratio: naiveMase > 0 ? mase / naiveMase : 1, origins };
};

const detail: MethodDetail = {
  id: 'forecast-backtesting',
  analogy: 'Before you trust a weather app, you check how it did on the last 50 days. You pretend it is a past morning, let it guess the next days, then compare with what really happened. Then you move one day on and repeat. Backtesting does this for a sales forecast, and MASE tells you whether it beat the laziest guess: "same as last week".',
  formula: {
    latex: '\\sym{mase}{\\text{MASE}} = \\dfrac{\\sym{mae}{\\tfrac{1}{J}\\sum_{j=1}^{J} |y_j - \\hat{y}_j|}}{\\sym{scale}{\\tfrac{1}{T-1}\\sum_{t=2}^{T} |y_t - y_{t-\\fixed{lag1}{1}}|}}',
    symbols: {
      mase: 'The scaled error: your average miss divided by the average one-step miss of the naive forecast "next period = this period" on your history. For a fair test, compare it with the naive forecast\'s own MASE at the same horizon',
      mae: 'The average size of your forecast misses over the J test points, ignoring whether you were too high or too low',
      scale: 'The average size of the misses the naive forecast would have made on the history you trained on (T periods, before any test point)',
    },
    substituted: (o) => `\\text{MASE} = \\dfrac{${tex(o.values.mae, 2)}}{${tex(o.values.scale, 2)}} = ${tex(o.values.mase, 2)} \\quad (J = ${tex(o.values.origins, 0)}\\text{ test points},\\ ${tex(o.values.h, 0)}\\text{ weeks ahead})`,
  },
  howToUse: {
    inputs: ['A date column and a number column, one row per period (for example one row per week of sales)', 'The forecast method you want to check, and how many periods ahead you need to forecast'],
    steps: [
      'Pick a starting point in the middle of your history. Train the method only on rows before it.',
      'Forecast the period you care about (say 4 weeks ahead), then record the miss against the real value.',
      'Move the starting point one row later, retrain on everything before it (an expanding window; a fixed-length rolling window drops the oldest rows instead), and repeat until you run out of history.',
      'Average the misses, then divide by how far the naive forecast was off on the training history. Report that ratio (MASE) next to the plain error.',
    ],
  },
  keyMetrics: [
    { name: 'MASE', range: '0 and up', meaning: 'Your average miss divided by the naive forecast\'s average one-step miss on the history. Below 1 beats that one-step miss. Looking further ahead raises it, so compare with the naive forecast at the same horizon. It has no units, so you can compare products.' },
    { name: 'Average miss (MAE)', range: '0 and up, in your own units', meaning: 'The typical size of the miss in units, such as 120 boxes. Use it to size safety stock.' },
    { name: 'Naive-forecast MASE', range: '0 and up', meaning: 'The same test applied to "same as the last period" at the same horizon. It is the bar your method has to clear, and above 1 once you look more than one period ahead.' },
  ],
  benefits: [
    'Tests the forecast on weeks it has not seen, in time order, so no future data leaks into the past.',
    'Gives many test points, not one, so one lucky or unlucky month does not decide the result.',
    'MASE works when a series has zeros, where percentage errors such as MAPE blow up.',
    'Puts products of different sizes on one scale, so you can rank methods across a catalogue.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, your MASE is below 0.8 times the naive forecast\'s MASE at the same horizon', metric: 'ratio', op: 'lt', value: 0.8, means: 'the forecast beats the naive guess by a clear margin and is worth keeping' },
      { when: 'as a rough guide, your MASE is at least 0.8 and below 1 times the naive forecast\'s MASE', metric: 'ratio', op: 'lt', value: 1, means: 'the forecast beats the naive guess only slightly, so check that the extra effort pays' },
      { when: 'your MASE is the same as or above the naive forecast\'s MASE at this horizon', metric: 'ratio', op: 'gte', value: 1, means: 'the forecast is no better than repeating the last value, so use the simple guess or change the method' },
    ],
    answerTheQuestion: 'Your forecast beats "same as the last period" when its MASE is below the naive forecast\'s MASE at the same horizon, on weeks it had not seen. The further below, the better.',
    nextAction: 'Run the same backtest for each candidate method and the naive forecast, with the same starting points and horizon. Keep the method with the lowest MASE at the horizon you plan with.',
  },
  watchOutFor: [
    'Never shuffle rows before testing. Random splits let the method peek at the future and make the forecast look better than it is.',
    'Test at the horizon you will actually use. A method can win 1 week ahead and lose 12 weeks ahead.',
    'Rolling tests need enough history. With only a few test points, one odd month moves MASE a lot.',
    'If the first part of your history is calm and the later part is wild, the naive error on the history is small and MASE looks bad. Check the scale value too.',
  ],
  fitsWhen: [
    'You must pick between forecasting methods and want an honest score on past data.',
    'You forecast many products of different sizes, or some have zero-sales weeks.',
    'You want to know whether a complex model beats "same as last week".',
  ],
  assumptions: [
    { text: 'You have at least 40 rows, one per period, in time order with no gaps. Fewer rows leave too few test points.', check: 'min-rows' },
    { text: 'The future will behave roughly like the past you tested on. A new price plan or a launch breaks this.' },
    { text: 'There are not many missing periods. Fill or flag gaps before you test.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'stationarity-tests', pickWhen: 'When you want to know whether the series is steady enough to model, not how good a forecast is.' },
    { id: 'holt-winters', pickWhen: 'When you need a forecast to test: it is a simple method with trend and season that you can put through this backtest.' },
  ],
  fixedConstants: [
    {
      key: 'lag1',
      value: '1',
      kind: 'math',
      promise: 'Explain why the scale looks back exactly 1 period.',
      whatItIs: 'The naive forecast for next period is this period. Its miss is the gap between two neighbouring periods, y_t minus y_(t-1). The scale averages those gaps on your history, so the lag is 1. For data with a repeating season, Hyndman\'s text uses the season length instead.',
      appliesWhen: ['Is your data non-seasonal, or do you want "same as the last period" as the bar?', 'Do you have one row per period with no gaps?', 'Is there a stable history before your first test point?'],
      example: 'Weekly sales of 100, 104, 98, 102 have gaps of 4, 6 and 4. The scale is 14 / 3, about 4.7 units.',
      takeaway: 'Lag 1 makes the scale the typical one-step miss of "repeat the last value", so MASE = 1 means a miss the same size as that. For strongly seasonal data use the season length (for example 52 for weeks) so the bar is "same as a year ago".',
      sourceUrl: 'https://otexts.com/fpp3/accuracy.html',
    },
  ],
  cues: { tool: 'Python: sklearn.model_selection.TimeSeriesSplit for the splits and utilsforecast.losses.mase for the score. Excel: add a column of misses and a column of gaps between neighbouring rows, then divide the two averages.' },
  python: {
    snippet: `import numpy as np
from sklearn.model_selection import TimeSeriesSplit

rng = np.random.default_rng(42)
t = np.arange(104)
y = 100 + 0.3 * t + 15 * np.sin(2 * np.pi * t / 12) + rng.normal(0, 8, t.size)   # one row per week
h, avg = 4, 4                                    # forecast 4 weeks ahead; model = mean of last 4 weeks

t0 = len(y) // 2
scale = np.mean(np.abs(np.diff(y[:t0])))         # in-sample naive error (lag 1)
err_model, err_naive = [], []
for tr, te in TimeSeriesSplit(n_splits=len(y) - t0 - h + 1, test_size=1, gap=h - 1, max_train_size=None).split(y[t0 - 1:]):
    T = t0 - 1 + tr[-1]                          # last training row
    err_model.append(abs(y[T + h] - y[T - avg + 1:T + 1].mean()))
    err_naive.append(abs(y[T + h] - y[T]))
print(f"origins {len(err_model)}, MAE {np.mean(err_model):.2f}, naive scale {scale:.2f}")
print(f"MASE model {np.mean(err_model) / scale:.2f}, MASE naive {np.mean(err_naive) / scale:.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A retailer must choose between a simple moving average and a seasonal model for 500 weekly product forecasts. Which one should run in production?',
      whatTheyDid: 'They backtested both from the middle of the history, 4 weeks ahead, and scored each with MASE. The seasonal model scored well below 1 for seasonal lines and near 1 for flat ones, so they used it only where it paid off.',
    },
    {
      kind: 'typical',
      question: 'A planning team has a new machine-learning forecast. Is it worth replacing the spreadsheet forecast?',
      whatTheyDid: 'They replayed the last 2 years week by week, forecasting only from earlier rows. MASE of the new model was 0.9 against the spreadsheet\'s 1.1, which told them the gain was small and did not justify the cost yet.',
    },
  ],
  repos: [
    { fullName: 'Nixtla/utilsforecast', role: 'implements', module: 'utilsforecast.losses.mase' },
    { fullName: 'Nixtla/statsforecast', role: 'implements', module: 'StatsForecast.cross_validation' },
    { fullName: 'scikit-learn/scikit-learn', role: 'implements', module: 'sklearn.model_selection.TimeSeriesSplit' },
  ],
  sandbox: {
    prep: ['Put one row per period (for example one row per week) in date order, with no gaps.', 'Pick the horizon you plan with, such as 4 weeks ahead.', 'Pick the methods to compare, and always include "same as last period" as the bar.'],
    kind: 'forecast-backtesting', mode: 'illustrative', headline: 'mase',
    params: [
      { key: 'n', label: 'Weeks of history', min: 40, max: 300, step: 4, default: 104, meaning: 'How many weekly rows you have. The first half trains the method and the second half provides the test points.', fromData: 'The number of rows in your file (one row per week).' },
      { key: 'h', label: 'Weeks ahead you forecast', min: 1, max: 12, step: 1, default: 4, meaning: 'How far ahead each forecast looks. Longer looks miss by more.', fromData: 'How many weeks ahead you plan stock or staff, for example the supplier lead time.' },
      { key: 'trend', label: 'Weekly rise in sales (units)', min: 0, max: 2, step: 0.1, default: 0.3, meaning: 'How many units per week the typical level climbs. The simple average lags behind a steady rise.', fromData: 'The difference between average sales in the last 13 weeks and the first 13 weeks, divided by the number of weeks between them.' },
      { key: 'season', label: 'Seasonal swing (% of typical sales)', min: 0, max: 40, step: 1, default: 15, meaning: 'How far sales swing above and below normal over a 12-week cycle, as a percent of typical sales.', fromData: 'The gap between your best and worst week in a typical cycle, as a percent of average weekly sales.' },
      { key: 'noise', label: 'Week-to-week randomness (% of typical sales)', min: 1, max: 30, step: 1, default: 8, meaning: 'How much sales jump around for no reason you can see, as a percent of typical sales. Typical sales are fixed at 100 units here.', fromData: 'The typical size of the jump from one week to the next in your sales column, as a percent of average weekly sales.' },
    ],
    labels: { mase: 'MASE (scaled by the one-step naive miss on history)', ratio: 'Your MASE ÷ naive MASE (below 1 = beats naive)', mae: 'Average miss of the method (units)', scale: 'Average miss of the naive forecast on training history (units)', naiveMase: 'MASE of the naive forecast at the same horizon', origins: 'Test points', h: 'Weeks ahead', n: 'Weeks of history' },
    compute: (p, rng) => {
      const n = Math.round(p.n), h = Math.round(p.h);
      const y = Array.from({ length: n }, (_, t) => 100 + p.trend * t + p.season * Math.sin((2 * Math.PI * t) / 12) + rng.normal(0, p.noise));
      const b = backtest(y, h);
      return {
        values: { mase: b.mase, mae: b.mae, scale: b.scale, naiveMase: b.naiveMase, ratio: b.ratio, origins: b.origins, h, n },
        chart: barsChart([['Your method (avg of last 4 weeks)', b.mase], ['Bar to clear: naive, same as last week', b.naiveMase]]),
      };
    },
  },
};
export default detail;
