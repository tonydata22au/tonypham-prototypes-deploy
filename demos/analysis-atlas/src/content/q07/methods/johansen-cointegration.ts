import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'johansen-cointegration',
  analogy: 'A man walks his dog on a long leash. Both wander across the park, but they never get far apart, because the leash pulls them together. The Johansen test checks whether such a leash exists between your series, and how many leashes there are.',
  formula: {
    latex: '\\Delta \\sym{y}{\\mathbf{y}_t} = \\sym{P}{\\Pi}\\, \\mathbf{y}_{t-1} + \\sum_{i=1}^{p-1} \\sym{G}{\\Gamma_i}\\, \\Delta \\mathbf{y}_{t-i} + \\boldsymbol{\\varepsilon}_t,\\qquad \\text{ties} = \\operatorname{rank}(\\Pi)',
    symbols: {
      y: 'The values of all the series at time t. Δ is the change since the last period',
      P: 'The long-run link between the series. The number of independent rows in it is the number of ties',
      G: 'The short-run reactions to the last periods\' changes',
    },
  },
  howToUse: {
    inputs: ['Two or more series that each wander', 'A long history, often 100 or more periods', 'A guess at the number of lags'],
    steps: [
      'Confirm that each series wanders on its own (a stationarity test on each).',
      'Pick the number of lags, for example by the AIC of a VAR model.',
      'Run the Johansen trace test. It compares 0 ties, then at most 1, then at most 2, and so on, with a critical value each time.',
      'The first row where the statistic falls below its critical value gives the number of ties.',
    ],
  },
  keyMetrics: [
    { name: 'Trace statistic', range: '0 or more', meaning: 'Evidence for at least that many ties. Bigger means stronger.' },
    { name: 'Critical value (95%)', range: 'a fixed number per row', meaning: 'The line the statistic must beat to claim the ties exist.' },
    { name: 'Number of ties (rank)', range: '0 up to the number of series minus 1', meaning: 'How many long-run links hold the series together.' },
  ],
  benefits: [
    'Finds out whether wandering series are bound together before you build a joint model.',
    'Counts the ties among three or more series, which simpler tests cannot do.',
    'Gives the long-run relationship that feeds a VECM forecast.',
  ],
  interpretingResults: {
    rules: liftRules(
      'using the long-run tie cuts the forecast miss clearly: the series are really bound together',
      'using the tie makes the miss worse: the link it found is not real or has broken',
      'using the tie adds little: the series are not tied strongly enough to help',
      'lift'),
    answerTheQuestion: 'Yes, you can tell whether wandering series stay tied together over the long run, and how many such ties exist.',
    nextAction: 'If there is at least one tie, fit a VECM to forecast the series together. If there is none, model the changes of each series instead.',
  },
  fitsWhen: [
    'You need to know whether wandering series are bound together before building a joint model.',
    'You have three or more series and need to count the ties.',
    'You need the long-run link that feeds a VECM forecast.',
  ],
  assumptions: [
    { text: 'Use about 100 periods or more.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'Every series wanders, which you tested first.' },
    { text: 'You chose how to treat the level and trend, since the choice changes the answer.' },
  ],
  alternatives: [
    { id: 'granger-causality', pickWhen: 'When you only need to know whether one series helps predict another.' },
    { id: 'var-model', pickWhen: 'When the series do not wander and you want a joint forecast.' },
  ],
  watchOutFor: [
    'It is sensitive to the number of lags and to short samples.',
    'A break in the data, such as a new rule, can hide a tie or fake one.',
    'You must choose how to treat the level and the trend; the choice changes the answer.',
    'It assumes every series wanders. Test that first.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.vector_ar.vecm import coint_johansen

rng = np.random.default_rng(42)
n = 300
trend = np.cumsum(rng.normal(0, 1, n))            # one shared wandering path
y = np.column_stack([trend + rng.normal(0, 0.5, n), 2 * trend + rng.normal(0, 0.5, n)])

res = coint_johansen(y, det_order=0, k_ar_diff=1)
print("trace statistics:    ", np.round(res.lr1, 1))
print("95% critical values: ", np.round(res.cvt[:, 1], 1))
print("ties found:", int((res.lr1 > res.cvt[:, 1]).sum()))
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Fanelli, Fontana and Rotondi (academic study)', year: 2023,
      question: 'Do Brent, WTI and the new Shanghai crude oil futures move together in the long run, so a gap between them can be traded?',
      whatTheyDid: 'The authors used the Johansen procedure on the three futures price series, which are integrated of order one, and found they share a common stochastic trend. They then modelled the cointegration spread and tested statistical arbitrage strategies.',
      outcome: 'The paper reports that strategies involving the Shanghai futures were profitable even under conservative transaction costs.',
      sourceTitle: 'A hidden Markov model for statistical arbitrage in international crude oil futures markets (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2309.00875',
    },
    {
      kind: 'typical',
      question: 'Do the prices of two related commodities stay linked over the long run?',
      whatTheyDid: 'A trading analyst runs the Johansen trace test on the daily prices of two related commodities over five years. A tie is found, so they model the gap between the prices and trade when it gets unusually wide.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.vector_ar.vecm.coint_johansen' },
  ],
  sandbox: {
    prep: ['Line up all series on the same periods and fill gaps.', 'Test that each series wanders before the Johansen test.', 'Pick the number of lags and compare a few.'],
    kind: 'johansen-cointegration', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(36, 120, 96), trendSlider(), seasonSlider(5), noiseSlider(),
      { key: 'tie', label: 'How strongly the series are tied together', min: 0, max: 1, step: 0.05, default: 0.6,
        meaning: 'How tightly the series are bound together over the long run.', fromData: 'Plot the gap between your two columns; the faster it returns to its average, the higher the setting.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, with the long-run tie' },
    // Illustrative: the plain miss is exact. The cut is a made-up weight that grows with the tie and needs a long history.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.85 * q.tie * history(q.n, 60)),
  },
};
export default detail;
