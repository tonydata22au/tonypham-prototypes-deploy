import { fisherCombined } from '../../../lib/stats/multiple';
import type { MethodDetail } from '../../types';
import { barsChart, pRules, studyPs, tex } from '../sim';

const detail: MethodDetail = {
  id: 'fisher-combined-p',
  analogy: 'Six detectives each look at a different clue in the same case. None can say for sure, but each says "this points the same way." Fisher\'s method asks how likely it is that six clues would all lean this way by luck. If one detective has a very strong clue, that alone can tip the verdict, because a tiny p-value counts for a lot.',
  formula: {
    latex: '\\sym{x}{X^2} = -2 \\sum_{i=1}^{\\sym{k}{k}} \\ln \\sym{p}{p_i}',
    symbols: {
      x: 'The combined score. Compare it with a chi-square curve with 2k degrees of freedom',
      k: 'How many independent tests you are combining',
      p: 'The p-value of test number i',
    },
    substituted: (o) => `X^2 = ${tex(o.values.stat)},\\ \\ k = ${tex(o.values.k, 0)},\\ \\ \\text{combined } p = ${tex(o.values.p, 4)}`,
  },
  howToUse: {
    inputs: ['A p-value from each independent test of the same question', 'At least two tests that used different data (not the same people counted twice)', 'All the tests, not only the promising ones'],
    steps: [
      'Take the natural logarithm of each p-value and add them up.',
      'Multiply the total by −2. The result is the combined score.',
      'Read the combined p-value from a chi-square curve with twice as many degrees of freedom as you have tests.',
    ],
  },
  keyMetrics: [
    { name: 'Combined p-value', range: '0 to 1', meaning: 'How often luck alone would give a set of results this strong. Below 0.05 is the usual bar.' },
    { name: 'Combined score X²', range: '0 upwards', meaning: 'Large when many p-values are small, or one is very small.' },
    { name: 'Smallest single p-value', range: '0 to 1', meaning: 'Shows whether one strong test is carrying the answer.' },
  ],
  benefits: [
    'Needs only the p-values, so it works when the raw data is unavailable.',
    'Sensitive to a single very strong result, even when the others are weak.',
    'Quick to compute and easy to check by hand.',
  ],
  interpretingResults: {
    rules: pRules(
      'taken together, the tests point the same way more than luck usually explains',
      'no clear combined signal: the results could easily be luck added up',
    ),
    answerTheQuestion: 'Yes, there is a real effect somewhere in these tests when the combined p-value is small. It does not say which test, or that every test saw it.',
    nextAction: 'Look at the individual p-values to see whether one strong test carries the answer. If you have effect sizes and sample sizes, a meta-analysis says more.',
  },
  watchOutFor: [
    'The tests must be independent. Reusing the same data in two tests breaks the method.',
    'One very small p-value can pull the combined answer even when all the other tests show nothing.',
    'It says that some effect exists in the set, not that the effect points the same way in every test.',
    'Leaving out the dull tests makes the answer look stronger than it is.',
  ],
  fitsWhen: [
    "You have only p-values, because the raw data is unavailable.",
    "You want a method that reacts to one very strong result.",
    "You want a quick calculation you can check by hand.",
  ],
  assumptions: [
    { text: "The tests are independent. Reusing the same data in two tests breaks the method." },
    { text: "You include every test, not only the promising ones." },
    { text: "It says some effect exists in the set. It does not say the effect points the same way in every test." },
  ],
  alternatives: [
    { id: "stouffer-z", pickWhen: "When you want bigger studies to count more or the direction of each result to matter." },
    { id: "random-effects-meta-analysis", pickWhen: "When you have the effect size and error bar from each study." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
# 6 independent tests, each with a small real shift in the data
z = rng.normal(loc=0.8, scale=1.0, size=6)
p = stats.norm.sf(z)  # one-sided p-value of each test
stat, p_combined = stats.combine_pvalues(p, method="fisher")
print("p-values:", np.round(p, 3).tolist())
print(f"combined score = {stat:.2f}, combined p = {p_combined:.4f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Five regional stores each ran their own small trial of a new shelf layout. Is there any sign it helps sales overall?',
      whatTheyDid: 'Each store had its own p-value and none was strong. The team combined the five p-values with Fisher\'s method to get one overall answer.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.combine_pvalues (method="fisher")' },
  ],
  sandbox: {
    prep: ["List the p-value from every independent test of the same question.", "Check that no two tests reuse the same people.", "Include the dull tests, not only the promising ones."],
    kind: 'fisher-combined-p', mode: 'real', headline: 'p',
    params: [
      { key: 'tests', label: 'Number of tests', min: 2, max: 12, step: 1, default: 6, meaning: "How many independent tests you combine.", fromData: "Count the p-values in your list." },
      { key: 'shift', label: 'Average real effect in each test', min: 0, max: 2.5, step: 0.1, default: 0.8, meaning: "The average real effect in each test.", fromData: "Estimate from past studies: how far apart the groups were on average." },
      { key: 'spread', label: 'How much the effect varies between tests', min: 0, max: 2, step: 0.1, default: 0.5, meaning: "How much the real effect differs between tests.", fromData: "The spread of the effect sizes across your studies." },
      { key: 'strong', label: 'Extra strength of the first test', min: 0, max: 6, step: 0.5, default: 0, meaning: "How much stronger the first test is than the rest.", fromData: "How far the first test's score exceeds the typical one." },
    ],
    labels: { p: 'Combined p-value', stat: 'Combined score X²', minP: 'Smallest single p', k: 'Tests' },
    compute: (p, rng) => {
      const ps = studyPs(rng, p), r = fisherCombined(ps);
      return {
        values: { p: r.p, stat: r.stat, minP: Math.min(...ps), k: ps.length },
        chart: barsChart([...ps.map((v, i): [string, number] => [`Test ${i + 1}`, v]), ['Combined', r.p]]),
      };
    },
  },
};
export default detail;
