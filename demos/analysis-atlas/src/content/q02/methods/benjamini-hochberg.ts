import { benjaminiHochberg, bonferroni } from '../../../lib/stats/multiple';
import type { MethodDetail } from '../../types';
import { barsChart, manyTests, tex } from '../sim';

const detail: MethodDetail = {
  id: 'benjamini-hochberg',
  analogy: 'A talent scout shortlists 100 players. She can live with a few weak ones on the list, as long as most are good. Benjamini-Hochberg works the same way. It does not try to avoid every false alarm. It keeps the share of false alarms among your findings low, usually 5%, which lets many more real effects through than a strict rule.',
  formula: {
    latex: '\\sym{adj}{p^{\\text{adj}}_{(i)}} = \\min_{j \\ge i}\\left(\\dfrac{\\sym{m}{m}}{\\sym{j}{j}}\\, p_{(j)}\\right)',
    symbols: {
      adj: 'The adjusted p-value of the i-th smallest result. Keep it if it is below your false-discovery level',
      m: 'How many tests you ran in total',
      j: 'The rank of a p-value: 1 for the smallest, m for the largest',
    },
    substituted: (o) => `m = ${tex(o.values.tests, 0)},\\ \\ \\text{flagged} = ${tex(o.values.rejected, 0)},\\ \\ \\text{expected false share} \\le q`,
  },
  howToUse: {
    inputs: ['A p-value from each of your tests', 'The share of false alarms among your findings that you can accept (often 5% or 10%)', 'All the tests, including the dull ones'],
    steps: [
      'Sort the p-values from smallest to largest and number them 1 to m.',
      'Give each p-value its adjusted value: p × m ÷ rank, then take the smallest value at or after it in the list.',
      'Flag every result whose adjusted p-value is at or below your level. Expect about that share of the flagged results to be false.',
    ],
  },
  keyMetrics: [
    { name: 'False discovery rate (q)', range: '0 to 1; 0.05 is common', meaning: 'The share of your flagged results that you expect to be false alarms.' },
    { name: 'Adjusted p-value', range: '0 to 1', meaning: 'The p-value after the correction. At or below q means the result is flagged.' },
    { name: 'Number flagged', range: 'whole numbers up to m', meaning: 'How many results pass. This is usually higher than with Bonferroni.' },
  ],
  benefits: [
    'Finds many more real effects than strict corrections when you run lots of tests.',
    'Easy to run: sort, rescale, compare.',
    'Suits screening jobs such as thousands of genes, features or products, where a few false leads are cheap to check.',
  ],
  interpretingResults: {
    rules: [
      { when: 'at least one result is flagged', metric: 'rejected', op: 'gte', value: 1, means: 'these results are flagged, and about q of them (5% by default) are expected to be false alarms' },
      { when: 'no result is flagged', metric: 'rejected', op: 'lt', value: 1, means: 'nothing is flagged: no result stands out from what luck alone would give' },
    ],
    answerTheQuestion: 'Yes, the flagged results are worth following up. Most of them are real, and the share of false leads among them is kept near your chosen level.',
    nextAction: 'Follow up the flagged results, starting with the smallest p-values. If one false alarm would be very costly, use Bonferroni instead.',
  },
  watchOutFor: [
    'It promises a rate across the whole list, not that any single flagged result is real.',
    'Tests that depend on each other in odd ways can break the promise. Strongly linked tests need a variant of the method.',
    'You must include every test you ran. Removing the dull ones first makes the correction too generous.',
    'It controls the share of false alarms, so a few are expected. Check the flagged items before acting on them.',
  ],
  fitsWhen: [
    "You screen many items, such as features, products or genes, and a few false leads are cheap to check.",
    "You want to find more real effects than a strict fix would.",
    "You want a method that is easy to run: sort, rescale, compare.",
  ],
  assumptions: [
    { text: "You include every test you ran, including the dull ones." },
    { text: "The tests are not strongly linked. Tightly linked tests need a variant of the method." },
    { text: "A few false alarms are expected among your flagged items, so check them before acting." },
  ],
  alternatives: [
    { id: "bonferroni", pickWhen: "When even one false alarm would be costly and you ran few tests." },
    { id: "tukey-hsd", pickWhen: "When you compare group averages in pairs after an overall test." },
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.stats.multitest import multipletests

rng = np.random.default_rng(42)
# 12 tests with a real effect (tiny p-values) and 88 with none (any p-value)
p = np.concatenate([rng.uniform(0, 0.02, 12), rng.uniform(0, 1, 88)])
bonf = multipletests(p, alpha=0.05, method="bonferroni")[0]
bh = multipletests(p, alpha=0.05, method="fdr_bh")[0]
print("pass on their own:", int((p < 0.05).sum()))
print("pass Bonferroni:", int(bonf.sum()), "| pass Benjamini-Hochberg:", int(bh.sum()))
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Discord', year: 2026,
      question: 'How can an experiment with many metrics avoid flagging results by chance alone?',
      whatTheyDid: 'Discord applies a Benjamini-Hochberg correction in its experiments to hold the false discovery rate at or below 5%, however many metrics are in the pool. The team uses this to argue for fewer, higher-quality metrics.',
      sourceTitle: 'Measure Less to Learn More: Using Fewer, Higher-quality Metrics to Capture What Matters (Discord)',
      sourceUrl: 'https://discord.com/blog/measure-less-to-learn-more-using-fewer-higher-quality-metrics-to-capture-what-matters',
    },
    {
      kind: 'typical',
      question: 'A product team checked 200 user-behaviour signals for a link with cancelling. Which signals deserve a closer look?',
      whatTheyDid: 'They ran the test for each signal, sorted the p-values, and used Benjamini-Hochberg at 10%. The flagged signals went to a second round of checks, where a few false leads were acceptable.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.multitest.multipletests (method="fdr_bh")' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.false_discovery_control' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.multicomp (method="fdr_bh")' },
  ],
  sandbox: {
    prep: ["List every test you ran, including the dull ones.", "Put one p-value per test in a single column and sort it smallest first.", "Choose the share of false alarms you accept, such as 5% or 10%."],
    kind: 'benjamini-hochberg', mode: 'real', headline: 'rejected',
    params: [
      { key: 'tests', label: 'Number of tests', min: 5, max: 100, step: 5, default: 40, meaning: "How many tests you ran.", fromData: "Count the p-values in your results list, including the dull ones." },
      { key: 'trueCount', label: 'How many have a real effect', min: 0, max: 20, step: 1, default: 8, meaning: "How many of the tests have a real effect.", fromData: "You cannot see this in your file. Guess from past findings." },
      { key: 'shift', label: 'How strong a real effect is', min: 0, max: 5, step: 0.5, default: 3, meaning: "How strong a real effect is.", fromData: "Estimate from past results: how far apart the groups were in tests that worked." },
      { key: 'q', label: 'Share of false alarms you accept', min: 0.01, max: 0.2, step: 0.01, default: 0.05, meaning: "The share of flagged results you accept being false alarms.", fromData: 'Count the flagged rows in your list; pick the share you accept as false, often 5 or 10 percent.' },
    ],
    labels: { rejected: 'Results flagged', raw: 'Pass on their own', bonf: 'Pass Bonferroni', falseFound: 'False alarms among the flagged', falseShare: 'Share of flagged that are false', tests: 'Tests' },
    compute: (p, rng) => {
      const { real, pv } = manyTests(rng, p), r = benjaminiHochberg(pv, p.q), strict = bonferroni(pv, p.q);
      const falseFound = r.reject.filter((x, i) => x && i >= real).length;
      return {
        values: { rejected: r.rejected, raw: pv.filter((v) => v < p.q).length, bonf: strict.rejected, falseFound, falseShare: r.rejected ? falseFound / r.rejected : 0, tests: pv.length },
        chart: barsChart([['Pass on their own', pv.filter((v) => v < p.q).length], ['Pass Bonferroni', strict.rejected], ['Pass Benjamini-Hochberg', r.rejected]]),
      };
    },
  },
};
export default detail;
