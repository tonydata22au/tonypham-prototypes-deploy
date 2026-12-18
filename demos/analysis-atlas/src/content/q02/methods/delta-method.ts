import { deltaRatio } from '../../../lib/stats/multiple';
import type { MethodDetail } from '../../types';
import { barsChart, normPool, tex } from '../sim';

const POOL = 500; // the most users any slider allows

const detail: MethodDetail = {
  id: 'delta-method',
  analogy: 'You report "revenue per visit": total revenue divided by total visits. Both numbers wobble from week to week. If you pretend the visits are fixed and only revenue wobbles, your error bar is wrong, sometimes much too wide and sometimes too narrow. The delta method is the rule for the wobble of a fraction: it looks at how the top and the bottom move separately and together, and gives the error bar you should have.',
  formula: {
    latex: '\\mathrm{Var}\\!\\left(\\dfrac{\\bar X}{\\bar Y}\\right) \\approx \\dfrac{1}{n}\\left(\\dfrac{\\sym{vx}{\\sigma_X^{2}}}{\\bar Y^{2}} - \\dfrac{2\\bar X\\,\\sym{cxy}{\\sigma_{XY}}}{\\bar Y^{3}} + \\dfrac{\\bar X^{2}\\,\\sym{vy}{\\sigma_Y^{2}}}{\\bar Y^{4}}\\right)',
    symbols: {
      vx: 'How much the top number (such as revenue) varies from user to user',
      cxy: 'How much the top and bottom numbers move together across users',
      vy: 'How much the bottom number (such as visits) varies from user to user',
    },
    substituted: (o) => `\\text{ratio} = ${tex(o.values.ratio, 3)},\\ \\ \\text{error bar} = ${tex(o.values.se, 4)},\\ \\ \\text{naive error bar} = ${tex(o.values.naiveSe, 4)}`,
  },
  howToUse: {
    inputs: ['The top and bottom number for each user (such as revenue and visits)', 'At least a few dozen users, so the averages are close to a bell curve', 'Users treated as independent of one another'],
    steps: [
      'Compute the averages of the top and bottom numbers, and their ratio.',
      'Compute how much each varies across users, and how much they vary together.',
      'Plug these into the formula to get the error bar of the ratio, then use it for a test or a range as usual.',
    ],
  },
  keyMetrics: [
    { name: 'Ratio', range: 'any number', meaning: 'The metric itself: average of the top divided by average of the bottom.' },
    { name: 'Error bar (standard error)', range: 'positive numbers', meaning: 'How much the ratio would wobble from sample to sample. Smaller means a more precise estimate.' },
    { name: 'Naive error bar', range: 'positive numbers', meaning: 'The error bar you get by treating the bottom number as fixed. When it differs from the delta-method bar, the naive one is wrong.' },
  ],
  benefits: [
    'Gives the correct error bar for ratio metrics with one simple formula, with no repeated resampling needed.',
    'Fast on very large data, because it needs only a few averages and spreads.',
    'Plugs into an ordinary t-test or confidence range once the error bar is known.',
  ],
  interpretingResults: {
    rules: [
      { when: 'the naive error bar is off by 10% or more', metric: 'understated', op: 'abs-gte', value: 0.1, means: 'ignoring the wobble in the bottom number gives a wrong error bar: use the delta-method one' },
      { when: 'the naive error bar is within 10%', metric: 'understated', op: 'abs-lt', value: 0.1, means: 'the naive error bar is close here, but the delta-method one is still the safe choice' },
    ],
    answerTheQuestion: 'The ratio is your estimate, and the delta-method error bar says how far from the truth it could be. A wide gap between the naive and delta bars means a naive test would give misleading answers.',
    nextAction: 'Use the delta-method error bar in your A/B test report for any ratio metric. Compare two groups by dividing the difference by the combined error bar.',
  },
  watchOutFor: [
    'It is an approximation. With few users or a bottom number that can be near zero, the answer can be poor.',
    'Users must be independent. If one user appears many times, work at the user level, not the visit level.',
    'The error bar is only as good as the averages. Heavy outliers in either number can distort it.',
    'It gives the error of the ratio of averages, not the average of per-user ratios. These are different metrics.',
  ],
  fitsWhen: [
    "Your metric is a ratio, such as revenue per visit, where both the top and bottom vary.",
    "You need one simple formula, not repeated resampling.",
    "You have very large data, so speed matters.",
  ],
  assumptions: [
    { text: "The measure is a real amount, such as revenue, so averaging it means something.", check: 'interval-scale' },
    { text: "Neither the top nor the bottom number has wild values. Outliers can distort the error bar.", check: 'no-extreme-outliers' },
    { text: "You have at least a few dozen users, so the averages are close to a bell curve." },
    { text: "Users are independent. If one user appears many times, work at the user level, not the visit level." },
    { text: "You want the ratio of two averages, not the average of per-user ratios." },
  ],
  alternatives: [
    { id: "welchs-t-test", pickWhen: "When you can use one number per user, such as revenue per user." },
    { id: "cuped", pickWhen: "When your noise is high and you have each user's past behaviour." },
  ],
  cues: { sql: "SELECT variant, SUM(revenue) AS revenue, SUM(visits) AS visits, COUNT(*) AS users FROM user_totals GROUP BY variant;" },
  python: {
    snippet: `import numpy as np

rng = np.random.default_rng(42)
n = 400
visits = np.maximum(1, rng.normal(10, 5, n))              # bottom number per user
revenue = 2.0 * visits + rng.normal(0, 4, n)             # top number per user, tied to visits

mx, my = revenue.mean(), visits.mean()
cov = np.cov(revenue, visits)
grad = np.array([1 / my, -mx / my**2])                   # slope of the ratio in each number
se_delta = np.sqrt(grad @ cov @ grad / n)
se_naive = revenue.std(ddof=1) / np.sqrt(n) / my         # pretends the bottom number never moves

boot = [(lambda i: revenue[i].mean() / visits[i].mean())(rng.integers(0, n, n)) for _ in range(2000)]
print(f"ratio = {mx / my:.3f}")
print(f"delta-method se = {se_delta:.4f}, naive se = {se_naive:.4f}, bootstrap se = {np.std(boot, ddof=1):.4f}")
`,
    packages: ['numpy'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Microsoft', year: 2018,
      question: 'How can an experimentation platform get valid confidence intervals for ratio metrics and other metrics that are not simple averages?',
      whatTheyDid: 'Authors at Microsoft\'s experimentation platform (ExP) used the delta method to model online metrics directly with closed-form formulas, instead of simulation-based bootstrap, for A/B testing at large scale.',
      sourceTitle: 'Applying the Delta method in metric analytics: A practical guide with novel ideas (arXiv)',
      sourceUrl: 'https://arxiv.org/abs/1803.06336',
    },
    {
      kind: 'typical',
      question: 'An online shop wants to know whether a new page raised revenue per visit. Revenue and visits both differ a lot from user to user.',
      whatTheyDid: 'They used the delta method to get the error bar of revenue-per-visit for each group, then compared the two groups with a z-test, instead of treating total visits as a fixed number.',
    },
  ],
  repos: [],
  keyPaper: {
    title: 'Applying the Delta method in metric analytics: A practical guide with novel ideas',
    authors: 'Alex Deng, Ulf Knoblich, Jiannan Lu',
    year: 2018,
    url: 'https://arxiv.org/abs/1803.06336',
  },
  sandbox: {
    prep: ["Roll the data up to one row per user, with their top and bottom numbers.", "Check no user appears more than once.", "Look for wild values in both columns before you compute the error bar."],
    kind: 'delta-method', mode: 'real', headline: 'ratio',
    params: [
      { key: 'n', label: 'Number of users', min: 50, max: 500, step: 50, default: 300, meaning: "How many users you have.", fromData: "Count the rows in your user-level table." },
      { key: 'rate', label: 'Revenue per visit', min: 0.5, max: 5, step: 0.5, default: 2, meaning: "The true revenue per visit.", fromData: "Total revenue divided by total visits." },
      { key: 'cv', label: 'How much visits vary between users', min: 0, max: 1, step: 0.1, default: 0.5, meaning: "How much the number of visits varies between users.", fromData: "The standard deviation of visits divided by the average visits per user." },
      { key: 'noise', label: 'Other noise in revenue', min: 0, max: 5, step: 0.5, default: 2, meaning: "How much revenue varies beyond what visits explain.", fromData: "The spread of revenue left over after accounting for each user's visits." },
    ],
    labels: { ratio: 'Revenue per visit', se: 'Error bar (delta method)', naiveSe: 'Error bar (naive)', understated: 'How far the naive bar is off' },
    compute: (p, rng) => {
      const z1 = normPool(rng, POOL), z2 = normPool(rng, POOL), k = Math.round(p.n);
      const visits = z1.slice(0, k).map((v) => Math.max(1, 10 * (1 + p.cv * v)));
      const revenue = visits.map((v, i) => Math.max(0, p.rate * v + p.noise * z2[i]));
      const r = deltaRatio(revenue, visits);
      return {
        values: { ratio: r.ratio, se: r.se, naiveSe: r.naiveSe, understated: r.se > 0 ? 1 - r.naiveSe / r.se : NaN },
        chart: barsChart([['Naive error bar', r.naiveSe], ['Delta-method error bar', r.se]]),
      };
    },
  },
};
export default detail;
