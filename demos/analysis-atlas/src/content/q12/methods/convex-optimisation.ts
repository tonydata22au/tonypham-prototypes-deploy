import type { MethodDetail } from '../../types';
import { convexRun, slider, tex } from '../sim';

const detail: MethodDetail = {
  id: 'convex-optimisation',
  analogy: 'Picture a smooth bowl with a ball inside. Wherever you release the ball it rolls to the same lowest point, so there is only one answer to find and you cannot get stuck in a side dip. Convex optimisation is for problems shaped like that bowl: costs or risks that curve smoothly, with limits on top. A solver rolls the ball for you and proves it found the bottom.',
  formula: {
    latex: '\\min_{\\sym{w}{w}}\\ \\sym{r}{w^{\\top}\\Sigma\\, w}\\quad\\text{subject to}\\quad \\sum_i w_i = 1,\\ w_i \\ge 0',
    symbols: {
      w: 'The share of your money in each asset (or the amount of each choice)',
      r: 'The risk of the mix: the variance of the portfolio, a smooth curved function of the shares',
    },
    substituted: (o) => `\\text{best risk} = ${tex(o.values.bestRisk, 1)}\\%\\ \\text{vs your split} = ${tex(o.values.naiveRisk, 1)}\\%`,
  },
  howToUse: {
    inputs: ['A single number to minimise or maximise, such as risk, cost or error', 'The choices you control, as numbers', 'The limits on them, such as shares that add to 100% or a cap on spending'],
    steps: [
      'Write the goal as a curve with no dips: a squared error, a risk figure, or a straight-line cost. If a rule is "at most" and bends the right way, it is fine as a limit.',
      'Write the limits. Keep the ones that are straight lines or curve the same way as the goal.',
      'Hand the problem to a convex solver. It finds the single best answer and can prove no better one exists.',
      'Look at which limits are active and how much the best value changes if you loosen them.',
    ],
  },
  keyMetrics: [
    { name: 'Best value', range: 'any number', meaning: 'The lowest risk or cost any choice can reach inside your limits.' },
    { name: 'Active limits', range: '0 or more', meaning: 'Limits that are touched by the best answer. Loosening these is what changes the result.' },
    { name: 'Solver status', range: 'optimal, infeasible or unbounded', meaning: '"Optimal" means the answer is proven best. "Infeasible" means no choice meets all limits.' },
  ],
  benefits: [
    'Any answer it finds is the true best, not just a good one.',
    'It is fast and reliable even with thousands of choices.',
    'It covers many practical problems: portfolios, fitting models with limits, budgets with diminishing returns.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the optimal mix cuts the risk of your own split by 10% or more', metric: 'gain', op: 'gte', value: 10, means: 'your split is wasting risk, so move toward the solver\'s mix' },
      { when: 'the optimal mix cuts the risk of your own split by less than 10%', metric: 'gain', op: 'lt', value: 10, means: 'your split is already close to the lowest-risk mix' },
    ],
    answerTheQuestion: 'The solver\'s answer is the best choice under your numbers, and its status says whether that is proven. A small input change can still move it, so check how sensitive it is.',
    nextAction: 'Try a few different inputs, such as other risk estimates, and see how much the best mix changes. If it swings widely, trust it less.',
  },
  fitsWhen: [
    'You need an answer that is the true best, not just a good one.',
    'You have many choices and need a fast, reliable solve.',
    'Costs or returns curve smoothly, as in portfolios and budgets with diminishing returns.',
  ],
  assumptions: [
    { text: 'The cost curves like a bowl, not a landscape of hills. If it curves the wrong way, the guarantee is gone.' },
    { text: 'Your risk and return figures are good. A slightly wrong estimate can give an extreme mix.' },
    { text: 'Amounts can be fractions. Whole units, such as 3 trucks, need mixed-integer methods.' },
  ],
  alternatives: [
    { id: 'linear-programming', pickWhen: 'When every cost and limit runs in a straight line.' },
    { id: 'milp', pickWhen: 'When some choices must be whole numbers or yes-or-no.' },
  ],
  cues: { tool: 'Use the Solver add-in in Excel with the GRG Nonlinear method to try a small mix of assets.' },
  watchOutFor: [
    'The problem must have the right shape: a bowl, not a landscape of hills. If a cost curves the wrong way, the guarantee is gone.',
    'The best answer is very sensitive to the inputs. A slightly wrong risk estimate can give an extreme mix.',
    'It optimises what you wrote down, not what you meant. Check the result for plans no human would accept.',
    'It can give fractions. Whole units, such as 3 trucks, need mixed-integer methods.',
  ],
  python: {
    snippet: `import numpy as np
import cvxpy as cp

# Two assets with 20% and 10% risk, correlation 0.3. Find the lowest-risk split.
sd = np.array([0.20, 0.10])
corr = 0.3
cov = np.array([[sd[0] ** 2, corr * sd[0] * sd[1]], [corr * sd[0] * sd[1], sd[1] ** 2]])

w = cp.Variable(2)
problem = cp.Problem(cp.Minimize(cp.quad_form(w, cov)), [cp.sum(w) == 1, w >= 0])
problem.solve()
print("status:", problem.status)
print("shares:", np.round(w.value, 3))
print("risk (sd):", round(float(np.sqrt(problem.value)), 4))
`,
    packages: ['numpy', 'cvxpy'],
  },
  realWorldExamples: [
    { kind: 'case', org: "NASA Jet Propulsion Laboratory (Blackmore and Acikmese)", year: 2011, question: "How can a Mars lander be steered to land as close to its target as possible with limited fuel?", whatTheyDid: "The team used lossless convexification to turn a non-convex thruster-throttling constraint into a convex one, so that convex optimisation could find the best landing guidance.", outcome: "The method guarantees finding the global optimum, with deterministic bounds on the number of iterations required.", sourceTitle: "Minimum Landing Error Powered-Descent Guidance for Planetary Missions (NASA NTRS)", sourceUrl: "https://ntrs.nasa.gov/citations/20120001230" },
    
    {
      kind: 'typical',
      question: 'How should a fund split its money across assets so that risk is as low as possible for a target return?',
      whatTheyDid: 'An analyst estimates each asset\'s expected return and how the assets move together. The analyst then states the goal as the portfolio\'s risk, a smooth curve, with limits that the shares add to 100% and the return is at least the target. A convex solver returns the one lowest-risk mix and shows which limits are binding.',
    },
  ],
  repos: [
    { fullName: 'cvxpy/cvxpy', role: 'implements', module: 'cvxpy.Problem' },
    { fullName: 'cvxopt/cvxopt', role: 'implements', module: 'cvxopt.solvers' },
  ],
  sandbox: {
    prep: ['Put each choice\'s return and risk in one row.', 'Check that the shares or amounts add up to the total you can spend.', 'Use one time period and one unit for every return.'],
    kind: 'convex-optimisation', mode: 'illustrative', headline: 'gain',
    params: [
      slider('sd1', 'Risk of asset 1', 0.05, 0.4, 0.05, 0.2, 'How much the first asset\'s returns swing from period to period.', 'Take the standard deviation of the return column for asset 1.'),
      slider('sd2', 'Risk of asset 2', 0.05, 0.4, 0.05, 0.1, 'How much the second asset\'s returns swing from period to period.', 'Take the standard deviation of the return column for asset 2.'),
      slider('corr', 'How closely the two move together', -0.5, 0.9, 0.1, 0.3, 'How often the two assets rise and fall together.', 'Take the correlation of the two return columns over the same periods.'),
      slider('naive', 'Your share in asset 1', 0, 1, 0.1, 0.5, 'The share of your money now in asset 1.', 'Divide the amount held in asset 1 by the total in your holdings column.'),
    ],
    labels: { gain: 'Risk cut by the best mix (%)', naiveRisk: 'Risk of your split (%)', bestRisk: 'Risk of the best mix (%)', bestShare: 'Best share in asset 1 (%)' },
    // Illustrative: a two-asset closed form, not a general convex solver.
    compute: convexRun,
  },
};
export default detail;
