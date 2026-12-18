import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'garch',
  analogy: 'Weather comes in spells. A stormy day is usually followed by another stormy day, and calm days cluster too. GARCH models markets the same way: it does not forecast the price, it forecasts how wild the next days will be, based on how wild the last days were.',
  formula: {
    latex: '\\sym{s}{\\sigma_t^2} = \\sym{w}{\\omega} + \\sym{a}{\\alpha}\\, \\sym{e}{\\varepsilon_{t-1}^2} + \\sym{b}{\\beta}\\, \\sigma_{t-1}^2',
    symbols: {
      s: 'The expected size of the swing (the variance) today',
      w: 'A small floor that the swing returns to over a long time',
      a: 'How strongly yesterday\'s surprise pushes today\'s swing up',
      e: 'Yesterday\'s surprise: how far the result was from its average, squared',
      b: 'How much of yesterday\'s swing carries over to today',
    },
  },
  howToUse: {
    inputs: ['A long series of returns or changes (hundreds of points, not tens)', 'Evidence that big swings come in clusters', 'A reason to need the size of the swings, such as risk limits or option prices'],
    steps: [
      'Turn prices into returns (percent changes), so the series has no trend.',
      'Check that swings cluster, for example with a test on squared returns.',
      'Fit a GARCH(1,1) model, then forecast the swing for the next days.',
      'Check the model: the leftovers should no longer show clusters.',
    ],
  },
  keyMetrics: [
    { name: 'α (reaction)', range: '0 to 1', meaning: 'How much a shock raises the next swing. Larger means it reacts fast.' },
    { name: 'β (memory)', range: '0 to 1', meaning: 'How long a swing lingers. Close to 1 means it fades slowly.' },
    { name: 'α + β (persistence)', range: 'below 1', meaning: 'How slowly the swing returns to normal. 0.98 means very slowly.' },
  ],
  benefits: [
    'Forecasts the size of the swings, which a plain average forecast cannot do.',
    'Gives time-varying risk numbers for limits and capital.',
    'Small model: only three numbers to estimate in its basic form.',
  ],
  interpretingResults: {
    rules: liftRules(
      'letting the swing size change cuts the forecast miss clearly: the series has calm and stormy spells',
      'letting the swing size change makes the miss worse: the spells are not real or the history is too short',
      'letting the swing size change adds little: a fixed swing size is enough',
      'lift'),
    answerTheQuestion: 'Yes, you can forecast how jumpy the next days will be, and size risk limits to match.',
    nextAction: 'Compare the model\'s swing forecasts with what happened on held-back days. If it holds up, feed the forecast into your risk limits.',
  },
  fitsWhen: [
    'You need the size of the swings, not the direction of the price.',
    'Risk limits or capital rules need numbers that change over time.',
    'You want a small model with only three numbers to estimate.',
  ],
  assumptions: [
    { text: 'Use at least 250 observations; a short history gives unstable numbers.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'Big swings come in clusters of calm and stormy spells.' },
    { text: 'Ups and downs count alike, unless you use an asymmetric version.' },
  ],
  alternatives: [
    { id: 'arima', pickWhen: 'When you need to forecast the average level, not the size of the swings.' },
    { id: 'changepoint-detection', pickWhen: 'When the swing size jumped once, instead of rising and falling in spells.' },
  ],
  watchOutFor: [
    'It forecasts the size of swings, not the direction of the price.',
    'It needs hundreds of observations; a short history gives unstable numbers.',
    'It treats ups and downs alike. If bad news hits harder, use an asymmetric version.',
    'A sudden regime change, such as a crisis, can break the old numbers.',
  ],
  python: {
    snippet: `import numpy as np
from arch import arch_model

rng = np.random.default_rng(42)
n, omega, alpha, beta = 1000, 0.1, 0.1, 0.85
r = np.zeros(n)
var = np.full(n, omega / (1 - alpha - beta))
for t in range(1, n):
    var[t] = omega + alpha * r[t - 1] ** 2 + beta * var[t - 1]
    r[t] = np.sqrt(var[t]) * rng.normal()

fit = arch_model(r, mean="Constant", vol="GARCH", p=1, q=1).fit(disp="off")
print(fit.params.round(3))
print("swing forecast for the next 5 days:")
print(fit.forecast(horizon=5).variance.iloc[-1].round(2))
`,
    packages: ['numpy', 'arch'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Federal Reserve Board', year: 2014,
      question: 'Were the Value at Risk numbers that large banks reported for their trading books accurate before and during the financial crisis?',
      whatTheyDid: 'O\'Brien and Szerszen estimated benchmark VaR measures, including GARCH-based ones, directly from banks\' trading revenues. They compared them with the banks\' own VaR figures.',
      outcome: 'The abstract reports that GARCH VaR measures were the most accurate in the crisis period, with lower exceedance rates and no clustering.',
      sourceTitle: 'An Evaluation of Bank VaR Measures for Market Risk During and Before the Financial Crisis (Federal Reserve FEDS 2014-21)',
      sourceUrl: 'https://www.federalreserve.gov/pubs/feds/2014/201421/201421abs.html',
    },
    {
      kind: 'typical',
      question: 'How much money could the trading desk lose in a bad week?',
      whatTheyDid: 'A risk team fits GARCH to daily returns, forecasts the swing size for the next week, and turns it into a value-at-risk limit. They check how often real losses beat the limit.',
    },
  ],
  repos: [
    { fullName: 'bashtage/arch', role: 'implements', module: 'arch.arch_model' },
  ],
  sandbox: {
    prep: ['Turn prices into returns or changes.', 'Fill gaps so no period is missing.', 'Check that big swings cluster, using a plot of squared changes.'],
    kind: 'garch', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(36, 120, 96), trendSlider(0), noiseSlider(),
      { key: 'cluster', label: 'How strongly calm and stormy spells cluster', min: 0, max: 1, step: 0.05, default: 0.6,
        meaning: 'How strongly calm spells and stormy spells group together.', fromData: 'Correlate the squared changes in your column with the same column one row earlier.' },
      { key: 'persist', label: 'How long a stormy spell lingers', min: 0, max: 0.95, step: 0.05, default: 0.8,
        meaning: 'How long a stormy spell lingers before calm returns.', fromData: 'Count the rows a big move in your column takes to fade back to normal.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, GARCH' },
    // Illustrative: the plain miss is exact. GARCH's cut is a made-up weight that grows with clustering, persistence and history.
    compute: (p, rng) => illustrate({ season: 0, ...p }, rng, (q) => 0.85 * q.cluster * (0.3 + 0.7 * q.persist) * history(q.n, 60)),
  },
};
export default detail;
