import type { MethodDetail } from '../../types';
import { prefixRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'prefixspan',
  analogy: 'Imagine reading thousands of shopping receipts in time order and highlighting every run of items that many shoppers buy in the same order, such as tea, then a mug, then biscuits. PrefixSpan does this fast. It takes a start, finds who continues it, and only looks deeper at starts that many people share.',
  formula: {
    latex: '\\text{support}(\\sym{s}{s}) = \\frac{\\bigl|\\{\\, \\sym{S}{S_j} : s \\sqsubseteq S_j \\,\\}\\bigr|}{\\sym{N}{N}} \\ \\ge\\ \\sym{m}{\\sigma_{\\min}}',
    symbols: {
      s: 'A pattern: a short list of actions in a given order, such as view, add to cart, buy. Other actions may sit in between',
      S: 'One person\'s full sequence of actions, in time order',
      N: 'The number of sequences, one per person or session',
      m: 'The minimum support you set: only patterns that at least this share of sequences contain are kept',
    },
    substituted: (o) => `\\text{support} = ${tex(o.values.support, 0)}\\%`,
  },
  howToUse: {
    inputs: ['One ordered list of actions per person or session, such as page views or purchases', 'A minimum support, for example 5% of sessions', 'A maximum pattern length, so that the output stays readable'],
    steps: [
      'Group events by person or session and sort them by time, so each person has one list of actions.',
      'Set a minimum support. Start high, such as 20%, and lower it until the list of patterns is useful.',
      'Run PrefixSpan to list every pattern that meets the minimum support, with its count.',
      'Sort by support and length, drop patterns of one action, and look for sequences that lead to the outcome you care about.',
    ],
  },
  keyMetrics: [
    { name: 'Support', range: '0 to 100%', meaning: 'The share of sequences that contain the pattern. A higher support means a more common habit.' },
    { name: 'Pattern length', range: '1 or more actions', meaning: 'How many actions the pattern holds. Longer patterns are more specific and rarer.' },
    { name: 'Number of patterns found', range: '0 or more', meaning: 'It grows quickly as you lower the minimum support. Thousands of patterns means the cut-off is too low.' },
  ],
  benefits: [
    'It finds common routes without you naming them first.',
    'It is much faster than checking every possible pattern, because it only grows patterns that are already common.',
    'The output is easy to read: a short list of steps and how many people took them.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the planted pattern\'s support is at or above the minimum support', metric: 'margin', op: 'gte', value: 0, means: 'the miner lists the pattern, so the habit shows up in the results' },
      { when: 'the planted pattern\'s support is below the minimum support', metric: 'margin', op: 'lt', value: 0, means: 'the miner does not list the pattern: lower the minimum support if the habit matters' },
    ],
    answerTheQuestion: 'A pattern with high support is a route that many people really take. Patterns below your cut-off are not reported, even if they matter to a small, valuable group.',
    nextAction: 'Take the top patterns and compare people who follow them with people who do not on the outcome you care about, such as buying or leaving.',
  },
  fitsWhen: [
    'You want common routes found without naming them first.',
    'Your log is large and you need a fast search.',
    'You want a short, readable list of steps with counts.',
  ],
  assumptions: [
    { text: 'Each person or session has one list of actions, sorted by time.' },
    { text: 'Use at least about 100 sessions, so a 5% minimum support means 5 or more sessions.' },
    { text: 'You set the minimum support: too high hides real habits and too low floods the list.' },
  ],
  alternatives: [
    { id: 'markov-chain', pickWhen: 'When you need the chance of moving from one step to the next, not whole sequences.' },
    { id: 'process-mining', pickWhen: 'When you have case ids and time stamps and want the full flow with waiting times.' },
  ],
  watchOutFor: [
    'Common does not mean important. The most frequent patterns are often just the home page and the search page.',
    'The minimum support decides everything. Too high hides real habits and too low floods you with noise.',
    'Order matters but gaps are allowed, so a pattern can match people who did other things in between.',
    'It finds associations in order, not causes. A pattern before cancelling does not mean it made people cancel.',
  ],
  python: {
    snippet: `import numpy as np
from prefixspan import PrefixSpan

rng = np.random.default_rng(42)
actions = ["home", "search", "product", "cart", "pay", "help"]
sessions = []
for _ in range(300):
    n = int(rng.integers(4, 9))
    seq = [actions[i] for i in rng.integers(0, len(actions), size=n)]
    if rng.random() < 0.25:                      # a planted habit: product, then pay later on
        seq.insert(1, "product")
        seq.append("pay")
    sessions.append(seq)

ps = PrefixSpan(sessions)
for support, pattern in ps.topk(8):              # the 8 most common patterns
    print(f"{support:4d} sessions ({support / len(sessions):.0%}): {' -> '.join(pattern)}")
print("patterns with at least 25% support:", len(ps.frequent(75)))
`,
    packages: ['numpy', 'prefixspan'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'What do customers who cancel have in common in the weeks before they cancel?',
      whatTheyDid: 'An analyst lists each cancelling customer\'s last 30 days of actions in time order and runs PrefixSpan with a 10% minimum support. A pattern such as "billing page, help article, support chat" appears in 18% of cancellations. The team writes a better billing help article and watches that pattern.',
    },
  ],
  repos: [
    { fullName: 'chuanconggao/PrefixSpan-py', role: 'implements', module: 'prefixspan.PrefixSpan' },
    { fullName: 'apache/spark', role: 'implements', module: 'pyspark.ml.fpm.PrefixSpan', note: 'For sequences too large for one machine.' },
  ],
  sandbox: {
    prep: ['Sort each session\'s actions by time.', 'Remove repeated clicks that log the same action twice.', 'Drop sessions with only one action.'],
    sliderHelp: {
      sessions: { meaning: 'How many sessions or visits the action log covers.', fromData: 'Count the distinct session ids in your event table after removing duplicates.' },
      share: { meaning: 'What share of sessions follow the habit you are looking for.', fromData: 'Count the sessions that contain the habit, then divide by all sessions.' },
      len: { meaning: 'How many actions each session holds.', fromData: 'Count the events per session id and take the typical value.' },
      minSupport: { meaning: 'The smallest share of sessions a pattern must appear in to be listed.', fromData: 'Choose it as a share of your session count; start high and lower it.' },
    },
    kind: 'prefixspan', mode: 'illustrative', headline: 'margin',
    params: [
      slider('sessions', 'Sessions in the log', 100, 600, 50, 300),
      slider('share', 'Share of sessions that follow the planted habit', 0.05, 0.6, 0.05, 0.25),
      slider('len', 'Actions per session', 4, 12, 1, 6),
      slider('minSupport', 'Minimum support (% of sessions)', 5, 50, 5, 20),
    ],
    labels: { margin: 'Support minus the cut-off (points)', support: 'Support of the planted pattern (%)', baseline: 'Minimum support (%)' },
    // Illustrative: the support of the planted pattern is counted on the simulated sessions, but the miner itself is not run and is not tested against the Python package.
    compute: prefixRun,
  },
};
export default detail;
