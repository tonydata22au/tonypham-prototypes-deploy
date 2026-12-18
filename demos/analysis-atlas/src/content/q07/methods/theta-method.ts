import { theta } from '../../../lib/stats/rb5b';
import type { MethodDetail } from '../../types';
import { tableChart } from '../../q02/sim';
import { monthsSlider, noiseSlider, tex, trendSlider } from '../sim';

const POOL = 140;
const f1 = (v: number) => v.toFixed(1);

const detail: MethodDetail = {
  id: 'theta-method',
  analogy: 'Two advisers look at the same sales chart. One draws a straight line through all the months. The other zooms in on recent swings and follows them closely. Theta takes the average of their two forecasts: a steady direction plus a feel for where sales are now.',
  formula: {
    latex: '\\hat{y}_{T+h} = \\sym{l}{\\tilde{y}_{T+h}} + \\dfrac{\\theta - 1}{\\theta}\\,\\sym{b}{b_0}\\left[h - 1 + \\dfrac{1}{\\sym{a}{\\alpha}} - \\dfrac{(1-\\alpha)^T}{\\alpha}\\right], \\qquad \\theta = \\fixed{theta2}{2}\\ \\text{(the other line has } \\theta = \\fixed{theta0}{0}\\text{)}',
    symbols: {
      l: 'The forecast from simple exponential smoothing on the data, a weighted average that trusts recent months more. It is flat',
      b: 'The slope of a straight line fitted through all T months, in units per month',
      a: 'How fast the smoothing follows new months, from 0 to 1. Higher follows the latest value',
    },
    substituted: (o, p) => `\\hat{y}_{T+1} = ${tex(o.values.level, 1)} + 0.5 \\times ${tex(o.values.slope, 2)} \\times ${tex(o.values.drift, 2)} = ${tex(o.values.forecast1, 1)} \\quad (\\alpha = ${tex(p.alpha, 2)})`,
  },
  howToUse: {
    inputs: ['One number per month (or quarter) in time order', 'How many months ahead you need'],
    steps: [
      'Fit a straight line through the whole history and note its slope.',
      'Smooth the history with simple exponential smoothing to get a flat level that follows recent months.',
      'Add half the slope, scaled by the drift term in the formula, to the smoothed level. This gives the forecast for each month ahead.',
      'Check the forecast on the last months you set aside, against plain smoothing.',
    ],
  },
  keyMetrics: [
    { name: 'Smoothed level', range: 'in your own units', meaning: 'Where the series sits now, after smoothing out the random bounce.' },
    { name: 'Trend slope', range: 'plus or minus, units per month', meaning: 'How much the series climbs (plus) or falls (minus) each month on average over the whole history.' },
    { name: 'Gain over plain smoothing', range: 'a percentage, plus or minus', meaning: 'How much smaller the average miss is than plain smoothing on the months you set aside. A minus means Theta did worse.' },
  ],
  benefits: [
    'Simple and quick, yet a strong benchmark for monthly and quarterly series.',
    'Picks up a steady climb or fall that plain smoothing lags behind.',
    'Needs no tuning beyond one smoothing weight, which a library estimates for you.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, Theta misses by at least 10% less than plain smoothing', metric: 'gain', op: 'gte', value: 10, means: 'the trend is real and Theta captures it, so it is a good benchmark to beat' },
      { when: 'as a rough guide, Theta and plain smoothing miss by about the same', metric: 'gain', op: 'abs-lt', value: 10, means: 'there is little trend to use, so the simpler method does as well' },
      { when: 'as a rough guide, Theta misses by at least 10% more than plain smoothing', metric: 'gain', op: 'lt', value: -10, means: 'the trend in the history does not continue, so Theta pushes the forecast the wrong way. Use plain smoothing' },
    ],
    answerTheQuestion: 'The forecast is where the series is likely to be in each coming month, assuming the steady direction of the past continues.',
    nextAction: 'Use Theta as the benchmark. If a more complex model cannot beat it on the months you set aside, keep Theta.',
  },
  watchOutFor: [
    'It assumes the long-run direction continues. A change in trend, such as a launch or a price cut, breaks it.',
    'The sandbox shows the version without a season step. Library versions often remove a yearly pattern first, then add it back.',
    'The slope uses the whole history, so old months count as much as recent ones in the trend part.',
    'It gives one forecast line, not a range. Ask your tool for intervals if you need them.',
  ],
  fitsWhen: [
    'You forecast monthly or quarterly sales and want a strong simple benchmark.',
    'The series drifts up or down at a fairly steady pace.',
    'You forecast many series and cannot tune each one by hand.',
  ],
  assumptions: [
    { text: 'You have at least 24 months in the file, one row per month.', check: 'min-rows' },
    { text: 'The series has a steady direction that carries on, with no sudden break.' },
    { text: 'No month is missing. Fill gaps before you fit.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'holt-winters', pickWhen: 'When the series has a clear yearly season you want to model directly.' },
    { id: 'arima', pickWhen: 'When month-to-month links in the series matter more than a steady direction.' },
    { id: 'moving-average', pickWhen: 'When you want the simplest possible baseline.' },
  ],
  fixedConstants: [
    {
      key: 'theta2',
      value: '2',
      kind: 'convention',
      promise: 'Explain the line labelled theta = 2 and why it is 2.',
      whatItIs: 'The statsmodels page says the model combines two thetas: 0 and a user-chosen value, which defaults to 2. The second line is smoothed to follow recent values. The default of 2 is a convention, not a law.',
      appliesWhen: ['Do you want recent swings to count more than the long-run trend?', 'Is a forecast from the average of two lines acceptable?', 'Is your tool using the standard Theta method?'],
      example: 'With theta = 2 the two lines get equal weight. The extra drift in the formula is (2 − 1) / 2 = one half of the slope.',
      takeaway: 'Keep 2 unless you have tested another value. The statsmodels docs let you change it, but 2 is the default.',
      sourceUrl: 'https://www.statsmodels.org/stable/generated/statsmodels.tsa.forecasting.theta.ThetaModel.html',
    },
    {
      key: 'theta0',
      value: '0',
      kind: 'convention',
      promise: 'Explain the line labelled theta = 0 and what it adds.',
      whatItIs: 'The statsmodels page says the model combines two thetas: 0 and a user-chosen value (default 2). Its forecast adds a share of the straight-line slope b0, fitted by ordinary least squares, to the smoothed forecast. The 0 is part of the standard method.',
      appliesWhen: ['Do you want a steady long-run direction in the forecast?', 'Is a straight line a fair picture of the trend?', 'Is your tool using the standard Theta method?'],
      example: 'On 60 months that climb by about 1.5 per month, the fitted slope b0 comes out near 1.5.',
      takeaway: 'The theta = 0 part carries the straight-line slope. The second part follows recent values. Together they give the forecast.',
      sourceUrl: 'https://www.statsmodels.org/stable/generated/statsmodels.tsa.forecasting.theta.ThetaModel.html',
    },
  ],
  cues: { tool: 'Python: statsmodels.tsa.forecasting.theta.ThetaModel(y).fit().forecast(h). Excel has no built-in Theta method.' },
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.forecasting.theta import ThetaModel

rng = np.random.default_rng(42)
t = np.arange(60)
y = 100 + 1.5 * t + rng.normal(0, 6, 60)         # 60 months, rising steadily

res = ThetaModel(y, deseasonalize=False).fit()   # theta = 0 line and theta = 2 line, equal weights
alpha, b0 = res.params["alpha"], res.params["b0"]
h = np.arange(1, 7)

level = y[0]
for v in y[1:]:
    level = alpha * v + (1 - alpha) * level      # SES on the data
drift = h - 1 + 1 / alpha - (1 - alpha) ** len(y) / alpha
by_hand = level + 0.5 * b0 * drift               # SES + half the trend slope times a drift term

print("library:", np.round(res.forecast(6).to_numpy() if hasattr(res.forecast(6), "to_numpy") else res.forecast(6), 2))
print("by hand:", np.round(by_hand, 2))
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A subscription business needs a quick monthly revenue forecast as a benchmark for a fancier model.',
      whatTheyDid: 'They ran Theta on 36 months of revenue. A model with extra inputs had to beat Theta on the last six months to earn a place in the plan.',
    },
    {
      kind: 'typical',
      question: 'A retailer forecasts quarterly units for hundreds of product lines with no time to tune each.',
      whatTheyDid: 'They applied Theta to every line with the library defaults and flagged lines where its miss was large for a closer look.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.forecasting.theta.ThetaModel' },
  ],
  sandbox: {
    kind: 'theta-method', mode: 'real', headline: 'gain',
    prep: ['Put one row per month in time order, with no gaps.', 'Set aside the last few months to test the forecast on.', 'Note the average climb per month: last value minus first, divided by the months between.'],
    params: [
      monthsSlider(24, 120, 60),
      trendSlider(1),
      noiseSlider(3),
      { key: 'alpha', label: 'How fast the level follows new months', min: 0.05, max: 0.95, step: 0.05, default: 0.4, meaning: 'How strongly each new month pulls the smoothed level. Higher follows the latest month, lower changes slowly.', fromData: 'Try a few values on the last months of your file and keep the one with the smallest average miss.' },
      { key: 'horizon', label: 'Months to forecast', min: 1, max: 12, step: 1, default: 6, meaning: 'How many months ahead you forecast, and how many you set aside to test on.', fromData: 'The number of future months your plan needs, such as 6 for a half-year plan.' },
    ],
    labels: {
      gain: 'Gain over plain smoothing (%)', thetaMae: 'Theta average miss', sesMae: 'Plain smoothing average miss',
      level: 'Smoothed level', slope: 'Trend slope per month', drift: 'Drift term (first month ahead)', forecast1: 'Theta forecast, first month ahead',
    },
    compute: (p, rng) => {
      const g = Array.from({ length: POOL }, () => rng.normal());
      const n = Math.round(p.n), h = Math.round(p.horizon);
      const y = g.map((v, t) => 100 + p.trend * t + p.noise * v), train = y.slice(0, n), actual = y.slice(n, n + h);
      const th = theta(train, p.alpha, h), mae = (f: (k: number) => number) => actual.reduce((s, v, k) => s + Math.abs(v - f(k)), 0) / h;
      const thetaMae = mae((k) => th.forecast[k]), sesMae = mae(() => th.level);
      return {
        values: { gain: sesMae > 1e-9 ? 100 * (1 - thetaMae / sesMae) : 0, thetaMae, sesMae, level: th.level, slope: th.slope, drift: th.drift, forecast1: th.forecast[0] },
        chart: tableChart(['Method', 'Average miss on the months set aside'], [['Theta', f1(thetaMae)], ['Plain smoothing', f1(sesMae)]]),
      };
    },
  },
};
export default detail;
