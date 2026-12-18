import type { MethodDetail, SliderSpec } from '../../types';
import { tableChart } from '../../q02/sim';
import { CHANNELS, heuristicCredits, markovCredits, shares, simulateJourneys } from '@/lib/stats/rb6a';
import { tex } from '../sim';

const s = (key: string, label: string, min: number, max: number, step: number, def: number, meaning: string, fromData: string): SliderSpec =>
  ({ key, label, min, max, step, default: def, meaning, fromData });

const detail: MethodDetail = {
  id: 'markov-attribution',
  analogy: 'Picture a shopping centre with four entrances and one till. Count how many shoppers reach the till. Now close one entrance, so everyone who would have used it goes home. The more sales vanish, the more credit that entrance gets.',
  formula: {
    latex: '\\text{credit}_c = \\frac{\\sym{e}{e_c}}{\\sum_{d} e_d} \\times \\sym{T}{T}, \\qquad e_c = \\sym{p}{p_{\\text{all}}} - \\sym{q}{p_{-c}}',
    symbols: {
      e: 'The removal effect of channel c: how much the chance of converting falls when c is taken out',
      T: 'The total number of conversions in your data',
      p: 'The chance that a journey ends in a conversion, from the chain built on all channels',
      q: 'The same chance with channel c removed, which means every move into c ends as "no conversion"',
    },
    substituted: (o) => `\\text{chain conversion chance} = ${tex(o.values.pModel, 1)}\\%,\\ \\text{largest gap to last touch} = ${tex(o.values.gap, 1)}\\text{ points}`,
  },
  howToUse: {
    inputs: ['One row per customer journey: the ordered list of channels the person touched', 'A yes/no flag: did the journey end in the goal, such as a purchase', 'At least about 500 journeys (a rule of thumb), so each move from one step to the next is seen many times'],
    steps: [
      'Write each journey as: start, channel 1, channel 2, and so on, then either "converted" or "no conversion".',
      'Count every move from one step to the next and divide by all moves out of that step. This is the transition table.',
      'From the table, work out the chance that a journey from start ends in a conversion. Do it again for each channel with that channel removed: moves into it end as "no conversion".',
      'The drop for a channel is its removal effect. Divide each effect by the sum of all effects and multiply by total conversions. The credits add up to the conversions.',
    ],
  },
  keyMetrics: [
    { name: 'Removal effect', range: '0 to 1 (as a chance)', meaning: 'How far the chance of converting falls when one channel is removed. A big drop means the journeys depend on that channel.' },
    { name: 'Credit', range: '0 to the number of conversions', meaning: 'The channel\'s removal effect as a share of all effects, times total conversions. Credits add up to the conversions.' },
    { name: 'Gap to last touch', range: '0 to 100 points', meaning: 'For one channel, the difference between its share here and its share under last touch. A big gap shows where the two methods tell different stories.' },
  ],
  benefits: [
    'It uses the order of touches, which the fixed first, last and linear rules ignore.',
    'Removing a channel answers a clear question: how many sales would we lose without it?',
    'Journeys that did not convert count too, so it uses more of your data than the fixed rules do.',
    'It runs on journey logs you probably already hold.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, some channel\'s share differs by 10 points or more from its last-touch share', metric: 'gap', op: 'abs-gte', value: 10, means: 'the chain and last touch tell different stories: some channel is needed in journeys without being the last touch, or the reverse' },
      { when: 'as a rough guide, no channel\'s share differs by 10 points or more from its last-touch share', metric: 'gap', op: 'abs-lt', value: 10, means: 'the chain and last touch broadly agree: the last touch is already a fair guide for these journeys' },
    ],
    answerTheQuestion: 'A channel with a large removal effect is one many converting journeys pass through. Compare each share with its last-touch share. A channel that scores higher here is helping earlier in the journey.',
    nextAction: 'Test the finding by pausing or cutting one channel in one region and watching conversions, because the chain only reads what happened in the past.',
  },
  fitsWhen: [
    'The order of touches matters to how you give credit.',
    'You want to ask "what if we lost this channel?".',
    'You hold journey logs for both converting and non-converting customers, at least about 500 journeys.',
  ],
  assumptions: [
    { text: 'One row is one customer journey: an ordered list of channels that ends as converted or not. At least about 500 journeys is a rule of thumb.' },
    { text: 'A first-order chain looks only at the previous step. It ignores order beyond that, such as what came two touches earlier.' },
    { text: 'Only tracked journeys count: offline touches and blocked cookies are missing.' },
  ],
  alternatives: [
    { id: 'markov-chain', pickWhen: 'When you want the general idea of a chain of steps and its transition table, not only channel credit.' },
    { id: 'heuristic-attribution', pickWhen: 'When you need a simple fixed rule, such as first, last or equal share, to compare against.' },
    { id: 'shapley-attribution', pickWhen: 'When order does not matter and you want credit that adds up exactly from channel combinations.' },
  ],
  cues: { tool: 'The ChannelAttribution package for R and Python has a Markov model that returns removal effects; set out_more to see the transition table.' },
  watchOutFor: [
    'A first-order chain ignores order beyond the previous step. Journeys where the third touch depends on the first need a higher-order chain.',
    'Any channel that sits on a converting path gets a removal effect, even if it adds nothing. A channel that only fills the early steps can look needed.',
    'Rare moves have noisy chances. Merge channels or collect more journeys before you trust small credits.',
    'Removal effects describe the past data. They do not prove a channel caused the sale.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
channels = ["Social", "Display", "Email", "Search"]
k = len(channels)
journeys = []
for _ in range(1500):
    length = int(rng.integers(1, 5))
    path = []
    for t in range(length):
        if t == 0:   # most journeys open on an awareness channel
            path.append(int(rng.integers(0, 2)) if rng.random() < 0.6 else int(rng.integers(0, 4)))
        else:        # later touches are mostly Email or Search
            path.append(int(rng.integers(2, 4)) if rng.random() < 0.7 else int(rng.integers(0, 4)))
    p = 0.03 + 0.15 * (3 in path) + 0.075 * (2 in path) + 0.0375 * (0 in path)   # Search is planted as the best closer
    journeys.append((path, rng.random() < p))

# Count moves: states 0 = start, 1..k = channels, then two ends: k + 1 = converted, k + 2 = no conversion
counts = np.zeros((k + 1, k + 3))
for path, conv in journeys:
    seq = [0] + [c + 1 for c in path]
    for a, b in zip(seq[:-1], seq[1:]):
        counts[a, b] += 1
    counts[seq[-1], k + 1 if conv else k + 2] += 1

def conversion_chance(removed=None):
    c = counts.copy()
    if removed is not None:              # moves into the removed channel end as "no conversion"
        c[:, k + 2] += c[:, removed + 1]
        c[:, removed + 1] = 0
    p = np.divide(c, c.sum(axis=1, keepdims=True), out=np.zeros_like(c), where=c.sum(axis=1, keepdims=True) > 0)
    Q, R = p[:, : k + 1], p[:, k + 1 :]
    return (np.linalg.inv(np.eye(k + 1) - Q) @ R)[0, 0]   # chance to end in a conversion from start

base = conversion_chance()
effects = np.array([base - conversion_chance(i) for i in range(k)])
total = sum(conv for _, conv in journeys)
credit = effects / effects.sum() * total
print("conversions:", total, " chain chance:", round(base, 4), " observed rate:", round(total / len(journeys), 4))
for c, e, v in zip(channels, effects, credit):
    print(f"{c}: removal effect {e:.4f}, credit {v:.1f} ({100 * v / total:.0f}%)")
print("credits add up to", round(credit.sum(), 6))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which channel do we lose the most without, when customers touch three or four channels before buying?',
      whatTheyDid: 'An analyst writes each customer path as start, channels, then converted or not. They build the transition table, remove each channel in turn and find that removing Email cuts sales by more than last-touch credit suggested. They then test this by pausing Email in one region.',
    },
    {
      kind: 'typical',
      question: 'Why does our paid search report show most of the credit, yet sales fall when we cut social?',
      whatTheyDid: 'A marketing team compares the removal-effect share of each channel with its last-touch share. Social scores much higher on removal effect, because many converting journeys pass through it early. They keep social spend and test a cut in one region.',
    },
  ],
  repos: [
    { fullName: 'DavideAltomare/ChannelAttribution', role: 'implements', module: 'ChannelAttribution.markov_model', note: 'Python and R package: a k-order Markov model that can return removal effects and the transition table.' },
    { fullName: 'jerednel/markov-chain-attribution', role: 'implements', module: 'markov_model_attribution.run_model', note: 'A first-order Markov chain that reallocates conversions, following Anderl and co-authors.' },
  ],
  keyPaper: { title: 'Mapping the customer journey: Lessons learned from graph-based online attribution modeling', authors: 'Eva Anderl, Ingo Becker, Florian von Wangenheim, Jan Hendrik Schumann', year: 2016, url: 'https://ideas.repec.org/a/eee/ijrema/v33y2016i3p457-474.html' },
  sandbox: {
    kind: 'markov-attribution', mode: 'real', headline: 'gap',
    prep: ['Order each journey\'s touches by time and give channels that mean the same thing one name.', 'Mark each journey converted or not, and keep the journeys that did not convert.', 'Keep one row per customer journey, then count the converted ones.'],
    params: [
      s('n', 'Customer journeys', 200, 3000, 100, 1500, 'How many customer journeys the data holds, converted or not.', 'Count the distinct journey ids in your touch log, one per customer or visit.'),
      s('len', 'Most touches in a journey', 2, 6, 1, 4, 'The largest number of touches one journey has.', 'Count touches per journey id and read off the largest value you see.'),
      s('base', 'Chance a journey converts with no help', 0.01, 0.1, 0.01, 0.03, 'How often a journey ends in a sale even without the helpful channels.', 'Divide the converted journeys that contain only Display touches by all such journeys, using your converted yes/no column.'),
      s('boost', 'Extra chance when Search is in the journey', 0, 0.3, 0.05, 0.15, 'How much more often journeys convert when Search is part of them. Email adds half of it and Social a quarter.', 'Compare the converted share of journeys with Search to those without, in your channel column.'),
      s('open', 'Share of journeys that open on Social or Display', 0, 1, 0.1, 0.6, 'How often a journey starts on an awareness channel instead of any channel.', 'Take the share of journeys whose first touch is Social or Display, using the first channel per journey id, then compute 2 × share − 1 (use 0 if the share is 0.5 or less). The sandbox also starts half of the other journeys on those two channels.'),
    ],
    labels: {
      conversions: 'Conversions', rate: 'Observed conversion rate (%)', pModel: 'Conversion chance in the chain (%)', gap: 'Largest gap between Markov and last-touch share (points)',
      ...Object.fromEntries(CHANNELS.flatMap((c, i) => [[`mk${i}`, `Markov credit to ${c} (%)`], [`last${i}`, `Last-touch credit to ${c} (%)`]])),
    },
    compute: (p, rng) => {
      const js = simulateJourneys({ n: p.n, len: p.len, base: p.base, boost: p.boost, open: p.open }, () => rng.next());
      const m = markovCredits(js, 4), mk = shares(m.credits), last = shares(heuristicCredits(js, 4).last);
      const values: Record<string, number> = {
        conversions: m.conversions, rate: js.length ? (100 * m.conversions) / js.length : 0, pModel: 100 * m.pAll,
        gap: Math.max(...mk.map((v, i) => Math.abs(v - last[i]))),
      };
      CHANNELS.forEach((_, i) => { values[`mk${i}`] = mk[i]; values[`last${i}`] = last[i]; });
      return { values, chart: tableChart(['Channel', 'Markov credit (%)', 'Last touch (%)'], CHANNELS.map((c, i) => [c, mk[i].toFixed(1), last[i].toFixed(1)])) };
    },
  },
};
export default detail;
