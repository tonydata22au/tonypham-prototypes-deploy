import type { MethodDetail } from '../../types';
import { barsOf, basketParams, baskets, tex } from '../sim';

const detail: MethodDetail = {
  id: 'association-rules',
  analogy: 'You notice that 4 in 10 shoppers who buy bread also buy butter. Is that special? Only if butter is far less common overall. Lift compares the two: how many times more often is butter bought with bread than it is bought in general?',
  formula: {
    latex: '\\sym{lift}{\\text{lift}}(A \\Rightarrow B) = \\dfrac{\\sym{sAB}{\\text{support}(A \\cup B)}}{\\sym{sA}{\\text{support}(A)} \\cdot \\sym{sB}{\\text{support}(B)}}',
    symbols: {
      lift: 'How many times more often A and B appear together than chance would give. 1 means no pull at all.',
      sAB: 'The share of baskets that contain both A and B',
      sA: 'The share of baskets that contain A',
      sB: 'The share of baskets that contain B',
    },
    substituted: (o) => `\\text{lift} = \\dfrac{${tex(o.values.supportAB, 3)}}{${tex(o.values.supportA, 3)} \\times ${tex(o.values.supportB, 3)}} = ${tex(o.values.lift)}`,
  },
  howToUse: {
    inputs: ['A list of baskets, each holding the items bought or used together', 'A minimum support and a minimum confidence, for example 1% and 30%', 'The common sets from Apriori or FP-Growth'],
    steps: [
      'Find the common sets of items (with Apriori or FP-Growth).',
      'From each common set, split it into every "if A then B" rule, such as {bread} → {butter}.',
      'For each rule, work out support (how common), confidence (how often B follows A) and lift (how much more than chance).',
      'Keep rules that pass your confidence bar and have a lift clearly above 1, then check them with a person who knows the shop.',
    ],
  },
  keyMetrics: [
    { name: 'Support', range: '0 to 1', meaning: 'The share of all baskets that contain both A and B. It says how often the rule matters.' },
    { name: 'Confidence', range: '0 to 1', meaning: 'Of the baskets with A, the share that also have B. A high value can just mean B is popular.' },
    { name: 'Lift', range: '0 or more', meaning: 'Above 1 means A pulls B in. 1 means no link. Below 1 means they avoid each other.' },
  ],
  benefits: [
    'Gives rules in plain words, such as "people who buy A often buy B".',
    'Lift filters out rules that are only true because B is popular.',
    'Works on any "things that happen together" data: shops, web pages, support tickets.',
  ],
  interpretingResults: {
    rules: [
      { when: 'lift is 1.5 or higher', metric: 'lift', op: 'gte', value: 1.5, means: 'a real pull: A brings B along far more than chance would' },
      { when: 'lift is 1.1 to 1.5', metric: 'lift', op: 'gte', value: 1.1, means: 'a mild pull: A and B go together a little more than chance' },
      { when: 'lift is below 1.1', metric: 'lift', op: 'lt', value: 1.1, means: 'no real pull: the rule just reflects how common B is' },
    ],
    answerTheQuestion: 'Yes, A and B go together more than chance when lift is clearly above 1, and the support is high enough that it affects many baskets.',
    nextAction: 'Rank rules by lift among those with enough support, then test a promotion or shelf change on the top few before rolling it out.',
  },
  watchOutFor: [
    'Confidence alone misleads. If B is in 80% of baskets, "A then B" has high confidence whatever A is.',
    'With a low support bar you get thousands of rules, many by luck. Start with a higher bar.',
    'A rule shows things happen together, not that buying A causes buying B.',
    'It ignores quantity, price and timing, so it can miss that A is always bought before B.',
  ],
  python: {
    snippet: `import numpy as np
import pandas as pd
from mlxtend.frequent_patterns import apriori, association_rules

rng = np.random.default_rng(42)
items = ["bread", "butter", "milk", "eggs", "jam", "tea"]
chance = [0.5, 0.35, 0.45, 0.3, 0.15, 0.2]
onehot = pd.DataFrame({i: rng.random(300) < c for i, c in zip(items, chance)})
onehot["butter"] = onehot["butter"] | (onehot["bread"] & (rng.random(300) < 0.5))  # bread pulls butter

frequent = apriori(onehot, min_support=0.1, use_colnames=True)
rules = association_rules(frequent, num_itemsets=len(onehot), metric="lift", min_threshold=1.1)
print(rules[["antecedents", "consequents", "support", "confidence", "lift"]].round(2).to_string(index=False))
`,
    packages: ['numpy', 'pandas', 'mlxtend'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'IBM Almaden Research Center', year: 1993,
      question: 'Which items do customers of a large retailer tend to buy together in the same visit?',
      whatTheyDid: 'Agrawal, Imielinski and Swami introduced association rules over a large database of customer transactions, where each transaction is the set of items bought in one visit. They tested their rule-finding algorithm on sales data from a large retailing company.',
      sourceTitle: 'Mining Association Rules between Sets of Items in Large Databases (SIGMOD 1993)',
      sourceUrl: 'https://www.math.unipd.it/~dulli/corso04/sigmod93.pdf',
    },
    {
      kind: 'typical',
      question: 'What should the till suggest to someone who has put pasta in their basket?',
      whatTheyDid: 'A grocer mines a year of baskets for rules with at least 1% support. The rule {pasta} → {sauce} has lift 3.2, much more than chance, so the till prompts for sauce. The rule {pasta} → {bananas} has high confidence but a lift near 1, so it is dropped.',
    },
  ],
  repos: [
    { fullName: 'rasbt/mlxtend', role: 'implements', module: 'mlxtend.frequent_patterns.association_rules' },
    { fullName: 'tommyod/Efficient-Apriori', role: 'implements', module: 'efficient_apriori.apriori (returns rules)' },
  ],
  fitsWhen: ["You want rules in plain words, such as people who buy A often buy B.", "You need to filter out rules that are true only because B is popular.", "Your data is shops, web pages or support tickets."],
  assumptions: [
    { text: "Confidence alone misleads when B is in most baskets. Check the lift too." },
    { text: "The support bar is high enough that you do not get thousands of luck rules." },
    { text: "Quantity, price and timing are ignored, so it cannot tell that A comes before B." },
  ],
  alternatives: [
    { id: "apriori", pickWhen: "When you only need the list of common combinations." },
    { id: "item2vec", pickWhen: "When the catalogue is huge and rules get sparse." },
  ],
  sandbox: {
    prep: ["Make one row per order and item, with no repeated item inside an order.", "Find the common sets first with Apriori or FP-Growth.", "Set a minimum support and a minimum confidence, such as 1% and 30%."],
    kind: 'baskets', mode: 'illustrative', headline: 'lift', params: basketParams(),
    labels: { lift: 'Lift of A → B', confidence: 'Confidence', rules: 'Rules passing both bars' },
    // Illustrative: the baskets are simulated; support, confidence and lift are counted from them.
    compute: (p, rng) => {
      const b = baskets(p, rng);
      return {
        values: { lift: b.lift, confidence: b.conf, supportA: b.sA, supportB: b.sB, supportAB: b.sAB, rules: b.rules },
        chart: barsOf([['Baskets with A (%)', 100 * b.sA], ['Baskets with B (%)', 100 * b.sB], ['Baskets with both (%)', 100 * b.sAB], ['Confidence: B given A (%)', 100 * b.conf || 0]]),
      };
    },
  },
};
export default detail;
