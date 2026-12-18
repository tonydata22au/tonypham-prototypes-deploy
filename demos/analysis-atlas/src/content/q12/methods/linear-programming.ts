import type { MethodDetail } from '../../types';
import { lpRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'linear-programming',
  analogy: 'A potter has a limited bag of clay and a limited kiln. Mugs earn a little and use little clay, big plates earn more and use more of both. Trying a few mixes by hand finds a good one, but linear programming checks every sensible mix at once and hands back the single best one, plus which limit is holding you back.',
  formula: {
    latex: '\\max_{\\sym{x}{x}\\ge 0}\\ \\sym{c}{c^{\\top}x}\\quad\\text{subject to}\\quad \\sym{A}{A}\\,x \\le \\sym{b}{b}',
    symbols: {
      x: 'The amounts you choose, for example how many of each product to make',
      c: 'The profit (or cost) of one unit of each product',
      A: 'How much of each limited resource one unit of each product uses',
      b: 'How much of each resource you have',
    },
    substituted: (o) => `\\text{best profit} = ${tex(o.values.best, 1)},\\ \\text{make } ${tex(o.values.makeA, 1)} \\text{ of A and } ${tex(o.values.makeB, 1)} \\text{ of B}`,
  },
  howToUse: {
    inputs: ['The choices you control, such as how much of each product to make', 'What each choice earns or costs per unit', 'Every limit written as "this much of a resource per unit, at most this much in total"'],
    steps: [
      'List the choices and the single number you want as large (profit) or as small (cost) as possible.',
      'Write each limit as a straight-line rule: units of the resource used, added up, must stay under what you have.',
      'Give the rules and the goal to a solver. It returns the best plan, the value of that plan and which limits are used up.',
      'Change one limit at a time to see how much the best result moves. That shows which limit is worth relaxing.',
    ],
  },
  keyMetrics: [
    { name: 'Best value', range: 'any number', meaning: 'The highest profit (or lowest cost) any plan can reach inside your limits.' },
    { name: 'Binding limits', range: '0 or more limits', meaning: 'The limits that are fully used up. Only these hold the result back.' },
    { name: 'Shadow price', range: '0 or more per unit', meaning: 'How much the best value rises if one more unit of a limit is found. It tells you what extra capacity is worth.' },
  ],
  benefits: [
    'It returns the best plan, not just a good one, and it does so in a blink even with thousands of choices.',
    'It shows which limits are binding, so you know where extra money or capacity pays off.',
    'The rules are plain to read, so a manager can check them line by line.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the best plan earns 10% or more over an equal split', metric: 'gain', op: 'gte', value: 10, means: 'guessing leaves real money on the table, so use the solver\'s plan' },
      { when: 'the best plan earns less than 10% over an equal split', metric: 'gain', op: 'lt', value: 10, means: 'an equal split is already close to the best, so the solver adds little here' },
    ],
    answerTheQuestion: 'The solver\'s plan is the best one that obeys every limit you wrote down. If the limits are right, no other plan earns more.',
    nextAction: 'Check the plan against what you know about the real world, then test the limits that are binding: is each one real, and what would it cost to relax it?',
  },
  fitsWhen: [
    'You need the provably best plan, not just a good one.',
    'You want to see which limits are binding, so you know where extra capacity pays off.',
    'A manager must be able to read the rules line by line.',
  ],
  assumptions: [
    { text: 'Every cost, profit and limit runs in a straight line: double the amount, double the cost.' },
    { text: 'The amounts can be any fraction, not only whole numbers.' },
    { text: 'Your limits and unit values are right. A wrong limit gives a precise, wrong plan.' },
  ],
  alternatives: [
    { id: 'milp', pickWhen: 'When choices must be whole numbers or yes-or-no, such as trucks or sites.' },
    { id: 'convex-optimisation', pickWhen: 'When costs or returns curve instead of running in straight lines.' },
  ],
  cues: { tool: 'Use the Solver add-in in Excel or Google Sheets: set the profit cell as the target and add each limit as a constraint.' },
  watchOutFor: [
    'It is only as good as the numbers you feed it. A wrong limit gives a precise, wrong plan.',
    'Everything must be a straight line: double the amount, double the cost. Discounts for bulk or whole-number choices need other methods.',
    'The best plan can be extreme, such as making only one product. That is correct for your rules, so ask whether a rule is missing.',
    'The answer can be any fraction. If you need whole numbers, such as 3 trucks, use mixed-integer programming.',
  ],
  python: {
    snippet: `import numpy as np
from scipy.optimize import linprog

# Two products. Profit per unit, then the limits: clay, oven hours, and an order cap on product B.
profit = np.array([3.0, 5.0])
A = np.array([[1.0, 1.0], [2.0, 1.0], [0.0, 1.0]])
b = np.array([12.0, 16.0, 10.0])

res = linprog(-profit, A_ub=A, b_ub=b, bounds=(0, None), method="highs")   # linprog minimises, so flip the sign
print("make:", np.round(res.x, 2))
print("best profit:", round(float(-res.fun), 2))
print("slack in each limit:", np.round(res.slack, 2))   # 0 means the limit is used up
`,
    packages: ['numpy', 'scipy'],
  },
  realWorldExamples: [
    {
      kind: 'case',
      org: 'Modal',
      question: 'Which cloud server types should a GPU platform rent when demand, prices and availability keep changing?',
      whatTheyDid: 'Modal\'s engineers wrote that the core of their resource solver is a linear programming solver. They feed it current demand plus the price, availability and performance of many cloud server types, and it returns which kinds of instances to start or stop.',
      outcome: 'The post says that a few months earlier the solver found hundreds of H200 GPUs for 20% less than the going rate for H100s, and took that deal.',
      sourceTitle: 'Linear programming for fun and profit',
      sourceUrl: 'https://modal.com/blog/resource-solver',
      year: 2025,
    },
  ],
  repos: [
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.optimize.linprog' },
    { fullName: 'google/or-tools', role: 'implements', module: 'ortools.linear_solver (Glop)' },
    { fullName: 'coin-or/pulp', role: 'implements', module: 'pulp.LpProblem' },
  ],
  sandbox: {
    prep: ['Write each limit as one total available amount per resource.', 'Put profit or cost per unit in one column, one row per choice.', 'Convert all amounts to the same units.'],
    kind: 'linear-programming', mode: 'real', headline: 'gain',
    params: [
      slider('profitA', 'Profit per unit of product A', 1, 10, 1, 3, 'What one more unit of product A adds to profit.', 'Use the profit-per-unit column for product A: price minus unit cost.'),
      slider('profitB', 'Profit per unit of product B', 1, 10, 1, 5, 'What one more unit of product B adds to profit.', 'Use the profit-per-unit column for product B: price minus unit cost.'),
      slider('clay', 'Clay you have', 4, 24, 2, 12, 'The total stock of the first limited material.', 'Read the total stock of that material from the stock column of your inventory table.'),
      slider('oven', 'Oven hours you have', 6, 40, 2, 16, 'The total hours of the second limited resource.', 'Add up the available hours in your capacity column for that machine or team.'),
      slider('cap', 'Most units of B anyone will order', 2, 20, 2, 10, 'The most units of product B that customers will order.', 'Use the largest quantity for product B in your demand forecast or order-book column.'),
    ],
    labels: { gain: 'Extra profit over making equal amounts (%)', best: 'Best profit', even: 'Profit from equal amounts', makeA: 'Units of A in the best plan', makeB: 'Units of B in the best plan' },
    compute: lpRun,
  },
};
export default detail;
