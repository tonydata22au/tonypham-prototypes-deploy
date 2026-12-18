import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'vecm',
  analogy: 'Picture a man walking a dog on a long leash. Both wander across the park, so neither stays put. But the leash keeps them from drifting far apart: when the gap grows, each is tugged back. A VECM models the wandering and the tug of the leash together.',
  formula: {
    latex: '\\Delta \\sym{y}{\\mathbf{y}_t} = \\sym{a}{\\boldsymbol{\\alpha}}\\, \\sym{b}{\\boldsymbol{\\beta}}^{\\top} \\mathbf{y}_{t-1} + \\sym{G}{\\Gamma_1}\\, \\Delta \\mathbf{y}_{t-1} + \\boldsymbol{\\varepsilon}_t',
    symbols: {
      y: 'The values of all the series at time t. Δ means the change since the last period',
      a: 'How fast each series is pulled back when the gap opens (the tug)',
      b: 'The long-run link: the mix of series that stays steady (the leash)',
      G: 'The short-run reactions to the last period\'s changes',
    },
  },
  howToUse: {
    inputs: ['Two or more series that wander (drift) in time order', 'Evidence that they are cointegrated, from a Johansen test', 'Long history, since the long-run link needs many periods to estimate'],
    steps: [
      'Test whether the series wander but stay tied together (a Johansen test) and how many ties there are.',
      'Fit the VECM with that many ties and a small number of lags.',
      'Read the pull-back speeds, forecast all series, and check that forecasts keep the long-run gap steady.',
    ],
  },
  keyMetrics: [
    { name: 'Number of ties (rank)', range: '1 up to the number of series minus 1', meaning: 'How many long-run links hold the series together.' },
    { name: 'Pull-back speed (α)', range: 'usually between -1 and 0', meaning: 'How much of a gap is closed each period. -0.2 closes about a fifth.' },
    { name: 'Forecast miss', range: '0 or more', meaning: 'The typical gap between forecast and actual on held-back periods.' },
  ],
  benefits: [
    'Keeps long-run forecasts of linked series from drifting apart without reason.',
    'Separates the long-run tie from short-run noise, so each can be read.',
    'More accurate than differencing the series (VAR) when they really are tied.',
  ],
  interpretingResults: {
    rules: liftRules(
      'the long-run tie cuts the forecast miss clearly below repeating the last value',
      'the model misses by more than repeating the last value: the tie it found is not real or not stable',
      'the model is about as good as repeating the last value, so the series are not tied strongly',
      'lift'),
    answerTheQuestion: 'Yes, you can forecast wandering series that stay tied together, and say how fast gaps between them close.',
    nextAction: 'Re-run the Johansen test on a later stretch of data to see that the tie holds. If it does not, fall back to a VAR on the differenced series.',
  },
  fitsWhen: [
    'Long-run forecasts of linked series must not drift apart without reason.',
    'You want the long-run tie separated from short-run noise.',
    'The series really are tied, so differencing would throw away information.',
  ],
  assumptions: [
    { text: 'A long-run tie exists, shown by a Johansen test.' },
    { text: 'Use about 100 periods or more to estimate the tie.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'The tie stays stable; a break, such as a new rule, changes it.' },
  ],
  alternatives: [
    { id: 'var-model', pickWhen: 'When the series are steady, or you cannot show they are tied.' },
    { id: 'johansen-cointegration', pickWhen: 'When you first need to test whether a long-run tie exists.' },
  ],
  watchOutFor: [
    'It assumes a long-run tie exists. Two series that only look tied for a while give forecasts that fail when the tie breaks.',
    'The tests for the number of ties are sensitive to the lag choice and to the amount of data.',
    'It needs long history, often 100 or more periods, to estimate the tie reliably.',
    'A structural break (a new rule, a new market) can change the tie and make old estimates misleading.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.vector_ar.vecm import VECM

rng = np.random.default_rng(42)
n = 300
trend = np.cumsum(rng.normal(0, 1, n))          # one shared wandering path
a = trend + rng.normal(0, 0.5, n)               # two series tied to it
b = 2 * trend + rng.normal(0, 0.5, n)
y = np.column_stack([a, b])

fit = VECM(y, k_ar_diff=1, coint_rank=1, deterministic="co").fit()
print("pull-back speeds (alpha):", np.round(fit.alpha.ravel(), 2))
print("next 3 steps:")
print(np.round(fit.predict(steps=3), 1))
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Hauzenberger, Pfarrhofer and Rossini (academic study)', year: 2020,
      question: 'How are European electricity prices in different markets linked in the long run, and does modelling that link improve hourly forecasts for Germany?',
      whatTheyDid: 'The authors built a time-varying parameter VECM with sparse coefficients and applied it to European electricity prices. They used it on daily prices across markets and on a forecast exercise for hourly prices in Germany.',
      outcome: 'The abstract reports that the model highlights the importance of addressing cointegration and nonlinearities, and gave competitive forecast accuracy for hourly German prices.',
      sourceTitle: 'Sparse time-varying parameter VECMs with an application to modeling electricity prices (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2011.04577',
    },
    {
      kind: 'typical',
      question: 'Can a model that respects long-run ties between economic series forecast the US economy?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.vector_ar.vecm.VECM' },
  ],
  sandbox: {
    prep: ['Line up all series on the same periods and fill gaps.', 'Run a Johansen test first to confirm a tie.', 'Check for breaks, such as a new rule, that split the history.'],
    kind: 'vecm', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(36, 120, 96), trendSlider(), seasonSlider(5), noiseSlider(),
      { key: 'tie', label: 'How strongly the series are tied together', min: 0, max: 1, step: 0.05, default: 0.6,
        meaning: 'How tightly the series are bound together over the long run.', fromData: 'Plot the gap between your two columns; the faster it returns to its average, the higher the setting.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, VECM' },
    // Illustrative: the plain miss is exact. VECM's cut is a made-up weight that grows with the strength of the long-run tie and needs a long history.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.85 * q.tie * history(q.n, 60)),
  },
};
export default detail;
