import type { QuestionPack, TreeNode } from '../types';
import { stubs } from '../stub';
import { tags } from './tags';

const n = (id: string, kind: TreeNode['kind'], label: string, children: string[], extra: Partial<TreeNode> = {}): TreeNode =>
  ({ id, kind, label, children, ...extra });

const nodes: TreeNode[] = [
  n('q09', 'question', 'In what order do events happen, and what drove the result?', ['q09-goal']),
  n('q09-goal', 'decision', 'What do you want to know?', ['q09-goal-steps', 'q09-goal-credit', 'q09-goal-model', 'q09-goal-bridge']),

  n('q09-goal-steps', 'answer', 'What happens, and in what order', ['q09-steps-kind']),
  n('q09-steps-kind', 'decision', 'What are you looking at?', ['q09-steps-funnel', 'q09-steps-patterns', 'q09-steps-moves', 'q09-steps-process']),
  n('q09-steps-funnel', 'answer', 'A funnel, and where the drop-off comes from', ['m:funnel-decomposition']),
  n('q09-steps-patterns', 'answer', 'Common sequences of steps that many people follow', ['m:prefixspan']),
  n('q09-steps-moves', 'answer', 'How likely people are to move from one step to the next', ['m:markov-chain']),
  n('q09-steps-process', 'answer', 'The real flow of work through a process, from event logs', ['m:process-mining', 'm:predictive-process-monitoring']),

  n('q09-goal-bridge', 'answer', 'Why a total, such as revenue, changed between two periods', ['m:price-volume-mix']),

  n('q09-goal-credit', 'answer', 'Who or what deserves credit for the result', ['q09-credit-kind']),
  n('q09-credit-kind', 'decision', 'What kind of data do you have?', ['q09-credit-paths', 'q09-credit-totals']),
  n('q09-credit-paths', 'answer', 'The touchpoints each customer went through', ['m:heuristic-attribution', 'm:markov-attribution', 'm:shapley-attribution']),
  n('q09-credit-totals', 'answer', 'Only weekly or monthly totals of spend and sales', ['m:marketing-mix-model']),

  n('q09-goal-model', 'answer', 'Why a prediction model gave its answer', ['q09-model-scope']),
  n('q09-model-scope', 'decision', 'What do you want explained?', ['q09-model-one', 'q09-model-rank', 'q09-model-all', 'q09-model-change']),
  n('q09-model-one', 'answer', 'One single prediction', ['m:shap', 'm:lime']),
  n('q09-model-rank', 'answer', 'Which inputs matter most across all predictions', ['m:permutation-importance']),
  n('q09-model-all', 'answer', 'How one input changes the answer overall', ['m:ale-plots']),
  n('q09-model-change', 'answer', 'What would have to change to get a different answer', ['m:counterfactual-explanations']),
];

const R = ['ale-plots', 'counterfactual-explanations', 'predictive-process-monitoring'];
const methods = stubs('q09', [
  ['funnel-decomposition', 'Multiplicative funnel decomposition', ['funnel analysis', 'conversion funnel breakdown'], 'Splits an overall conversion rate into the rate at each step, so you see which step lost the most people.',
    ['where do people drop off', 'which step of the signup loses people', 'break down my conversion rate']],
  ['prefixspan', 'PrefixSpan', ['sequential pattern mining', 'frequent sequences'], 'Finds the sequences of actions that many people repeat, such as view, add to cart, then leave.',
    ['common paths users take', 'what do people do before they cancel', 'frequent order of clicks']],
  ['markov-chain', 'Markov chain transitions', ['transition matrix', 'Markov model'], 'Counts how often people move from each step to the next and uses it to estimate where they end up.',
    ['chance of moving from one page to another', 'where do customers go next', 'model the steps people take']],
  ['process-mining', 'Process mining', ['event log analysis', 'process discovery'], 'Rebuilds the real flow of a business process from its event logs and shows detours, loops and bottlenecks.',
    ['how does an order really move through us', 'find the bottleneck in a process', 'compare the real process with the plan']],
  ['marketing-mix-model', 'Marketing mix modelling (MMM)', ['MMM', 'media mix model'], 'Estimates how much each marketing channel added to sales from regular totals of spend and sales, without tracking individuals.',
    ['which channel drives sales', 'how to split my ad budget', 'attribution without cookies']],
  ['shapley-attribution', 'Shapley value attribution', ['Shapley values', 'fair credit allocation'], 'Shares credit for a result among the touchpoints by averaging each one\'s added value across every order they could appear in.',
    ['fair credit for each ad or touchpoint', 'who gets credit for the sale', 'beyond last-click attribution']],
  ['shap', 'SHAP', ['SHAP values', 'Shapley additive explanations'], 'Shows how much each input pushed one prediction up or down from the average prediction.',
    ['why did the model say this', 'which inputs drove this prediction', 'explain a single decision']],
  ['lime', 'LIME', ['local surrogate explanations', 'local interpretable explanations'], 'Explains one prediction by fitting a simple model to lookalike cases around it.',
    ['explain one prediction in simple terms', 'why was this customer flagged', 'peek inside a black box model']],
  ['ale-plots', 'Accumulated Local Effects (ALE) plots', ['ALE', 'accumulated local effects'], 'Plots how the prediction changes as one input moves, and stays reliable when inputs are linked to each other.',
    ['how does the prediction change with age', 'effect of one input on the model', 'partial dependence that handles linked inputs']],
  ['counterfactual-explanations', 'Counterfactual explanations (DiCE)', ['DiCE', 'what-if explanations', 'recourse'], 'Finds the smallest change to an input that would flip the model\'s answer, such as what a rejected applicant could change.',
    ['what would have to change to get approved', 'what-if for a single case', 'tell a customer how to get a different outcome']],
  ['predictive-process-monitoring', 'Predictive process monitoring (LSTM next-step)', ['next-activity prediction', 'process outcome prediction'], 'Uses the steps a case has taken so far to predict what happens next and how it will end.',
    ['will this order be late', 'predict the next step of a running case', 'warn me before a process goes wrong']],
  ['permutation-importance', 'Permutation importance and partial dependence plots', ['permutation feature importance', 'PDP', 'ICE plots'], 'Shows which inputs a prediction model relies on, by how much its score drops when one input is shuffled, and how the answer moves as one input changes.',
    ['which inputs matter most in my model', 'what really drives churn in the model', 'is this input useful to the model']],
  ['price-volume-mix', 'Price-volume-mix (PVM) decomposition', ['PVM', 'price variance mix', 'revenue bridge'], 'Splits the change in revenue between two periods into the part from price, the part from volume and the part from a shift in the product mix.',
    ['why did revenue drop', 'split a sales change into price, volume and mix', 'revenue bridge between two years']],
  ['markov-attribution', 'Markov-chain attribution (removal effect)', ['Markov attribution', 'data-driven attribution', 'removal effect'], 'Credits each channel by how many conversions disappear from the customer journeys when that channel is taken out.',
    ['what happens to sales if we cut a channel', 'data-driven credit for my campaigns', 'which channel do we lose the most without']],
  ['heuristic-attribution', 'Heuristic attribution (first-, last- and linear-touch)', ['last-click', 'first-touch', 'linear attribution', 'rule-based attribution'], 'Gives each channel credit with a simple fixed rule, such as the first touch, the last touch or an equal share, so you can see why tools disagree.',
    ['last click or first click credit', 'why do two reports give different credit', 'simple split of credit between ads']],
], R, tags);

export const pack: QuestionPack = {
  id: 'q09', title: 'Map journeys & credit', question: 'In what order do events happen, and what drove the result?',
  icon: 'route', nodes, methods,
};
