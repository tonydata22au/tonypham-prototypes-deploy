import { bayesAB } from '../../../lib/stats/multiple';
import type { MethodDetail } from '../../types';
import { betaPdf, tex, unifPool } from '../sim';

const POOL = 2000; // the most visitors any slider allows

const detail: MethodDetail = {
  id: 'bayesian-ab-test',
  analogy: 'A weather forecaster does not say "rain is significant." She says "70% chance of rain." The Bayesian A/B test does the same for your experiment. It starts with an open mind about each version, updates it with the visitors it has seen, and gives you the plain chance that B is better than A. It also tells you how much you would lose if you picked wrong.',
  formula: {
    latex: '\\sym{prob}{P(B > A)} = \\sum_{i=0}^{\\sym{aB}{\\alpha_B}-1} \\dfrac{\\mathrm{B}(\\sym{aA}{\\alpha_A}+i,\\ \\sym{bA}{\\beta_A}+\\sym{bB}{\\beta_B})}{(\\beta_B+i)\\,\\mathrm{B}(1+i,\\ \\beta_B)\\,\\mathrm{B}(\\alpha_A,\\ \\beta_A)}',
    symbols: {
      prob: 'The chance that version B converts better than version A',
      aA: 'One plus the number of visitors who converted on A',
      bA: 'One plus the number of visitors who did not convert on A',
      aB: 'One plus the number of visitors who converted on B',
      bB: 'One plus the number of visitors who did not convert on B',
    },
    substituted: (o) => `P(B>A) = ${tex(o.values.probB, 4)},\\ \\ \\text{A: } ${tex(o.values.sA, 0)}/${tex(o.values.nA, 0)},\\ \\ \\text{B: } ${tex(o.values.sB, 0)}/${tex(o.values.nB, 0)}`,
  },
  howToUse: {
    inputs: ['The number of visitors and the number who converted, for each version', 'A decision rule set in advance, such as "ship B if the chance it is better is over 95%"', 'Enough visitors that each version has had at least a few dozen conversions'],
    steps: [
      'For each version, count the visitors who converted and the ones who did not.',
      'Add one to each count (an open-minded starting point), which gives a Beta curve for each version\'s true rate.',
      'Compute the chance that B\'s true rate is above A\'s. Compare it with your decision rule.',
    ],
  },
  keyMetrics: [
    { name: 'Chance B beats A', range: '0 to 1', meaning: '0.95 means a 95% chance that B is truly better. It is not a p-value.' },
    { name: 'Expected lift', range: 'any number; 0 means no change', meaning: 'How much better (or worse) B is expected to be than A, as a share of A\'s rate.' },
    { name: 'Expected loss', range: '0 upwards', meaning: 'How much you give up on average if you pick the wrong version. Useful when the chance is middling.' },
  ],
  benefits: [
    'Gives the answer people actually want: the chance that one version is better.',
    'Easy to explain to a manager without any talk of p-values.',
    'Works with small samples, and shows the cost of a wrong decision, not just whether it is likely.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the chance that B is better is 95% or more', metric: 'probB', op: 'gte', value: 0.95, means: 'B is very likely better than A' },
      { when: 'the chance that B is better is 5% or less', metric: 'probB', op: 'lte', value: 0.05, means: 'A is very likely better than B' },
      { when: 'the chance is in the middle', metric: 'probB', op: 'between', value: [0.05, 0.95], means: 'still unclear: keep collecting visitors, or accept that the two are close' },
    ],
    answerTheQuestion: 'The chance that B beats A is the number above. Pick B if it clears the bar you set before the test, such as 95%.',
    nextAction: 'Look at the expected loss too. If it is tiny, either version is fine and you can pick the cheaper one. If it is large, collect more data.',
  },
  watchOutFor: [
    'The result depends on the starting assumption. With little data, a different starting point can change the answer.',
    'It is not a p-value. A 95% chance of being better does not control false alarms the way a significance test does.',
    'Peeking is gentler than with p-values but not free. Decide your stopping rule beforehand.',
    'A high chance of being better can still mean a tiny lift. Check the size of the difference, not only the chance.',
  ],
  fitsWhen: [
    "You want the plain chance that B is better than A.",
    "You need to explain the result to a manager without p-values.",
    "Your test is small and you want to see the cost of a wrong choice.",
  ],
  assumptions: [
    { text: "You set the decision rule before the test, such as \"ship B if the chance it is better is over 95%\"." },
    { text: "Each version has had at least a few dozen conversions. With little data, the starting guess can change the answer." },
    { text: "You check the size of the lift too. A high chance of being better can still mean a tiny gain." },
  ],
  alternatives: [
    { id: "chi-square", pickWhen: "When your team expects a classic p-value for a yes-or-no comparison." },
    { id: "fisher-exact", pickWhen: "When you have very few conversions in either version." },
  ],
  cues: { sql: "SELECT variant, COUNT(*) AS visitors, SUM(converted) AS conversions FROM visits GROUP BY variant;" },
  python: {
    snippet: `import numpy as np
from scipy import stats

rng = np.random.default_rng(42)
n_a = n_b = 2000
conv_a = int((rng.random(n_a) < 0.100).sum())  # version A converts at about 10%
conv_b = int((rng.random(n_b) < 0.115).sum())  # version B converts at about 11.5%

# Beta(1 + converted, 1 + not converted) for each version; compare many random draws
draws_a = stats.beta.rvs(1 + conv_a, 1 + n_a - conv_a, size=200_000, random_state=1)
draws_b = stats.beta.rvs(1 + conv_b, 1 + n_b - conv_b, size=200_000, random_state=2)
print(f"A: {conv_a}/{n_a}, B: {conv_b}/{n_b}")
print(f"chance B beats A = {np.mean(draws_b > draws_a):.3f}")
print(f"expected lift = {np.mean(draws_b / draws_a - 1):.3f}")
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Avira', year: 2020,
      question: 'Which variant is best, and how should a business owner act on the answer from an A/B test?',
      whatTheyDid: 'Avira analysts modelled three common experiment scenarios in a Bayesian way, using "probability to be best" with credible intervals to support business decisions. The paper presents a real-world experiment for each scenario.',
      sourceTitle: 'Bayesian A/B Testing for Business Decisions (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/2003.02769',
    },
    {
      kind: 'typical',
      question: 'A shop tested two checkout pages. Should it switch to the new page now, or wait?',
      whatTheyDid: 'The team counted orders and visitors for each page and computed the chance that the new page converts better. They agreed in advance to switch at 95%, and kept the test running while the chance stayed in the middle.',
    },
  ],
  repos: [
    { fullName: 'spotify/confidence', role: 'implements', module: 'spotify_confidence.BetaBinomial' },
  ],
  sandbox: {
    prep: ["Count visitors and conversions for each version.", "Write down the decision rule before you look at the result.", "Remove visitors who saw both versions."],
    kind: 'bayesian-ab-test', mode: 'real', headline: 'probB',
    params: [
      { key: 'rateA', label: 'True conversion rate of A', min: 0.02, max: 0.3, step: 0.01, default: 0.1, meaning: "The true conversion rate of version A.", fromData: "Conversions divided by visitors for version A." },
      { key: 'lift', label: 'How much higher B really is (rate points)', min: -0.04, max: 0.08, step: 0.01, default: 0.03, meaning: "How many rate points higher version B truly is.", fromData: "Version B's conversion rate minus version A's, in your own data." },
      { key: 'n', label: 'Total visitors', min: 100, max: 2000, step: 100, default: 1000, meaning: "How many visitors you have in total.", fromData: "Count the visitors across both versions." },
      { key: 'shareB', label: 'Share of visitors who see B', min: 0.2, max: 0.8, step: 0.1, default: 0.5, meaning: "The share of visitors who see version B.", fromData: "Visitors to version B divided by all visitors." },
    ],
    labels: { probB: 'Chance B beats A', sA: 'A converted', sB: 'B converted', nA: 'A visitors', nB: 'B visitors', lift: 'Expected lift' },
    compute: (p, rng) => {
      const uA = unifPool(rng, POOL), uB = unifPool(rng, POOL);
      const nB = Math.round(p.n * p.shareB), nA = Math.round(p.n) - nB;
      const sA = uA.slice(0, nA).filter((v) => v < p.rateA).length, sB = uB.slice(0, nB).filter((v) => v < p.rateA + p.lift).length;
      const r = bayesAB(sA, nA, sB, nB), values = { probB: r.probB, sA, sB, nA, nB, lift: r.meanB / r.meanA - 1 };
      if (!Number.isFinite(r.probB)) return { values };
      const sd = (m: number, n: number) => Math.sqrt((m * (1 - m)) / (n + 2)), w = 5 * Math.max(sd(r.meanA, nA), sd(r.meanB, nB));
      const lo = Math.max(0.001, Math.min(r.meanA, r.meanB) - w), hi = Math.min(0.999, Math.max(r.meanA, r.meanB) + w);
      const grid = Array.from({ length: 60 }, (_, i) => lo + ((hi - lo) * i) / 59);
      return {
        values,
        chart: { type: 'line', series: [
          { label: 'A', points: grid.map((x): [number, number] => [x, betaPdf(x, r.aA, r.bA)]) },
          { label: 'B', points: grid.map((x): [number, number] => [x, betaPdf(x, r.aB, r.bB)]) },
        ] },
      };
    },
  },
};
export default detail;
