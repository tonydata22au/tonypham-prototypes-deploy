import type { MethodDetail } from '../../types';
import { barsOf, basketParams, baskets } from '../sim';

const detail: MethodDetail = {
  id: 'fp-growth',
  analogy: 'Instead of testing combinations one by one, make a family tree of the baskets. Baskets that start with the same popular items share a branch, so the data is squeezed into a small tree. The common combinations can then be read straight off the tree, in two passes over the data.',
  formula: {
    latex: '\\text{keep } \\sym{S}{S} \\text{ if } \\dfrac{\\sym{cnt}{\\text{count}(S)}}{\\sym{N}{N}} \\ \\ge\\ \\sym{minsup}{\\text{min support}}',
    symbols: {
      S: 'A set of items, such as {bread, butter}',
      cnt: 'How many baskets contain every item in S, counted by walking the tree',
      N: 'The total number of baskets',
      minsup: 'The share of baskets a set must reach to count as common',
    },
  },
  howToUse: {
    inputs: ['A list of baskets, each holding the items bought or used together', 'A minimum support, for example 1% of baskets', 'Large data where Apriori would be too slow'],
    steps: [
      'Pass 1: count each item and drop the ones below the minimum support. Sort the rest from most to least common.',
      'Pass 2: add each basket to a tree, with its items in that order. Baskets that share a start share a branch, with counts on each node.',
      'For each item, from rarest up, follow its branches to collect the sets it ends, and keep those that reach the minimum support.',
      'Pass the common sets to an association-rules step if you want "if A then B" statements.',
    ],
  },
  keyMetrics: [
    { name: 'Support', range: '0 to 1', meaning: 'The share of baskets that contain the whole set.' },
    { name: 'Number of frequent sets', range: '0 or more', meaning: 'Matches Apriori for the same bar; only the cost differs.' },
    { name: 'Passes over the data', range: '2', meaning: 'It always reads the data twice, however many items the sets hold.' },
  ],
  benefits: [
    'Finds the same common sets as Apriori with far fewer passes and no candidate lists.',
    'Scales to large baskets data, and there are versions that split the work over many machines.',
    'The tree squeezes the data, so repeated baskets cost little.',
  ],
  interpretingResults: {
    rules: [
      { when: 'no sets pass the minimum support', metric: 'frequent', op: 'lt', value: 1, means: 'nothing is common enough: lower the minimum support or check the data' },
      { when: 'more than 40 sets pass', metric: 'frequent', op: 'gt', value: 40, means: 'too many sets pass: raise the minimum support to keep only the useful ones' },
      { when: 'between 1 and 40 sets pass', metric: 'frequent', op: 'between', value: [1, 40], means: 'a workable list: review the sets, then turn them into rules' },
    ],
    answerTheQuestion: 'The list shows which combinations of items show up together in at least the chosen share of baskets, the same as Apriori would give.',
    nextAction: 'Run association rules on the common sets to see which are more than coincidence.',
  },
  watchOutFor: [
    'The tree can be large in memory if there are many different items and a low minimum support.',
    'It gives the same sets as Apriori, so the same caveat holds: support alone does not show two items go together more than chance.',
    'It only sees whether an item is in a basket, not how many, nor when.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from mlxtend.frequent_patterns import fpgrowth

rng = np.random.default_rng(42)
items = ["bread", "butter", "milk", "eggs", "jam", "tea"]
chance = [0.5, 0.35, 0.45, 0.3, 0.15, 0.2]
onehot = pd.DataFrame({i: rng.random(300) < c for i, c in zip(items, chance)})
onehot["butter"] = onehot["butter"] | (onehot["bread"] & (rng.random(300) < 0.5))  # bread pulls butter

frequent = fpgrowth(onehot, min_support=0.1, use_colnames=True)
print(frequent.sort_values("support", ascending=False).head(8).to_string(index=False))
`,
    packages: ['numpy', 'pandas', 'mlxtend'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Huawei', year: 2015,
      question: 'Which paths through a large mobile network carry the most traffic?',
      whatTheyDid: 'Huawei\'s big data team looked at event logs from network equipment. They treated each path of network nodes as a basket and used FP-growth to find the sub-paths that appear most often. They wrote a parallel version and contributed it to Apache Spark 1.3.',
      outcome: 'On their production data the Spark version ran about 7 to 9 times faster than Mahout on a 1.5 GB data set, and about 11 times faster in the largest test.',
      sourceTitle: 'New MLlib Algorithms in Apache Spark 1.3: FP-Growth and Power Iteration Clustering (Databricks blog, guest post by Huawei)',
      sourceUrl: 'https://www.databricks.com/blog/2015/04/17/new-mllib-algorithms-in-spark-1-3-fp-growth-and-power-iteration-clustering.html',
    },
    {
      kind: 'typical',
      question: 'Which product combinations show up often in a year of millions of orders?',
      whatTheyDid: 'A retailer\'s data team runs FP-Growth with a 0.5% minimum support. It finishes in minutes where a level-by-level search would take hours, and the common sets feed the cross-sell rules.',
    },
  ],
  repos: [
    { fullName: 'rasbt/mlxtend', role: 'implements', module: 'mlxtend.frequent_patterns.fpgrowth' },
    { fullName: 'apache/spark', role: 'implements', module: 'org.apache.spark.ml.fpm.FPGrowth' },
  ],
  fitsWhen: ["The data is large and Apriori is too slow.", "You want the same common sets as Apriori in fewer passes.", "You may need to split the work across machines."],
  assumptions: [
    { text: "Each basket records whether an item is present, not how many or when." },
    { text: "Memory can hold the tree. Many items with a low minimum support make it large." },
    { text: "Support alone does not show two items go together more than chance." },
  ],
  alternatives: [
    { id: "apriori", pickWhen: "When the data is small and you want the simplest method to explain." },
    { id: "association-rules", pickWhen: "When you want rules such as buy A, then likely buy B." },
  ],
  cues: {"sql": "SELECT item, COUNT(DISTINCT order_id) FROM order_items GROUP BY item;"},
  sandbox: {
    prep: ["Make one row per order and item, with no repeated item inside an order.", "Remove orders with only one item.", "Pick a minimum support, such as 1% of orders."],
    kind: 'baskets', mode: 'illustrative', headline: 'frequent', params: basketParams(),
    labels: { frequent: 'Frequent sets', passes: 'Passes over the data', saved: 'Candidate tests avoided' },
    // Illustrative: the baskets are simulated and no tree is built; the counts match what a correct run would find.
    compute: (p, rng) => {
      const b = baskets(p, rng);
      return {
        values: { frequent: b.frequent.length, passes: 2, saved: 8 + b.pairsTested + b.triplesTested },
        chart: barsOf([['Single items kept', b.sets.f1], ['Pairs kept', b.sets.f2], ['Triples kept', b.sets.f3], ['Candidate tests avoided', 8 + b.pairsTested + b.triplesTested]]),
      };
    },
  },
};
export default detail;
