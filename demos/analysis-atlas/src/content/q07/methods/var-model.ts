import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'var-model',
  analogy: 'Picture two dancers who each watch the other. What one does this beat depends on what both did last beat. A VAR model writes down, for every series, how it reacts to the recent past of all the series, then forecasts them together.',
  formula: {
    latex: '\\sym{y}{\\mathbf{y}_t} = \\sym{c}{\\mathbf{c}} + \\sym{A}{A_1}\\,\\mathbf{y}_{t-1} + \\dots + \\sym{B}{A_p}\\,\\mathbf{y}_{t-p} + \\boldsymbol{\\varepsilon}_t',
    symbols: {
      y: 'A column holding the value of every series at time t',
      c: 'A column of constants, one per series',
      A: 'A table of weights: how each series reacts to the previous period of every series',
      B: 'The same for p periods back. p is the number of lags',
    },
  },
  howToUse: {
    inputs: ['Two or more series, in time order and on the same periods', 'Each series steady (no drift), or differenced until it is', 'Enough history: at least 10 times the number of weights per equation'],
    steps: [
      'Make each series steady, by differencing if it drifts.',
      'Choose the number of lags with AIC. More lags fit better but need more data.',
      'Forecast all series together, then trace how a one-off shock in one series spreads to the others over the next periods.',
    ],
  },
  keyMetrics: [
    { name: 'Lag order (p)', range: '1 or more, often 1 to 8', meaning: 'How many past periods each series looks back at.' },
    { name: 'Impulse response', range: 'a curve over the next periods', meaning: 'How a one-time shock in one series moves another, step by step.' },
    { name: 'Forecast miss', range: '0 or more', meaning: 'The typical gap between forecast and actual on held-back periods.' },
  ],
  benefits: [
    'Captures series that push each other, which one-series models miss.',
    'Needs no judgement about which series is the cause: all are treated alike.',
    'Impulse responses show how a shock spreads and how long it lasts.',
  ],
  interpretingResults: {
    rules: liftRules(
      'using the other series cuts the forecast miss clearly below repeating the last value',
      'the model misses by more than repeating the last value: the extra weights are chasing noise',
      'the model is about as good as repeating the last value, so the series do not push each other much',
      'lift'),
    answerTheQuestion: 'Yes, you can forecast several linked series together, and see how a shock in one reaches the others, if they have real back-and-forth links.',
    nextAction: 'Run a Granger test to see which links matter. If the series wander but stay tied in the long run, use VECM instead.',
  },
  fitsWhen: [
    'Your series push each other, such as sales and ad spend.',
    'You do not know which series is the cause.',
    'You want to see how a shock in one series spreads and how long it lasts.',
  ],
  assumptions: [
    { text: 'Each series is steady, or differenced until it is.' },
    { text: 'Keep at least 10 rows for every weight in one equation; two series and two lags need about 50 rows.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
  ],
  alternatives: [
    { id: 'granger-causality', pickWhen: 'When you only need to know whether one series leads another.' },
    { id: 'vecm', pickWhen: 'When the series wander but stay tied together in the long run.' },
  ],
  watchOutFor: [
    'The number of weights grows fast with the number of series and lags. With short data it overfits.',
    'The series must be steady (or differenced) first. Two drifting series can look linked by accident.',
    'It shows that series move together, not that one causes the other.',
    'The order you list the series in can change the impulse responses.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.api import VAR

rng = np.random.default_rng(42)
n = 200
e = rng.normal(0, 1, (n, 2))
y = np.zeros((n, 2))
for t in range(1, n):                       # sales and ad spend push each other
    y[t, 0] = 0.5 * y[t - 1, 0] + 0.3 * y[t - 1, 1] + e[t, 0]
    y[t, 1] = 0.2 * y[t - 1, 0] + 0.4 * y[t - 1, 1] + e[t, 1]

fit = VAR(y).fit(maxlags=4, ic="aic")
print("lags chosen:", fit.k_ar)
print("next 3 steps:")
print(np.round(fit.forecast(y[-fit.k_ar:], steps=3), 2))
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Federal Reserve Board', year: 2020,
      question: 'Why do interest-rate surprises seem to have weaker effects on the economy in samples after the 1980s?',
      whatTheyDid: 'Board staff used standard structural VAR models and Romer and Romer monetary policy shocks. They showed that adding the Fed\'s own forward-looking forecast information to the model restores the standard impulse responses.',
      sourceTitle: 'Forward-Looking Monetary Policy and the Transmission of Conventional Monetary Policy Shocks (Federal Reserve FEDS)',
      sourceUrl: 'https://www.federalreserve.gov/econres/feds/forward-looking-monetary-policy-and-the-transmission-of-conventional-monetary-policy-shocks.htm',
    },
    {
      kind: 'typical',
      question: 'How do the main parts of the US economy move together, and what will they do next?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.api.VAR' },
  ],
  sandbox: {
    prep: ['Line up all series on the same periods.', 'Fill gaps so no period is missing.', 'Difference any series that drifts, until it looks steady.'],
    kind: 'var', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(), trendSlider(), seasonSlider(5), noiseSlider(),
      { key: 'cross', label: 'How strongly the series push each other', min: 0, max: 1, step: 0.05, default: 0.6,
        meaning: 'How strongly each series pushes the others from one period to the next.', fromData: 'Correlate one series column with the other series shifted down one row.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, VAR' },
    // Illustrative: the plain miss is exact. VAR's cut is a made-up weight that grows with the strength of the links between series and with more history.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.8 * q.cross * history(q.n, 48)),
  },
};
export default detail;
