import type { MethodDetail } from '../../types';
import { maRun, liftRules, tex } from '../sim';

const detail: MethodDetail = {
  id: 'moving-average',
  analogy: 'Think of squinting at a bumpy road. Each bump blurs into its neighbours, and the shape of the hill underneath shows. The wider you squint, the smoother the view. Squint too hard and a small hill disappears.',
  formula: {
    latex: '\\sym{s}{s_t} = \\frac{1}{\\sym{w}{w}} \\sum_{i=0}^{\\sym{w}{w}-1} \\sym{y}{y_{t-i}}',
    symbols: {
      s: 'The smoothed value at time t',
      w: 'The window: how many recent values are averaged',
      y: 'The raw value at each time',
    },
    substituted: (o, p) => `\\text{window } ${p.window}: \\text{miss } ${tex(o.values.rawMiss, 1)} \\to ${tex(o.values.smoothMiss, 1)}`,
  },
  howToUse: {
    inputs: ['One number per period, in time order', 'A window size, such as 7 for a daily series with a weekly rhythm'],
    steps: [
      'Pick a window. Use one full cycle (7 days, 12 months) if the series repeats, so the cycle averages out.',
      'At each step, average the last window of values. The first window-1 steps have no value yet.',
      'Plot the smoothed line over the raw one and read the direction. Remember that it trails the raw line by about half the window.',
    ],
  },
  keyMetrics: [
    { name: 'Window size', range: '2 or more; at most the number of periods', meaning: 'How many values are averaged. A bigger window gives a smoother line that reacts later.' },
    { name: 'Lag', range: 'about (window - 1) / 2 periods', meaning: 'How far the smooth line trails the raw one when a trend turns.' },
    { name: 'Noise cut', range: 'below 0 to 100%', meaning: 'How much closer the smooth line sits to the true signal than the raw numbers. Below 0 means it blurred away real movement.' },
  ],
  benefits: [
    'Simple enough to explain in one sentence and to build in a spreadsheet.',
    'Shows the direction of a jumpy series without any model.',
    'Works on any series, with no assumptions about its shape.',
  ],
  interpretingResults: {
    rules: liftRules(
      'the smooth line sits clearly closer to the true signal than the raw numbers, so the noise is mostly gone',
      'the smooth line is clearly worse than the raw numbers: the window is too wide and blurs real movement',
      'smoothing makes little difference here, so the series is already calm or the window is too small to help',
      'cut', 20),
    answerTheQuestion: 'Yes, you can see the direction of the series once the day-to-day noise is averaged out. The smooth line is a view of the past, not a forecast.',
    nextAction: 'Choose the window to match one full cycle. If you need a forecast, or the series has a season, move to Holt-Winters or STL.',
  },
  fitsWhen: [
    'You need a method you can explain in one sentence or build in a spreadsheet.',
    'You want the direction of a jumpy series without building a model.',
    'You cannot assume anything about the shape of the series.',
  ],
  assumptions: [
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'Each period appears once, with no duplicate dates.', check: 'no-duplicates' },
    { text: 'Use at least 30 periods, so enough points remain after the first window.' },
    { text: 'The window is no wider than the real cycle, or real movement blurs away.' },
  ],
  alternatives: [
    { id: 'stl-decomposition', pickWhen: 'When the series has a repeating season you want to separate from the trend.' },
    { id: 'kalman-filter', pickWhen: 'When readings arrive live and you want an estimate that updates one reading at a time.' },
  ],
  cues: { sql: 'SELECT day, AVG(value) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS avg7 FROM daily_values;', tool: '=AVERAGE(B2:B8) filled down the column gives a 7-period moving average in a spreadsheet.' },
  watchOutFor: [
    'A trailing average lags: it turns after the real series does. Do not read a turn on the smooth line as today\'s news.',
    'A window wider than the real cycle erases real movement. Check the smooth line against the raw numbers.',
    'One extreme value drags the average for a whole window. Remove or cap it first, or use a rolling median.',
    'The first window-1 periods have no value, so a short series loses much of its start.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd

rng = np.random.default_rng(42)
t = np.arange(60)
truth = 50 + 0.2 * t                      # a slow rise
y = pd.Series(truth + rng.normal(0, 4, 60))

smooth = y.rolling(window=7).mean()       # trailing 7-period average
ok = smooth.notna()
print(f"raw miss    = {np.sqrt(((y[ok] - truth[ok]) ** 2).mean()):.2f}")
print(f"smooth miss = {np.sqrt(((smooth[ok] - truth[ok]) ** 2).mean()):.2f}")
`,
    packages: ['numpy', 'pandas'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Datadog', year: 2018,
      question: 'How can a dashboard show the trend of a metric that jumps around from one reading to the next?',
      whatTheyDid: 'Datadog built an Auto Smoother for its dashboards. It uses a moving average and picks the window size by itself, balancing how rough the smoothed line is against keeping the large swings visible.',
      outcome: 'In their example, smoothing made it immediately obvious that two of the servers carried about twice the load of their peers.',
      sourceTitle: 'Auto-smooth noisy metrics to reveal trends (Datadog blog)',
      sourceUrl: 'https://www.datadoghq.com/blog/auto-smoother-asap/',
    },
  ],
  repos: [
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.DataFrame.rolling(window).mean()' },
  ],
  sandbox: {
    prep: ['Sort the rows by date and remove duplicate dates.', 'Fill or remove blank periods so none is missing.', 'Cap or remove obvious keying errors before averaging.'],
    kind: 'moving-average', mode: 'real', headline: 'cut',
    params: [
      { key: 'window', label: 'Window (periods averaged)', min: 2, max: 30, step: 1, default: 7,
        meaning: 'How many recent periods are averaged at each step.', fromData: 'Use the length of one full cycle in your column, such as 7 for daily rows.' },
      { key: 'noise', label: 'How much values bounce at random', min: 0, max: 10, step: 0.5, default: 4,
        meaning: 'How much each value jumps around its true level.', fromData: 'Take the typical gap between each row and a smooth line through your column.' },
      { key: 'trend', label: 'Steady rise per period', min: -1, max: 1, step: 0.1, default: 0.2,
        meaning: 'How much the true level climbs each period.', fromData: 'Subtract the first value from the last, then divide by the number of periods.' },
      { key: 'cycle', label: 'Size of the slow cycle (24 periods long)', min: 0, max: 20, step: 1, default: 6,
        meaning: 'How big a slow up-and-down wave is, measured over 24 periods.', fromData: 'In your value column, take the highest minus the lowest average over one long wave, then halve it.' },
      { key: 'n', label: 'Number of periods', min: 30, max: 120, step: 6, default: 60,
        meaning: 'How many periods your series holds.', fromData: 'Count the rows in your date column, after removing duplicate dates.' },
    ],
    labels: { cut: 'Noise cut (% closer to the true signal)', rawMiss: 'Raw miss', smoothMiss: 'Smoothed miss', lag: 'Lag (periods)' },
    compute: maRun,
  },
};
export default detail;
