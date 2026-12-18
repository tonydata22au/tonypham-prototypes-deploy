import type { MethodDetail } from '../../types';
import { contextualRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'contextual-bandits',
  analogy: 'A waiter who learns that one regular wants coffee first and another wants water first. A plain bandit finds the single best drink to offer everyone. A contextual bandit notices who is sitting down and offers each person the best first thing for them, while still trying something new now and then.',
  formula: {
    latex: '\\sym{a}{a_t} = \\arg\\max_{a}\\ \\sym{r}{\\hat{r}(a \\mid x_t)} + \\text{exploration}',
    symbols: {
      a: 'The option shown to visitor t',
      r: 'The predicted chance of a good result for option a, given what is known about this visitor',
    },
    substituted: (o) => `\\text{one option for all} = ${tex(o.values.plain, 0)},\\ \\text{per visitor} = ${tex(o.values.method, 0)}\\ \\text{conversions per 1,000}`,
  },
  howToUse: {
    inputs: ['A few options to choose between, such as offers or layouts', 'Facts about each visitor or moment, such as device, country or time of day', 'A result for each time an option is shown, such as clicked or bought'],
    steps: [
      'Describe each visit with a few facts, the context, and decide what counts as a good result.',
      'For each visit, predict the chance of a good result for each option given the context, and add some controlled randomness so weaker options still get tried.',
      'Show the option chosen and record what happened, together with the chance that option had of being picked.',
      'Update the predictions with each result, and use the logged chances to check new rules offline before they go live.',
    ],
  },
  keyMetrics: [
    { name: 'Average reward', range: '0 to 100%', meaning: 'The share of visits with a good result. Compare it with the best single option.' },
    { name: 'Regret', range: '0 or more', meaning: 'Good results lost by showing options that were not the best for that visitor.' },
    { name: 'Exploration rate', range: '0 to 100%', meaning: 'The share of visits where a less likely option was tried on purpose. It costs a little now to learn more.' },
  ],
  benefits: [
    'It personalises while learning, with no need to wait for a long test first.',
    'It beats the single best option whenever different people prefer different things.',
    'Logging the chance of each pick lets you test new rules on old data without a new live test.',
  ],
  interpretingResults: {
    rules: [
      { when: 'choosing by visitor type earns 5 or more extra conversions per 1,000 visits', metric: 'gain', op: 'gte', value: 5, means: 'visitors differ enough that personalising pays off' },
      { when: 'choosing by visitor type earns fewer than 5 extra conversions per 1,000 visits', metric: 'gain', op: 'lt', value: 5, means: 'one option for everyone is nearly as good, so keep it simple' },
    ],
    answerTheQuestion: 'If the personalised rule beats the single best option by a meaningful amount, then different visitors really prefer different things and the context facts are useful.',
    nextAction: 'Compare the rule with the single best option in a live test, with part of the traffic held out, before moving everyone to it.',
  },
  fitsWhen: [
    'You want to personalise while learning, with no long test first.',
    'Different people prefer different things, so one best option leaves value behind.',
    'You want to judge new rules on old data, using the logged chance of each pick.',
  ],
  assumptions: [
    { text: 'Facts about each visitor are recorded for almost every show. Blank context columns give the model nothing to learn from.', check: 'few-missing' },
    { text: 'You have enough visitors of each kind. With little traffic the context only adds noise.' },
    { text: 'You log the chance of each pick from day one, so you can test new rules offline later.' },
  ],
  alternatives: [
    { id: 'multi-armed-bandits', pickWhen: 'When one best option for everyone is enough, or you have no visitor facts.' },
    { id: 'policy-learning', pickWhen: 'When you only have past records and want a readable rule for who gets what.' },
  ],
  watchOutFor: [
    'It needs enough traffic for each kind of visitor. With little traffic the context only adds noise.',
    'Randomness has a cost. If one wrong choice is expensive, this is a poor fit.',
    'Without the logged pick chances you cannot judge a new rule offline, so record them from day one.',
    'Context that is cheap to measure but unrelated to the result adds nothing. Choose facts you believe matter.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
# Two kinds of visitor. Option 0 suits kind 0; option 1 suits kind 1.
rate = np.array([[0.14, 0.10], [0.10, 0.14]])           # rate[kind][option]
wins = np.zeros((2, 2))
losses = np.zeros((2, 2))
total = 0

for _ in range(4000):
    kind = rng.integers(2)                              # the context we get to see
    draw = rng.beta(1 + wins[kind], 1 + losses[kind])   # Thompson draw per option, within this kind
    option = int(np.argmax(draw))
    won = rng.random() < rate[kind, option]
    wins[kind, option] += won
    losses[kind, option] += 1 - won
    total += won

print("conversions per 1,000 visits:", round(1000 * total / 4000, 1))
print("best single option for everyone would give:", 1000 * rate.mean(axis=0).max())
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Netflix',
      question: 'Which picture should represent a title on each member\'s home page, when different members respond to different images?',
      whatTheyDid: 'Netflix\'s engineers used contextual bandits to pick the artwork for each title for each member and context, in place of a single best image for everyone. The member is the context, and the model predicts the chance that a member will have a quality play for each (member, title, image) combination, with some randomness added to keep exploring.',
      outcome: 'In an A/B test the personalised bandits beat unpersonalised bandits with a significant lift in core metrics, and Netflix rolled the approach out to everyone.',
      sourceTitle: 'Artwork Personalization at Netflix',
      sourceUrl: 'https://netflixtechblog.com/artwork-personalization-c589f074ad76',
      year: 2017,
    },
  ],
  repos: [
    { fullName: 'VowpalWabbit/vowpal_wabbit', role: 'implements', module: 'contextual bandit algorithms (see its README)' },
    { fullName: 'st-tech/zr-obp', role: 'implements', module: 'obp.policy.linear' },
  ],
  sandbox: {
    prep: ['Join the visitor facts to each show, one row per show.', 'Keep the logged chance of each pick as its own column.', 'Remove rows that miss the result or the visitor facts.'],
    kind: 'contextual-bandits', mode: 'illustrative', headline: 'gain',
    params: [
      slider('visitors', 'Visitors seen so far', 100, 3000, 100, 1000, 'How many visitors the system has seen so far.', 'Count the rows in your log of shows, one per visitor.'),
      slider('base', 'Success rate of the option that does not suit a visitor', 0.05, 0.2, 0.01, 0.1, 'The success rate when a visitor gets the option that suits them less.', 'Divide clicks by shows for the less suited option within each visitor kind.'),
      slider('gap', 'How much more the right option wins', 0, 0.2, 0.02, 0.08, 'How many points more the right option wins than the wrong one.', 'Subtract the success rate of the wrong option from the right one in your success column, for one visitor kind.'),
      slider('share', 'Share of visitors who prefer option A', 0.1, 0.9, 0.1, 0.5, 'The share of visitors who prefer option A.', 'Divide the count of visitors in the group that prefers A by all visitors.'),
      slider('noise', 'How much results vary by chance', 0, 1, 0.25, 0.5, 'How far results swing by chance between similar visitors.', 'Take the standard deviation of the result column among visitors of one kind.'),
    ],
    labels: { gain: 'Extra conversions per 1,000 visits from personalising', plain: 'One option for everyone (per 1,000)', method: 'Option picked per visitor (per 1,000)' },
    // Illustrative: the one-best-option rate and the ideal are exact; how much of the ideal is learned is a made-up weight.
    compute: contextualRun,
  },
};
export default detail;
