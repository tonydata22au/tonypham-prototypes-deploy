import type { MethodDetail } from '../types';
import linearProgramming from './methods/linear-programming';
import milp from './methods/milp';
import convexOptimisation from './methods/convex-optimisation';
import multiArmedBandits from './methods/multi-armed-bandits';
import contextualBandits from './methods/contextual-bandits';
import reinforcementLearning from './methods/reinforcement-learning';
import monteCarloSimulation from './methods/monte-carlo-simulation';
import discreteEventSimulation from './methods/discrete-event-simulation';
import agentBasedModelling from './methods/agent-based-modelling';
import queueingErlang from './methods/queueing-erlang';
import evpi from './methods/evpi';
import bayesianOptimisation from './methods/bayesian-optimisation';
import offPolicyEvaluation from './methods/off-policy-evaluation';
import policyLearning from './methods/policy-learning';
import vanWestendorp from './methods/van-westendorp';
import maxdiff from './methods/maxdiff';
import choiceBasedConjoint from './methods/choice-based-conjoint';
import newsvendor from './methods/newsvendor';

const details: Record<string, MethodDetail> = {
  'linear-programming': linearProgramming,
  'milp': milp,
  'convex-optimisation': convexOptimisation,
  'multi-armed-bandits': multiArmedBandits,
  'contextual-bandits': contextualBandits,
  'reinforcement-learning': reinforcementLearning,
  'monte-carlo-simulation': monteCarloSimulation,
  'discrete-event-simulation': discreteEventSimulation,
  'agent-based-modelling': agentBasedModelling,
  'queueing-erlang': queueingErlang,
  'evpi': evpi,
  'bayesian-optimisation': bayesianOptimisation,
  'off-policy-evaluation': offPolicyEvaluation,
  'policy-learning': policyLearning,
  'van-westendorp': vanWestendorp,
  'maxdiff': maxdiff,
  'choice-based-conjoint': choiceBasedConjoint,
  'newsvendor': newsvendor,
};
export default details;
