import type { MethodDetail, VerdictRule } from '../../types';
import { barsChart, normPool } from '../../q02/sim';
import { tex } from '../sim';

const NMAX = 500, P = 3, NAMES = ['Driver A', 'Driver B', 'Driver C'];

/** Solve A x = b by Gaussian elimination; a tiny ridge keeps near-identical drivers from returning NaN. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length, M = A.map((r, i) => [...r.map((v, j) => v + (i === j ? 1e-9 : 0)), b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
  return x;
}
const corr = (a: number[], b: number[]) => {
  const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  a.forEach((v, i) => { sab += (v - ma) * (b[i] - mb); saa += (v - ma) ** 2; sbb += (b[i] - mb) ** 2; });
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
};
const fact = (k: number): number => (k <= 1 ? 1 : k * fact(k - 1));

const detail: MethodDetail = {
  id: 'key-driver-analysis',
  analogy: 'Three players score a team win, and two of them always play side by side. To credit each fairly, you replay the match in every possible order of arrival and note how much each player adds when they join. Key-driver analysis does that with survey ratings and a result such as overall satisfaction.',
  formula: {
    latex: '\\sym{share}{\\mathrm{LMG}_j} = \\operatorname{average}_{\\text{all orders}}\\Big[\\sym{gain}{R^2(S \\cup \\{j\\}) - R^2(S)}\\Big]',
    symbols: {
      share: 'The share of the explained variation that goes to driver j. The shares of all drivers add up to the full model R-squared',
      gain: 'How much the R-squared rises when driver j joins the set S of drivers already in the model',
    },
    substituted: (o) => `\\text{top driver} = ${tex(o.values.topShare, 0)}\\%\\ \\text{of the explained variation}`,
  },
  howToUse: {
    inputs: ['One outcome column, such as overall satisfaction (a score or a number)', 'Two or more driver columns, such as ratings of price, service and speed', 'Ideally at least 100 rows, and far more rows than drivers'],
    steps: [
      'Drop rows with blanks in the outcome or any driver, or fill them in with a rule you can explain.',
      'Fit the outcome on every possible subset of drivers and record the R-squared of each fit.',
      'For each driver, average the extra R-squared it adds across all the orders in which drivers can join.',
      'Report each share as a percent of the total, with a bootstrap range, and rank the drivers.',
    ],
  },
  keyMetrics: [
    { name: 'Share of explained variation (LMG)', range: '0% to 100% for each driver', meaning: 'The part of what the model explains that you can credit to one driver. The shares add up to 100%.' },
    { name: 'Model R-squared', range: '0 to 1', meaning: 'How much of the outcome the drivers explain between them. A low value means the shares split a small pie.' },
    { name: 'Range around each share', range: 'in points of share', meaning: 'How far a share moves when you resample the rows. If two ranges overlap, do not rank those drivers.' },
  ],
  benefits: [
    'Splits credit fairly when the drivers move in step, where plain weights swing wildly.',
    'Gives one share per driver that adds up to the model total.',
    'Needs only a table of ratings, with no special survey design.',
    'Easy to show as a single bar chart to a manager.',
  ],
  interpretingResults: {
    rules: [
      { when: 'as a rough guide, the top driver holds half or more of the explained variation', metric: 'topShare', op: 'gte', value: 50, means: 'one driver clearly leads, so it is the first place to act' },
      { when: 'as a rough guide, the top driver holds between 38% and 50%', metric: 'topShare', op: 'between', value: [38, 50], means: 'one driver leads, but the next one matters too' },
      { when: 'as a rough guide, the top driver holds under 38%', metric: 'topShare', op: 'lt', value: 38, means: 'no driver stands out: the credit is spread about evenly across the three' },
    ] as VerdictRule[],
    answerTheQuestion: 'The driver with the largest share matters most for the outcome in this data. Importance here means share of explained variation, not the size of the payoff from changing that driver.',
    nextAction: 'Rank the drivers, check the range around each share, then compare each driver with how you score today. Test a change on the top driver before you spend on it, because shares describe the past, not a cause.',
  },
  fitsWhen: ['You have several ratings and one outcome and want to know which matters most.', 'The drivers are related to each other, so plain weights are unstable.', 'You need a single ranking that a manager can read.'],
  assumptions: [
    { text: 'As a rough guide, there are at least 100 rows, and many more rows than drivers.', check: 'min-rows' },
    { text: 'Few answers are missing, because rows with blanks drop out of every fit.', check: 'few-missing' },
    { text: 'Each driver relates to the outcome in a straight line, so shares come from a linear model.' },
  ],
  alternatives: [
    { id: 'shapley-attribution', pickWhen: 'When you want to split credit for a result among inputs using a fair-share rule, and the inputs are not simply columns in a regression.' },
    { id: 'pearson', pickWhen: 'When you want a quick look at one input against the outcome, with no sharing of credit between inputs.' },
    { id: 'ols-regression', pickWhen: 'When the drivers are far apart from each other and you need the size of each effect, not only a ranking.' },
    { id: 'mutual-information', pickWhen: 'When the links are curved and a straight-line model would miss them.' },
  ],
  cues: { tool: 'In Excel, a correlation table is a first look. For shares, use the relaimpo package in R or the dominance-analysis package in Python.' },
  watchOutFor: [
    'A big share is not a cause. Customers who love the brand may rate every item high, and that links them all to the outcome.',
    'Drivers that measure the same thing split their credit, so each looks smaller than the idea they share.',
    'Shares add up to the model R-squared. A low R-squared means the ranking rests on a small part of the story.',
    'A driver you left out of the survey gets no share, and its effect lands on the drivers related to it.',
  ],
  python: {
    snippet: `import numpy as np
from itertools import combinations
from math import factorial
import statsmodels.api as sm

rng = np.random.default_rng(42)
n, names = 400, ["price", "service", "speed"]
shared = rng.normal(size=n)
X = np.column_stack([0.6 * shared + rng.normal(size=n) for _ in names])
y = 0.5 * X[:, 0] + 0.3 * X[:, 1] + 0.1 * X[:, 2] + rng.normal(size=n)

def r2(cols):
    if not cols:
        return 0.0
    return sm.OLS(y, sm.add_constant(X[:, list(cols)])).fit().rsquared

p = len(names)
share = np.zeros(p)
for j in range(p):
    others = [k for k in range(p) if k != j]
    for size in range(p):
        w = factorial(size) * factorial(p - size - 1) / factorial(p)
        for s in combinations(others, size):
            share[j] += w * (r2(s + (j,)) - r2(s))
print(f"full model R-squared = {r2(range(p)):.3f}")
for nm, s in zip(names, share):
    print(f"{nm}: {s:.3f} of R-squared ({100 * s / share.sum():.0f}%)")
print(f"shares add up to {share.sum():.3f}")
`,
    packages: ['numpy', 'statsmodels'],
  },
  realWorldExamples: [
    {
      kind: 'typical',
      question: 'Which parts of a hotel stay drive the overall guest score?',
      whatTheyDid: 'A hotel group collects 1-to-10 ratings of room, staff, price and cleanliness plus an overall score. A key-driver analysis shows cleanliness and staff carry most of the credit, so the group trains staff before it repaints rooms.',
    },
    {
      kind: 'typical',
      question: 'Which service steps drive customer loyalty after a support call?',
      whatTheyDid: 'A telecom team rates wait time, agent courtesy and fix-on-first-call against a would-recommend score. The analysis splits credit among the three even though they move in step, and ranks fix-on-first-call first.',
    },
  ],
  repos: [
    { fullName: 'dominance-analysis/dominance-analysis', role: 'implements', module: 'dominance_analysis.Dominance' },
    { fullName: 'statsmodels/statsmodels', role: 'implements', module: 'statsmodels.regression.linear_model.OLS' },
  ],
  keyPaper: { title: 'Relative Importance for Linear Regression in R: The Package relaimpo', authors: 'Ulrike Groemping', year: 2006, url: 'https://www.jstatsoft.org/article/view/v017i01' },
  sandbox: {
    prep: ['Put the outcome and each driver in its own numeric column, one row per customer.', 'Remove or fill rows with blanks.', 'Put all ratings on the same scale so shares are easy to compare.'],
    kind: 'key-driver', mode: 'illustrative', headline: 'topShare',
    params: [
      { key: 'n', label: 'Customers surveyed', min: 50, max: 500, step: 10, default: 200, meaning: 'How many rows the analysis uses. More rows make the shares steadier.', fromData: 'The number of rows in your survey file that have every rating filled in.' },
      { key: 'overlap', label: 'How alike the three ratings are', min: 0, max: 0.9, step: 0.05, default: 0.5, meaning: 'How much the three ratings move up and down in step. At 0 they are unrelated.', fromData: 'Pick two rating columns and see how often a customer who scores high on one also scores high on the other.' },
      { key: 'pullA', label: 'How much Driver A lifts the outcome', min: 0, max: 1, step: 0.05, default: 0.5, meaning: 'How much the outcome rises when Driver A rises by one point, with the others held equal.', fromData: 'Compare average outcome for customers who rated A high and low, among customers who scored the other ratings alike.' },
      { key: 'pullB', label: 'How much Driver B lifts the outcome', min: 0, max: 1, step: 0.05, default: 0.3, meaning: 'The same for Driver B.', fromData: 'Compare average outcome for customers who rated B high and low, among customers who scored the other ratings alike.' },
      { key: 'pullC', label: 'How much Driver C lifts the outcome', min: 0, max: 1, step: 0.05, default: 0.1, meaning: 'The same for Driver C.', fromData: 'Compare average outcome for customers who rated C high and low, among customers who scored the other ratings alike.' },
    ],
    labels: { topShare: 'Share held by the top driver (%)', shareA: 'Driver A share (%)', shareB: 'Driver B share (%)', shareC: 'Driver C share (%)', r2: 'Outcome explained by all three (%)' },
    compute: (p, rng) => {
      const common = normPool(rng, NMAX), e = Array.from({ length: P }, () => normPool(rng, NMAX)), noise = normPool(rng, NMAX), n = Math.round(p.n);
      const ov = Math.min(0.99, Math.max(0, p.overlap)), pull = [p.pullA, p.pullB, p.pullC];
      const X = e.map((col) => col.slice(0, n).map((v, i) => Math.sqrt(ov) * common[i] + Math.sqrt(1 - ov) * v));
      const y = Array.from({ length: n }, (_, i) => pull.reduce((s, b, j) => s + b * X[j][i], 0) + noise[i]);
      const R = X.map((a) => X.map((b) => corr(a, b))), ry = X.map((a) => corr(a, y));
      const r2 = (idx: number[]) => {
        if (!idx.length) return 0;
        const b = solve(idx.map((i) => idx.map((j) => R[i][j])), idx.map((i) => ry[i]));
        return Math.max(0, idx.reduce((s, i, k) => s + ry[i] * b[k], 0));
      };
      const shares = [0, 1, 2].map((j) => {
        const others = [0, 1, 2].filter((k) => k !== j);
        const subsets = [[], [others[0]], [others[1]], others];
        return subsets.reduce((t, s) => t + ((fact(s.length) * fact(P - s.length - 1)) / fact(P)) * (r2([...s, j]) - r2(s)), 0);
      });
      const total = shares.reduce((s, v) => s + v, 0), pct = shares.map((s) => (total > 1e-9 ? (100 * Math.max(0, s)) / total : 0));
      return {
        values: { topShare: Math.max(...pct), shareA: pct[0], shareB: pct[1], shareC: pct[2], r2: 100 * Math.min(1, total) },
        chart: barsChart(NAMES.map((nm, j) => [nm, pct[j]] as [string, number])),
      };
    },
  },
};
export default detail;
