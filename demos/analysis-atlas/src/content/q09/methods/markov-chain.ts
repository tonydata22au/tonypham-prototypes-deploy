import type { MethodDetail } from '../../types';
import { markovRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'markov-chain',
  analogy: 'Think of a board game where each square tells you where you land next, by chance. Count how often real customers moved from one step to the next and you have the board. Now you can ask: if this square were closed, how many players would still reach the finish?',
  formula: {
    latex: '\\sym{P}{P_{ij}} = \\frac{\\sym{n}{n_{ij}}}{\\sum_{k} n_{ik}}, \\qquad \\text{removal effect}(c) = 1 - \\frac{\\sym{p}{p_{\\text{conv}}^{(-c)}}}{p_{\\text{conv}}}',
    symbols: {
      P: 'The chance of moving from step i to step j in one move',
      n: 'The number of times people moved from step i to step j in your data',
      p: 'The chance that a journey ends in a conversion when channel c is taken out of the chain',
    },
    substituted: (o) => `\\text{conversion chance} = ${tex(o.values.rate, 1)}\\%,\\ \\text{first channel credit} = ${tex(o.values.share1, 0)}\\%`,
  },
  howToUse: {
    inputs: ['One ordered list of steps (pages, channels or touchpoints) per person', 'A flag for each list: did it end in the goal, such as a purchase, or not', 'Enough journeys that each move has been seen many times'],
    steps: [
      'Write each journey as: start, step 1, step 2, and so on, then either "converted" or "left".',
      'Count every move from one step to the next and divide by the count of moves out of that step. This gives the transition table.',
      'Work out the overall chance of converting from the table. Then remove one channel at a time (moves into it end as "left") and recompute.',
      'Scale the drop for each channel to 100% across channels. That share is its credit.',
    ],
  },
  keyMetrics: [
    { name: 'Transition probability', range: '0 to 1', meaning: 'The chance of moving from one step to the next. Each row of the table adds up to 1.' },
    { name: 'Removal effect', range: '0 to 100%', meaning: 'How much the overall chance of converting falls if the channel is removed. A big drop means the channel is hard to replace.' },
    { name: 'Overall conversion chance', range: '0 to 1', meaning: 'The chance that a journey ends in a conversion, from the chain. It should be close to the real conversion rate.' },
  ],
  benefits: [
    'It uses the order of steps, which first-touch and last-touch rules ignore.',
    'The transition table is easy to draw and explain to a team.',
    'Removing a channel answers a clear question: what if we lost this one?',
    'It runs on journey logs you probably already have.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the first channel earns 45% or more of the credit', metric: 'share1', op: 'gte', value: 45, means: 'the first channel is hard to replace: journeys that lose it convert much less than a fair third would suggest' },
      { when: 'the first channel earns less than 45% of the credit', metric: 'share1', op: 'lt', value: 45, means: 'credit is spread across the channels: no single channel stands out' },
    ],
    answerTheQuestion: 'Channels with a large removal effect are doing real work in the journey. Compare them with last-touch credit: a channel that scores higher here than on last touch is helping earlier in the journey.',
    nextAction: 'Test the finding by pausing or cutting spend on one channel in a region and watching conversions, because the chain only reads what happened in the past.',
  },
  fitsWhen: [
    'The order of touches matters to how you give credit.',
    'You want to ask "what if we lost this channel?".',
    'You already hold journey logs, one list of steps per person.',
  ],
  assumptions: [
    { text: 'Use at least about 200 journeys, so each move is seen many times.' },
    { text: 'Each journey is an ordered list of steps that ends as converted or left.' },
    { text: 'Only tracked journeys count: offline touchpoints and blocked cookies are missing.' },
  ],
  alternatives: [
    { id: 'shapley-attribution', pickWhen: 'When order does not matter and you want credit that adds up exactly.' },
    { id: 'marketing-mix-model', pickWhen: 'When you have only weekly totals of spend and sales, not journeys.' },
    { id: 'markov-attribution', pickWhen: 'When you want to credit each channel by the conversions lost if it is removed.' },
  ],
  cues: { sql: `SELECT step AS from_step, next_step AS to_step, COUNT(*) AS moves
FROM (SELECT step, LEAD(step) OVER (PARTITION BY journey_id ORDER BY event_time) AS next_step
      FROM touches) t
WHERE next_step IS NOT NULL GROUP BY 1, 2;` },
  watchOutFor: [
    'A first-order chain forgets the past: it only knows the last step. Real journeys with memory need longer chains.',
    'Rare moves have noisy chances. Merge steps or collect more journeys before trusting them.',
    'It sees only journeys that were tracked. Offline touchpoints and blocked cookies are missing.',
    'Removal effects show association in your data. They are not proof that a channel caused the sale.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
channels = ["Search", "Email", "Social"]
journeys = []
for _ in range(2000):
    path = [channels[i] for i in rng.integers(0, 3, size=int(rng.integers(1, 4)))]
    p_conv = 0.06 + (0.2 if "Search" in path else 0.0)    # Search is planted as the real driver
    journeys.append((path, rng.random() < p_conv))

states = ["start"] + channels
idx = {s: i for i, s in enumerate(states)}

def conversion_prob(removed=None):
    n = len(states)
    Q = np.zeros((n, n))        # chance of moving between steps
    out = np.zeros(n)           # all moves out of each step, including to "converted" and "left"
    to_conv = np.zeros(n)
    for path, conv in journeys:
        seq = ["start"] + path
        for a, b in zip(seq[:-1], seq[1:]):
            out[idx[a]] += 1
            if b != removed:    # a move into the removed channel counts as "left"
                Q[idx[a], idx[b]] += 1
        out[idx[seq[-1]]] += 1
        if conv:
            to_conv[idx[seq[-1]]] += 1
    out = np.where(out > 0, out, 1)
    return np.linalg.solve(np.eye(n) - Q / out[:, None], to_conv / out)[0]   # chance to end in a conversion

base = conversion_prob()
print("conversion chance:", round(base, 3))
effects = {c: 1 - conversion_prob(c) / base for c in channels}
total = sum(effects.values())
for c, e in effects.items():
    print(f"{c}: removal effect {e:.2f}, credit {100 * e / total:.0f}%")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'University of Passau and ETH Zurich', year: 2016,
      question: 'How much does each online channel contribute along a customer journey, and how do channels influence each other?',
      whatTheyDid: 'Anderl and co-authors modelled customer paths as first- and higher-order Markov walks and applied the framework to four large customer-level datasets from different industries, comparing with heuristics such as last click.',
      sourceTitle: 'Mapping the customer journey: lessons learned from graph-based online attribution modeling (IJRM)',
      sourceUrl: 'https://ideas.repec.org/a/eee/ijrema/v33y2016i3p457-474.html',
    },
    {
      kind: 'typical',
      question: 'Which channels deserve credit for sign-ups when customers touch three or four of them first?',
      whatTheyDid: 'A marketing analyst writes out each customer path, such as Social, Email, Search, then Sign-up. They build the transition table, remove each channel in turn, and find that removing Email cuts sign-ups far more than last-touch credit suggested. They then test this by pausing Email in one region.',
    },
  ],
  repos: [
    { fullName: 'jerednel/markov-chain-attribution', role: 'implements', module: 'markov_model_attribution.run_model' },
    { fullName: 'DavideAltomare/ChannelAttribution', role: 'implements', module: 'ChannelAttribution.markov_model' },
  ],
  sandbox: {
    prep: ['Order each journey\'s touches by time.', 'Give steps that mean the same thing one name.', 'Mark each journey converted or not, and drop duplicate journeys.'],
    sliderHelp: {
      n: { meaning: 'How many customer journeys the data holds.', fromData: 'Count the distinct journey ids, one per customer or visit.' },
      base: { meaning: 'How often a journey ends in a sale with no extra help.', fromData: 'Divide the journeys marked converted by all journeys, using your converted yes/no column.' },
      lift: { meaning: 'How much more often journeys convert when Search is part of them.', fromData: 'Compare the converted share of journeys with Search to those without, in the channel column.' },
      len: { meaning: 'The largest number of touches one journey has.', fromData: 'Count the touches per journey id and read off the typical largest value.' },
    },
    kind: 'markov-chain', mode: 'real', headline: 'share1',
    params: [
      slider('n', 'Customer journeys', 200, 1500, 100, 800),
      slider('base', 'Chance a journey converts with no help', 0.02, 0.2, 0.02, 0.06),
      slider('lift', 'Extra chance when Search is in the journey', 0, 0.4, 0.05, 0.2),
      slider('len', 'Most touches in a journey', 2, 5, 1, 3),
    ],
    labels: { share1: 'Credit to Search from the Markov chain (%)', share2: 'Credit to Email (%)', share3: 'Credit to Social (%)', last1: 'Last-touch credit to Search (%)', last2: 'Last-touch credit to Email (%)', last3: 'Last-touch credit to Social (%)', rate: 'Chance a journey converts (%)', conversions: 'Conversions' },
    compute: markovRun,
  },
};
export default detail;
