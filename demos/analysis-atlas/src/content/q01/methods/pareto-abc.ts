import { paretoShares } from '../../../lib/stats/summary';
import type { MethodDetail } from '../../types';
import { normPool, tex } from '../sim';

const detail: MethodDetail = {
  id: 'pareto-abc',
  analogy: 'Line up all your products from best seller to worst, then add up their sales one by one. Usually the first few carry most of the money and the long tail adds very little. Pareto analysis finds that point, and ABC analysis labels the products "A" (the vital few), "B" (the middle) and "C" (the long tail).',
  formula: {
    latex: '\\sym{S}{S_k} = \\dfrac{\\sum_{i=1}^{k} \\sym{xi}{x_{(i)}}}{\\sum_{i=1}^{\\sym{n}{n}} x_{(i)}}',
    symbols: {
      S: 'The share of the total carried by the top k items',
      xi: 'The items sorted from biggest to smallest, so x(1) is the biggest',
      n: 'How many items you have',
    },
    substituted: (o) => `\\text{top 20\\% of items} = ${tex(o.values.topShare * 100, 0)}\\%\\ \\text{of the total}`,
  },
  howToUse: {
    inputs: ['A list of items (products, customers, defects) with one amount each', 'Amounts of 0 or more, such as revenue, units or cost', 'At least about 20 items'],
    steps: [
      'Sort the items from largest to smallest by the amount.',
      'Work out the running share of the total as you go down the list.',
      'Mark class A as the items that bring the running share to about 80%, class B up to about 95%, and the rest as class C.',
      'Manage class A closely, give class B routine care and keep class C simple.',
    ],
  },
  keyMetrics: [
    { name: 'Share carried by the top 20% of items', range: '20% to 100%', meaning: 'Near 80% is the classic "80/20" pattern. Near 20% means value is spread evenly.' },
    { name: 'Items in class A', range: '1 to n', meaning: 'How few items it takes to reach the A cut-off (80% by default).' },
    { name: 'Items in class B', range: 'at least the class A size', meaning: 'How many items it takes to reach the B cut-off (95% by default).' },
  ],
  benefits: [
    'Shows where to spend limited time, money and attention.',
    'Needs only a sorted list and a running total.',
    'Easy to explain to anyone, with one chart.',
    'Applies to stock, customers, defects, costs and support tickets alike.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the top 20% of items carry 80% or more of the total', metric: 'topShare', op: 'gte', value: 0.8, means: 'a few items carry most of the value: manage class A closely and keep the long tail simple' },
      { when: 'the top 20% carry between 50% and 80%', metric: 'topShare', op: 'gte', value: 0.5, means: 'value is moderately concentrated: class A matters, but the middle also carries real weight' },
      { when: 'the top 20% carry under 50%', metric: 'topShare', op: 'lt', value: 0.5, means: 'value is spread out across items: there is no small group worth singling out' },
    ],
    answerTheQuestion: 'Pareto analysis answers "which few items matter most?".',
    nextAction: 'List the class A items, give each an owner, and review class B and C on a lighter schedule.',
  },
  fitsWhen: [
    'You need to decide where to spend limited time, money and attention.',
    'You have a sorted list and a running total, and little else.',
    'You want one chart anyone can read.',
  ],
  assumptions: [
    { text: 'Each item appears once in the list. Merge duplicate rows first.', check: 'no-duplicates' },
    { text: 'Use at least about 20 items, each with an amount of 0 or more.' },
    { text: 'The ranking depends on the amount you pick: sales, profit and units give different class A lists.' },
    { text: 'One snapshot misses change, so recheck the classes each quarter.' },
  ],
  alternatives: [
    { id: 'rfm', pickWhen: 'When the items are customers and you want groups by recent, frequent and large purchases.' },
  ],
  cues: { sql: 'SELECT item, SUM(revenue) AS r FROM sales GROUP BY item ORDER BY r DESC;', tool: 'Sort the amounts largest first, add a running total, then divide by the grand total.' },
  watchOutFor: [
    '80/20 is a pattern, not a law: your data may be 60/20 or 95/5.',
    'The ranking depends on the amount you pick. Sales, profit and units give different class A lists.',
    'A low-value item can still be vital, such as a cheap part that stops a whole production line.',
    'A single snapshot misses change: recheck the classes each quarter.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
ranks = np.arange(1, 41)
sales = ranks ** -1.0 * np.exp(0.3 * rng.normal(size=40))   # a few items sell far more
s = np.sort(sales)[::-1]
cum = np.cumsum(s) / s.sum()
n_a = int(np.searchsorted(cum, 0.8) + 1)
print(f"top 20% of items carry {cum[7]:.0%}; {n_a} items reach 80%")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Microsoft', year: 2002,
      question: 'Which software bugs should be fixed first to cut the most crashes?',
      whatTheyDid: 'Microsoft\'s president Steve Ballmer spoke in a security e-letter in October 2002. He said the error reports sent back by Windows, Office and other products show that 20 percent of the bugs cause 80 percent of the errors. He added that just 1 percent of the bugs cause half of all errors.',
      sourceTitle: 'Microsoft\'s Ballmer says 1 percent of software bugs cause 50 percent of errors (Route Fifty / GCN)',
      sourceUrl: 'https://route-fifty.com/digital-government/2002/10/microsofts-ballmer-says-1-percent-of-software-bugs-cause-50-percent-of-errors/285949',
    },
  ],
  repos: [
    { fullName: 'pandas-dev/pandas', role: 'implements', module: 'pandas.Series.cumsum' },
  ],
  sandbox: {
    prep: ['Merge duplicate rows so each item appears once.', 'Pick one amount to rank by, such as revenue or cost.', 'Remove negative amounts or handle them separately.'],
    sliderHelp: {
      n: { meaning: 'How many items the list holds.', fromData: 'Count the rows in your item list, one row per product or customer.' },
      steepness: { meaning: 'How quickly amounts shrink as you move down the ranked list.', fromData: 'Sort amounts largest first and compare the top item with the tenth: a bigger gap means steeper.' },
      noise: { meaning: 'How much amounts vary at random between items of similar rank.', fromData: 'Compare items of similar rank in your list. Wider gaps mean more randomness.' },
      cutoff: { meaning: 'The share of the total that class A items must cover.', fromData: 'Pick the share of the revenue column your team cares about, often 80 percent.' },
    },
    kind: 'pareto-abc', mode: 'real', headline: 'topShare',
    params: [
      { key: 'n', label: 'How many items', min: 10, max: 100, step: 1, default: 40 },
      { key: 'steepness', label: 'How fast sales fall away down the list', min: 0, max: 2, step: 0.1, default: 1 },
      { key: 'noise', label: 'Randomness between items', min: 0, max: 1, step: 0.05, default: 0.3 },
      { key: 'cutoff', label: 'Class A cut-off (share of total)', min: 0.5, max: 0.95, step: 0.05, default: 0.8 },
    ],
    labels: { topShare: 'Share carried by the top 20% of items', nA: 'Items in class A', nB: 'Items in class B', n: 'Items' },
    compute: (p, rng) => {
      const z = normPool(rng, 100), n = Math.round(p.n);
      const amounts = z.slice(0, n).map((v, i) => (i + 1) ** -p.steepness * Math.exp(p.noise * v));
      const s = paretoShares(amounts, p.cutoff);
      return {
        values: { topShare: s.topShare, nA: s.nA, nB: s.nB, n },
        chart: { type: 'line', series: [{ label: 'Running share of the total', points: s.cum.map((v, i) => [i + 1, v] as [number, number]) }], marker: s.nA },
      };
    },
  },
};
export default detail;
