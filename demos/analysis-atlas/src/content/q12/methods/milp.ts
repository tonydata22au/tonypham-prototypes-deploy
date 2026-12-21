import type { MethodDetail } from '../../types';
import { milpRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'milp',
  analogy: 'You are packing a suitcase with a weight limit. You cannot take 0.4 of a camera: you take it or leave it. Picking by value per kilo gets close, but the best set often needs a swap that the simple rule misses. Mixed-integer programming searches the take-or-leave combinations cleverly and hands back the set that is truly best.',
  formula: {
    latex: '\\max\\ \\sym{c}{c^{\\top}x}\\quad\\text{subject to}\\quad \\sym{A}{A}\\,x \\le \\sym{b}{b},\\quad x_j \\in \\{0, 1\\}\\ \\text{for the yes-or-no choices}',
    symbols: {
      c: 'The value (or cost) of each choice',
      A: 'How much of each limited resource each choice uses',
      b: 'How much of each resource you have, such as a budget',
    },
    substituted: (o) => `\\text{simple rule} = ${tex(o.values.baseline, 0)}\\%\\ \\text{of the best set}`,
  },
  howToUse: {
    inputs: ['A list of choices that are yes-or-no or whole numbers, such as sites to open or shifts to fill', 'The value or cost of each choice', 'The limits that tie choices together, such as a budget or staffing rules'],
    steps: [
      'Define a yes-or-no variable for each choice, and the number you want to maximise or minimise.',
      'Write every limit as a straight-line rule over those variables, for example "total cost of chosen sites is at most the budget".',
      'Give the model to a solver. It explores the combinations, discarding whole groups that cannot beat the best found so far.',
      'Check the gap the solver reports. A gap of 0% means the plan is proven best; a small gap means it is near the best and the search was cut short.',
    ],
  },
  keyMetrics: [
    { name: 'Best value found', range: 'any number', meaning: 'The value of the best plan the solver has found that meets every rule.' },
    { name: 'Optimality gap', range: '0% or more', meaning: 'How far the best plan could still be from the true best. 0% means it is proven best.' },
    { name: 'Solve time', range: 'seconds to hours', meaning: 'Grows quickly with the number of yes-or-no choices, which is why modelling carefully matters.' },
  ],
  benefits: [
    'It handles real choices: open or close, assign or not, whole trucks and whole people.',
    'It can prove a plan is the best, or say how close it is.',
    'Rules such as "if we open site A we must also open B" are easy to write.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the best set beats the value-per-cost rule by 5 points or more of the best value', metric: 'gain', op: 'gte', value: 5, means: 'the simple rule is leaving value behind, so use the solver' },
      { when: 'the best set beats the value-per-cost rule by less than 5 points', metric: 'gain', op: 'lt', value: 5, means: 'the simple rule is already near the best for this problem' },
    ],
    answerTheQuestion: 'The solver\'s plan is the best one that follows every rule, and the gap tells you whether it is proven best.',
    nextAction: 'Test how fragile the plan is: change a limit slightly and see whether the plan changes much. Then agree with the people who will run it.',
  },
  fitsWhen: [
    'Your choices are open or close, assign or not, whole trucks or whole people.',
    'You want a proof that the plan is best, or a measure of how close it is.',
    'You need rules such as "if we open site A we must also open B".',
  ],
  assumptions: [
    { text: 'Each choice is a yes-or-no or a whole number. Only the rest can be any amount.' },
    { text: 'Every limit that ties choices together is written down. A missing rule gives a plan nobody can carry out.' },
    { text: 'The list of choices stays small enough to solve. Solve time can explode as you add yes-or-no choices.' },
  ],
  alternatives: [
    { id: 'linear-programming', pickWhen: 'When amounts can be any fraction and a straight-line plan is enough.' },
    { id: 'convex-optimisation', pickWhen: 'When choices can be any amount but costs or returns curve.' },
  ],
  cues: { tool: 'Use the Solver add-in in Excel with its integer or binary constraint option, for a short list of choices.' },
  watchOutFor: [
    'Time to solve can explode when you add yes-or-no choices. Start small, tighten the model and set a time limit.',
    'The plan is only as right as the rules. A missing rule gives a plan nobody can carry out.',
    'A tiny change in a number can flip the whole plan, so check how stable it is before committing.',
    'Rounding a plain linear programming answer to whole numbers is not the same and can break the limits.',
  ],
  python: {
    snippet: `import numpy as np
from scipy.optimize import milp, LinearConstraint, Bounds

# Pick projects (yes or no) to get the most value inside a budget.
value = np.array([8, 11, 6, 4, 9, 5], dtype=float)
cost = np.array([5, 7, 4, 3, 6, 4], dtype=float)
budget = 15

res = milp(c=-value,                                         # milp minimises, so flip the sign
           constraints=LinearConstraint(cost.reshape(1, -1), ub=budget),
           integrality=np.ones(len(value)),                 # every choice is whole: 0 or 1
           bounds=Bounds(0, 1))
chosen = np.flatnonzero(np.round(res.x))
print("projects chosen:", chosen.tolist())
print("total value:", float(-res.fun), " total cost:", float(cost[chosen].sum()))
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which of 12 candidate projects should we fund with a fixed budget?',
      whatTheyDid: 'A finance team lists each project\'s cost and expected value and adds a rule that two of them need each other. A solver picks the set with the highest total value that fits the budget and the rules. It finds a set that a simple "best value per dollar first" ranking misses, because it swaps one large project for two smaller ones.',
    },
  ],
  repos: [
    { fullName: 'google/or-tools', role: 'implements', module: 'ortools.linear_solver (mixed-integer solving), ortools.sat (CP-SAT)' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.optimize.milp' },
    { fullName: 'coin-or/pulp', role: 'implements', module: 'pulp.LpProblem' },
  ],
  sandbox: {
    prep: ['List every choice in one row with its cost and value.', 'Write each limit, such as budget or headcount, as one total.', 'Remove choices you already know you cannot make.'],
    kind: 'milp', mode: 'illustrative', headline: 'gain',
    params: [
      slider('projects', 'Projects to choose from', 4, 12, 1, 8, 'How many projects you can choose from.', 'Count the rows in your project list after removing duplicates.'),
      slider('budget', 'Budget as a share of all project costs', 0.2, 0.8, 0.1, 0.4, 'The money available, as a share of what all projects would cost together.', 'Divide your budget figure by the total of the cost column for all projects.'),
      slider('costSpread', 'How different project costs are', 0, 1, 0.25, 1, 'How far apart the cheapest and dearest projects are.', 'Compare the smallest and largest figures in your project cost column.'),
      slider('valueSpread', 'How different project values are', 0, 1, 0.25, 1, 'How far apart the least and most valuable projects are.', 'Compare the smallest and largest figures in your project value column.'),
    ],
    labels: { gain: 'Points of the best value the simple rule misses', baseline: 'Value-per-cost rule (% of the best)', methodScore: 'Best set of projects (% of the best)' },
    // Illustrative: toy size. The best set is found by trying every combination, not by a real MILP solver.
    compute: milpRun,
  },
};
export default detail;
