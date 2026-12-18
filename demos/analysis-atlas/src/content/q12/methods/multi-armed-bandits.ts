import type { MethodDetail } from '../../types';
import { banditSandbox, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'multi-armed-bandits',
  analogy: 'You walk into a casino with a row of slot machines that pay out at different rates, and you do not know which is best. Play each equally and you waste many coins on the duds. A bandit plays all of them a little, notices the one that pays more and gradually puts most of its coins there, while still testing the others now and then.',
  formula: {
    latex: '\\sym{th}{\\theta_k} \\sim \\text{Beta}(1 + \\sym{w}{w_k},\\ 1 + \\sym{l}{l_k}),\\qquad \\text{play option } \\arg\\max_k\\, \\theta_k',
    symbols: {
      th: 'A random draw of how good option k might be, taken fresh at every step',
      w: 'How many times option k has worked so far (clicks, sales)',
      l: 'How many times option k has not worked so far',
    },
    substituted: (o) => `\\text{lost conversions: } ${tex(o.values.lostThompson, 1)} \\text{ (bandit) vs } ${tex(o.values.lostEven, 1)} \\text{ (even split)}`,
  },
  howToUse: {
    inputs: ['A handful of options you can show, such as ad versions or headlines', 'A quick yes-or-no result for each time an option is shown, such as clicked or not', 'A steady stream of visitors, so results arrive while the test runs'],
    steps: [
      'Start every option with the same fair guess of how good it is: no wins, no losses yet.',
      'For each new visitor, draw one random number from each option\'s current guess and show the option with the highest draw.',
      'Record whether the visitor clicked, and add one to that option\'s wins or losses.',
      'Keep going. Options that win get drawn highest more often, so they get more traffic, while weak ones fade but are still tried now and then.',
    ],
  },
  keyMetrics: [
    { name: 'Regret (lost conversions)', range: '0 or more', meaning: 'How many conversions you gave up by showing options that were not the best. Lower is better.' },
    { name: 'Share of traffic on the best option', range: '0 to 100%', meaning: 'How quickly the method found the winner and moved traffic to it.' },
    { name: 'Chance each option is best', range: '0 to 100% per option', meaning: 'The Bayesian view of who is winning. It adds up to 100% across options.' },
  ],
  benefits: [
    'Less traffic is spent on the losing options than in a fixed A/B test.',
    'It keeps learning, so it can follow a winner that changes over time.',
    'It is simple to build: add one to a win or loss counter, then draw random numbers.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the bandit loses at least 25% fewer conversions than an even split', metric: 'saved', op: 'gte', value: 25, means: 'a bandit clearly pays off here, because there is a real gap between options' },
      { when: 'the bandit loses less than 25% fewer conversions than an even split', metric: 'saved', op: 'lt', value: 25, means: 'options are too close, or the run too short, for a bandit to save much' },
    ],
    answerTheQuestion: 'Look at where the traffic ended up. The option that received most of it is the one the data favours, and the chance-of-best figure says how sure the data is.',
    nextAction: 'If one option has taken over and its chance of being best is high, roll it out to everyone. If two options stay close, keep the run going or accept that they are equal.',
  },
  fitsWhen: [
    'You want less traffic spent on losing options than a fixed A/B test would use.',
    'You want it to keep learning, so it can follow a winner that changes over time.',
    'You want a simple build: a win counter and a loss counter per option.',
  ],
  assumptions: [
    { text: 'Almost every show has a recorded result. If results arrive late, such as a sale a week later, the bandit works with stale news.', check: 'few-missing' },
    { text: 'The best option stays the best. If tastes change over time, old wins can mislead.' },
  ],
  alternatives: [
    { id: 'contextual-bandits', pickWhen: 'When the best option depends on who the visitor is.' },
    { id: 'evpi', pickWhen: 'When you only need to know whether more testing is worth its cost.' },
  ],
  cues: { sql: 'SELECT variant, COUNT(*) AS shows, SUM(clicked) AS wins FROM impressions GROUP BY variant' },
  watchOutFor: [
    'A bandit is for deciding, not for measuring. The estimates for the losing options are rough, because they got little traffic.',
    'If results come in slowly (a sale a week later), the bandit works with stale news. Use batches or wait.',
    'If tastes change over time, old wins can mislead. Let old results fade, or restart now and then.',
    'Do not stop early on a lucky streak. Check that the chance of being best is high before you roll out.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
true_rate = np.array([0.05, 0.08, 0.11])      # unknown to the algorithm
wins = np.zeros(3)
losses = np.zeros(3)
shown = np.zeros(3, dtype=int)

for _ in range(2000):
    draws = rng.beta(1 + wins, 1 + losses)     # one draw per option from its Beta posterior
    arm = int(np.argmax(draws))                # show the option with the highest draw
    won = rng.random() < true_rate[arm]
    wins[arm] += won
    losses[arm] += 1 - won
    shown[arm] += 1

print("times shown:", shown)
print("lost conversions:", round(float((true_rate.max() - true_rate)[np.repeat(np.arange(3), shown)].sum()), 1))
print("even split would lose:", round(2000 * float(true_rate.max() - true_rate.mean()), 1))
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'DoorDash',
      question: 'Which delivery drivers should get a message asking them to start working when a location is short of drivers?',
      whatTheyDid: 'DoorDash\'s engineers built a bandit framework with Thompson sampling to learn which Dashers respond to messages. Each Dasher has a Beta distribution that is updated with wins and losses, and the bandit draws from them to decide who to message, instead of picking recipients at random.',
      outcome: 'The post reports an improvement in the share of messages that led a Dasher to sign on, which let them send fewer messages than the control group. They said they were still running experiments to prove the impact.',
      sourceTitle: 'Using a Multi-Armed Bandit with Thompson Sampling to Identify Responsive Dashers',
      sourceUrl: 'https://careersatdoordash.com/blog/using-a-multi-armed-bandit-with-thompson-sampling-to-identify-responsive-dashers/',
      year: 2022,
    },
  ],
  repos: [
    { fullName: 'SMPyBandits/SMPyBandits', role: 'implements', module: 'SMPyBandits.Policies.Thompson, SMPyBandits.Policies.UCB' },
    { fullName: 'st-tech/zr-obp', role: 'implements', module: 'obp.policy.contextfree' },
  ],
  sandbox: {
    prep: ['Remove test traffic and bots from the log.', 'Keep one row per show, with the option and a yes-or-no result.', 'Check that each result is recorded soon after the show.'],
    kind: 'multi-armed-bandits', mode: 'real', headline: 'saved',
    params: [
      slider('steps', 'Visitors shown an option', 200, 3000, 200, 1000, 'How many visitors get shown one of the options.', 'Count the rows in your impressions log, one per time an option was shown.'),
      slider('arms', 'Options being tested', 2, 5, 1, 3, 'How many versions you test at once.', 'Count the distinct values in your option or variant column.'),
      slider('base', 'Success rate of the weakest option', 0.02, 0.2, 0.02, 0.05, 'The conversion rate of the weakest version.', 'Divide clicks by shows for each option, then take the lowest rate.'),
      slider('lift', 'How much better the best option is', 0, 0.1, 0.01, 0.04, 'How many points of conversion the best version adds over the weakest.', 'Subtract the lowest option\'s rate from the highest, using clicks divided by shows.'),
    ],
    labels: { saved: 'Fewer lost conversions than an even split (%)', lostThompson: 'Conversions lost by the bandit', lostEven: 'Conversions lost by an even split', shareBest: 'Traffic on the best option (%)', sureBest: 'Chance the best option is best, from the data (%)' },
    compute: banditSandbox,
  },
};
export default detail;
