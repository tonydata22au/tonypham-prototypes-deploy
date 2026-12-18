import type { MethodDetail } from '../../types';
import { barsOf, mean } from '../sim';

const detail: MethodDetail = {
  id: 'uplift-meta-learners',
  analogy: 'A coupon should go only to people it will tip into buying. Some would buy anyway, some never will, and a few get annoyed and leave. You build one prediction for people who got the coupon and one for those who did not, and send it where the first beats the second.',
  formula: {
    latex: '\\sym{u}{\\hat{\\tau}_T(x)} = \\sym{m1}{\\hat{\\mu}_1(x)} - \\sym{m0}{\\hat{\\mu}_0(x)}',
    symbols: {
      u: 'The estimated extra result from the change for a person like x (the uplift)',
      m1: 'What a model predicts for people like x who got the change',
      m0: 'What a model predicts for people like x who did not',
    },
  },
  howToUse: {
    inputs: ['A result column and a yes/no change column from a randomised test', 'Columns describing each person', 'Enough people in both groups, ideally thousands'],
    steps: [
      'Pick a learner: S fits one model with the change as a column, T fits one model per group, X and R add steps for lopsided groups.',
      'Predict each person\'s result with and without the change and subtract to get the uplift.',
      'Rank people by uplift and check on held-out people that targeting the top slice beats treating everyone.',
    ],
  },
  keyMetrics: [
    { name: 'Uplift per person', range: 'any number, in the units of your result', meaning: 'The estimated extra result if this person gets the change.' },
    { name: 'Uplift curve or Qini score', range: '0 upwards for a useful model', meaning: 'How much better ranking by uplift is than picking at random, measured on held-out people.' },
    { name: 'Gain from targeting', range: 'any number', meaning: 'The average result with targeting minus the average if you treated everyone.' },
  ],
  benefits: [
    'Turns "who responds?" straight into a send-or-skip list.',
    'Any model you already use can be plugged in.',
    'Spots people the change would hurt, so you can skip them.',
  ],
  interpretingResults: {
    rules: [
      { when: 'targeting gains more than 0.2 per person over treating everyone', metric: 'gain', op: 'gt', value: 0.2, means: 'targeting pays: sending only to predicted responders beats sending to all' },
      { when: 'targeting loses more than 0.2 per person against treating everyone', metric: 'gain', op: 'lt', value: -0.2, means: 'targeting backfired: the ranking is mostly noise, so treat everyone or no one' },
      { when: 'targeting and treating everyone are within 0.2 of each other', metric: 'gain', op: 'abs-lt', value: 0.2, means: 'about equal: people respond alike, so a simple rule is fine' },
    ],
    answerTheQuestion: 'Yes, targeting is worth it if the held-out uplift curve rises clearly above the straight line of random picking.',
    nextAction: 'Test the top-ranked slice against a random slice in a fresh experiment before changing who gets the offer.',
  },
  watchOutFor: [
    'You need a randomised test (or a very good stand-in). Uplift from ordinary data is mostly confounding.',
    'Small groups give a noisy ranking. Check the curve on people the model has not seen.',
    'Rank on held-out people only. Scoring the same people you trained on flatters every learner.',
    'The best learner depends on how lopsided the groups are, so try a simple T-learner first.',
  ],
  fitsWhen: ["You want a send-or-skip list from a randomised test.","You want to spot people the change would hurt.","You want to plug in a model you already use."],
  assumptions: [
    {text: "The change was randomised, or you have a very good stand-in. Uplift from ordinary data is mostly confounding."},
    {text: "You will rank on held-out people only."},
    {text: "Both groups have thousands of people for a steady ranking.", check: "min-rows-per-group"},
  ],
  alternatives: [
    { id: "causal-forests", pickWhen: "When you want error ranges for each person and have thousands of people." },
    { id: "double-ml", pickWhen: "When you want one average effect and not a ranking." },
  ],
  python: {
    snippet: `import numpy as np
from sklearn.ensemble import GradientBoostingRegressor

rng = np.random.default_rng(42)
n = 6000
x = rng.uniform(-1, 1, (n, 1))
t = rng.integers(0, 2, n)
tau = 2 * x[:, 0]                                       # helps x > 0, hurts x < 0
y = 5 + tau * t + rng.normal(0, 1, n)
train, test = np.arange(n) < n // 2, np.arange(n) >= n // 2

fit = lambda m: GradientBoostingRegressor(random_state=42).fit(x[train & m], y[train & m])
uplift = fit(t == 1).predict(x[test]) - fit(t == 0).predict(x[test])   # T-learner
target = uplift > 0
print(f"targeted share = {target.mean():.2f}")
print(f"true gain per person: target the responders = {tau[test][target].sum() / test.sum():.2f}, treat everyone = {tau[test].mean():.2f}")
`,
    packages: ['numpy', 'scikit-learn'],
  },
  realWorldExamples: [
    {
      kind: 'case', org: 'Uber', year: 2026,
      question: 'Which incentive should each rider or driver get, so a fixed budget produces the most extra trips and earnings?',
      whatTheyDid: 'Uber uses uplift models to predict the extra impact of each incentive on each person, such as additional trips or earnings per hour. An optimiser then assigns incentives under strict budgets, across millions of users and hundreds of treatments.',
      sourceTitle: 'Beyond Prediction: Solving the Multiple Knapsack Problem at Scale: How Uber Optimizes Incentives (Uber Blog)',
      sourceUrl: 'https://www.uber.com/us/en/blog/solving-multiple-knapsack/',
    },
    {
      kind: 'typical',
      question: 'Which customers should get a retention discount?',
      whatTheyDid: 'After a randomised test where half of 40,000 at-risk customers got a discount, an analyst fits a T-learner and scores held-out customers. The analyst then sends the discount only to those whose predicted uplift is above the cost of the discount.',
    },
  ],
  repos: [
    { fullName: 'uber/causalml', role: 'implements', module: 'causalml.inference.meta (BaseSLearner, BaseTLearner, BaseXLearner, BaseRLearner)' },
    { fullName: 'py-why/EconML', role: 'implements', module: 'econml.metalearners' },
  ],
  sandbox: {
    kind: 'uplift', mode: 'illustrative', headline: 'gain',
    prep: ["Mark who got the change from a randomised test as a yes-no column.","Keep columns that describe people before the change.","Hold back a share of people to score the ranking on."],
    params: [
      { key: 'uplift', label: 'How much the effect differs by person', min: 0, max: 4, step: 0.25, default: 2, meaning: "How much the effect differs from person to person.", fromData: "Gap in the lift between two groups you can name, such as new and old customers." },
      { key: 'shift', label: 'Where the effect turns negative', min: -0.5, max: 0.5, step: 0.1, default: 0, meaning: "The point on the person scale where the effect turns negative.", fromData: "The value of one before-column where the lift moves from positive to negative." },
      { key: 'noise', label: "Person-to-person swings", min: 0, max: 4, step: 0.25, default: 1, meaning: "Unexplained swings in the result from person to person", fromData: "Spread of the result column among people with similar before-columns." },
      { key: 'n', label: 'Number of people', min: 100, max: 3000, step: 100, default: 1200, meaning: "How many people you have.", fromData: "Row count of your file." },
      { key: 'cuts', label: 'Number of groups the learner uses', min: 2, max: 8, step: 1, default: 4, meaning: "How many groups the learner splits people into.", fromData: "The number of segments, such as 4 quartiles, you want to rank." },
    ],
    labels: { gain: 'Extra gain per person from targeting', share: 'Share targeted', policy: 'Average gain, targeted', all: 'Average gain, treat everyone' },
    compute: (p, rng) => {
      // Illustrative T-learner: group averages per arm stand in for the two models.
      const n = Math.round(p.n), k = Math.round(p.cuts);
      const g = Array.from({ length: k }, () => ({ y1: [] as number[], y0: [] as number[], tau: [] as number[] }));
      for (let i = 0; i < n; i++) {
        const x = rng.next() * 2 - 1, t = rng.next() < 0.5 ? 1 : 0, tau = p.uplift * (x - p.shift);
        const y = 5 + tau * t + p.noise * rng.normal();
        const c = g[Math.min(k - 1, Math.floor(((x + 1) / 2) * k))];
        (t ? c.y1 : c.y0).push(y); c.tau.push(tau);
      }
      let gained = 0, targeted = 0, total = 0;
      for (const c of g) {
        total += c.tau.reduce((s, v) => s + v, 0);
        if (c.y1.length >= 1 && c.y0.length >= 1 && mean(c.y1) - mean(c.y0) > 0) { gained += c.tau.reduce((s, v) => s + v, 0); targeted += c.tau.length; }
      }
      const policy = gained / n, all = total / n;
      return { values: { gain: policy - all, share: targeted / n, policy, all }, chart: barsOf([['Treat everyone', all], ['Targeted', policy]]) };
    },
  },
};
export default detail;
