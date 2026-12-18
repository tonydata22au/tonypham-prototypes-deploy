import type { QuestionPack, TreeNode } from '../types';
import { stubs } from '../stub';
import { tags } from './tags';

const n = (id: string, kind: TreeNode['kind'], label: string, children: string[], extra: Partial<TreeNode> = {}): TreeNode =>
  ({ id, kind, label, children, ...extra });

const nodes: TreeNode[] = [
  n('q05', 'question', 'How long until it happens?', ['q05-what']),
  n('q05-what', 'decision', 'What do you want to know about the wait?',
    ['q05-what-curve', 'q05-what-compare', 'q05-what-drivers', 'q05-what-range', 'q05-what-active', 'q05-what-subs']),

  n('q05-what-curve', 'answer', 'How many are still around after each week or month', ['m:kaplan-meier-estimator', 'm:nelson-aalen']),
  n('q05-what-compare', 'answer', 'Whether two or more groups last for different lengths of time', ['m:log-rank-test'], { probe: 'two-groups' }),

  n('q05-what-drivers', 'answer', 'Which factors make it happen sooner or later', ['q05-drivers-shape']),
  n('q05-drivers-shape', 'decision', 'What is true about those factors?',
    ['q05-drivers-steady', 'q05-drivers-change', 'q05-drivers-exits', 'q05-drivers-tangled']),
  n('q05-drivers-steady', 'answer', 'They are fixed at the start, such as plan or age', ['m:cox-ph', 'm:aft-model']),
  n('q05-drivers-change', 'answer', 'They change during the wait, such as a plan upgrade', ['m:time-varying-cox']),
  n('q05-drivers-exits', 'answer', 'There is more than one way for it to end, and one way rules out the others', ['m:fine-gray']),
  n('q05-drivers-tangled', 'answer', 'Many factors with tangled effects, and accuracy matters most', ['m:deepsurv', 'm:xgboost-aft', 'm:random-survival-forest']),

  n('q05-what-range', 'answer', 'A likely range for one person\'s wait, with a guarantee', ['m:conformal-survival']),
  n('q05-what-active', 'answer', 'Who is still an active customer, and what each customer is worth, when nobody formally cancels', ['m:bg-nbd-clv']),
  n('q05-what-subs', 'answer', 'How many subscribers will still be paying after later renewals', ['m:shifted-beta-geometric']),
];

const R = ['deepsurv', 'xgboost-aft', 'conformal-survival'];
const methods = stubs('q05', [
  ['kaplan-meier-estimator', 'Kaplan-Meier estimator', ['Kaplan-Meier curve', 'survival curve', 'KM estimator'], 'Draws the share of people still around over time, and counts people you lost track of as still waiting rather than throwing them away.',
    ['how many customers are still here after a year', 'what share survive to month 6', 'draw a retention curve', 'time until a machine fails', 'how long customers stay before they cancel', 'time until cancel']],
  ['nelson-aalen', 'Nelson-Aalen estimator', ['cumulative hazard', 'Nelson-Aalen curve'], 'Adds up how risky each moment is, which shows when people are most likely to leave or fail.',
    ['when is the riskiest time to churn', 'does the risk rise or fall over time', 'build up of failures over time']],
  ['log-rank-test', 'Log-rank test', ['logrank test', 'Mantel-Cox test'], 'Tests whether two or more groups really last for different lengths of time or whether the gap is chance.',
    ['do monthly and yearly plans churn differently', 'is the new onboarding keeping people longer', 'compare survival of two groups']],
  ['cox-ph', 'Cox proportional hazards', ['Cox regression', 'Cox model', 'proportional hazards'], 'Shows how much each factor speeds up or slows down the wait, such as a plan type doubling the chance of leaving.',
    ['what makes customers leave sooner', 'which factors affect time to failure', 'effect of age on how long they stay', 'hazard ratio for each factor']],
  ['time-varying-cox', 'Time-varying Cox model', ['Cox with time-dependent covariates', 'extended Cox model'], 'Like the Cox model but lets a factor change during the wait, such as a customer who upgrades halfway through.',
    ['customer upgraded after three months', 'factor that changes over time', 'a treatment started part way through']],
  ['aft-model', 'Weibull / exponential AFT', ['accelerated failure time', 'Weibull regression', 'AFT model'], 'Predicts the actual length of the wait with a smooth curve, so you can say a factor makes it twice as long.',
    ['predict how long until failure', 'a factor stretches or shrinks the wait', 'give me a typical lifetime']],
  ['fine-gray', 'Fine-Gray competing risks', ['competing risks', 'subdistribution hazard'], 'Handles waits that can end in several ways, where one ending stops the others from ever happening.',
    ['customer can cancel or be upgraded', 'failure from one cause or another', 'death from other causes blocks the outcome']],
  ['deepsurv', 'DeepSurv (neural Cox model)', ['DeepSurv', 'neural survival network'], 'Swaps the straight-line part of the Cox model for a neural network so it can learn tangled effects among many factors.',
    ['lots of factors that interact', 'Cox model is too simple', 'deep learning for time to event']],
  ['xgboost-aft', 'Gradient-boosted survival (XGBoost AFT)', ['XGBoost survival', 'boosted survival model'], 'Uses boosted trees to predict how long the wait will be, and copes with people you have not seen finish yet.',
    ['best accuracy on time to churn', 'large table with many columns', 'predict time until an event with trees']],
  ['conformal-survival', 'Conformalized survival analysis', ['conformal survival', 'survival prediction intervals'], 'Gives a lower bound on how long someone will last that holds with a guaranteed chance, even for people still waiting.',
    ['how sure am I this customer stays six months', 'safe lower bound on lifetime', 'guaranteed range for time to event']],
  ['bg-nbd-clv', 'BG/NBD + Gamma-Gamma customer lifetime value', ['BG/NBD', 'Pareto/NBD', 'Gamma-Gamma', 'buy-till-you-die', 'CLV model'], 'Estimates how likely each customer is still buying, how many orders to expect, and what each order is worth, when nobody formally cancels.',
    ['which customers have quietly left', 'how much is each customer worth to me', 'who is still buying from me', 'which lapsed customers are worth a win-back offer', 'how much can I spend to win a new customer']],
  ['shifted-beta-geometric', 'Shifted beta-geometric (sBG) retention model', ['sBG', 'contractual churn model', 'Shifted BG'], 'Projects a subscription retention curve from the first few renewals, allowing for customers who differ in how loyal they are.',
    ['how many subscribers will I still have in a year', 'project my retention curve', 'why does my renewal rate rise over time', 'retention after each renewal', 'what is a new subscriber worth']],
  ['random-survival-forest', 'Random survival forest', ['RSF', 'survival forest'], 'Averages many decision trees to predict who leaves first, picking up curved and interacting effects, and copes with people you lost track of.',
    ['who is most likely to leave first', 'predict when each customer will cancel', 'rank customers by risk of leaving', 'when will each machine need servicing', 'find tangled reasons people leave']],
], R, tags);

export const pack: QuestionPack = {
  id: 'q05', title: 'Predict waiting times', question: 'How long until churn, failure, or conversion?',
  icon: 'hourglass', nodes, methods,
};
