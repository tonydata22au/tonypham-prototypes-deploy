import type { MethodDetail } from '../../types';
import { shapleyRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'shapley-attribution',
  analogy: 'Three friends cook a dinner together and win a prize. Who earns how much? Try every order they could have arrived in, and note what each person added when they walked in. Average over all the orders. That average is each friend\'s fair share. Channels that work together on a sale are the friends.',
  formula: {
    latex: '\\sym{phi}{\\phi_i} = \\sum_{\\sym{S}{S} \\subseteq N \\setminus \\{i\\}} \\frac{|S|!\\,(|N|-|S|-1)!}{|N|!}\\,\\bigl[\\sym{v}{v}(S \\cup \\{i\\}) - v(S)\\bigr]',
    symbols: {
      phi: 'The credit given to channel i: its average added value over every order of arrival',
      S: 'A team of channels that does not include channel i',
      v: 'The value of a team: for example the conversions earned by journeys that use only those channels',
    },
    substituted: (o) => `\\text{total} = ${tex(o.values.total, 1)},\\ \\text{credit}_A = ${tex(o.values.credit1, 1)}`,
  },
  howToUse: {
    inputs: ['Journeys with the set of channels each one touched', 'Whether each journey converted', 'A short list of channels (about 10 or fewer), because the work doubles with every channel added'],
    steps: [
      'Define the value of a team of channels, for example the conversion rate of journeys that touched exactly those channels.',
      'For each channel, find what it adds when it joins each possible team of the others.',
      'Weigh and average those additions over all orders, which is what the formula does. Use sampling when you have more than about 10 channels.',
      'Check that the credits add up to the value of all channels together, then compare them with last-click credit.',
    ],
  },
  keyMetrics: [
    { name: 'Shapley credit', range: '0 or more; adds up to the total', meaning: 'A channel\'s fair share of the total conversions or value.' },
    { name: 'Credit share', range: '0 to 100%', meaning: 'The credit divided by the total. Compare it with the channel\'s share of spend.' },
    { name: 'Gap to last-click share', range: 'percentage points', meaning: 'How much more or less credit a channel gets than under last-click. A large gap shows where the old rule misleads.' },
  ],
  benefits: [
    'Fair by design: credits add up exactly to the total and equal channels get equal credit.',
    'It gives credit to channels that work in the middle of the journey, not only the last click.',
    'The rule is easy to defend: it is the average over every order of arrival.',
  ],
  interpretingResults: {
    rules: [
      { when: 'one channel holds 50% or more of the credit', metric: 'topShare', op: 'gte', value: 50, means: 'one channel carries most of the value: check whether you are spending in line with that' },
      { when: 'no channel holds 50% of the credit', metric: 'topShare', op: 'lt', value: 50, means: 'credit is spread across the channels: they work as a team and no one is a clear star' },
    ],
    answerTheQuestion: 'Each channel gets the credit that it earns on average, across every order it could join in. Use the shares to decide where to move budget, and compare them with last-click shares to see which channels were being undervalued.',
    nextAction: 'Run a small holdout test (cut spend on one channel in one region) to confirm the credit before you move large budgets.',
  },
  fitsWhen: [
    'You need credit that adds up exactly to the total.',
    'Channels that work in the middle of the journey should earn credit.',
    'You must defend the rule to a sceptical team.',
  ],
  assumptions: [
    { text: 'Use at least about 300 journeys, so rare channel combinations still have data.' },
    { text: 'Keep the list to about 10 channels or fewer: the work doubles with each one.' },
    { text: 'The classic version ignores order: a first touch counts the same as a last touch.' },
  ],
  alternatives: [
    { id: 'markov-chain', pickWhen: 'When the order of touches matters to your question.' },
    { id: 'marketing-mix-model', pickWhen: 'When you have only weekly totals of spend and sales, not journeys.' },
  ],
  watchOutFor: [
    'The value of a team of channels must be estimated from your data. Rare teams give noisy values.',
    'The classic version ignores order. A channel that always comes first is treated like one that always comes last.',
    'The work doubles with each channel, so large channel lists need sampling.',
    'Fair credit is not causal credit. A channel can look valuable only because it reaches people who would buy anyway.',
  ],
  python: {
    snippet: `from itertools import permutations
import numpy as np

# Value of every team of channels: bit 0 = A, bit 1 = B, bit 2 = C
w = np.array([8.0, 5.0, 3.0])        # what each channel earns alone
overlap = 0.2                         # channels that overlap lose part of the smaller value

def value(mask):
    on = [i for i in range(3) if mask >> i & 1]
    total = w[on].sum()
    for a in range(len(on)):
        for b in range(a + 1, len(on)):
            total -= overlap * min(w[on[a]], w[on[b]])
    return total

credit = np.zeros(3)
orders = list(permutations(range(3)))
for order in orders:                  # every order the channels could arrive in
    mask = 0
    for i in order:
        credit[i] += value(mask | 1 << i) - value(mask)   # what channel i adds on arrival
        mask |= 1 << i
credit /= len(orders)

for name, c in zip("ABC", credit):
    print(f"channel {name}: credit {c:.2f} ({100 * c / credit.sum():.0f}%)")
print("credits add up to the full team:", round(credit.sum(), 4), "=", round(value(7), 4))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Zhao, Mahboobi and Bagheri (online advertising study)', year: 2018,
      question: 'How much credit should each advertising channel get for conversions?',
      whatTheyDid: 'The authors treated channels as players in a cooperative game, used the Shapley value to split credit, and illustrated it on a real online advertising campaign dataset.',
      sourceTitle: 'Shapley Value Methods for Attribution Modeling in Online Advertising (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1804.05327',
    },
    {
      kind: 'typical',
      question: 'Search, Email and Social all touch most buyers. How should we split next quarter\'s budget?',
      whatTheyDid: 'An analyst counts conversions for every mix of the three channels, then gives each channel its average added value across all arrival orders. Last-click gave Search 70% of the credit; Shapley gives it 45% and raises Email to 35%. The team moves a small test budget towards Email and measures the result.',
    },
  ],
  repos: [
    { fullName: 'ianchute/shapley-attribution', role: 'implements', module: 'shapley_attribution.MonteCarloShapleyAttribution' },
  ],
  sandbox: {
    prep: ['Turn each journey into the set of channels it touched.', 'Mark each journey converted or not.', 'Merge rare channels into one group.'],
    sliderHelp: {
      a: { meaning: 'The conversions earned by journeys that touched only this channel.', fromData: 'Count conversions among journeys whose channel column holds only this channel.' },
      b: { meaning: 'The conversions earned by journeys that touched only this channel.', fromData: 'Count conversions among journeys whose channel column holds only this channel.' },
      c: { meaning: 'The conversions earned by journeys that touched only this channel.', fromData: 'Count conversions among journeys whose channel column holds only this channel.' },
      overlap: { meaning: 'How much two channels reaching the same people cut each other\'s value.', fromData: 'Count conversions in journeys whose channel column holds both channels, and compare with the sum of each channel\'s solo conversions.' },
    },
    kind: 'shapley-attribution', mode: 'real', headline: 'topShare',
    params: [
      slider('a', 'Value of channel A alone', 0, 10, 1, 8),
      slider('b', 'Value of channel B alone', 0, 10, 1, 5),
      slider('c', 'Value of channel C alone', 0, 10, 1, 3),
      slider('overlap', 'How much overlapping channels cut each other\'s value', 0, 0.5, 0.05, 0.2),
    ],
    labels: { topShare: 'Credit share of the top channel (%)', share1: 'Credit share: A (%)', share2: 'Credit share: B (%)', share3: 'Credit share: C (%)', solo1: 'Share by standalone value: A (%)', total: 'Value of all channels together' },
    compute: shapleyRun,
  },
};
export default detail;
