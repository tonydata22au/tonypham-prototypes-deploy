import type { QuestionPack, TreeNode } from '../types';
import { stubs } from '../stub';
import { tags } from './tags';

const n = (id: string, kind: TreeNode['kind'], label: string, children: string[], extra: Partial<TreeNode> = {}): TreeNode =>
  ({ id, kind, label, children, ...extra });

const nodes: TreeNode[] = [
  n('q12', 'question', 'What is the best action to take?', ['q12-situation']),
  n('q12-situation', 'decision', 'What is your situation?', ['q12-sit-rules', 'q12-sit-learn', 'q12-sit-what-if', 'q12-sit-value', 'q12-sit-customers', 'q12-sit-order']),

  n('q12-sit-rules', 'answer', 'I know the rules and limits, and want the best plan', ['q12-rules-kind']),
  n('q12-rules-kind', 'decision', 'What do the choices look like?', ['q12-rules-amounts', 'q12-rules-whole', 'q12-rules-curved', 'q12-rules-costly']),
  n('q12-rules-amounts', 'answer', 'Any amount, with straight-line limits', ['m:linear-programming']),
  n('q12-rules-whole', 'answer', 'Whole numbers or yes-or-no picks, such as which sites to open', ['m:milp']),
  n('q12-rules-curved', 'answer', 'Any amount, with curved costs or returns', ['m:convex-optimisation']),
  n('q12-rules-costly', 'answer', 'Each trial is slow or costly, such as tuning a model or an experiment', ['m:bayesian-optimisation']),

  n('q12-sit-learn', 'answer', 'I must learn the best option by trying things', ['q12-learn-kind']),
  n('q12-learn-kind', 'decision', 'What are you choosing between?', ['q12-learn-options', 'q12-learn-context', 'q12-learn-sequence', 'q12-learn-past']),
  n('q12-learn-options', 'answer', 'A few options, such as ad versions, with no extra information', ['m:multi-armed-bandits']),
  n('q12-learn-context', 'answer', 'Options where the best one depends on the person or moment', ['m:contextual-bandits']),
  n('q12-learn-sequence', 'answer', 'A chain of decisions where each one changes what comes next', ['m:reinforcement-learning']),
  n('q12-learn-past', 'answer', 'I only have past records of decisions someone else made', ['m:off-policy-evaluation', 'm:policy-learning']),

  n('q12-sit-what-if', 'answer', 'I want to test what happens before I commit', ['q12-whatif-kind']),
  n('q12-whatif-kind', 'decision', 'What do you want to simulate?', ['q12-whatif-risk', 'q12-whatif-flow', 'q12-whatif-people', 'q12-whatif-queue']),
  n('q12-whatif-risk', 'answer', 'A result that depends on uncertain numbers', ['m:monte-carlo-simulation']),
  n('q12-whatif-flow', 'answer', 'A process with events over time, such as orders or patients', ['m:discrete-event-simulation']),
  n('q12-whatif-people', 'answer', 'Many individuals who react to each other', ['m:agent-based-modelling']),
  n('q12-whatif-queue', 'answer', 'Waiting lines and how many staff you need', ['m:queueing-erlang']),

  n('q12-sit-value', 'answer', 'I want to know if more information is worth paying for', ['m:evpi']),

  n('q12-sit-customers', 'answer', 'I want to know what price or features customers will accept', ['q12-cust-kind']),
  n('q12-cust-kind', 'decision', 'What can you ask customers?', ['q12-cust-range', 'q12-cust-trade', 'q12-cust-rank']),
  n('q12-cust-range', 'answer', 'Four questions about what price feels too cheap or too dear', ['m:van-westendorp']),
  n('q12-cust-trade', 'answer', 'To choose between full offers that differ in price and features', ['m:choice-based-conjoint']),
  n('q12-cust-rank', 'answer', 'To pick the best and the worst from short lists of features or claims', ['m:maxdiff']),

  n('q12-sit-order', 'answer', 'I must decide how much to order or stock before I know the demand', ['m:newsvendor']),
];

const R = ['bayesian-optimisation', 'off-policy-evaluation', 'policy-learning'];
const methods = stubs('q12', [
  ['linear-programming', 'Linear programming (LP)', ['LP', 'linear optimisation'], 'Finds the best plan, such as lowest cost or highest profit, when everything you can choose is limited by straight-line rules.',
    ['best mix of products under limits', 'cheapest plan that meets demand', 'allocate a budget']],
  ['milp', 'Mixed-integer programming (MILP)', ['MILP', 'integer programming'], 'Finds the best plan when some choices must be whole numbers or yes-or-no, such as which warehouses to open.',
    ['which sites to open', 'schedule shifts', 'choose a set of projects within budget']],
  ['convex-optimisation', 'Convex optimisation', ['convex optimization', 'quadratic programming'], 'Finds the best choice when costs or returns curve smoothly, with a guarantee that the answer found is the best one.',
    ['balance risk and return', 'fit a model with limits', 'smooth trade-off with constraints']],
  ['multi-armed-bandits', 'Multi-armed bandits (Thompson sampling, UCB)', ['bandits', 'Thompson sampling', 'UCB'], 'Tries several options while shifting more traffic to the winners as results come in, so less is lost on the losers.',
    ['test ad versions and favour the best', 'A/B test that adapts', 'balance trying new things and using what works', 'which of several headlines to show while learning', 'learn as visitors arrive']],
  ['contextual-bandits', 'Contextual bandits', ['contextual bandit', 'personalised bandit'], 'Picks the best option for each person or moment by learning how results differ with the situation.',
    ['show each user the best offer', 'personalise recommendations', 'best option depends on who is asking']],
  ['reinforcement-learning', 'Reinforcement learning', ['RL', 'Q-learning'], 'Learns a strategy for a chain of decisions by trial and error, rewarding actions that lead to good results later.',
    ['learn the best strategy over many steps', 'decisions that affect the future', 'train an agent by reward']],
  ['monte-carlo-simulation', 'Monte Carlo simulation', ['Monte Carlo', 'risk simulation'], 'Runs thousands of random what-if scenarios to show the range of results and how likely each one is.',
    ['what is the chance we miss the target', 'range of possible outcomes', 'risk with uncertain inputs']],
  ['discrete-event-simulation', 'Discrete-event simulation', ['DES', 'process simulation'], 'Imitates a process as a series of events over time, such as arrivals and service, to test changes before you make them.',
    ['test a change to a process first', 'what if we add a worker', 'simulate a hospital or warehouse']],
  ['agent-based-modelling', 'Agent-based modelling', ['ABM', 'agent-based simulation'], 'Simulates many individuals who follow simple rules and react to each other, to see what large-scale pattern results.',
    ['how does behaviour spread', 'simulate customers who influence each other', 'what if people react to a new rule']],
  ['queueing-erlang', 'Queueing theory (Erlang)', ['Erlang C', 'queueing model'], 'Works out waiting times and how many staff you need from how often people arrive and how long each takes to serve.',
    ['how many agents do I need', 'how long will people wait', 'call centre staffing', 'how many staff do I need', 'how many cashiers so the queue stays short', 'waiting in line']],
  ['evpi', 'Expected value of perfect information (EVPI)', ['value of information', 'EVPI'], 'Puts a dollar figure on how much it would be worth to remove all uncertainty before deciding, which caps what research is worth.',
    ['is more data worth paying for', 'should we run another study', 'value of knowing for sure']],
  ['bayesian-optimisation', 'Bayesian optimisation (BoTorch)', ['Bayesian optimization', 'BoTorch', 'surrogate optimisation'], 'Finds a good setting in few tries by learning from each trial which setting to test next.',
    ['tune a model with few runs', 'each experiment is expensive', 'find the best settings quickly']],
  ['off-policy-evaluation', 'Off-policy evaluation', ['OPE', 'counterfactual policy evaluation'], 'Estimates how a new decision rule would have performed using only records of decisions made under the old rule.',
    ['test a new rule on past data', 'would a new recommender do better', 'evaluate without a live test']],
  ['policy-learning', 'Policy learning from observational data', ['learning from logged decisions', 'offline policy learning'], 'Learns who should get which action from past records of actions and results, without running a new experiment.',
    ['who should get the offer', 'learn a rule from past decisions', 'best action per person from history']],
  ['van-westendorp', 'Van Westendorp price sensitivity meter', ['PSM', 'price sensitivity meter', 'acceptable price range', 'Newton-Miller-Smith extension'], 'Finds the range of prices customers accept from four survey questions about what feels too cheap, a bargain, getting expensive and too expensive.',
    ['what price range will customers accept', 'too cheap and too expensive questions', 'set a price from a survey']],
  ['choice-based-conjoint', 'Choice-based conjoint analysis', ['CBC', 'conjoint', 'discrete choice experiment', 'mixed logit', 'willingness to pay'], 'Learns what customers trade off between price and features from the offers they pick in a set of choice tasks.',
    ['what will customers pay for a feature', 'trade off price against features', 'which product bundle would win']],
  ['maxdiff', 'MaxDiff (best-worst scaling)', ['best-worst scaling', 'BWS', 'maximum difference scaling'], 'Ranks many features or claims by asking people to pick the best and the worst from short lists, which avoids everything scoring high.',
    ['rank features by importance in a survey', 'pick the best and worst from a list', 'which claims matter most to customers']],
  ['newsvendor', 'Newsvendor and safety-stock models', ['EOQ', 'base-stock policy', 'safety stock'], 'Turns a demand forecast and its uncertainty into an order quantity that balances running out against holding too much.',
    ['how much stock should I order', 'order quantity from a forecast', 'how much safety stock do I need']],
], R, tags);

export const pack: QuestionPack = {
  id: 'q12', title: 'Optimize & decide under uncertainty', question: 'What is the best action to take?',
  icon: 'target', nodes, methods,
};
