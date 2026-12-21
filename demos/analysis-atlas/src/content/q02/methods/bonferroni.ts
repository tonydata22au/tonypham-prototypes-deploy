import { bonferroni } from '../../../lib/stats/multiple';
import type { MethodDetail } from '../../types';
import { barsChart, manyTests, tex } from '../sim';

const detail: MethodDetail = {
  id: 'bonferroni',
  analogy: 'Buy one lottery ticket and a win is a surprise. Buy 40 tickets and a win is not much of a surprise at all. Run 40 tests and one of them will look "significant" by luck alone. The Bonferroni correction makes each test pay for the other 39: it multiplies every p-value by the number of tests, so only a result that is strong enough to survive the crowd gets through.',
  formula: {
    latex: '\\sym{adj}{p_{\\text{adj}}} = \\min\\left(1,\\ \\sym{m}{m} \\times \\sym{p}{p}\\right)',
    symbols: {
      adj: 'The adjusted p-value. Compare it with 0.05 as usual',
      m: 'How many tests you ran in total',
      p: 'The p-value of one test, before any correction',
    },
    substituted: (o) => `p_{\\text{adj}} = \\min(1,\\ ${tex(o.values.tests, 0)} \\times ${tex(o.values.bestP, 4)}) = ${tex(o.values.bestAdj, 4)}`,
  },
  howToUse: {
    inputs: ['A p-value from each of your tests', 'The total number of tests you ran, including the ones that looked dull', 'How many false alarms you can tolerate (usually 5% for the whole family of tests)'],
    steps: [
      'Count every test you ran on the same question or data, not only the ones you plan to report.',
      'Multiply each p-value by that count. Cap the result at 1.',
      'Keep only the results whose adjusted p-value is below 0.05. These hold up across the whole family.',
    ],
  },
  keyMetrics: [
    { name: 'Adjusted p-value', range: '0 to 1', meaning: 'The p-value after paying for the other tests. Below 0.05 means the result survives the correction.' },
    { name: 'Per-test bar (α ÷ m)', range: '0 to 0.05', meaning: 'The same rule in another form: a result must beat 0.05 divided by the number of tests.' },
    { name: 'Number of tests m', range: 'whole numbers from 2', meaning: 'The more tests you run, the harder every one of them gets.' },
  ],
  benefits: [
    'Very easy to apply and explain: one multiplication.',
    'Keeps the chance of even one false alarm across all tests at about 5% or less.',
    'Works with any tests, however they were run, and does not need the tests to be independent.',
  ],
  interpretingResults: {
    rules: [
      { when: 'at least one result passes the correction', metric: 'rejected', op: 'gte', value: 1, means: 'at least one result passes even this strict bar, so it is unlikely to be luck alone' },
      { when: 'no result passes the correction', metric: 'rejected', op: 'lt', value: 1, means: 'nothing passes once the number of tests is counted: the best-looking result could easily be luck' },
    ],
    answerTheQuestion: 'Yes, the results that pass clear the corrected test at your chosen false-alarm level, even after counting every test you ran. A false alarm among them is unlikely, not impossible.',
    nextAction: 'Report the results that pass, and say how many tests you ran. If many real effects seem to be missed, try Benjamini-Hochberg, which allows a small share of false alarms in return for more discoveries.',
  },
  watchOutFor: [
    'It is strict. With hundreds of tests it can miss real effects, because each test now needs a tiny p-value.',
    'You must count every test, including the ones you looked at and dropped. Counting only the winners defeats the purpose.',
    'It controls the chance of any false alarm, not the share of false alarms among your findings. That is a different goal.',
    'Pre-plan the list of tests. Adding more tests after seeing the data changes what the correction means.',
  ],
  fitsWhen: [
    "You ran several tests and want to avoid false alarms.",
    "You need a fix that is one multiplication and works for any tests.",
    "You want the chance of even one false alarm kept at about 5%.",
  ],
  assumptions: [
    { text: "You count every test you ran, including the ones you looked at and dropped." },
    { text: "You planned the list of tests before seeing the data." },
    { text: "You accept being strict. With hundreds of tests it can miss real effects." },
  ],
  alternatives: [
    { id: "benjamini-hochberg", pickWhen: "When you run many tests and can accept a few false leads to find more real effects." },
    { id: "tukey-hsd", pickWhen: "When you compare group averages in pairs after an overall test." },
  ],
  cues: { tool: "Excel or Sheets: =MIN(1, A2*COUNT($A$2:$A$21)) turns each p-value into its Bonferroni-adjusted version." },
  python: {
    snippet: `import numpy as np
from statsmodels.stats.multitest import multipletests

rng = np.random.default_rng(42)
# 5 tests with a real effect (tiny p-values) and 35 with none (any p-value)
p = np.concatenate([rng.uniform(0, 0.01, 5), rng.uniform(0, 1, 35)])
reject, p_adj, _, _ = multipletests(p, alpha=0.05, method="bonferroni")
print("pass on their own:", int((p < 0.05).sum()))
print("pass after Bonferroni:", int(reject.sum()))
print("smallest adjusted p:", round(float(p_adj.min()), 4))
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A marketing team tested 40 email subject lines against the same open-rate goal. Which of them really beat the usual one?',
      whatTheyDid: 'They multiplied each test\'s p-value by 40 and kept only the subject lines whose adjusted p-value stayed below 0.05, so one lucky line could not be reported as a win.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.multitest.multipletests (method="bonferroni")' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.multicomp' },
    { fullName: 'spotify/confidence', role: 'implements', module: 'spotify_confidence.ZTest (correction_method="bonferroni")' },
  ],
  sandbox: {
    prep: ["List every test you ran, including the ones you dropped.", "Put one p-value per test in a single column.", "Choose the overall false-alarm level, such as 5%, before you adjust."],
    kind: 'bonferroni', mode: 'real', headline: 'rejected',
    params: [
      { key: 'tests', label: 'Number of tests', min: 5, max: 100, step: 5, default: 40, meaning: "How many tests you ran.", fromData: "Count the p-values in your results list, including the dull ones." },
      { key: 'trueCount', label: 'How many have a real effect', min: 0, max: 20, step: 1, default: 5, meaning: "How many of the tests have a real effect.", fromData: "You cannot see this in your file. Guess from past findings." },
      { key: 'shift', label: 'How strong a real effect is', min: 0, max: 5, step: 0.5, default: 3, meaning: "How strong a real effect is.", fromData: "Estimate from past results: how far apart the groups were in tests that worked." },
      { key: 'alpha', label: 'False-alarm level', min: 0.01, max: 0.1, step: 0.01, default: 0.05, meaning: "The chance of a false alarm you accept across all tests.", fromData: 'Count the tests you run; pick one overall false-alarm level for all of them, usually 5 percent.' },
    ],
    labels: { rejected: 'Results that pass the correction', raw: 'Pass on their own', falseRaw: 'False alarms without correction', falseCorrected: 'False alarms after correction', tests: 'Tests', bestP: 'Smallest p', bestAdj: 'Smallest adjusted p' },
    compute: (p, rng) => {
      const { real, pv } = manyTests(rng, p), r = bonferroni(pv, p.alpha), best = Math.min(...pv);
      const raw = pv.filter((v) => v < p.alpha).length;
      return {
        values: {
          rejected: r.rejected, raw, tests: pv.length, bestP: best, bestAdj: Math.min(1, best * pv.length),
          falseRaw: pv.filter((v, i) => i >= real && v < p.alpha).length, falseCorrected: r.reject.filter((x, i) => x && i >= real).length,
        },
        chart: barsChart([['Pass on their own', raw], ['Pass after Bonferroni', r.rejected]]),
      };
    },
  },
};
export default detail;
