import { stouffer } from '../../../lib/stats/multiple';
import type { MethodDetail } from '../../types';
import { barsChart, pRules, studyPs, tex } from '../sim';

const detail: MethodDetail = {
  id: 'stouffer-z',
  analogy: 'A panel of judges each gives a score, and the bigger the judge\'s experience, the more weight the score carries. Stouffer\'s method turns each test\'s p-value into a score on a common scale, adds the scores up with weights (bigger studies count for more), and asks whether the combined score is bigger than luck. Unlike Fisher\'s method, one huge result cannot dominate: every test counts in proportion to its weight.',
  formula: {
    latex: '\\sym{z}{Z} = \\dfrac{\\sum_{i=1}^{\\sym{k}{k}} \\sym{w}{w_i}\\,\\sym{zi}{z_i}}{\\sqrt{\\sum_{i=1}^{k} w_i^{2}}}',
    symbols: {
      z: 'The combined score. Compare it with the normal curve for the final p-value',
      k: 'How many independent tests you are combining',
      w: 'The weight of test i. Use the same weight for all, or give bigger studies more',
      zi: 'The score of test i, turned from its one-sided p-value into a z-score',
    },
    substituted: (o) => `Z = ${tex(o.values.z)},\\ \\ k = ${tex(o.values.k, 0)},\\ \\ \\text{combined } p = ${tex(o.values.p, 4)}`,
  },
  howToUse: {
    inputs: ['A one-sided p-value from each independent test, all pointing in the same direction', 'A weight for each test if you want one (often the square root of its sample size)', 'At least two tests that used different data'],
    steps: [
      'Turn each p-value into a z-score, so a small p-value becomes a large positive score.',
      'Multiply each score by its weight, add them up, and divide by the square root of the sum of the squared weights.',
      'Read the combined p-value from the normal curve.',
    ],
  },
  keyMetrics: [
    { name: 'Combined Z', range: '−∞ to +∞; above 1.64 is notable', meaning: 'The combined strength of evidence. Larger means stronger.' },
    { name: 'Combined p-value', range: '0 to 1', meaning: 'How often luck alone would give a combined score this large. Below 0.05 is the usual bar.' },
    { name: 'Weights', range: 'positive numbers', meaning: 'How much each study counts. Equal weights treat all studies alike.' },
  ],
  benefits: [
    'Lets bigger or more reliable studies count for more.',
    'Keeps the direction of each result: a test that went the other way pulls the answer down.',
    'Needs only p-values, and is easy to compute by hand.',
  ],
  interpretingResults: {
    rules: pRules(
      'taken together, the tests point the same way more than luck usually explains',
      'no clear combined signal: the results could easily be luck added up',
    ),
    answerTheQuestion: 'Yes, the tests agree on an effect in one direction when the combined p-value is small.',
    nextAction: 'Check that every p-value is one-sided toward the same direction. If you have effect sizes and sample sizes, a random-effects meta-analysis gives the size of the effect too.',
  },
  watchOutFor: [
    'Every p-value must be one-sided in the same direction. Two-sided p-values lose the direction and give a wrong answer.',
    'The tests must be independent. Reusing the same people in two tests breaks the method.',
    'Weights should be chosen before you see the results. Picking weights to get a small p-value is cheating.',
    'It gives a p-value, not the size of the effect. For the size, use a meta-analysis.',
  ],
  fitsWhen: [
    "You want bigger or more reliable studies to count for more.",
    "A test that went the other way should pull the answer down.",
    "You have only p-values and want a calculation you can do by hand.",
  ],
  assumptions: [
    { text: "Every p-value is one-sided and points in the same direction. Two-sided p-values lose the direction." },
    { text: "The tests are independent. Reusing the same people in two tests breaks the method." },
    { text: "You chose the weights before you saw the results." },
  ],
  alternatives: [
    { id: "fisher-combined-p", pickWhen: "When you do not care about direction and one strong result should lead." },
    { id: "random-effects-meta-analysis", pickWhen: "When you want the size of the effect, not just whether one exists." },
  ],
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
z = rng.normal(loc=0.8, scale=1.0, size=6)  # 6 independent studies with a small real shift
p = stats.norm.sf(z)                         # one-sided p-value of each study
weights = np.array([30, 80, 45, 120, 60, 25]) ** 0.5  # square root of each study's size
stat, p_combined = stats.combine_pvalues(p, method="stouffer", weights=weights)
print(f"combined Z = {stat:.2f}, combined p = {p_combined:.4f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'eBay', year: 2022,
      question: 'How can several experiments that test the same hypothesis be combined into one result with more power?',
      whatTheyDid: 'eBay described a weighted z-test, a meta-analysis method that combines the readouts (p-values, lift, confidence intervals) of multiple independent experiments for the same hypothesis.',
      sourceTitle: 'Increase A/B Testing Power by Combining Experiments (eBay)',
      sourceUrl: 'https://innovation.ebayinc.com/stories/increase-a-b-testing-power-by-combining-experiments/',
    },
    {
      kind: 'typical',
      question: 'Six city pilots each tested a new delivery-slot feature. Together, do they show that on-time delivery improved?',
      whatTheyDid: 'Each pilot reported a one-sided p-value. The team weighted each by the square root of its number of deliveries and combined them with Stouffer\'s method.',
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.combine_pvalues (method="stouffer")' },
  ],
  sandbox: {
    prep: ["Convert each p-value to one-sided, pointing the same way in every test.", "Pick a weight for each test before you see the results, such as the square root of its sample size.", "Check that no two tests reuse the same people."],
    kind: 'stouffer-z', mode: 'real', headline: 'p',
    params: [
      { key: 'tests', label: 'Number of tests', min: 2, max: 12, step: 1, default: 6, meaning: "How many independent tests you combine.", fromData: "Count the p-values in your list." },
      { key: 'shift', label: 'Average real effect in each test', min: 0, max: 2.5, step: 0.1, default: 0.8, meaning: "The average real effect in each test.", fromData: "Estimate from past studies: how far apart the groups were on average." },
      { key: 'spread', label: 'How much the effect varies between tests', min: 0, max: 2, step: 0.1, default: 0.5, meaning: "How much the real effect differs between tests.", fromData: "The spread of the effect sizes across your studies." },
      { key: 'strong', label: 'Extra strength of the first test', min: 0, max: 6, step: 0.5, default: 0, meaning: "How much stronger the first test is than the rest.", fromData: "How far the first test's score exceeds the typical one." },
      { key: 'bigWeight', label: 'Weight of the first test (others = 1)', min: 1, max: 5, step: 0.5, default: 1, meaning: "How much more the first test counts than the others.", fromData: 'Count the rows in each study; the weight often follows the square root of each row count.' },
    ],
    labels: { p: 'Combined p-value', z: 'Combined Z', k: 'Tests' },
    compute: (p, rng) => {
      const ps = studyPs(rng, p), r = stouffer(ps, ps.map((_, i) => (i === 0 ? p.bigWeight : 1)));
      return {
        values: { p: r.p, z: r.z, k: ps.length },
        chart: barsChart([...ps.map((v, i): [string, number] => [`Test ${i + 1}`, v]), ['Combined', r.p]]),
      };
    },
  },
};
export default detail;
