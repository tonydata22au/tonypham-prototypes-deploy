import type { ChartData, MethodDetail, Outputs, Params, Rng, VerdictRule } from '../../types';
import { etsAAN, etsGrid, mae, naiveForecast } from '../../../lib/stats/rb5a';
import { tex } from '../sim';

const POOL = 130, HOLD = 6;
const ALPHAS = [0.1, 0.3, 0.5, 0.7, 0.9], BETAS = [0.05, 0.1, 0.2, 0.4];
const pts = (y: number[], from = 0): [number, number][] => y.map((v, i) => [from + i, v]);
/** 100 x (1 - new miss / old miss); 0 when the old miss is zero, so a perfectly flat series never shows NaN. */
const cut = (now: number, before: number) => (before > 1e-9 && Number.isFinite(now) ? 100 * (1 - now / before) : 0);

/** ETS(A,A,N) with the weights from the sliders, on a trend-plus-noise series with the last 6 rows held back. A coarse grid search shows what weights the data prefers. */
function etsRun(p: Params, rng: Rng): Outputs {
  const z = Array.from({ length: POOL }, () => rng.normal()), n = Math.round(p.n);
  const y = Array.from({ length: n + HOLD }, (_, t) => 100 + p.trend * t + p.noise * z[t]);
  const fit = y.slice(0, n), actual = y.slice(n);
  const beta = p.alpha * p.share, mine = etsAAN(fit, p.alpha, beta, HOLD), nv = naiveForecast(fit, HOLD);
  const best = etsGrid(fit, ALPHAS, BETAS), bestFc = etsAAN(fit, best.alpha, best.beta, HOLD).forecast;
  const etsMiss = mae(actual, mine.forecast), naiveMiss = mae(actual, nv), bestMiss = mae(actual, bestFc);
  const chart: ChartData = { type: 'line', marker: n, series: [
    { label: 'Actual', points: pts(y) },
    { label: 'ETS forecast (slider weights)', points: pts(mine.forecast, n) },
    { label: 'Last value carried forward', points: pts(nv, n) },
  ] };
  return { values: { lift: cut(etsMiss, naiveMiss), naiveMiss, etsMiss, beta, bestAlpha: best.alpha, bestBeta: best.beta, bestMiss }, chart };
}

const rules: VerdictRule[] = [
  { when: 'as a rough guide, the miss is at least 15% smaller than repeating the last value', metric: 'lift', op: 'gte', value: 15,
    means: 'The level-and-trend model beats repeating the last value, so the series has a drift worth carrying forward.' },
  { when: 'as a rough guide, the miss is at least 15% bigger than repeating the last value', metric: 'lift', op: 'lte', value: -15,
    means: 'The model does worse than repeating the last value. It is chasing noise: lower the weights or drop the trend.' },
  { when: 'as a rough guide, the miss is within 15% of repeating the last value', metric: 'lift', op: 'abs-lt', value: 15,
    means: 'The model adds little over repeating the last value. The series has no clear trend to carry forward.' },
];

const detail: MethodDetail = {
  id: 'ets',
  analogy: 'A shopkeeper keeps two notes: "sales are about this much now" and "they are rising by this much a month". Each month she compares the note with what happened and nudges both notes by a share of the miss.',
  formula: {
    latex: '\\hat{y}_{T+h} = \\sym{l}{\\ell_T} + h\\,\\sym{b}{b_T},\\quad e_t = y_t - (\\ell_{t-1} + b_{t-1}),\\quad \\ell_t = \\ell_{t-1} + b_{t-1} + \\sym{a}{\\alpha}\\,\\sym{e}{e_t},\\quad b_t = b_{t-1} + \\sym{w}{\\beta}\\,e_t',
    symbols: {
      l: 'The current level: where the series is now',
      b: 'The current trend: how much the series rises or falls per row',
      a: 'The level weight, from 0 to 1. Near 1 follows the latest value, near 0 changes slowly',
      w: 'The trend weight in this form (the error-correction form that statsmodels uses). It equals α times the weight in Holt\'s textbook form, so it is never above α. Low values keep the trend steady',
      e: 'The miss on row t: what happened minus what the two notes predicted',
    },
    substituted: (o) => `\\text{miss: } ${tex(o.values.naiveMiss, 1)} \\to ${tex(o.values.etsMiss, 1)}`,
  },
  howToUse: {
    inputs: ['One number per row, in time order, with one row per period (for example one row per month)', 'At least 12 rows of history', 'A trend, but no repeating season, in the series'],
    steps: [
      'Start the level at the first value and the trend at the first step.',
      'Walk through the history. At each row, compute the miss and nudge the level and trend by a share (the weights) of it.',
      'Choose the two weights that give the smallest total squared miss on the history, keeping the trend weight at or below the level weight. This page tries a small grid of values.',
      'Forecast by adding the trend once per row ahead to the latest level, and check the miss on rows you held back.',
    ],
  },
  keyMetrics: [
    { name: 'Level weight (α)', range: '0 to 1', meaning: 'How quickly the level follows new values. Higher means more weight on the latest data.' },
    { name: 'Trend weight (β)', range: '0 up to α (never above α)', meaning: 'How quickly the trend updates. On this page β is α times the weight in Holt\'s textbook form. Low values keep it steady and stop one odd row from tilting the forecast.' },
    { name: 'Miss cut vs repeating the last value', range: 'Below 100%; negative means worse', meaning: 'How much smaller the model\'s typical miss is on held-back rows than the miss from carrying the last value forward.' },
  ],
  benefits: [
    'Two weights and two notes: small enough to explain and to run on thousands of series.',
    'Recent rows count more than old ones, so the forecast follows a changing trend.',
    'Sits in the same family as Holt-Winters, so you can add a season or damp the trend later.',
  ],
  interpretingResults: {
    rules,
    answerTheQuestion: 'Yes, you can forecast the next rows from the latest level and trend if the miss on held-back rows beats repeating the last value. If it does not, the series has no drift worth carrying.',
    nextAction: 'Hold back the last few rows and compare. If the series also repeats a season, move to Holt-Winters or SARIMA.',
  },
  fitsWhen: [
    'Your series drifts up or down with no repeating season.',
    'You want fast, explainable forecasts for many series.',
    'You want a base that can grow into Holt-Winters if a season shows up.',
  ],
  assumptions: [
    { text: 'The series has at most a steady trend. A repeating season, such as a December peak, needs a seasonal term.' },
    { text: 'You have at least 12 rows of history, so the weights have something to learn from.', check: 'min-rows' },
    { text: 'The numbers are real measurements, such as sales, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'holt-winters', pickWhen: 'When the series also repeats a season, such as the same shape each year.' },
    { id: 'arima', pickWhen: 'When you want forecast ranges and the memory of recent misses.' },
    { id: 'prophet', pickWhen: 'When holidays, gaps or trend changes matter and you want little tuning.' },
  ],
  cues: { tool: '=FORECAST.ETS(A26, B2:B25, A2:A25) gives an ETS forecast in a spreadsheet; Excel picks the weights for you, but FORECAST.ETS is the seasonal (additive) version with automatic season detection, not the trend-only form on this page.' },
  watchOutFor: [
    'This page shows the form with a trend and no season (additive error, additive trend), written in the error-correction form that statsmodels uses. Real tools also choose among other forms, such as damped trends and seasons.',
    'It follows the series only: promotions, holidays and price changes are invisible to it.',
    'A trend carried far ahead gives forecasts that grow too confident. Keep the horizon short.',
    'Starting from the first two rows makes the early fit rough. Software can estimate the start values as well.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.exponential_smoothing.ets import ETSModel

rng = np.random.default_rng(42)
t = np.arange(54)
y = 100 + 1.0 * t + rng.normal(0, 3, 54)
train, test = y[:48], y[48:]
h = len(test)

# ETS(A,A,N): additive error, additive trend, no season. Weights from a small grid, start values fixed.
start = [train[0], train[1] - train[0]]
best = None
for a in [0.1, 0.3, 0.5, 0.7, 0.9]:
    for b in [0.05, 0.1, 0.2, 0.4]:
        if b > a:                      # error-correction form: beta = alpha x Holt weight, so beta <= alpha
            continue
        res = ETSModel(train, error="add", trend="add", seasonal=None).smooth([a, b, *start])
        if best is None or res.sse < best[0]:
            best = (res.sse, a, b, res)
sse, a, b, res = best

mae = lambda f: np.abs(test - f).mean()
print(f"best weights: alpha={a}, beta={b}")
print(f"ETS miss   = {mae(res.forecast(h)):.2f}")
print(f"last value = {mae(np.repeat(train[-1], h)):.2f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How many subscribers will we have next quarter if growth keeps its recent pace?',
      whatTheyDid: 'An analyst fits a level-and-trend model to 48 months of subscriber counts, forecasts six months, and checks the forecast against the six months held back before sharing it.',
    },
    {
      kind: 'typical',
      question: 'How much stock should we order for a product whose sales are drifting down?',
      whatTheyDid: 'A planner runs the same model on each product, compares its miss with repeating last month\'s sales, and uses the model only for products where it wins.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.exponential_smoothing.ets.ETSModel' },
    { fullName: 'Nixtla/statsforecast', role: 'implements', module: 'statsforecast.models.AutoETS' },
  ],
  keyPaper: { title: 'Forecasting: Principles and Practice, 3rd ed., chapter 8 (section 8.5 gives the error-correction form used here, with β = αβ*)', authors: 'Rob J Hyndman and George Athanasopoulos', year: 2021, url: 'https://otexts.com/fpp3/ets.html' },
  sandbox: {
    prep: ['Sort the rows by date and keep one row per period.', 'Fill gaps so no period is missing.', 'Set aside the last few rows to score the forecast against.'],
    kind: 'ets', mode: 'real', headline: 'lift',
    params: [
      { key: 'alpha', label: 'Level weight (how fast it forgets old values)', min: 0.05, max: 0.95, step: 0.05, default: 0.3,
        meaning: 'How quickly the level follows the latest value.',
        fromData: 'Compare the typical miss on the last 6 rows of your value column for several settings.' },
      { key: 'share', label: 'Trend weight as a share of the level weight', min: 0.05, max: 1, step: 0.05, default: 0.35,
        meaning: 'How quickly the trend changes, as a share of the level weight. The trend weight β is the level weight times this share, so it never passes the level weight.',
        fromData: 'Compare the typical miss on the last 6 rows of your value column for several settings.' },
      { key: 'trend', label: 'Steady rise per row', min: -1, max: 3, step: 0.25, default: 1,
        meaning: 'How much the series climbs each row, on average.',
        fromData: 'Subtract the first value from the last, then divide by the number of rows between them.' },
      { key: 'noise', label: 'How much values bounce at random', min: 0, max: 10, step: 0.5, default: 3,
        meaning: 'How much each row wobbles at random around the trend.',
        fromData: 'Subtract a 6-row average from the value column and take the typical size of what is left.' },
      { key: 'n', label: 'Rows of history', min: 12, max: 120, step: 6, default: 48,
        meaning: 'How many past rows you have before the 6 you hold back.',
        fromData: 'Count the rows in your table, after removing duplicate periods.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', etsMiss: 'Miss, ETS with slider weights', beta: 'Trend weight β used (level weight × share)', bestAlpha: 'Level weight the grid picked', bestBeta: 'Trend weight the grid picked', bestMiss: 'Miss, ETS with grid weights' },
    compute: etsRun,
  },
};
export default detail;
