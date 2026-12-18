import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'changepoint-detection',
  analogy: 'Think of a heart monitor. You do not need every beat; you want to know the moment the rhythm changed. Changepoint detection scans a series and marks the points where its level, spread or direction shifted for good.',
  formula: {
    latex: '\\min_{\\tau_1<\\dots<\\tau_{\\sym{m}{m}}}\; \\sum_{k=0}^{m} \\sym{C}{C}\\big(y_{\\tau_k+1:\\tau_{k+1}}\\big) + \\sym{B}{\\beta}\\, m',
    symbols: {
      m: 'The number of changes you allow the method to find',
      C: 'The cost of one stretch between two changes: how badly one steady level fits it',
      B: 'The penalty for each extra change. A higher value finds fewer, bigger changes',
    },
  },
  howToUse: {
    inputs: ['One series in time order', 'A rough idea of the smallest change that matters', 'Enough points on each side of a change, often 20 or more'],
    steps: [
      'Plot the series and note the size of change that would matter to the business.',
      'Run a search such as PELT with a penalty, or a CUSUM chart for a single change.',
      'Raise the penalty until only the changes you can explain remain.',
      'Check each marked date against real events, such as a launch or an outage.',
    ],
  },
  keyMetrics: [
    { name: 'Change dates', range: 'zero or more dates', meaning: 'The times when the series shifted to a new pattern.' },
    { name: 'Penalty', range: 'a positive number you set', meaning: 'Sets how easily the method claims a change. Higher is stricter.' },
    { name: 'Size of the shift', range: 'any number', meaning: 'The new level minus the old level on each side of a change date.' },
  ],
  benefits: [
    'Finds when a pattern changed, even when you did not know to look there.',
    'Cuts a long history into stretches that each behave the same way.',
    'Works for a shift in level, in spread or in direction, depending on the cost you choose.',
  ],
  interpretingResults: {
    rules: liftRules(
      'treating the series as separate stretches cuts the forecast miss clearly: a real shift happened',
      'splitting the series makes the miss worse: the marked changes are noise',
      'splitting the series changes little: the series did not shift in a way that matters',
      'lift'),
    answerTheQuestion: 'Yes, you can tell when a pattern shifted and what the series looked like before and after.',
    nextAction: 'Match each date with a real event. Then forecast or compare using only the stretch after the last change.',
  },
  fitsWhen: [
    'You need to find when a pattern changed, even where you did not know to look.',
    'You want to cut a long history into stretches that behave alike.',
    'The change may be in level, spread or direction.',
  ],
  assumptions: [
    { text: 'Keep at least 20 points on each side of a change, so 40 in all.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'Trend and season are removed first, or they look like many changes.' },
  ],
  alternatives: [
    { id: 'stationarity-tests', pickWhen: 'When you want to know whether the series wanders, not when it jumped.' },
    { id: 'stl-decomposition', pickWhen: 'When a trend or season may look like many changes and you want to remove them first.' },
  ],
  watchOutFor: [
    'The penalty decides how many changes you see. Too low gives false alarms.',
    'It finds changes after the fact. Near the end of a series the last change is unsure.',
    'A season or a trend can look like many changes, so remove them first.',
    'It says when a change happened, not why.',
  ],
  python: {
    snippet: `import numpy as np
import ruptures as rpt

rng = np.random.default_rng(42)
signal = np.concatenate([rng.normal(0, 1, 100), rng.normal(3, 1, 100), rng.normal(1, 1, 100)])

algo = rpt.Pelt(model="rbf").fit(signal.reshape(-1, 1))
breaks = algo.predict(pen=10)
print("segment ends:", breaks)   # the last number is the length of the series; the others are changes
`,
    packages: ['numpy', 'ruptures'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Elastic', year: 2026,
      question: 'How can a monitoring system automatically find the moments when a metric shifts, changes variance or spikes, without tuning each series?',
      whatTheyDid: 'Elastic built the ES|QL CHANGE_POINT command on PELT, a change point search method, with a BIC check to confirm each candidate. It runs separate channels for structural shifts, distribution changes and point anomalies, then merges the events.',
      sourceTitle: 'How Elasticsearch detects multiple change points in time series with 0.99 recall (Elasticsearch Labs)',
      sourceUrl: 'https://www.elastic.co/search-labs/blog/change-point-detection-time-series-esql',
    },
    {
      kind: 'typical',
      question: 'When did our weekly sign-ups settle at a new level?',
      whatTheyDid: 'An analyst runs a changepoint search on two years of weekly sign-ups. It marks one date, which matches a pricing change. They then compare average sign-ups before and after that date.',
    },
  ],
  repos: [
    { fullName: 'deepcharles/ruptures', role: 'implements', module: 'ruptures.Pelt' },
  ],
  sandbox: {
    prep: ['Remove the trend and season first, so they do not look like changes.', 'Sort the rows by date and fill gaps.', 'Decide the smallest change that matters to your business.'],
    kind: 'changepoint-detection', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(36, 120, 96), trendSlider(0), seasonSlider(0), noiseSlider(),
      { key: 'jump', label: 'Size of the sudden shift halfway through', min: 0, max: 30, step: 1, default: 15,
        meaning: 'How big the sudden shift in level is.', fromData: 'Subtract the average of the rows before the break from the average after it.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, using the stretch after the change' },
    // Illustrative: the plain miss is exact. The cut is a made-up weight that grows with the shift size relative to the noise.
    compute: (p, rng) => illustrate(p, rng, (q) => 0.8 * (q.jump / (q.jump + q.noise + 1)) * history(q.n, 48), (t) => (t >= p.n / 2 ? p.jump : 0)),
  },
};
export default detail;
