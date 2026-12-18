import type { MethodDetail, SliderSpec } from '../../types';
import { tableChart } from '../../q02/sim';
import { CHANNELS, heuristicCredits, shares, simulateJourneys } from '@/lib/stats/rb6a';
import { tex } from '../sim';

const s = (key: string, label: string, min: number, max: number, step: number, def: number, meaning: string, fromData: string): SliderSpec =>
  ({ key, label, min, max, step, default: def, meaning, fromData });

const detail: MethodDetail = {
  id: 'heuristic-attribution',
  analogy: 'Think of a relay race and a prize for the team. One rule gives it all to the first runner, another to the last runner, a third splits it evenly. All three are fair-sounding, yet the runners get very different prizes from the same race.',
  formula: {
    latex: '\\sym{C}{C_c} = \\sum_{j\\ \\text{converted}} \\sym{w}{w_{jc}}, \\qquad w^{\\text{first}}_{jc} = 1 \\text{ if } c \\text{ opens journey } j,\\quad w^{\\text{last}}_{jc} = 1 \\text{ if } c \\text{ closes it},\\quad w^{\\text{linear}}_{jc} = \\frac{\\sym{m}{m_{jc}}}{\\sym{L}{L_j}}',
    symbols: {
      C: 'The conversions credited to channel c, added over every journey that ended in a conversion',
      w: 'The share of one conversion that journey j gives to channel c under the rule you picked (otherwise 0)',
      m: 'How many touches of channel c journey j has',
      L: 'The total number of touches in journey j',
    },
    substituted: (o) => `\\text{largest gap between rules} = ${tex(o.values.gap, 1)}\\text{ points},\\ \\text{conversions shared out} = ${tex(o.values.conversions, 0)}`,
  },
  howToUse: {
    inputs: ['One row per customer journey: the ordered list of channels the person touched', 'A yes/no flag: did the journey end in the goal, such as a purchase', 'At least about 100 journeys (a rule of thumb), so each channel appears in several'],
    steps: [
      'Keep only the journeys that converted. Each one hands out one conversion in total.',
      'First touch: give that conversion to the first channel in the journey. Last touch: give it to the final channel.',
      'Linear: split the conversion equally across all touches. A channel touched twice gets two shares.',
      'Add the credit per channel for each rule and put the three columns side by side. The gaps show how much your answer depends on the rule.',
    ],
  },
  keyMetrics: [
    { name: 'Credit per channel', range: '0 to the number of conversions', meaning: 'The conversions one rule hands to a channel. Each rule\'s credits add up to the total conversions.' },
    { name: 'Share of credit', range: '0 to 100%', meaning: 'A channel\'s credit divided by all conversions. This is the figure to compare across rules.' },
    { name: 'Gap between rules', range: '0 to 100 points', meaning: 'For one channel, its highest share minus its lowest share across the three rules. A big gap means the rule choice changes its story.' },
  ],
  benefits: [
    'The rules take a minute to explain, so anyone in a meeting can check them.',
    'They need only the channel order and a converted flag, with no model to fit.',
    'They are the defaults many ad tools report, so you can reproduce a tool\'s numbers.',
    'Putting the rules side by side shows why two tools give different credit for the same ads.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, a channel\'s share differs by 10 points or more between the rules', metric: 'gap', op: 'gte', value: 10, means: 'the rules tell different stories: the rule you pick decides which channel looks best, so do not quote one rule alone' },
      { when: 'as a rough guide, no channel\'s share differs by 10 points or more between the rules', metric: 'gap', op: 'lt', value: 10, means: 'the rules broadly agree: the order of touches matters little for these journeys, so any of them gives a similar picture' },
    ],
    answerTheQuestion: 'A channel that does well on first touch but poorly on last touch opens journeys. One that does well on last touch closes them. Linear sits between the two. None of the three says which channel caused the sale.',
    nextAction: 'Show the three columns together. If they disagree about a channel, test it directly, for example by pausing it in one region, or try a model that learns from the data, such as the Markov removal effect.',
  },
  fitsWhen: [
    'You need to explain why two tools report different credit for the same campaigns.',
    'You want a plain baseline before trying a model-based method.',
    'You have one ordered list of channels per customer journey and a converted flag.',
  ],
  assumptions: [
    { text: 'One row is one customer journey, with the touches in time order. At least about 100 journeys is a rule of thumb.' },
    { text: 'Touches are tracked and named the same way in every journey: offline touches and blocked cookies are missing.' },
    { text: 'Each rule is a choice, not a fact. None of them measures what a channel caused.' },
  ],
  alternatives: [
    { id: 'shapley-attribution', pickWhen: 'When you want credit that fairly splits the gain from channels working together, not a fixed rule.' },
    { id: 'markov-attribution', pickWhen: 'When the order of touches matters and you want to credit each channel by the conversions lost if it were removed.' },
    { id: 'marketing-mix-model', pickWhen: 'When you have only weekly totals of spend and sales, not journeys.' },
  ],
  cues: {
    tool: 'Many analytics tools report these as "last click" and "first click" or "first touch" attribution; a spreadsheet pivot of first and last channel per journey gives the same counts.',
    sql: `SELECT first_channel, last_channel, COUNT(*) AS conversions
FROM (SELECT journey_id,
             FIRST_VALUE(channel) OVER (PARTITION BY journey_id ORDER BY touch_time) AS first_channel,
             FIRST_VALUE(channel) OVER (PARTITION BY journey_id ORDER BY touch_time DESC) AS last_channel
      FROM touches WHERE journey_id IN (SELECT journey_id FROM journeys WHERE converted = 1)) t
GROUP BY 1, 2;`,
  },
  watchOutFor: [
    'Last touch gives nothing to channels that start journeys. First touch gives nothing to channels that close them.',
    'Linear credit rewards channels that show up often, even when the extra touches add nothing.',
    'Every rule credits only converted journeys, so it never sees which touches also appear in journeys that did not convert.',
    'Credit under any of these rules is not proof that the channel caused the sale.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
channels = ["Social", "Display", "Email", "Search"]
journeys = []
for _ in range(1000):
    length = int(rng.integers(1, 5))
    path = []
    for t in range(length):
        if t == 0:   # most journeys open on an awareness channel
            path.append(int(rng.integers(0, 2)) if rng.random() < 0.6 else int(rng.integers(0, 4)))
        else:        # later touches are mostly Email or Search
            path.append(int(rng.integers(2, 4)) if rng.random() < 0.7 else int(rng.integers(0, 4)))
    p = 0.03 + 0.15 * (3 in path) + 0.075 * (2 in path) + 0.0375 * (0 in path)   # Search is planted as the best closer
    journeys.append((path, rng.random() < p))

won = [path for path, conv in journeys if conv]
first = np.zeros(4); last = np.zeros(4); linear = np.zeros(4)
for path in won:
    first[path[0]] += 1
    last[path[-1]] += 1
    linear += np.bincount(path, minlength=4) / len(path)   # equal share per touch

print("conversions:", len(won))
for name, credit in [("first touch", first), ("last touch", last), ("linear", linear)]:
    print(name.ljust(12), {c: round(100 * v / credit.sum(), 1) for c, v in zip(channels, credit)}, "sum =", round(credit.sum(), 6))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which credit rules does our reporting tool still offer?',
      whatTheyDid: 'A team opens its reporting tool and finds only a data-driven model and a last-click model. They rebuild first-touch and linear credit from the raw journeys, so they can see how far each channel\'s credit moves with the rule.',
    },
    {
      kind: 'typical',
      question: 'Why does our ad platform say Social drove 5% of sales while our own report says 30%?',
      whatTheyDid: 'An analyst lists the channels for each converted journey and applies first touch, last touch and linear in turn. Social gets 30% on first touch and 5% on last touch. The two reports use different rules, so both are right under their own rule.',
    },
  ],
  repos: [
    { fullName: 'DavideAltomare/ChannelAttribution', role: 'implements', module: 'ChannelAttribution.heuristic_models', note: 'Python and R package with first-touch, last-touch and linear-touch heuristics, plus a Markov model.' },
    { fullName: 'DP6/Marketing-Attribution-Models', role: 'implements', note: 'Heuristic and data-driven multi-touch attribution in Python.' },
  ],
  sandbox: {
    kind: 'heuristic-attribution', mode: 'real', headline: 'gap',
    prep: ['Order each journey\'s touches by time and give channels that mean the same thing one name.', 'Mark each journey converted or not, and drop duplicate journeys.', 'Keep one row per customer journey, then count the converted ones.'],
    params: [
      s('n', 'Customer journeys', 200, 3000, 100, 1000, 'How many customer journeys the data holds.', 'Count the distinct journey ids in your touch log, one per customer or visit.'),
      s('len', 'Most touches in a journey', 1, 6, 1, 4, 'The largest number of touches one journey has. With one touch, all three rules give the same answer.', 'Count touches per journey id and read off the largest value you see.'),
      s('base', 'Chance a journey converts with no help', 0.01, 0.1, 0.01, 0.03, 'How often a journey ends in a sale even without the helpful channels.', 'Divide the converted journeys that contain only Display touches by all such journeys, using your converted yes/no column.'),
      s('boost', 'Extra chance when Search is in the journey', 0, 0.3, 0.05, 0.15, 'How much more often journeys convert when Search is part of them. Email adds half of it and Social a quarter.', 'Compare the converted share of journeys with Search to those without, in your channel column.'),
      s('open', 'Share of journeys that open on Social or Display', 0, 1, 0.1, 0.6, 'How often a journey starts on an awareness channel instead of any channel.', 'Take the share of journeys whose first touch is Social or Display, using the first channel per journey id, then compute 2 × share − 1 (use 0 if the share is 0.5 or less). The sandbox also starts half of the other journeys on those two channels.'),
    ],
    labels: {
      conversions: 'Conversions shared out', gap: 'Largest gap between rules for one channel (points)',
      ...Object.fromEntries(CHANNELS.flatMap((c, i) => [[`first${i}`, `First-touch credit to ${c} (%)`], [`last${i}`, `Last-touch credit to ${c} (%)`], [`lin${i}`, `Linear credit to ${c} (%)`]])),
    },
    compute: (p, rng) => {
      const js = simulateJourneys({ n: p.n, len: p.len, base: p.base, boost: p.boost, open: p.open }, () => rng.next());
      const h = heuristicCredits(js, 4), conv = js.filter((j) => j.conv).length;
      const f = shares(h.first), l = shares(h.last), li = shares(h.linear);
      const values: Record<string, number> = { conversions: conv, gap: Math.max(...f.map((_, i) => Math.max(f[i], l[i], li[i]) - Math.min(f[i], l[i], li[i]))) };
      CHANNELS.forEach((_, i) => { values[`first${i}`] = f[i]; values[`last${i}`] = l[i]; values[`lin${i}`] = li[i]; });
      return { values, chart: tableChart(['Channel', 'First touch (%)', 'Last touch (%)', 'Linear (%)'], CHANNELS.map((c, i) => [c, f[i].toFixed(1), l[i].toFixed(1), li[i].toFixed(1)])) };
    },
  },
};
export default detail;
