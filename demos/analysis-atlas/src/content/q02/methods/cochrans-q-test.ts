import { normalCdf } from '../../../lib/distributions';
import { cochransQ } from '../../../lib/stats/nonparametric';
import type { MethodDetail } from '../../types';
import { barsChart, clamp01, pRules, pools, tex } from '../sim';

const detail: MethodDetail = {
  id: 'cochrans-q-test',
  analogy: 'Fifty people each try three apps and say "worked" or "did not work" for each. Some people are just good with technology and say "worked" for all three. Cochran\'s Q looks only at whether the apps differ once those personal habits are set aside. It is McNemar\'s test stretched to three or more apps.',
  formula: {
    latex: '\\sym{q}{Q} = \\dfrac{(k-1)\\left[k\\sum_{j=1}^{k} \\sym{cj}{C_j}^{2} - T^{2}\\right]}{k\\,T - \\sum_{i} R_i^{2}}',
    symbols: {
      q: 'The test score: large when the conditions differ in how often people say yes',
      cj: 'How many people said yes under condition j',
    },
    substituted: (o) => `Q = ${tex(o.values.q)}\\ \\text{on}\\ ${tex(o.values.df, 0)}\\ \\text{df}`,
  },
  howToUse: {
    inputs: ['A yes or no answer (1 or 0) for each person under each of three or more conditions', 'The same people in every condition', 'At least about 4 people whose answers differ between conditions'],
    steps: [
      'Put the answers in a table with one row per person and one column per condition.',
      'Count the yeses in each column (C) and in each row (R), and the grand total (T).',
      'Compute Q and read the p-value. If it is small, follow up with McNemar\'s test on each pair of conditions, corrected for the number of pairs.',
    ],
  },
  keyMetrics: [
    { name: 'Q', range: '0 upwards', meaning: 'How far apart the conditions\' yes-counts are. Large values mean the conditions differ.' },
    { name: 'p-value', range: '0 to 1', meaning: 'How often luck alone would give a Q this large. Below 0.05 is the usual bar.' },
    { name: 'Yeses per condition', range: '0 to the number of people', meaning: 'The totals the test compares. A big spread between them drives a large Q.' },
  ],
  benefits: [
    'Compares three or more yes-or-no results measured on the same people or cases.',
    'People who answer the same way under every condition do not distort the result.',
    'The standard way to compare several classifiers, tests or methods on a shared set of cases.',
  ],
  interpretingResults: {
    rules: pRules(
      'at least one condition has a different yes-rate from the others by more than luck usually explains',
      'no clear difference between the conditions: the yes-rates are within what luck often produces',
    ),
    answerTheQuestion: 'Yes, at least one condition differs when the p-value is small. The test does not say which one, so a follow-up comes next.',
    nextAction: 'Run McNemar\'s test on each pair of conditions with a correction for the number of pairs, and report each condition\'s yes-share.',
  },
  watchOutFor: [
    'Every person needs an answer under every condition. Drop people with missing answers.',
    'People who say yes everywhere or no everywhere add nothing to the test. If most people do, the result is based on few people.',
    'The p-value is a rough guide when fewer than about 4 people give mixed answers.',
    'It says "at least one condition differs", not which one.',
  ],
  fitsWhen: [
    "The same people gave a yes or no under three or more conditions.",
    "You compare several classifiers or methods on a shared set of cases.",
    "People who answer the same way everywhere should not distort the result.",
  ],
  assumptions: [
    { text: "Every person has an answer under every condition. Drop rows with a gap.", check: 'few-missing' },
    { text: "At least about 4 people give mixed answers; with fewer the p-value is only a rough guide." },
    { text: "People who say yes everywhere or no everywhere add nothing. If most people do, the test rests on few people." },
  ],
  alternatives: [
    { id: "mcnemar", pickWhen: "When you have only two conditions." },
    { id: "friedman-test", pickWhen: "When each answer is a score or rating, not yes or no." },
  ],
  python: {
    snippet: `import numpy as np
from statsmodels.stats.contingency_tables import cochrans_q

rng = np.random.default_rng(42)
person = rng.normal(size=(30, 1))  # some people say yes to everything
latent = 0.7 * person + 0.7 * rng.normal(size=(30, 3))
answers = (latent < np.array([-0.4, 0.0, 0.3])).astype(int)  # 1 = yes, one column per condition
res = cochrans_q(answers)
print(f"Q = {res.statistic:.2f}, p = {res.pvalue:.4g}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Do three spam filters catch a different share of the same 500 test emails?',
      whatTheyDid: 'An engineer records caught or missed for each filter on every email and runs Cochran\'s Q test, then compares pairs with McNemar\'s test.',
    },
  ],
  repos: [
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.stats.contingency_tables.cochrans_q' },
    { fullName: 'raphaelvallat/pingouin', role: 'implements', module: 'pingouin.cochran' },
  ],
  sandbox: {
    prep: ["Lay the data out with one row per person and one column per condition.", "Turn every answer into 1 for yes and 0 for no.", "Drop rows that miss an answer and count the people with mixed answers."],
    kind: 'cochrans-q', mode: 'real', headline: 'p',
    params: [
      { key: 'base', label: 'Share saying yes under the first condition', min: 0, max: 1, step: 0.05, default: 0.4, meaning: "The share saying yes under the first condition.", fromData: "Yes answers divided by all answers in the first condition column." },
      { key: 'gap', label: 'Extra share saying yes under each next condition', min: 0, max: 0.2, step: 0.01, default: 0.1, meaning: "How much higher each next condition's yes share is.", fromData: "The change in yes share from one condition column to the next." },
      { key: 'consistency', label: 'How alike one person\'s answers are', min: 0, max: 0.95, step: 0.05, default: 0.5, meaning: "How alike one person's answers are across conditions.", fromData: "The share of people who answer yes everywhere or no everywhere." },
      { key: 'n', label: 'Number of people', min: 6, max: 100, step: 2, default: 40, meaning: "How many people tried every condition.", fromData: "Count the rows with an answer in every condition column." },
      { key: 'k', label: 'Number of conditions', min: 3, max: 6, step: 1, default: 3, meaning: "How many conditions each person tried.", fromData: "Count the condition columns in your table." },
    ],
    labels: { p: 'p-value', q: 'Q', df: 'Conditions − 1' },
    compute: (p, rng) => {
      const z = pools(rng, 7), n = Math.round(p.n), k = Math.round(p.k), c = p.consistency; // z[0] is each person, z[1..6] the noise per condition
      const x = Array.from({ length: n }, (_, i) => Array.from({ length: k }, (_, j) => (normalCdf(c * z[0][i] + Math.sqrt(1 - c * c) * z[j + 1][i]) < clamp01(p.base + p.gap * j) ? 1 : 0)));
      const r = cochransQ(x);
      return { values: { p: r.p, q: r.q, df: r.df }, chart: barsChart(Array.from({ length: k }, (_, j) => [`Condition ${j + 1}`, x.reduce((s, row) => s + row[j], 0)])) };
    },
  },
};
export default detail;
