import type { MethodDetail } from '../../types';
import { history, illustrate, liftRules, monthsSlider, noiseSlider, seasonSlider, trendSlider } from '../sim';

const detail: MethodDetail = {
  id: 'hierarchical-reconciliation',
  analogy: 'Three friends add up a restaurant bill, but their numbers do not match the total on the receipt. You do not throw the receipt away or trust only one friend. You adjust every number a little, trusting the steadiest numbers most, until the parts add up to the total. Reconciliation does this for forecasts at store, region and total level.',
  formula: {
    latex: '\\tilde{\\mathbf{y}} = \\sym{S}{S}\\,\\big(S^{\\top} \\sym{W}{W}^{-1} S\\big)^{-1} S^{\\top} W^{-1}\\, \\sym{h}{\\hat{\\mathbf{y}}}',
    symbols: {
      S: 'The summing table: it says which stores add up to which region and to the total',
      W: 'How noisy each base forecast usually is, with the links between them. Noisy forecasts get less weight',
      h: 'The base forecasts, made separately for every level (they do not add up yet)',
    },
  },
  howToUse: {
    inputs: ['Forecasts for every level of the hierarchy (stores, regions, total)', 'A table that says how the levels add up', 'Past forecast errors, to estimate how noisy each level is'],
    steps: [
      'Forecast every series at every level with your usual method.',
      'Write the summing table that links the levels.',
      'Reconcile with MinT, which uses the past errors to weight the forecasts.',
      'Check that the stores now add up to the total, and compare accuracy with the base forecasts.',
    ],
  },
  keyMetrics: [
    { name: 'Gap between parts and total', range: '0 or more', meaning: 'How far the sum of the parts is from the total. After reconciliation it is 0.' },
    { name: 'Forecast miss by level', range: '0 or more', meaning: 'The typical error at store, region and total level. Check each level, not only the total.' },
    { name: 'Gain over base forecasts', range: 'a percentage', meaning: 'How much the reconciled forecasts cut the miss compared with the originals.' },
  ],
  benefits: [
    'Finance, supply and sales get one set of numbers that agree.',
    'Often more accurate than the base forecasts, because each level helps the others.',
    'Works with any forecasting method for the base forecasts.',
  ],
  interpretingResults: {
    rules: liftRules(
      'reconciling cuts the forecast miss clearly: the levels shared useful information',
      'reconciling makes the miss worse: the error estimates are poor or the hierarchy is wrong',
      'reconciling changes accuracy little, but the numbers now add up',
      'lift'),
    answerTheQuestion: 'Yes, you can make forecasts at every level add up, and usually make them more accurate as well.',
    nextAction: 'Reconcile your next forecast run, compare accuracy at each level with the base, and send one agreed set of numbers to every team.',
  },
  fitsWhen: [
    'Finance, supply and sales need one set of numbers that agree.',
    'You want more accurate forecasts, since each level helps the others.',
    'You already forecast each level with any method you like.',
  ],
  assumptions: [
    { text: 'Have at least 36 periods of past forecast errors, to weigh the noise at each level.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'The hierarchy is right; a store filed under the wrong region spreads its error.' },
    { text: 'Reconciliation cannot fix bad base forecasts.' },
  ],
  alternatives: [
    { id: 'deepar', pickWhen: 'When you want one model to forecast all the series with ranges.' },
    { id: 'holt-winters', pickWhen: 'When you forecast each level on its own and the levels need not add up.' },
  ],
  cues: { sql: 'SELECT region, month, SUM(sales) AS sales FROM store_month GROUP BY region, month;' },
  watchOutFor: [
    'Reconciliation cannot fix bad base forecasts; it only shares information between levels.',
    'The error estimates need a long enough history, or the weights are noisy.',
    'The hierarchy must be right. A store filed under the wrong region spreads its error.',
    'Reconciled forecasts can go below zero, so check for negative counts.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
# a hierarchy: total = store A + store B; rows are [total, A, B]
S = np.array([[1.0, 1.0], [1.0, 0.0], [0.0, 1.0]])
truth = S @ np.array([30.0, 20.0])
sd = np.array([1.0, 3.0, 3.0])                     # typical error of each base forecast
base = truth + rng.normal(0, sd)                   # base forecasts: they do not add up

W_inv = np.linalg.inv(np.diag(sd ** 2))            # weight each forecast by how steady it is
G = np.linalg.inv(S.T @ W_inv @ S) @ S.T @ W_inv
reconciled = S @ G @ base

print("base:       ", base.round(1), "gap:", round(float(base[0] - base[1] - base[2]), 2))
print("reconciled: ", reconciled.round(1), "gap:", round(abs(float(reconciled[0] - reconciled[1] - reconciled[2])), 6))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Monash University (Hyndman, Ahmed, Athanasopoulos, Shang)', year: 2011,
      question: 'How can forecasts for each region and travel purpose in Australian tourism be made to add up to the national total?',
      whatTheyDid: 'The authors forecast every series in the tourism hierarchy separately, then used a regression step to reconcile the forecasts so they add up across levels. The data were split by purpose of travel and geographical region, and the method was compared with top-down and bottom-up approaches.',
      sourceTitle: 'Optimal combination forecasts for hierarchical time series (Rob J Hyndman)',
      sourceUrl: 'https://robjhyndman.com/publications/hierarchical/',
    },
    {
      kind: 'typical',
      question: 'How do we make the store, region and company-wide sales forecasts agree?',
      whatTheyDid: 'A planning team forecasts every store and every region separately. Their sums disagree with the company-wide forecast. They reconcile all levels with MinT, so finance, regions and stores plan from the same numbers.',
    },
  ],
  repos: [
    { fullName: 'Nixtla/hierarchicalforecast', role: 'implements', module: 'hierarchicalforecast.methods.MinTrace' },
  ],
  keyPaper: { title: 'Optimal Forecast Reconciliation for Hierarchical and Grouped Time Series Through Trace Minimization', authors: 'Shanika L. Wickramasuriya et al.', year: 2019, url: 'https://robjhyndman.com/papers/mint.pdf' },
  sandbox: {
    prep: ['Build a table that says which store belongs to which region.', 'Fill gaps so no period is missing at any level.', 'Check for negative counts after reconciling.'],
    kind: 'hierarchical-reconciliation', mode: 'illustrative', headline: 'lift',
    params: [
      monthsSlider(36, 120, 60), trendSlider(), seasonSlider(), noiseSlider(),
      { key: 'parts', label: 'How many stores add up to the total', min: 2, max: 50, step: 1, default: 10,
        meaning: 'How many stores or items add up to the total.', fromData: 'Count the distinct store IDs under one parent in your hierarchy table.' },
    ],
    labels: { lift: 'Miss cut vs repeating the last value (%)', naiveMiss: 'Miss, last value carried forward', methodMiss: 'Miss, reconciled forecast' },
    // Illustrative: the plain miss is exact. The cut is a made-up weight that grows with the number of parts that share information.
    compute: (p, rng) => illustrate(p, rng, (q) => (0.15 + 0.5 * history(q.parts, 10)) * history(q.n, 36)),
  },
};
export default detail;
