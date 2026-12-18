import type { MethodDetail } from '../../types';
import { rlRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'reinforcement-learning',
  analogy: 'Teaching a dog a trick with treats. You do not explain the trick; the dog tries things, gets a treat when it does something that helps, and slowly works out the whole sequence of moves that earns the most treats. Reinforcement learning does this for decisions in a chain, where an action now changes what you can do next.',
  formula: {
    latex: '\\sym{Q}{Q(s,a)} \\leftarrow Q(s,a) + \\sym{al}{\\alpha}\\Bigl[\\, \\sym{r}{r} + \\sym{ga}{\\gamma}\\max_{a\'} Q(s\',a\') - Q(s,a) \\Bigr]',
    symbols: {
      Q: 'How good it is to take action a when in situation s, counting rewards that come later',
      al: 'How fast old beliefs are replaced by new results (the learning rate)',
      r: 'The reward just received',
      ga: 'How much future rewards count compared with rewards now',
    },
    substituted: (o) => `\\text{always take the reward now} = ${tex(o.values.plain, 1)},\\ \\text{best strategy} = ${tex(o.values.best, 1)}`,
  },
  howToUse: {
    inputs: ['A clear picture of the situation at each step (the state) and the actions you can take', 'A reward number that says how good each outcome is', 'A safe place to try things: a simulator, or logged data from past decisions'],
    steps: [
      'Define the state, the actions and the reward. The reward is where you decide what "good" means, so choose it with care.',
      'Let an agent try actions in a simulator or on past records, record the reward and update its estimate of how good each action is.',
      'Keep a balance between trying new actions and using the best known one, and repeat until the strategy stops improving.',
      'Test the learned strategy on situations it has not seen, and against a simple rule, before it makes real decisions.',
    ],
  },
  keyMetrics: [
    { name: 'Total reward per episode', range: 'any number', meaning: 'The sum of rewards over one run. A good strategy raises it above the simple rule\'s.' },
    { name: 'Learning curve', range: 'reward over training time', meaning: 'Whether the strategy is still improving. A flat curve means it has settled.' },
    { name: 'Gap to the simple rule', range: 'any number', meaning: 'How much the learned strategy beats the best hand-written rule. If it is small, the rule may be enough.' },
  ],
  benefits: [
    'It can find strategies for chains of decisions that no one can write down by hand.',
    'It works when the right action now depends on what will happen many steps later.',
    'It learns from rewards alone, so you need no labelled "correct" answers.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the learned strategy earns 3 or more extra reward over always taking the reward now', metric: 'gain', op: 'gte', value: 3, means: 'looking ahead pays off here, so a learned strategy is worth building' },
      { when: 'the learned strategy earns less than 3 extra reward', metric: 'gain', op: 'lt', value: 3, means: 'a short-sighted rule is nearly as good, so use the simple rule' },
    ],
    answerTheQuestion: 'If the learned strategy clearly beats a simple rule on cases it has not seen, then planning ahead adds real value in your problem.',
    nextAction: 'Run the strategy in a safe trial, side by side with the current rule, and watch for cases where it does odd things to chase the reward.',
  },
  fitsWhen: [
    'The right action now depends on what will happen many steps later.',
    'No one can write the strategy by hand.',
    'You have rewards but no labelled "correct" answers.',
  ],
  assumptions: [
    { text: 'Each step has a clear state, a set of actions and a reward number you trust.' },
    { text: 'You have a safe place to practise: a simulator, or logged data from past decisions.' },
    { text: 'The reward measures what you really want. The learner chases the reward you wrote, even in ways you did not intend.' },
  ],
  alternatives: [
    { id: 'contextual-bandits', pickWhen: 'When each choice stands alone and does not change what comes next.' },
    { id: 'off-policy-evaluation', pickWhen: 'When you want to judge a rule on logged past decisions first.' },
  ],
  watchOutFor: [
    'It needs a lot of trials. If each real trial is slow or costly, learn from a simulator or past data first.',
    'It chases the reward you wrote, even in ways you did not intend. Check what it actually does.',
    'A simulator that is wrong teaches the wrong strategy. Test against real results.',
    'Results can vary a lot between training runs. Repeat with different random seeds before you trust one.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
# Each step: action 0 = cash in 1 now; action 1 = pay 2 once to earn 4 on every later step.
T, cost, later = 8, 2.0, 4.0
Q = np.zeros((2, 2))                      # state: 0 = not invested, 1 = invested; actions: cash, invest
alpha, gamma, eps = 0.1, 0.95, 0.2

def step(state, action):
    if state == 1:
        return 1, later                   # already invested: collect the later reward
    return (0, 1.0) if action == 0 else (1, -cost)

for _ in range(3000):
    s = 0
    for _ in range(T):
        a = int(rng.integers(2)) if rng.random() < eps else int(np.argmax(Q[s]))
        s2, r = step(s, a)
        Q[s, a] += alpha * (r + gamma * Q[s2].max() - Q[s, a])
        s = s2

print("learned Q-values:", np.round(Q, 2).tolist())
print("best first action:", ["cash in", "invest"][int(np.argmax(Q[0]))])
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Meta',
      question: 'How much outside air should the fans in a data centre push, to keep servers cool using the least energy and water?',
      whatTheyDid: 'Meta\'s engineers trained a reinforcement learning agent to set the supply airflow of its data centres. Because trying risky settings on live equipment could break service rules, the agent learns offline in a physics-based simulator that starts from real past sensor readings. Its policy then controls the airflow set point at a pilot site.',
      outcome: 'On average the pilot region cut supply fan energy by 20% and water use by 4% across various weather conditions, and temperatures never went out of spec.',
      sourceTitle: 'Simulator-based reinforcement learning for data center cooling optimization',
      sourceUrl: 'https://engineering.fb.com/2024/09/10/data-center-engineering/simulator-based-reinforcement-learning-for-data-center-cooling-optimization/',
      year: 2024,
    },
  ],
  repos: [
    { fullName: 'DLR-RM/stable-baselines3', role: 'implements', module: 'stable_baselines3.ppo, stable_baselines3.dqn' },
    { fullName: 'Farama-Foundation/Gymnasium', role: 'implements', module: 'gymnasium (environment API)' },
  ],
  sandbox: {
    prep: ['Define the state, the actions and the reward for each step.', 'Build a simulator, or log past decisions with their results.', 'Remove runs with missing rewards or broken steps.'],
    kind: 'reinforcement-learning', mode: 'illustrative', headline: 'gain',
    params: [
      slider('steps', 'Decisions in a run', 3, 15, 1, 8, 'How many decisions one run holds before it ends.', 'Count the steps in a typical customer journey or process, from first to last.'),
      slider('cost', 'Cost of investing once', 0, 6, 0.5, 2, 'What it costs, once, to invest.', 'Use the one-off cost column for the investing action.'),
      slider('later', 'Reward each step after investing', 1, 6, 0.5, 4, 'The extra reward earned on every step after investing.', 'Use the reward-per-step column for rows after the investment was made.'),
      slider('episodes', 'Practice runs', 50, 2000, 50, 500, 'How many practice runs the learner gets.', 'Count the runs in your simulator output or your log of past decisions.'),
      slider('noise', 'How much rewards vary by chance', 0, 1, 0.25, 0.5, 'How far rewards swing by chance for the same choice.', 'Take the standard deviation of the reward column within each choice.'),
    ],
    labels: { gain: 'Extra reward over always taking the reward now', plain: 'Always take the reward now', method: 'Learned strategy', best: 'Best possible strategy' },
    // Illustrative: the plain rule and the best possible strategy are exact for this toy; how much of it is learned is a made-up weight.
    compute: rlRun,
  },
};
export default detail;
