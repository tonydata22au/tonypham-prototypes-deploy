import type { MethodDetail } from '../../types';
import { grangerRun } from '../sim';

const detail: MethodDetail = {
  id: 'granger-causality',
  analogy: 'Think of two friends in a car queue. If you can guess when the second friend will brake any better by watching the first friend\'s brake lights a moment earlier, the first friend "leads". It does not prove the first one causes the braking. It only shows that the first one\'s past helps you predict.',
  formula: {
    latex: '\\sym{y}{y_t} = a + \\sum_{i=1}^{\\sym{L}{L}} b_i\\, y_{t-i} + \\sum_{i=1}^{L} \\sym{c}{c_i}\\, \\sym{x}{x_{t-i}} + e_t,\\qquad F = \\frac{(\\sym{R}{\\mathrm{RSS}_r} - \\mathrm{RSS}_f)/L}{\\mathrm{RSS}_f/(n-2L-1)}',
    symbols: {
      y: 'The series you want to predict',
      x: 'The other series, shifted back in time',
      c: 'The weights on the other series\' past. If they are all zero, it adds nothing',
      L: 'How many past periods you look back',
      R: 'The squared misses of the model without the other series. RSS_f is the same for the model with it',
    },
  },
  howToUse: {
    inputs: ['Two series measured at the same regular times', 'Both steady (no wandering trend); difference them first if they wander', 'Enough history: at least 10 times the number of lags'],
    steps: [
      'Make both series steady, for example by taking period-to-period changes.',
      'Pick how many past periods to look back, using a rule such as the lowest AIC.',
      'Run the test both ways (x to y, then y to x) and read both p-values.',
      'Say "x helps predict y" only when the p-value is small, and never say "x causes y" from this alone.',
    ],
  },
  keyMetrics: [
    { name: 'F statistic', range: '0 or more', meaning: 'How much the past of x cuts the misses. Bigger means more help.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How surprising this much help would be if x added nothing. Below 0.05 is the usual line.' },
    { name: 'Number of lags', range: '1 up to a few', meaning: 'How far back the test looks. Too few misses slow effects; too many weakens the test.' },
  ],
  benefits: [
    'Answers "does the past of A help forecast B?" with one clear test and one p-value.',
    'Shows the direction of the lead: you can test A to B and B to A.',
    'Cheap to run, and the result tells you whether to add A as an input to a forecast.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the p-value is below 0.05', metric: 'p', op: 'lt', value: 0.05, means: 'the past of x helps predict y beyond y\'s own past: x leads y (this is prediction, not proof of cause)' },
      { when: 'the p-value is 0.05 or higher', metric: 'p', op: 'gte', value: 0.05, means: 'no clear extra help from the past of x: this test cannot say x leads y' },
    ],
    answerTheQuestion: 'It tells you whether one series leads another, in the sense that its past improves the forecast of the other.',
    nextAction: 'If x leads y, add the past of x to your forecast model for y. If you need a real cause, run an experiment or a causal method (see the causal-effect question).',
  },
  fitsWhen: [
    'You want to know whether the past of series A helps forecast series B.',
    'You need the direction of the lead, by testing A to B and B to A.',
    'You need a cheap test to decide whether to add A as a forecast input.',
  ],
  assumptions: [
    { text: 'Keep at least 10 rows for every lag, and at least 40 rows in all.' },
    { text: 'The numbers are real measurements, such as sales or temperature, so an average means something.', check: 'interval-scale' },
    { text: 'No periods are missing from the history.', check: 'few-missing' },
    { text: 'Both series are steady; difference them first if they wander.' },
    { text: 'No third series moves both, since a lead is not a cause.' },
  ],
  alternatives: [
    { id: 'var-model', pickWhen: 'When you want to forecast both series together, not only test the lead.' },
    { id: 'johansen-cointegration', pickWhen: 'When both series wander and may be tied in the long run.' },
  ],
  watchOutFor: [
    'It shows "leads", not "causes". A third series that moves both can fake the lead.',
    'Both series must be steady. Two wandering series often show a false lead.',
    'The answer changes with the number of lags, so check a few.',
    'It only sees straight-line links, so it can miss a curved one.',
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.tsa.stattools import grangercausalitytests

rng = np.random.default_rng(42)
n = 200
x = np.zeros(n)
y = np.zeros(n)
for t in range(1, n):
    x[t] = 0.6 * x[t - 1] + rng.normal()
    y[t] = 0.4 * y[t - 1] + 0.5 * x[t - 1] + rng.normal()   # y follows yesterday's x

# the test asks: does the SECOND column help predict the FIRST?
res = grangercausalitytests(np.column_stack([y, x]), maxlag=2)
f_stat, p_value, _, _ = res[2][0]["ssr_ftest"]
print(f"x to y: F = {f_stat:.1f}, p = {p_value:.4f}")

res = grangercausalitytests(np.column_stack([x, y]), maxlag=2)
f_stat, p_value, _, _ = res[2][0]["ssr_ftest"]
print(f"y to x: F = {f_stat:.1f}, p = {p_value:.4f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Mehrabadi, Dutt and Rahmani (academic study)', year: 2020,
      question: 'Do searches for restaurants and bars today help predict new COVID-19 cases in the US a couple of weeks later?',
      whatTheyDid: 'The authors compared Google Trends search interest for restaurants and bars with daily new COVID-19 cases in the ten US states with the highest and lowest case counts, using Granger causality tests and Pearson correlation. They report that search history helped predict new cases in states with high case counts.',
      sourceTitle: 'The Causality Inference of Public Interest in Restaurants and Bars on COVID-19 Daily Cases in the US (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2007.13255',
    },
    {
      kind: 'typical',
      question: 'Do last week\'s ad impressions help predict this week\'s sign-ups?',
      whatTheyDid: 'An analyst differences both weekly series, runs the Granger test with a few lags in both directions. The analyst adds past impressions as an input to the sign-up forecast only when the test shows a clear lead.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.tsa.stattools.grangercausalitytests' },
  ],
  sandbox: {
    prep: ['Line up both series on the same periods and fill gaps.', 'Difference any series that wanders, until it looks steady.', 'Try a few lag counts, such as 1 to 6.'],
    kind: 'granger-causality', mode: 'real', headline: 'p',
    params: [
      { key: 'n', label: 'Number of periods', min: 40, max: 300, step: 10, default: 120,
        meaning: 'How many periods of both series you have.', fromData: 'Count the rows where both series columns are filled.' },
      { key: 'link', label: 'How strongly yesterday\'s x moves y', min: 0, max: 1, step: 0.1, default: 0.5,
        meaning: 'How much the previous period of x shifts y today.', fromData: 'Correlate your y column with your x column shifted down one row.' },
      { key: 'lag', label: 'Periods looked back', min: 1, max: 6, step: 1, default: 2,
        meaning: 'How many past periods the test looks back.', fromData: 'Count the rows between a change in x and its effect on y.' },
      { key: 'memory', label: 'How much y repeats its own past', min: 0, max: 0.9, step: 0.1, default: 0.4,
        meaning: 'How strongly y follows its own previous value.', fromData: 'Correlate your y column with itself shifted down one row.' },
      { key: 'noise', label: 'How much y bounces at random', min: 0.5, max: 3, step: 0.5, default: 1,
        meaning: 'How much y wobbles that neither its past nor x explains.', fromData: 'Use the typical gap between each y value and a smooth line through the y column.' },
    ],
    labels: { p: 'p-value of the Granger test', f: 'F statistic', link: 'True link strength' },
    compute: grangerRun,
  },
};
export default detail;
