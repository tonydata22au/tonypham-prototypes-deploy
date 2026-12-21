import type { MethodDetail } from '../../types';
import { monteRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'monte-carlo-simulation',
  analogy: 'Planning a picnic, you cannot know the weather, so you imagine a thousand possible days, some sunny and some wet, and count how many were ruined. Monte Carlo does that with numbers: it replays your plan thousands of times with each uncertain input drawn at random, then counts how often things go wrong.',
  formula: {
    latex: '\\sym{p}{\\hat{p}} = \\frac{1}{\\sym{N}{N}} \\sum_{i=1}^{N} \\mathbf{1}\\bigl[\\, \\sym{f}{f(x_i)} < \\sym{t}{t} \\,\\bigr],\\qquad x_i \\sim \\text{your input distributions}',
    symbols: {
      p: 'The estimated chance of the bad outcome, such as making a loss',
      N: 'The number of simulated runs',
      f: 'The result of one run, such as profit, computed from one random draw of the inputs',
      t: 'The line you care about, such as zero profit',
    },
    substituted: (o) => `\\hat{p} = ${tex(o.values.pLoss, 1)}\\%,\\ \\text{one-guess profit} = ${tex(o.values.guess, 0)},\\ \\text{average} = ${tex(o.values.mean, 0)}`,
  },
  howToUse: {
    inputs: ['The calculation that turns your inputs into a result, such as profit from demand, price and cost', 'A range or shape for each input you are unsure about, based on data or expert judgement', 'A threshold or target to measure against'],
    steps: [
      'Write the result as a formula of the inputs and pick a distribution for each uncertain input, such as a bell curve around the best guess.',
      'Draw one random value for every uncertain input and compute the result. Repeat thousands of times.',
      'Collect all the results. Read off the average, the low and high ends (such as the 5th and 95th percentiles) and the share of runs that miss the target.',
      'Run it again with more runs. If the answers barely change, you have enough.',
    ],
  },
  keyMetrics: [
    { name: 'Chance of missing the target', range: '0 to 100%', meaning: 'The share of runs that ended worse than your line, such as a loss.' },
    { name: 'Range of results (5th to 95th percentile)', range: 'a low and a high number', meaning: 'The span that holds 9 runs in 10, a plain way to show how wide the uncertainty is.' },
    { name: 'Average result', range: 'any number', meaning: 'The mean of all runs. It can differ from the one-guess answer when the formula is not a straight line.' },
  ],
  benefits: [
    'It turns "we are not sure" into a range and a probability a board can use.',
    'It works for any formula, however tangled, as long as you can compute it once.',
    'It is easy to explain: run the plan many times with random inputs and count.',
  ],
  interpretingResults: {
    rules: [
      { when: 'one run in five or more ends in a loss', metric: 'pLoss', op: 'gte', value: 20, means: 'the plan is risky: a loss is a real possibility, so look for ways to cut risk' },
      { when: 'between 5% and 20% of runs end in a loss', metric: 'pLoss', op: 'between', value: [5, 20], means: 'the plan has a noticeable chance of a loss; decide if that risk is acceptable' },
      { when: 'fewer than 5% of runs end in a loss', metric: 'pLoss', op: 'lt', value: 5, means: 'a loss is unlikely under these assumptions' },
    ],
    answerTheQuestion: 'The share of runs that miss your target is the chance of missing it, given the input ranges you set. The 5th to 95th percentile range shows how far results may stray.',
    nextAction: 'Find which input drives the spread most, then try to pin it down (a better forecast, a contract) or protect against it.',
  },
  fitsWhen: [
    'You need a range and a probability that a board can use, not one number.',
    'The result comes from a formula too tangled to solve by hand.',
    'You want a method that is easy to explain: run the plan many times and count.',
  ],
  assumptions: [
    { text: 'Results are in money or another number where a gap means the same everywhere, so averaging makes sense.', check: 'interval-scale' },
    { text: 'A bell curve has thin tails. If your history holds extreme events, pick a shape that allows them.', check: 'no-extreme-outliers' },
    { text: 'Each input range comes from data or expert judgement. Made-up ranges give made-up risk.' },
    { text: 'Inputs that move together, such as price and demand, are linked in the simulation.' },
  ],
  alternatives: [
    { id: 'evpi', pickWhen: 'When the question is whether it pays to reduce the uncertainty.' },
    { id: 'discrete-event-simulation', pickWhen: 'When time and queues matter, such as waiting and shared staff.' },
  ],
  cues: { tool: 'Fill a column with =NORM.INV(RAND(), mean, sd), then use =COUNTIF(profit, "<0")/COUNT(profit) for the chance of a loss.' },
  watchOutFor: [
    'The answer is only as good as the input ranges. Made-up ranges give made-up risk.',
    'Inputs that move together, such as price and demand, must be linked in the simulation or the risk is wrong.',
    'A bell curve has thin tails. If extreme events matter, pick a shape that allows them.',
    'Rare events need many runs. With a thousand runs you cannot trust a 0.1% estimate.',
  ],
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
runs = 5000
demand = np.maximum(0, rng.normal(100, 25, runs))      # units sold, uncertain
price, unit_cost, fixed = 10.0, 6.0, 400.0
profit = demand * (price - unit_cost) - fixed

print("one-guess profit:", 100 * (price - unit_cost) - fixed)
print("average profit:", round(float(profit.mean()), 1))
print("5th and 95th percentile:", np.round(np.percentile(profit, [5, 95]), 1))
print("chance of a loss:", round(float((profit < 0).mean()) * 100, 1), "%")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'How can designers show that a launch vehicle meets a requirement in at least a set share of real flights, when many inputs are uncertain?',
      whatTheyDid: 'An analyst applies this method to the data they already have, checks the assumptions listed below, and reads the result using the rules above.',
    },
  ],
  repos: [
    { fullName: 'numpy/numpy', role: 'implements', module: 'numpy.random.default_rng' },
    { fullName: 'scipy/scipy', role: 'implements', module: 'scipy.stats.qmc.Sobol' },
  ],
  sandbox: {
    prep: ['Put each uncertain input and its range in one table.', 'Remove outliers that are errors, and keep real extremes.', 'Keep inputs that move together in the same row, so you can link them.'],
    kind: 'monte-carlo-simulation', mode: 'real', headline: 'pLoss',
    params: [
      slider('runs', 'Simulated runs', 200, 4000, 200, 2000, 'How many random what-if scenarios the computer runs.', 'Set the row count of your results table, then raise it until the answer stops moving.'),
      slider('demand', 'Expected units sold', 50, 150, 10, 100, 'The number of units you expect to sell.', 'Take the average of your units-sold column.'),
      slider('spread', 'How uncertain sales are (share of the expected figure)', 0, 0.5, 0.05, 0.25, 'How far sales swing around the expected figure, as a share of it.', 'Divide the standard deviation of the units-sold column by its average.'),
      slider('price', 'Selling price (cost per unit is 6)', 8, 15, 1, 10, 'What one unit sells for.', 'Use the price column from your sales rows.'),
      slider('fixed', 'Fixed cost', 100, 800, 100, 400, 'Costs you pay whatever you sell.', 'Add up the fixed-cost lines in your cost column, such as rent and salaries.'),
    ],
    labels: { pLoss: 'Runs that end in a loss (%)', guess: 'Profit from one best guess', mean: 'Average profit over all runs', p05: 'Profit at the 5th percentile', p95: 'Profit at the 95th percentile' },
    compute: monteRun,
  },
};
export default detail;
