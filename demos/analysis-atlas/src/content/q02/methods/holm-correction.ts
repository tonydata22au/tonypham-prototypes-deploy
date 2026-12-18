import { benjaminiHochberg, bonferroni } from '../../../lib/stats/multiple';
import { holmAdjust } from '../../../lib/stats/rb2';
import type { MethodDetail } from '../../types';
import { barsChart, manyTests, tex } from '../sim';

const detail: MethodDetail = {
  id: 'holm-correction',
  analogy: 'A bouncer checks 40 guests against a list of names. The strict version asks the same hard question of every guest. The Holm version starts with the guest who looks most like a match. If that guest passes, the bouncer relaxes a little for the next one, and so on. It stops the moment one guest fails. Same safety, but more real matches get in.',
  formula: {
    latex: '\\sym{adj}{p^{\\text{Holm}}_{(i)}} = \\min\\left(1,\\ \\max_{j \\le i}\\ \\left(\\sym{m}{m} - j + 1\\right)\\,\\sym{pj}{p_{(j)}}\\right)',
    symbols: {
      adj: 'The Holm-adjusted p-value of the test ranked i, counting from the smallest p-value. Compare it with 0.05 as usual',
      m: 'How many tests you ran in total',
      pj: 'The p-value of the test ranked j when you sort all p-values from smallest to largest',
    },
    substituted: (o) => `p^{\\text{Holm}}_{(1)} = \\min(1,\\ ${tex(o.values.tests, 0)} \\times ${tex(o.values.bestP, 4)}) = ${tex(o.values.bestAdj, 4)}`,
  },
  howToUse: {
    inputs: ['A p-value from each of your tests', 'The total number of tests you ran, including the ones that looked dull', 'How many false alarms you can tolerate (for example 5% for the whole family of tests)'],
    steps: [
      'Sort the p-values from smallest to largest.',
      'Multiply the smallest by the number of tests, the next by one fewer, the next by two fewer, and so on. Cap each result at 1.',
      'Keep each adjusted value at least as large as the one before it, so the order never flips.',
      'Keep the results whose adjusted p-value is below your chosen level (often 0.05). These hold up across the whole family.',
    ],
  },
  keyMetrics: [
    { name: 'Adjusted p-value', range: '0 to 1', meaning: 'The p-value after paying for the other tests. Below your chosen level (often 0.05) means the result survives the correction.' },
    { name: 'Results that pass', range: '0 up to the number of tests', meaning: 'How many results survive. Holm never passes fewer than Bonferroni and often passes more.' },
    { name: 'Number of tests m', range: 'whole numbers from 2', meaning: 'The more tests you run, the harder every one of them gets.' },
  ],
  benefits: [
    'Keeps the chance of even one false alarm across all tests at about 5% or less, just like Bonferroni.',
    'Never finds fewer real effects than Bonferroni, and often finds more.',
    'Works with any tests, however they were run, and does not need the tests to be independent.',
    'Costs nothing extra to use: it is one sort and one multiplication per test.',
  ],
  interpretingResults: {
    rules: [
      { when: 'at least one result passes the correction', metric: 'rejected', op: 'gte', value: 1, means: 'at least one result passes even this strict bar, so it is unlikely to be luck alone' },
      { when: 'no result passes the correction', metric: 'rejected', op: 'lt', value: 1, means: 'nothing passes once the number of tests is counted: the best-looking result could easily be luck' },
    ],
    answerTheQuestion: 'Yes, the results that pass clear the corrected test at your chosen false-alarm level, even after counting every test you ran. A false alarm among them is unlikely, not impossible.',
    nextAction: 'Report the results that pass and say how many tests you ran. If you can accept a few false leads in return for more discoveries, try Benjamini-Hochberg instead.',
  },
  watchOutFor: [
    'It is still strict. With hundreds of tests it can miss real effects, because even the second-smallest p-value must beat a tight bar.',
    'You must count every test, including the ones you looked at and dropped. Counting only the winners defeats the purpose.',
    'It controls the chance of any false alarm, not the share of false alarms among your findings. That is a different goal.',
    'Pre-plan the list of tests. Adding more tests after seeing the data changes what the correction means.',
  ],
  fitsWhen: [
    'You ran several tests and want to avoid false alarms.',
    'You want the strictness of Bonferroni but with a chance of finding more real effects.',
    'You want the chance of even one false alarm kept at about 5%.',
  ],
  assumptions: [
    { text: 'You count every test you ran, including the ones you looked at and dropped.' },
    { text: 'You planned the list of tests before seeing the data.' },
    { text: 'You accept being strict. With hundreds of tests it can still miss real effects.' },
  ],
  alternatives: [
    { id: 'bonferroni', pickWhen: 'When you want the simplest rule, one multiplication, and a gap of one or two extra findings does not matter.' },
    { id: 'benjamini-hochberg', pickWhen: 'When you run many tests and can accept a few false leads to find more real effects.' },
  ],
  cues: { tool: 'Python: statsmodels.stats.multitest.multipletests(p, method="holm"). In Excel, sort the p-values and multiply the k-th smallest by (tests - k + 1).' },
  python: {
    snippet: `import numpy as np
from scipy.stats import norm
from statsmodels.stats.multitest import multipletests

rng = np.random.default_rng(42)
z = rng.normal(size=40)
z[:5] += 3                                # 5 of the 40 tests have a real effect
p = 2 * norm.sf(np.abs(z))                # two-sided p-value for each test

counts = {"on their own": int((p < 0.05).sum())}
for name, method in [("Bonferroni", "bonferroni"), ("Holm", "holm"), ("Benjamini-Hochberg", "fdr_bh")]:
    reject, p_adj, _, _ = multipletests(p, alpha=0.05, method=method)
    counts[name] = int(reject.sum())
print(counts)
`,
    packages: ['numpy', 'scipy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'A growth team ran an A/B test with 4 variants and 5 metrics each. Which of the 20 comparisons are real wins?',
      whatTheyDid: 'They sorted the 20 p-values and applied Holm. The smallest was multiplied by 20, the next by 19, and so on. Every comparison that passed was safe to report, and Holm never passes fewer than Bonferroni.',
    },
    {
      kind: 'typical',
      question: 'An analyst compared 12 customer segments against the average on churn. Which segments truly differ?',
      whatTheyDid: 'Holm kept the chance of even one false segment at 5%. Only segments that passed went into the report, and each was worth a second look with fresh data.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.multitest.multipletests (method="holm")' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.multicomp (method="holm")' },
  ],
  sandbox: {
    prep: ['List every test you ran, including the ones you dropped.', 'Put one p-value per test in a single column.', 'Choose the overall false-alarm level, such as 5%, before you adjust.'],
    kind: 'holm-correction', mode: 'real', headline: 'rejected',
    params: [
      { key: 'tests', label: 'Number of tests', min: 5, max: 100, step: 5, default: 40, meaning: 'How many tests you ran.', fromData: 'The number of p-values in your results list, including the dull ones.' },
      { key: 'trueCount', label: 'How many have a real effect', min: 0, max: 20, step: 1, default: 5, meaning: 'How many of the tests have a real effect.', fromData: 'The number of p-values below 0.05 in your results list. This is an upper bound, since some are false alarms. Some of them may be real findings.' },
      { key: 'shift', label: 'How strong a real effect is', min: 0, max: 5, step: 0.5, default: 3, meaning: 'How far a real effect sits from no effect, counted in standard errors. Bigger means easier to spot.', fromData: 'The smallest few p-values in your results list: very small values point to strong effects.' },
      { key: 'alpha', label: 'False-alarm level', min: 0.01, max: 0.1, step: 0.01, default: 0.05, meaning: 'The chance of a false alarm you accept across all tests.', fromData: 'The number of p-values in your results list: the more tests you ran, the harder each one is to pass at any level you pick.' },
    ],
    labels: { rejected: 'Results that pass Holm', raw: 'Pass on their own', bonf: 'Pass Bonferroni', bh: 'Pass Benjamini-Hochberg', falseRaw: 'False alarms without correction', falseHolm: 'False alarms after Holm', tests: 'Tests', bestP: 'Smallest p', bestAdj: 'Smallest adjusted p' },
    compute: (p, rng) => {
      const { real, pv } = manyTests(rng, p), adj = holmAdjust(pv), pass = adj.map((v) => v <= p.alpha), best = Math.min(...pv);
      const rejected = pass.filter(Boolean).length, raw = pv.filter((v) => v < p.alpha).length;
      const bonf = bonferroni(pv, p.alpha).rejected, bh = benjaminiHochberg(pv, p.alpha).rejected;
      return {
        values: {
          rejected, raw, bonf, bh, tests: pv.length, bestP: best, bestAdj: Math.min(...adj),
          falseRaw: pv.filter((v, i) => i >= real && v < p.alpha).length, falseHolm: pass.filter((x, i) => x && i >= real).length,
        },
        chart: barsChart([['Pass on their own', raw], ['Pass Bonferroni', bonf], ['Pass Holm', rejected], ['Pass Benjamini-Hochberg', bh]]),
      };
    },
  },
};
export default detail;
