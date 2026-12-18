import type { MethodDetail } from '../../types';
import { barsOf, basketParams, baskets } from '../sim';

const detail: MethodDetail = {
  id: 'apriori',
  analogy: 'Walk the aisles in rounds. First find the single items many baskets contain. Then only try pairs made of those popular items, then only triples whose pairs all passed. Anything that includes an unpopular item can be skipped, so the search stays short.',
  formula: {
    latex: '\\text{support}(\\sym{S}{S}) = \\dfrac{\\sym{cnt}{\\text{baskets containing } S}}{\\sym{N}{N}} \\ \\ge\\ \\sym{minsup}{\\text{min support}}',
    symbols: {
      S: 'A set of items, such as {bread, butter}',
      cnt: 'How many baskets contain every item in S',
      N: 'The total number of baskets',
      minsup: 'The share of baskets you decide a set must reach to count as common',
    },
  },
  howToUse: {
    inputs: ['A list of baskets, each holding the items bought or used together', 'A minimum support, for example 1% of baskets', 'Enough baskets that common sets are not just luck'],
    steps: [
      'Count how many baskets hold each single item. Keep the ones that reach the minimum support.',
      'Build pairs from the kept items only, count them, and keep the ones that reach the bar.',
      'Build triples from kept pairs only, and keep growing the sets one item at a time until none pass.',
      'Hand the list of common sets to a rule step (association rules) if you want "if A then B" statements.',
    ],
  },
  keyMetrics: [
    { name: 'Support', range: '0 to 1', meaning: 'The share of baskets that contain the whole set.' },
    { name: 'Number of frequent sets', range: '0 or more', meaning: 'How many sets pass the bar. Too many means the bar is too low.' },
    { name: 'Candidates tested', range: '0 or more', meaning: 'How many sets the algorithm had to count. This is its cost, and it grows fast as the bar drops.' },
  ],
  benefits: [
    'Simple to explain: common things first, then combinations of common things.',
    'Cuts the search sharply by skipping any set that has a rare item in it.',
    'Gives clear, countable results that a shop manager can check by hand.',
  ],
  interpretingResults: {
    rules: [
      { when: 'no sets pass the minimum support', metric: 'frequent', op: 'lt', value: 1, means: 'nothing is common enough: lower the minimum support or check the data' },
      { when: 'more than 40 sets pass', metric: 'frequent', op: 'gt', value: 40, means: 'too many sets pass: raise the minimum support to keep only the useful ones' },
      { when: 'between 1 and 40 sets pass', metric: 'frequent', op: 'between', value: [1, 40], means: 'a workable list: review the sets, then turn them into rules' },
    ],
    answerTheQuestion: 'The list shows which combinations of items show up together in at least the chosen share of baskets.',
    nextAction: 'Check the sets with at least two items, then run association rules on them to see which combinations are more than coincidence.',
  },
  watchOutFor: [
    'It rescans the data once per set size, which gets slow on very large data. FP-Growth is faster there.',
    'A very low minimum support can blow up the number of sets.',
    'A common set may just be two popular items. Support alone does not say they go together more than chance.',
    'It sees only whether an item is in the basket, not how many, nor when.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from mlxtend.frequent_patterns import apriori

rng = np.random.default_rng(42)
items = ["bread", "butter", "milk", "eggs", "jam", "tea"]
chance = [0.5, 0.35, 0.45, 0.3, 0.15, 0.2]
onehot = pd.DataFrame({i: rng.random(300) < c for i, c in zip(items, chance)})
onehot["butter"] = onehot["butter"] | (onehot["bread"] & (rng.random(300) < 0.5))  # bread pulls butter

frequent = apriori(onehot, min_support=0.1, use_colnames=True)
print(frequent.sort_values("support", ascending=False).head(8).to_string(index=False))
`,
    packages: ['numpy', 'pandas', 'mlxtend'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which products show up together often enough to bother arranging side by side?',
      whatTheyDid: 'A grocer lists a month of baskets and runs Apriori with a 2% minimum support. Of the frequent pairs, bread and butter and pasta and sauce stand out, so they test putting each pair on the same shelf.',
    },
  ],
  repos: [
    { fullName: 'rasbt/mlxtend', role: 'implements', module: 'mlxtend.frequent_patterns.apriori' },
    { fullName: 'tommyod/Efficient-Apriori', role: 'implements', module: 'efficient_apriori.apriori' },
  ],
  fitsWhen: ["You want a list of common item combinations that is easy to explain.", "A shop manager should be able to check the counts by hand.", "The data is small enough to scan several times."],
  assumptions: [
    { text: "Each basket records whether an item is present, not how many or when." },
    { text: "The minimum support is not too low, or the number of sets explodes." },
    { text: "Enough baskets exist that common sets are not just luck." },
  ],
  alternatives: [
    { id: "fp-growth", pickWhen: "When the data is large and Apriori runs slowly." },
    { id: "association-rules", pickWhen: "When you want rules such as buy A, then likely buy B." },
  ],
  cues: {"sql": "SELECT item, COUNT(DISTINCT order_id) FROM order_items GROUP BY item;"},
  sandbox: {
    prep: ["Make one row per order and item, with no repeated item inside an order.", "Remove orders with only one item.", "Pick a minimum support, such as 1% of orders."],
    kind: 'baskets', mode: 'illustrative', headline: 'frequent', params: basketParams(),
    labels: { frequent: 'Frequent sets', tested: 'Candidates tested', passes: 'Passes over the data' },
    // Illustrative: the baskets are simulated and the counts are a simplified level-by-level tally, not the full algorithm.
    compute: (p, rng) => {
      const b = baskets(p, rng), tested = 8 + b.pairsTested + b.triplesTested;
      return {
        values: { frequent: b.frequent.length, tested, passes: 1 + (b.sets.f1 > 1 ? 1 : 0) + (b.triplesTested > 0 ? 1 : 0) },
        chart: barsOf([['Single items kept', b.sets.f1], ['Pairs kept', b.sets.f2], ['Triples kept', b.sets.f3], ['Candidates tested', tested]]),
      };
    },
  },
};
export default detail;
